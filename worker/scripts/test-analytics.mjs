/**
 * Прогон аналитики владельца на синтетической базе.
 *
 * KV подменён картой в памяти — той же формы, что у Cloudflare: значения,
 * метаданные (с круговым JSON, как при настоящей записи) и постраничный list.
 * Время заморожено, поэтому числа детерминированы.
 *
 * Проверяется то, на чём держатся выводы дашборда:
 *   - маска дней: сдвиг, запоздалая отметка, вылет за окно;
 *   - очередь бота копит статистику и не теряет её, когда пустеет;
 *     «Отменить» вычитает запись, подтверждение приложением — нет;
 *   - метка рекламной ссылки ставится один раз (первое касание);
 *   - сбор людей из всех следов, воронка, удержание D1, источники, сводка.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-analytics.mjs`
 */
import { markDay, maskDays, mskDay, mskDayStart } from '../src/days.ts'
import { appendInbox, dropBatch, dropFromInbox, readInbox, entryId } from '../src/inbox.ts'
import { campaignTag, rememberSource, startParamOf, viaOf } from '../src/sources.ts'
import {
  activityStrip,
  assemble,
  collectPeople,
  computeDashboard,
  dayReport,
  firstDayOutcome,
  digestText,
  snapshotRow,
  buildUserCard,
  createdAtOfId,
  fitMeta,
  firstWriteTimes,
  cardStats,
  habitCohorts,
  habitWeek,
  mergePerson,
  writeDaysIn,
  writeView,
  EVENT_CODE,
  META_BUDGET,
} from '../src/analytics.ts'

let failed = 0
let passed = 0
function check(name, ok, detail) {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want })

/* ---------- Поддельный KV ---------- */
class FakeKV {
  constructor() {
    this.m = new Map()
    this.writes = 0
  }
  async get(k) {
    const v = this.m.get(k)
    return v ? v.value : null
  }
  async getWithMetadata(k) {
    const v = this.m.get(k)
    return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null }
  }
  async put(k, value, opts) {
    this.writes++
    // Как в настоящем KV: метаданные проходят через JSON.
    const metadata = opts && opts.metadata !== undefined ? JSON.parse(JSON.stringify(opts.metadata)) : null
    this.m.set(k, { value: String(value), metadata })
  }
  async delete(k) {
    this.writes++
    this.m.delete(k)
  }
  async list({ prefix = '', cursor, limit = 1000 } = {}) {
    const names = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort()
    const start = cursor ? Number(cursor) : 0
    const page = names.slice(start, start + limit)
    const next = start + limit
    return {
      keys: page.map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })),
      list_complete: next >= names.length,
      cursor: String(next),
    }
  }
}

/* ---------- Время ---------- */
// 7 октября 2026, 15:30 МСК.
const NOW = Date.parse('2026-10-07T12:30:00.000Z')
const realNow = Date.now
Date.now = () => NOW
const TODAY = mskDay(NOW)
const at = (dayOffset, hourMsk = 12) => mskDayStart(TODAY + dayOffset) + hourMsk * 3_600_000

/* ---------- Маска дней ---------- */
{
  const a = markDay(undefined, 100)
  eq('маска: первая отметка', a, { m: '1', d: 100 })
  const b = markDay(a, 101)
  eq('маска: следующий день сдвигает окно', b, { m: '3', d: 101 })
  eq('маска: тот же день не меняет маску', markDay(b, 101), b)
  const c = markDay(b, 99)
  eq('маска: запоздалая отметка внутри окна', c, { m: '7', d: 101 })
  eq('маска: дни по возрастанию', maskDays(c), [99, 100, 101])
  eq('маска: пропуск дней', maskDays(markDay(markDay(undefined, 10), 13)), [10, 13])
  eq('маска: день за окном не ломает маску', markDay(b, 101 - 64), b)
  eq('маска: прыжок больше окна начинает заново', markDay(b, 101 + 64), { m: '1', d: 165 })
  eq('маска: битая строка не роняет разбор', maskDays({ m: 'zz', d: 5 }), [])
}

/* ---------- Метки ссылок ---------- */
{
  eq('метка: обычная', campaignTag('Ads_Oct'), 'ads_oct')
  eq('метка: приглашение не метка', campaignTag('ref123'), null)
  eq('метка: приглашение с карточки и из истории — не метка', [campaignTag('ref123_c'), campaignTag('REF123_s')], [null, null])
  eq('метка: похожее на приглашение — метка', [campaignTag('reforma_c'), campaignTag('ref123_card')], ['reforma_c', 'ref123_card'])
  eq('вид приглашения — из параметра того же человека', [viaOf('ref12_c', '12'), viaOf('ref12_s', '12'), viaOf('ref12', '12'), viaOf('ref12_x', '12')], ['c', 's', 'l', 'l'])
  eq('чужой параметр или его нет — неизвестно', [viaOf('ref13_c', '12') ?? null, viaOf(null, '12') ?? null, viaOf('ads', '12') ?? null], [null, null, null])
  eq('метка: мусор отсекается', campaignTag('a b'), null)
  eq('метка: слишком длинная', campaignTag('x'.repeat(33)), null)
  eq('метка: start_param из initData', startParamOf('auth_date=1&start_param=ads1&hash=x'), 'ads1')
  eq('метка: нет start_param', startParamOf('auth_date=1&hash=x'), null)
}

/* ---------- Очередь бота и метки на поддельном KV ---------- */
const kv = new FakeKV()
const env = { REFERRALS: kv, OWNER_CHAT_ID: '1', BOT_TOKEN: 'x' }
{
  const e = (batch, i) => ({ id: entryId(batch, i), type: 'expense', amount: 300, categoryId: 'cafe', date: new Date(NOW).toISOString() })
  await appendInbox(env, 301, [e('b1', 0), e('b1', 1)])
  let box = await readInbox(env, 301)
  eq('бот: счётчик после записи', box.meta.n, 2)
  eq('бот: первая и последняя запись', [box.meta.f, box.meta.l], [NOW, NOW])
  eq('бот: день отмечен в маске', maskDays({ m: box.meta.m, d: box.meta.d }), [TODAY])

  await dropBatch(env, 301, 'b1')
  box = await readInbox(env, 301)
  eq('бот: «Отменить» вычитает записи', box.meta.n, 0)
  check('бот: опустевшая очередь со статистикой не удаляется', kv.m.has('inbox:301'))

  await appendInbox(env, 301, [e('b2', 0)])
  await dropFromInbox(env, 301, [entryId('b2', 0)])
  box = await readInbox(env, 301)
  eq('бот: слив в приложение не вычитает', box.meta.n, 1)
  eq('бот: очередь пуста после слива', box.items.length, 0)

  // Ключ, записанный до появления статистики, по-прежнему удаляется целиком.
  await kv.put('inbox:302', JSON.stringify({ items: [e('b3', 0)], updatedAt: 1 }))
  await dropFromInbox(env, 302, [entryId('b3', 0)])
  check('бот: старый ключ без статистики удаляется', !kv.m.has('inbox:302'))

  await rememberSource(env, { id: 303, first_name: 'Аня', username: 'anya' }, 'ads1', at(0, 10))
  await rememberSource(env, { id: 303, first_name: 'Аня' }, 'ads2', at(0, 11))
  const src = await kv.getWithMetadata('src:303')
  eq('метка: запоминается первое касание', src.metadata.s, 'ads1')
  eq('метка: имя для дашборда', [src.metadata.n, src.metadata.u], ['Аня', 'anya'])
}

/* ---------- Синтетическая база ---------- */
const mask = (...offsets) => {
  let m
  for (const o of [...offsets].sort((a, b) => a - b)) m = markDay(m, TODAY + o)
  return m
}
const lbEntry = (id, name, firstSeen, extra = {}) => ({
  id,
  name,
  xp: 100,
  level: 2,
  ops: 0,
  coins: 10,
  streakBest: 1,
  refs: 0,
  at: firstSeen,
  firstSeen,
  ...extra,
})

// A — старожил: пришёл 60 дней назад, после выката заходил позавчера и сегодня.
const mA = mask(-2, 0)
const lb = {
  101: lbEntry(101, 'Старожил', at(-60), { at: at(0, 9), vm: mA.m, vd: mA.d, ops: 40 }),
  // B — сегодня по рекламе, в приложении, но ничего не записал.
  102: lbEntry(102, 'Новичок', at(0, 11), { src: 'ads1', vm: mask(0).m, vd: mask(0).d }),
  // E — по приглашению 3 дня назад, вернулся на следующий день.
  105: lbEntry(105, 'Друг', at(-3, 14), { at: at(-2, 9), vm: mask(-3, -2).m, vd: mask(-3, -2).d, ops: 6 }),
  // F — 2 дня назад, больше не возвращался.
  106: lbEntry(106, 'Разовый', at(-2, 15), { vm: mask(-2).m, vd: mask(-2).d, ops: 1 }),
  // G — заблокировал бота, давно не заходил.
  107: lbEntry(107, 'Ушедший', at(-40), { at: at(-35) }),
}
const data = [
  ['101', { updatedAt: at(0, 9), firstSeen: at(-60), c: { ops: 40, lt: Math.floor(at(0, 9) / 86400000), dd: 25, ev: { a: 3 } } }],
  ['105', { updatedAt: at(-2, 9), firstSeen: at(-3, 14), c: { ops: 6, lt: Math.floor(at(-2, 9) / 86400000), dd: 2, bud: 1 } }],
  ['106', { updatedAt: at(-2, 15), firstSeen: at(-2, 15), c: { ops: 1, lt: Math.floor(at(-2, 15) / 86400000), dd: 1 } }],
]
// C — только бот: нажал «Старт» по рекламе вчера, писал вчера и сегодня.
const mC = mask(-1, 0)
const inbox = [
  ['104', { n: 3, f: at(-1, 10), l: at(0, 9), m: mC.m, d: mC.d }],
  ['108', null], // старый ключ без статистики — не человек для аналитики
]
const srcs = [
  ['104', { s: 'ads1', at: at(-1, 10), n: 'Бот-юзер' }],
  // D — нажал «Старт» по рекламе сегодня и больше ничего.
  ['109', { s: 'ads1', at: at(0, 13), n: 'Только старт', u: 'onlystart' }],
]
const c = assemble(data, lb, inbox, srcs, ['105'], ['107'])

{
  const ids = c.people.map((p) => p.id).sort()
  eq('сбор: все люди из всех следов', ids, ['101', '102', '104', '105', '106', '107', '109'])
  eq('сбор: начало масок — самый ранний отмеченный день', c.trackFrom, TODAY - 3)
  const byId = Object.fromEntries(c.people.map((p) => [p.id, p]))
  eq('сбор: бот-пользователь не в приложении', [byId['104'].inApp, byId['104'].botOps, byId['104'].src], [false, 3, 'ads1'])
  eq('сбор: имя из метки, когда рейтинга нет', [byId['109'].name, byId['109'].username], ['Только старт', 'onlystart'])
  eq('сбор: приглашённый и заблокированный', [byId['105'].fromRef, byId['107'].blocked], [true, true])
  check('сбор: день «Старта» считается днём активности', byId['109'].days.includes(TODAY), byId['109'].days)
  eq('сбор: последняя запись бота', byId['104'].lastWrite, at(0, 9))
}

const dash = computeDashboard(c, [], NOW, { registered: true, pending: 0, ok: true })
{
  const k = dash.kpi
  eq('итог: всего людей', k.total, 7)
  eq('итог: в приложении', k.inApp, 5)
  eq('итог: новых сегодня (B и D)', k.newToday, 2)
  eq('итог: записали хоть раз (A, C, E, F)', k.withOps, 4)
  eq('итог: источники разбиты без пересечений', [k.campaign, k.fromRef, k.organic], [3, 1, 3])
  eq('итог: сегодня заходили — новые и вернувшиеся', [k.dau, k.dauNew, k.dauBack], [4, 2, 2])
  eq('итог: писали за неделю (A, C, E, F)', k.writers7, 4)

  const f = dash.funnels.all.all
  // Записали: A, C, E, F. Вернулись: A, C, E (F — нет). 5+ операций: A и E
  // (у бот-пользователя C только три). Пишут за неделю: оба.
  eq('воронка: пришли → записали → вернулись → 5+ → пишут', f.steps, [7, 4, 3, 2, 2])
  eq('воронка: сегодняшние', dash.funnels.all['1'].steps, [2, 0, 0, 0, 0])
  const ads = dash.funnels['src:ads1'].all
  eq('воронка по рекламе', ads.steps, [3, 1, 1, 0, 0])
  eq('воронка по рекламе: в приложении и в боте', [ads.app, ads.bot], [1, 1])

  const src = dash.sources.find((s) => s.key === 'src:ads1')
  eq('источник: улов рекламы', [src.n, src.app, src.act, src.bot], [3, 1, 1, 1])

  const daily = dash.retention.all.daily
  const rowE = daily.find((r) => r.date === new Date(mskDayStart(TODAY - 3) + 3 * 3600000).toISOString().slice(0, 10))
  eq('удержание: когорта E — D1 вернулся', rowE.cells[0], [1, 1])
  const rowF = daily.find((r) => r.size === 1 && r.cells[0] && r.cells[0][1] === 0)
  check('удержание: когорта F — D1 не вернулся', !!rowF, daily)
  check('удержание: сегодняшняя когорта без ячеек', daily[0].cells.every((x) => x === null), daily[0])
  // В расчёт идут когорты, у которых первый день после прихода уже прожит:
  // E (вернулся) и F (нет). Вчерашний C ещё не может вернуться «на следующий день».
  eq('удержание: D1 для верхней карточки', dash.kpi.d1, { base: 2, n: 1 })
  // Переключатель периода «Сводки». Запись активности идёт три дня, поэтому у
  // 7, 30 дней и «всё время» — те же когорты E и F. Вчерашний C заходил сегодня.
  const w = dash.kpi.d1w
  eq('период: D1 за 7 / 30 дней / всё время', [w['7'], w['30'], w.all], [{ base: 2, n: 1 }, { base: 2, n: 1 }, { base: 2, n: 1 }])
  eq('период: вчерашние новички сегодня (C)', w['1'], { base: 1, n: 1 })
  eq('период: новые за 30 дней и за 30 до них (G — 40 дней назад)', [dash.kpi.new30, dash.kpi.newPrev30], [5, 1])
  eq('период: писали сегодня — в приложении (A) и боту (C)', dash.kpi.writersToday, 2)

  eq('бот: пользователи, только бот, только старт', [dash.bot.users, dash.bot.onlyBot, dash.bot.startOnly], [1, 1, 1])
  eq('сегодня: приток по часам', dash.today.hours.reduce((a, b) => a + b, 0), 2)
  eq('сегодня: записали и пишут боту — по всем, не по списку', [dash.today.act, dash.today.bot], [0, 0])
  eq('сегодня: список новичков свежими сверху', dash.today.newcomers.map((x) => x.i), ['109', '102'])
  check('люди: строки для списка', dash.people.length === 7 && dash.people[0].i, dash.people[0])
  check('выводы: есть хотя бы один', Array.isArray(dash.insights), dash.insights)
}

{
  const r = dayReport(c, TODAY - 1, NOW)
  eq('сводка: вчерашний приток — бот-пользователь', [r.fresh, r.freshAct, r.freshBot], [1, 1, 1])
  check('сводка: вчера не частичный день', r.partial === false)
  const text = digestText(r)
  check('сводка: текст с заголовком и цифрами', text.includes('Кошель · 6 октября') && text.includes('Новых: <b>1</b>'), text)
  const today = dayReport(c, TODAY, NOW)
  check('сводка: сегодня помечено «на сейчас»', digestText(today).includes('на сейчас'))
  const row = snapshotRow(c, TODAY - 1, NOW)
  eq('снимок: вчера', [row.new, row.newAct, row.total], [1, 1, 5])
}

{
  const e = c.people.find((p) => p.id === '105')
  const strip = activityStrip(e, c.trackFrom, TODAY, 7)
  // Дни −6…0: до прихода (−3) — неизвестно, потом −3 и −2 был, −1 и сегодня — нет.
  eq('полоса активности: до прихода — пусто, потом дни', strip, [null, null, null, 1, 1, 0, 0])
}

/* ---------- Сбор через KV целиком ---------- */
{
  const kv2 = new FakeKV()
  for (const [id, meta] of data) await kv2.put('data:' + id, '{}', { metadata: meta })
  for (const [id, meta] of inbox) await kv2.put('inbox:' + id, '{"items":[]}', meta ? { metadata: meta } : undefined)
  for (const [id, meta] of srcs) await kv2.put('src:' + id, meta.s, { metadata: meta })
  await kv2.put('claimed:105', '1')
  await kv2.put('blocked:107', '1')
  const got = await collectPeople({ REFERRALS: kv2 }, Promise.resolve(lb))
  eq('KV: тот же результат, что и чистая сборка', got.people.map((p) => p.id), c.people.map((p) => p.id))
  eq('KV: сбор ничего не записывает', kv2.writes, data.length + inbox.length + srcs.length + 2)
}

Date.now = realNow
if (failed) {
  console.error(`test-analytics: ${failed} провалено, ${passed} прошло`)
  process.exit(1)
}
{
  // Где теряются новички: исход первого дня.
  const T = 1000
  const P = (fday, days, ops, remind) => ({ fday, days, ops, botOps: 0, knownFrom: 0, remind })
  const fd = firstDayOutcome(
    [P(T - 5, [T - 5], 0), P(T - 5, [T - 5], 2, 'n'), P(T - 4, [T - 4], 5), P(T - 3, [T - 3, T - 2], 4), P(T - 1, [T - 1], 0), P(T - 40, [T - 40], 0)],
    0,
    T,
  )
  check('первый день: 0 / 1–2 / 3+ / вернулись', fd.size === 4 && fd.gone0 === 1 && fd.gone12 === 1 && fd.gone3 === 1 && fd.back === 1, fd)
  check('первый день: вчерашних и старше месяца не берём; бот не смог написать — 1', fd.goneTotal === 3 && fd.goneNoBot === 1, fd)
}

/* ---------- «Карточка титула» (3.0) ---------- */
{
  const T = 1000
  const P = (via, fday, days, ops, ev) => ({ via, fday, days, ops, botOps: 0, knownFrom: 0, approx: false, card: ev && { ev } })
  const st = cardStats(
    [
      P('c', T - 20, [T - 20, T - 10], 3, { t: 2, u: 1, v: 1 }), // вернулся на 10-й день
      P('c', T - 20, [T - 20, T - 19], 0, { t: 1 }), // не записал, не вернулся
      P('c', T - 13, [T - 13, T - 5], 1), // 13-й день ещё идёт — срок не прошёл
      P('s', T - 30, [T - 30], 1, { y: 1 }),
      P(undefined, T - 20, [T - 12], 9, { t: 5, u: 5 }),
    ],
    0,
    T,
  )
  eq('карточка: люди по ступеням', [st.open, st.send, st.sent, st.story], [3, 2, 1, 1])
  eq('карточка: кого привели', st.came, [
    { via: 'c', n: 3, act: 2, base: 2, back: 1 },
    { via: 's', n: 1, act: 1, base: 1, back: 0 },
    { via: 'l', n: 0, act: 0, base: 0, back: 0 },
  ])
  const kv3 = new FakeKV()
  await kv3.put('data:7', '{}', { metadata: { updatedAt: Date.now(), firstSeen: Date.now() } })
  await kv3.put('claimed:7', '1', { metadata: { v: 'c', at: 1 } })
  const got = await collectPeople({ REFERRALS: kv3 }, {})
  check('вид приглашения — из метаданных claimed:', got.people[0].via === 'c' && got.people[0].fromRef === true, got.people[0])
}

/* ---------- Дни записи (2.16): маска по моменту создания операции ---------- */
{
  const T = Date.parse('2026-12-21T12:00:00.000Z')
  const idAt = (ms, pre = 'c') => pre + 'abcdefgh'.slice(0, 8) + ms.toString(36)
  const tx = (ms, extra = {}) => ({ id: idAt(ms), date: new Date(ms - 5 * 86400e3).toISOString(), amount: 1, ...extra })
  const blob = (txs) => JSON.stringify({ state: { transactions: txs }, version: 21 })
  const dayOf = (iso) => Math.floor(Date.parse(iso + 'T00:00:00Z') / 86400e3)
  // 20.12 22:30 UTC: в МСК уже 21.12 01:30, в Лондоне (tz 0) ещё 20.12, в Нью-Йорке (−300) — 20.12 17:30.
  const late = Date.parse('2026-12-20T22:30:00.000Z')
  const early = Date.parse('2026-12-19T10:00:00.000Z')
  const txs = [
    tx(late),
    tx(early),
    tx(early + 60_000), // тот же день — не второй день
    { ...tx(Date.parse('2026-12-15T10:00:00Z')), id: 'imp_' + idAt(Date.parse('2026-12-15T10:00:00Z')).slice(1) }, // импорт
    tx(Date.parse('2026-12-16T10:00:00Z'), { adjust: true }), // «Сверить баланс»
    { id: 'плохой-id-без-хвоста', date: '2026-12-17T10:00:00Z' }, // чужой формат
    { id: 'c' + 'zzzzzzzz', date: '2026-12-17T10:00:00Z' }, // хвост из далёкого будущего
    { id: 42 },
  ]
  const msk = buildUserCard(blob(txs), { now: T })
  const lon = buildUserCard(blob(txs), { tz: 0, now: T })
  const ny = buildUserCard(blob(txs), { tz: -300, now: T })
  eq('дни записи: без пояса — МСК, полночь МСК переводит запись в 21.12', [msk.wn, msk.wd], [2, dayOf('2026-12-21')])
  eq('дни записи: Лондон — та же запись ещё 20.12', [lon.wn, lon.wd], [2, dayOf('2026-12-20')])
  eq('дни записи: Нью-Йорк — 20.12', ny.wd, dayOf('2026-12-20'))
  eq('дни записи: f1 — самый ранний момент создания, импорт и adjust не в счёт', msk.f1, early)
  eq('дни записи: чужой пояс — как МСК', buildUserCard(blob(txs), { tz: 7, now: T }).wd, msk.wd)
  eq('дни записи: только импорт и adjust — 0 дней, маски нет', (() => { const c = buildUserCard(blob(txs.slice(3, 5)), { now: T }); return [c.wn, c.wm, c.f1] })(), [0, undefined, undefined])
  // Запись бота (приставка bot_, приложение 2.16+): её день даёт маска очереди бота — карточка
  // её не считает, иначе запись боту вечером и слив утром давали бы два дня.
  const botAt = Date.parse('2026-12-14T10:00:00Z')
  const withBot = buildUserCard(blob([...txs, { ...tx(botAt), id: 'bot_' + idAt(botAt) }]), { now: T })
  eq('дни записи: запись бота — ни дня записи, ни f1 в карточке', [withBot.wn, withBot.wd, withBot.f1], [msk.wn, msk.wd, msk.f1])
  eq('дни записи: только записи бота — 0 дней', buildUserCard(blob([{ ...tx(botAt), id: 'bot_' + idAt(botAt) }]), { now: T }).wn, 0)
  check('createdAtOfId: хвост вне 2020…завтра — null', createdAtOfId('c' + 'zzzzzzzz', T) === null && createdAtOfId('c00000001', T) === null && createdAtOfId('cabc' + T.toString(36), T) === T)
  // День записи ≠ дата операции: трата задним числом — день, когда внесли.
  const back = buildUserCard(blob([{ id: idAt(T), date: '2026-11-01T10:00:00Z' }]), { now: T })
  eq('дни записи: трата задним числом — сегодняшний день записи', [back.wn, back.wd, back.ft !== back.wd], [1, dayOf('2026-12-21'), true])
  // Больше 64 дней — маска держит окно, wn — всё.
  const many = []
  for (let i = 0; i < 100; i++) many.push(tx(T - i * 86400e3))
  const mc = buildUserCard(blob(many), { now: T })
  const view = writeView({ c: mc }, undefined, undefined)
  check('дни записи: 100 дней — wn 100, маска 64, раньше окна неизвестно', mc.wn === 100 && view.days.length === 64 && view.from === view.days[0], { wn: mc.wn, n: view.days.length, from: view.from, d0: view.days[0] })
  // Бюджет метаданных: большая настоящая карточка с ev и всеми метками влезает целиком.
  const big = []
  for (let i = 0; i < 3000; i++) { const t = T - i * 3.1 * 3600e3; big.push({ id: 'c' + 'k2j3h4g5' + t.toString(36), date: new Date(t).toISOString(), currency: ['RUB', 'USD', 'EUR', 'AMD', 'GEL', 'KZT', 'TRY', 'THB'][i % 8] }) }
  const events = Object.fromEntries(Object.keys(EVENT_CODE).map((k) => [k, 987654]))
  const bigState = { transactions: big, events, budgets: { total: 5000, categories: { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 } }, goals: new Array(12).fill({}), investments: [{}, {}, {}], customCategories: new Array(40).fill({}), currency: 'RUB', language: 'ru', themeMode: 'system', debts: [{ due: '2026-12-25' }, { due: '2026-12-28' }, { due: '2027-01-03' }, { due: '2027-02-05' }] }
  const bc = buildUserCard(JSON.stringify({ state: bigState, version: 21 }), { tz: 330, now: T })
  const bm = { updatedAt: T, firstSeen: T - 9e10, c: bc, vm: 'ffffffffffffffff', vd: 20808, seen: T, tz: 330 }
  const fm = fitMeta(bm)
  check('бюджет метаданных: большая карточка с ev и днями записи влезает без обрезки', fm === bm && JSON.stringify(fm).length <= META_BUDGET && fm.c.ev && fm.c.wm, JSON.stringify(bm).length)
  const huge = fitMeta({ ...bm, c: { ...bc, ev: Object.fromEntries(Array.from({ length: 80 }, (_, i) => ['x' + i, 987654321])), cur: 'XXXXXXXXXXXX' } })
  check('бюджет метаданных: не влезло и без ev — дни записи остаются', JSON.stringify(huge).length <= META_BUDGET && huge.c && huge.c.wm === bc.wm && huge.c.wn === bc.wn)
}

/* ---------- Северная метрика: недельные когорты по дням записи ---------- */
{
  const T = Date.parse('2026-12-21T12:00:00.000Z') // понедельник
  const D = 86400e3
  const idAt = (ms) => 'cqwertyui' + ms.toString(36)
  const person = (id, arrived, writeOffsets, opts = {}) => {
    const txs = writeOffsets.map((o) => ({ id: idAt(arrived + o * D + 3600e3), date: '2026-01-01T00:00:00Z' }))
    const c = opts.old ? { ops: txs.length } : buildUserCard(JSON.stringify({ state: { transactions: txs } }), { now: T })
    return mergePerson(id, { updatedAt: arrived + D, firstSeen: arrived, c }, undefined, undefined, undefined, false, false)
  }
  // Когорта недели 30.11 (14-й день прожит у всех): 4 человека.
  const w1 = Date.parse('2026-11-30T09:00:00Z')
  const ps = [
    person('1', w1, [0, 8, 10]), // главная да (8 и 10), вторичная да (3 дня)
    person('2', w1 + D, [0, 1, 2]), // главная нет, вторичная да
    person('3', w1 + 2 * D, [0, 9]), // ни то ни другое
    person('4', w1, [0, 8, 9], { old: true }), // карточка старого вида — неизвестно
    // Неделя 14.12 — 14-й день ещё не прожит.
    person('5', Date.parse('2026-12-15T09:00:00Z'), [0, 1, 2]),
  ]
  const rows = habitCohorts(ps, T, 4)
  const r30 = rows.find((r) => r.week === '2026-11-30')
  eq('когорта 30.11: n 4, известно 3, главная 1, вторичная 2', [r30.size, r30.state, r30.base, r30.main, r30.sec], [4, 'ok', 3, 1, 2])
  const r14 = rows.find((r) => r.week === '2026-12-14')
  eq('когорта 14.12: незрелая — пусто', [r14.size, r14.state, r14.base], [1, 'wait', 0])
  eq('когорта 07.12: никого', rows.find((r) => r.week === '2026-12-07').size, 0)
  // Вне окна маски: пришёл 100 дней назад — дни 0–13 раньше окна, прочерк (base 0).
  const old = person('9', T - 100 * D, Array.from({ length: 100 }, (_, i) => i))
  const ro = habitCohorts([old], T, 16).find((r) => r.size === 1)
  check('когорта вне окна маски — дни записи неизвестны', !ro || (ro.state === 'ok' && ro.base === 0), ro)
  check('writeDaysIn: раньше окна — null, в окне — число', writeDaysIn(old, T / D - 90, T / D) === null && writeDaysIn(old, Math.floor(T / D) - 6, Math.floor(T / D)) === 6)
  // Время до первой записи: корзины.
  const ft = firstWriteTimes([
    person('a', T - 2 * D, [0]), // +1 ч → ≤ 1 ч
    mergePerson('b', { updatedAt: T - D, firstSeen: T - D, c: buildUserCard(JSON.stringify({ state: { transactions: [{ id: idAt(T - D + 30_000) }] } }), { now: T }) }, undefined, undefined, undefined, false, false), // 30 с
    mergePerson('c', { updatedAt: T - D, firstSeen: T - D, c: buildUserCard(JSON.stringify({ state: { transactions: [] } }), { now: T }) }, undefined, undefined, undefined, false, false), // не писал
    person('d', T - 3 * D, [0], { old: true }), // неизвестно
    person('e', T - 40 * D, [0]), // вне 30 дней
  ], T)
  eq('время до первой записи: ≤1 мин, ≤1 ч, нет, неизвестно', [ft.size, ft.buckets, ft.none, ft.unk], [4, [1, 0, 0, 1, 0, 0], 1, 1])
  const hw = habitWeek([person('x', T - 20 * D, [14, 16, 19]), person('y', T - 20 * D, [19]), person('z', T - 20 * D, [0], { old: true })], T)
  eq('неделя: 2+ дня — 1, хоть один — 2, неизвестно — 1', [hw.w2, hw.wr, hw.known, hw.unknown], [1, 2, 2, 1])
}

console.log(`test-analytics: ${passed} проверок — маски, бот, метки, люди, воронка, удержание, сводка, дни записи, северная метрика`)
if (failed) process.exit(1)
