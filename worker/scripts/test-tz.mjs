/**
 * Местные сутки человека в выжимке бота — поддельные KV и Telegram, часы
 * зафиксированы.
 *
 * Раньше выжимка считала «сегодня», неделю и месяц по МСК: у живущих западнее
 * вечерняя трата уходила в «завтра» (бот отвечал «сегодня потрачено» без
 * дневных трат), восточнее траты после полуночи ложились во «вчера»; неделя
 * отчёта и месяц лимитов съезжали на часы у полуночи. Теперь сутки — в поясе
 * из метаданных `data:<id>` (как у напоминаний): `tz`, без него — по валюте
 * карточки, иначе МСК. Проверяется на трёх поясах: Европа (UTC+1), США (UTC−5)
 * и Казахстан (UTC+5); для контраста — та же выжимка, посчитанная по МСК.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-tz.mjs`
 */
import { dayLabel, dayOfDate, loadContext, todayHint, todayOf, zoneOf } from '../src/context.ts'
import { buildFacts } from '../src/facts.ts'
import { rulesCard } from '../src/answer.ts'
import { __test as gemini } from '../src/gemini.ts'
import { __test as bot, answerQuestion, handleTgUpdate } from '../src/bot.ts'
import { runWeeklyDigest } from '../src/weekly.ts'
import { REM_SLOTS, slotForId } from '../src/reminders.ts'
import { checkLimitAlerts, limitStates, noteLimitLevels } from '../src/limitAlerts.ts'

let failed = 0
let passed = 0
function check(name, ok, detail) {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}
const norm = (s) => String(s ?? '').replace(/[\u00A0\u202F\u2009]/g, ' ')

class FakeKV {
  constructor() { this.m = new Map() }
  async get(k) { const v = this.m.get(k); return v ? v.value : null }
  async getWithMetadata(k) { const v = this.m.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null } }
  async put(k, value, opts) { this.m.set(k, { value: String(value), metadata: opts?.metadata !== undefined ? JSON.parse(JSON.stringify(opts.metadata)) : null }) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix = '', cursor, limit = 1000 } = {}) {
    const names = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort()
    const start = cursor ? Number(cursor) : 0
    const next = start + limit
    return { keys: names.slice(start, next).map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })), list_complete: next >= names.length, cursor: String(next) }
  }
}

let calls = []
globalThis.fetch = async (url, init) => {
  const method = String(url).split('/').pop()
  calls.push({ method, body: init?.body ? JSON.parse(init.body) : {} })
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 })
}
const sentTo = (id) => calls.filter((c) => c.method === 'sendMessage' && String(c.body.chat_id) === String(id))
const lastTo = (id) => sentTo(id).at(-1)?.body.text

// Часы кода: бот берёт «сейчас» из Date.now() — ставим их на момент сценария.
// Сдвиг, а не заморозка: таймауты внутри кода идут как идут.
const realNow = Date.now.bind(Date)
const clock = (ms) => {
  const shift = ms - realNow()
  Date.now = () => realNow() + shift
}

const DAY = 86_400_000
const MIN = 60_000
/** Момент по местным часам пояса tz (минуты от UTC); месяц — с нуля, как в Date.UTC. */
const at = (tz, y, mo, d, h = 12, mi = 0) => Date.UTC(y, mo, d, h, mi) - tz * MIN
const isoAt = (...a) => new Date(at(...a)).toISOString()
/** Номер календарного дня. */
const D = (y, mo, d) => Date.UTC(y, mo, d) / DAY

const EU = 60 // Варшава, UTC+1
const US = -300 // Нью-Йорк, UTC−5
const KZ = 300 // Алматы, UTC+5
const MSK = 180

const tx = (id, amount, categoryId, date, type = 'expense') => ({ id, type, amount, categoryId, date })
async function putUser(kv, id, transactions, { tz, cur = 'RUB', state = {}, meta } = {}) {
  const blob = JSON.stringify({ state: { currency: cur, lang: 'ru', transactions, ...state }, version: 21 })
  const metadata = meta === null ? undefined : meta ?? { updatedAt: Date.now(), c: { cur }, ...(tz !== undefined ? { tz } : {}) }
  await kv.put(`data:${id}`, JSON.stringify({ blob, updatedAt: 1 }), metadata ? { metadata } : undefined)
}
const env = (kv, over = {}) => ({ BOT_TOKEN: 'x', OWNER_CHAT_ID: '1', REMINDERS_MODE: 'all', REFERRALS: kv, ...over })
const msg = (id, text) => ({ message: { message_id: 10, chat: { id, type: 'private' }, from: { id, first_name: 'Т' }, text } })

/* ------------------------------------------------------------------ */
/* Сутки: чистые функции                                               */
/* ------------------------------------------------------------------ */
{
  check('пояс выжимки: нет — МСК', zoneOf({}) === MSK && zoneOf({ tz: Number.NaN }) === MSK)
  check('пояс выжимки: свой', zoneOf({ tz: US }) === US && todayOf({ tz: US }, at(US, 2026, 11, 14, 23, 30)) === D(2026, 11, 14))
  check('дата без времени — календарный день в любом поясе', dayOfDate('2026-12-14', US) === D(2026, 11, 14) && dayOfDate('2026-12-14', KZ) === D(2026, 11, 14))
  const late = isoAt(US, 2026, 11, 14, 23, 30)
  check('момент 23:30 по Нью-Йорку — 14-е там, 15-е по МСК', dayOfDate(late, US) === D(2026, 11, 14) && dayOfDate(late, MSK) === D(2026, 11, 15))
  check('битая дата — не число', Number.isNaN(dayOfDate('вчера', EU)))
  const kzNow = at(KZ, 2026, 11, 15, 0, 30)
  check('восточнее после полуночи: вчерашняя дата — «вчера» (по МСК был бы «сегодня»)', dayLabel('2026-12-14', kzNow, KZ) === 'вчера' && dayLabel('2026-12-14', kzNow, MSK) === null)
  check('западнее вечером: позавчера по МСК — «вчера»', dayLabel('2026-12-13', at(US, 2026, 11, 14, 23, 30), US) === 'вчера' && dayLabel('2026-12-13', at(US, 2026, 11, 14, 23, 30), MSK) === '13 декабря')
  const hint = todayHint(at(US, 2026, 11, 14, 23, 30), US)
  check('подсказка модели — местная дата и день недели', hint.date === '2026-12-14' && hint.weekday === 'понедельник', hint)
  check('по МСК в тот же момент — уже вторник', todayHint(at(US, 2026, 11, 14, 23, 30), MSK).weekday === 'вторник')
}

/* ------------------------------------------------------------------ */
/* Выжимка: «сегодня» и «вчера» по местным суткам                      */
/* ------------------------------------------------------------------ */
const kv = new FakeKV()
const nowEU = at(EU, 2026, 11, 14, 23, 40)
const nowUS = at(US, 2026, 11, 14, 23, 30)
const nowKZ = at(KZ, 2026, 11, 15, 0, 30)
await putUser(kv, 9001, [
  tx('e1', 300, 'food', isoAt(EU, 2026, 11, 14, 10, 0)),
  tx('e2', 450, 'cafe', isoAt(EU, 2026, 11, 14, 23, 30)),
  tx('e3', 200, 'food', isoAt(EU, 2026, 11, 13, 23, 30)),
], { tz: EU })
await putUser(kv, 9002, [
  tx('u1', 1000, 'food', isoAt(US, 2026, 11, 14, 9, 0)),
  tx('u2', 300, 'cafe', isoAt(US, 2026, 11, 14, 23, 20)),
  tx('u3', 50, 'transport', '2026-12-14'),
], { tz: US })
await putUser(kv, 9003, [
  tx('k1', 500, 'cafe', isoAt(KZ, 2026, 11, 15, 0, 20)),
  tx('k2', 700, 'food', isoAt(KZ, 2026, 11, 14, 22, 0)),
], { tz: KZ })
let ctxUS
let ctxKZ
{
  const eu = await loadContext(env(kv), 9001, nowEU)
  check('UTC+1: пояс из метаданных', eu.tz === EU, eu.tz)
  check('UTC+1: трата в 23:30 — сегодня (750, по МСК было бы 450)', eu.spentToday === 750 && eu.spentYesterday === 200, [eu.spentToday, eu.spentYesterday])
  check('UTC+1: по категориям дня — обе', eu.todayByCategory.some((c) => c.id === 'cafe' && c.sum === 450) && eu.todayByCategory.some((c) => c.id === 'food' && c.sum === 300), eu.todayByCategory)
  const euMsk = await loadContext(env(kv), 9001, nowEU, { tz: MSK })
  check('контроль: та же выжимка по МСК — 450', euMsk.spentToday === 450, euMsk.spentToday)

  ctxUS = await loadContext(env(kv), 9002, nowUS)
  check('UTC−5: утро и 23:20 — сегодня, дата без времени — тоже (1 350; по МСК 300)', ctxUS.tz === US && ctxUS.spentToday === 1350, ctxUS.spentToday)
  check('контроль: США по МСК — 300', (await loadContext(env(kv), 9002, nowUS, { tz: MSK })).spentToday === 300)

  ctxKZ = await loadContext(env(kv), 9003, nowKZ)
  check('UTC+5: после полуночи — новый день (500, вчера 700; по МСК 1 200 за сегодня)', ctxKZ.spentToday === 500 && ctxKZ.spentYesterday === 700, [ctxKZ.spentToday, ctxKZ.spentYesterday])
  const kzMsk = await loadContext(env(kv), 9003, nowKZ, { tz: MSK })
  check('контроль: Казахстан по МСК — 1 200 и пустое вчера', kzMsk.spentToday === 1200 && kzMsk.spentYesterday === 0, [kzMsk.spentToday, kzMsk.spentYesterday])

  await putUser(kv, 9004, [], { meta: { updatedAt: 1, c: { cur: 'KZT' } } })
  await putUser(kv, 9005, [], { meta: null })
  await putUser(kv, 9006, [], { meta: { updatedAt: 1, tz: 'abc', c: { cur: 'EUR' } } })
  check('пояса нет — по валюте карточки (тенге — UTC+5)', (await loadContext(env(kv), 9004, nowKZ)).tz === KZ)
  check('нет метаданных — МСК', (await loadContext(env(kv), 9005, nowKZ)).tz === MSK)
  check('пояс мусором, валюта без пояса — МСК', (await loadContext(env(kv), 9006, nowKZ)).tz === MSK)
  check('нет данных вовсе — МСК', (await loadContext(env(kv), 9999, nowKZ)).tz === MSK)
}

/* ------------------------------------------------------------------ */
/* Бот: ответ на запись, /today, подпись дня                           */
/* ------------------------------------------------------------------ */
{
  await putUser(kv, 9102, [tx('b1', 1000, 'food', isoAt(US, 2026, 11, 14, 9, 0))], { tz: US })
  clock(nowUS)
  calls = []
  await handleTgUpdate(msg(9102, 'Ушло 300 на кофе'), env(kv))
  const reply = norm(lastTo(9102))
  check('UTC−5, 23:30: запись — «Кафе · 300»', reply.includes('Кафе · 300 ₽'), reply)
  check('UTC−5, 23:30: «сегодня потрачено» с утренней тратой (1 300, по МСК было бы 300)', reply.includes('Сегодня потрачено 1 300 ₽'), reply)
  calls = []
  await handleTgUpdate(msg(9102, '/today'), env(kv))
  const today = norm(lastTo(9102))
  check('/today: обе траты местного дня и итог', /Еда\s+1 000 ₽/.test(today) && /Кафе\s+300 ₽/.test(today) && /Итого\s+1 300 ₽/.test(today), today)

  await putUser(kv, 9103, [tx('b2', 700, 'food', isoAt(KZ, 2026, 11, 14, 22, 0))], { tz: KZ })
  clock(nowKZ)
  calls = []
  await handleTgUpdate(msg(9103, 'Ушло 500 на кофе'), env(kv))
  const kzReply = norm(lastTo(9103))
  check('UTC+5, 00:30: вчерашний вечер не в «сегодня» (500, по МСК было бы 1 200)', kzReply.includes('Сегодня потрачено 500 ₽') && !kzReply.includes('1 200'), kzReply)
  calls = []
  await handleTgUpdate(msg(9103, '/today'), env(kv))
  const kzToday = norm(lastTo(9103))
  check('/today восточнее: только новая трата', kzToday.includes('Кафе') && !kzToday.includes('Еда'), kzToday)

  // Запись задним числом: «вчера» — от местного дня, и под ней итог месяца, а не «сегодня 0».
  const back = norm(bot.recordReply([{ type: 'expense', amount: 200, categoryId: 'transport', date: '2026-12-14' }], ctxKZ, nowKZ))
  check('UTC+5 после полуночи: запись за 14-е — «вчера» и итог месяца', back.includes('\nвчера') && back.includes('Расходы за декабрь'), back)
  const usBack = norm(bot.recordReply([{ type: 'expense', amount: 200, categoryId: 'transport', date: '2026-12-13' }], ctxUS, nowUS))
  check('UTC−5 вечером: запись за 13-е — «вчера», а не «13 декабря»', usBack.includes('\nвчера') && !usBack.includes('13 декабря'), usBack)
  const usToday = norm(bot.recordReply([{ type: 'expense', amount: 200, categoryId: 'transport', date: '2026-12-14' }], ctxUS, nowUS))
  check('UTC−5 вечером: запись за 14-е — сегодняшняя, без подписи дня', !usToday.includes('вчера') && !usToday.includes('14 декабря') && usToday.includes('Сегодня потрачено'), usToday)
}

/* ------------------------------------------------------------------ */
/* Ассистент: выжимка, подсказка модели, разбор дат, /ask              */
/* ------------------------------------------------------------------ */
{
  check('выжимка: «Сегодня» — местная дата (США, понедельник)', buildFacts(ctxUS, nowUS, 'ru').text.includes('Сегодня 2026-12-14 (понедельник)'))
  check('выжимка: восточнее после полуночи — уже вторник 15-го', buildFacts(ctxKZ, nowKZ, 'ru').text.includes('Сегодня 2026-12-15 (вторник)'))
  const system = gemini.buildSystem(ctxUS, nowUS)
  check('подсказка разбора записи: местная дата', system.includes('Сегодня 2026-12-14, понедельник') && !system.includes('2026-12-15'))
  const keepKZ = gemini.sanitize([{ type: 'expense', amount: 100, categoryId: 'food', date: '2026-12-15' }], ctxKZ, nowKZ)
  check('разбор модели: восточнее сегодняшняя дата не «будущая» (по МСК отброшена бы)', keepKZ[0]?.date === '2026-12-15', keepKZ)
  const dropUS = gemini.sanitize([{ type: 'expense', amount: 100, categoryId: 'food', date: '2026-12-15' }], ctxUS, nowUS)
  check('разбор модели: западнее завтрашняя дата — будущая, отбрасывается', dropUS[0] && dropUS[0].date === undefined, dropUS)

  // Приложение (/ask): та же выжимка без модели — карточка правил.
  clock(nowKZ)
  const yday = await answerQuestion(env(kv), 9003, 'сколько я потратил вчера?')
  check('/ask восточнее: «вчера» — вчерашний вечер (700)', yday.ok && norm(yday.card?.lead).includes('700'), yday.card)
  const tday = await answerQuestion(env(kv), 9003, 'сколько я потратил сегодня?')
  check('/ask восточнее: «сегодня» — только после полуночи (500)', tday.ok && norm(tday.card?.lead).includes('500') && !norm(tday.card?.lead).includes('1 200'), tday.card)
  clock(nowUS)
  const usDay = await answerQuestion(env(kv), 9002, 'сколько я потратил сегодня?')
  check('/ask западнее: «сегодня» до полуночи (1 350)', usDay.ok && norm(usDay.card?.lead).includes('1 350'), usDay.card)
}

/* ------------------------------------------------------------------ */
/* Месяц: канун Нового года по разные стороны от Москвы                */
/* ------------------------------------------------------------------ */
{
  // 31 декабря, 20:00 в Нью-Йорке — по МСК уже 1 января, 04:00.
  const nyEve = at(US, 2026, 11, 31, 20, 0)
  await putUser(kv, 9201, [
    tx('m1', 1000, 'food', isoAt(US, 2026, 11, 31, 10, 0)),
    tx('m2', 500, 'cafe', isoAt(US, 2026, 11, 5, 12, 0)),
  ], { tz: US, state: { monthlyBudget: 30000 } })
  const ctx = await loadContext(env(kv), 9201, nyEve)
  check('канун НГ западнее: месяц — декабрь (1 500; по МСК январь — 0)', ctx.spentMonth === 1500 && ctx.daysLeft === 1, [ctx.spentMonth, ctx.daysLeft])
  check('контроль: по МСК — уже январь', (await loadContext(env(kv), 9201, nyEve, { tz: MSK })).spentMonth === 0)
  const budget = rulesCard('сколько осталось?', ctx, nyEve, 'ru')
  check('правила: бюджет — за декабрь', budget.sections[0]?.heading === 'Декабрь', budget.sections[0]?.heading)
  check('правила: категории — «Куда ушло в декабре»', rulesCard('на что уходит больше всего?', ctx, nyEve, 'ru').title === 'Куда ушло в декабре')
  check('выжимка: 31-е, четверг', buildFacts(ctx, nyEve, 'ru').text.includes('Сегодня 2026-12-31 (четверг)'))
}

/* ------------------------------------------------------------------ */
/* Недельный отчёт: неделя — местная                                   */
/* ------------------------------------------------------------------ */
const idWithSlot = (slot, from) => {
  for (let n = from; ; n++) if (slotForId(String(n), REM_SLOTS) === slot) return String(n)
}
{
  // Западнее: воскресенье 13 декабря, 20:00 в Нью-Йорке = понедельник 04:00 МСК.
  const wkv = new FakeKV()
  const id = idWithSlot(2, 70000)
  const now = at(US, 2026, 11, 13, 20, 0)
  await putUser(wkv, id, [
    tx('w1', 100, 'food', isoAt(US, 2026, 11, 7, 9, 0)), // пн местной недели
    tx('w2', 200, 'cafe', isoAt(US, 2026, 11, 13, 10, 0)), // вс днём
    tx('w3', 300, 'food', isoAt(US, 2026, 11, 13, 19, 0)), // вс вечером — по МСК уже понедельник
    tx('w4', 5000, 'transport', isoAt(US, 2026, 11, 6, 22, 0)), // прошлое вс — по МСК понедельник этой недели
  ], { tz: US, meta: { updatedAt: now - DAY, tz: US, c: { cur: 'RUB' } } })
  calls = []
  await runWeeklyDigest(env(wkv), now)
  const text = norm(lastTo(id))
  check('отчёт западнее: неделя пн–вс по местным суткам (600, по МСК было бы 5 300)', /Потрачено: <b>600 ₽<\/b>/.test(text) && !text.includes('5 300'), text)
  check('отчёт западнее: дней с записями 2 из 7', text.includes('Дней с записями: 2 из 7'), text)
}
{
  // Восточнее: понедельник 01:00 в Алматы — ещё воскресенье по МСК (прошлая неделя).
  const wkv = new FakeKV()
  const id = idWithSlot(0, 71000)
  const now = at(KZ, 2026, 11, 13, 18, 0)
  await putUser(wkv, id, [
    tx('w5', 700, 'food', isoAt(KZ, 2026, 11, 7, 1, 0)),
    tx('w6', 100, 'cafe', isoAt(KZ, 2026, 11, 12, 12, 0)),
  ], { tz: KZ, meta: { updatedAt: now - DAY, tz: KZ, c: { cur: 'RUB' } } })
  calls = []
  const got = await runWeeklyDigest(env(wkv), now)
  const text = norm(lastTo(id))
  check('отчёт восточнее: ночь на понедельник — в этой неделе, два дня — отчёт ушёл (по МСК один день — молчал бы)', got.has(id) && /Потрачено: <b>800 ₽<\/b>/.test(text) && text.includes('2 из 7'), text)
}

/* ------------------------------------------------------------------ */
/* Лимиты: месяц — местный                                             */
/* ------------------------------------------------------------------ */
{
  const state = (tz, extra = {}) => ({
    currency: 'RUB',
    lang: 'ru',
    budgets: { cafe: 1000 },
    transactions: [tx('l1', 500, 'cafe', isoAt(tz, 2026, 11, 5, 12, 0)), tx('l2', 450, 'cafe', isoAt(tz, 2026, 11, 31, 19, 0))],
    ...extra,
  })
  const blobOf = (s) => JSON.stringify({ state: s, version: 21 })

  // Западнее: 31 декабря 20:00 — ещё декабрь (по МСК — 1 января, 04:00).
  const nyEve = at(US, 2026, 11, 31, 20, 0)
  const west = limitStates(state(US), nyEve, US)
  check('лимит западнее: траты декабря (950 из 1 000, 80 %), остался 1 день', west.rows[0]?.spent === 950 && west.rows[0]?.level === 80 && west.daysLeft === 1, west)
  // По МСК вечерние 450 (19:00 31-го в Нью-Йорке = 03:00 1 января МСК) — уже январь, а 500 от 5-го выпадают.
  check('контроль: по МСК — январь, только вечерние 450', limitStates(state(US), nyEve, MSK).rows[0]?.spent === 450)
  const lkv = new FakeKV()
  await lkv.put('limal:9301', JSON.stringify({ m: '2026-12', s: {} }))
  calls = []
  const n = await checkLimitAlerts(env(lkv), 9301, blobOf(state(US)), nyEve, US)
  const alert = norm(lastTo(9301))
  check('лимит западнее: предупреждение за декабрь — «уже 95%», «на 1 день»', n === 1 && alert.includes('Лимит «Кафе»: уже 95%') && alert.includes('на 1 день'), alert)
  check('лимит западнее: метка — декабрь', JSON.parse(await lkv.get('limal:9301')).m === '2026-12' && JSON.parse(await lkv.get('limal:9301')).s.cafe === 80)

  // Восточнее: 1 января 00:30 — уже январь (по МСК — 31 декабря, 22:30).
  const almatyNY = at(KZ, 2027, 0, 1, 0, 30)
  const east = limitStates(state(KZ), almatyNY, KZ)
  check('лимит восточнее: новый месяц — 0, впереди 31 день', east.rows[0]?.spent === 0 && east.daysLeft === 31, east)
  check('контроль: по МСК — ещё декабрь, 950', limitStates(state(KZ), almatyNY, MSK).rows[0]?.spent === 950)
  check('пояса нет — по валюте (тенге)', limitStates(state(KZ, { currency: 'KZT' }), almatyNY).rows[0]?.spent === 0)
  await lkv.put('limal:9302', JSON.stringify({ m: '2026-12', s: {} }))
  calls = []
  const n2 = await checkLimitAlerts(env(lkv), 9302, blobOf(state(KZ)), almatyNY, KZ)
  check('лимит восточнее: в новогоднюю ночь о прошлом месяце не пишем', n2 === 0 && sentTo(9302).length === 0)
  check('лимит восточнее: метка — январь', JSON.parse(await lkv.get('limal:9302')).m === '2027-01')

  // Запись через бота молча двигает метку — тоже в местном месяце.
  await putUser(lkv, 9303, state(US).transactions, { tz: US, state: { budgets: { cafe: 1000 } } })
  const ctx = await loadContext(env(lkv), 9303, nyEve)
  await noteLimitLevels(env(lkv), 9303, ctx, nyEve)
  const mark = JSON.parse((await lkv.get('limal:9303')) ?? '{}')
  check('запись в боте: метка лимита — местный декабрь', mark.m === '2026-12' && mark.s?.cafe === 80, mark)
}

Date.now = realNow
console.log(failed ? `test-tz: упало ${failed}` : `test-tz: ${passed} проверок — сутки, неделя и месяц по поясу человека (UTC+1, UTC−5, UTC+5)`)
process.exit(failed ? 1 : 0)
