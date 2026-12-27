/**
 * Рейтинг: уровни до тридцатого, потолок опыта с «Неделей» и импортом, доска
 * недели (чья неделя идёт, записи бота без двойного счёта), общие места, соседи,
 * совместимость со старым приложением, что не отдаётся чужим и сколько операций KV.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-leaderboard.mjs`
 */
import { createHmac } from 'node:crypto'

// Часы — на выбранный момент: «Неделя» начинается 18 января 2027 года.
const RealDate = Date
let clock = RealDate.UTC(2027, 0, 20, 9)
globalThis.Date = class extends RealDate {
  constructor(...a) {
    super(...(a.length ? a : [clock]))
  }
  static now() {
    return clock
  }
}

const worker = (await import('../src/index.ts')).default
const { buildUserCard, fitMeta, metaBytes, META_BUDGET, writeLocalDay, EVENT_CODE } = await import('../src/analytics.ts')
const { levelForXp, weekSlice, xpCeiling } = await import('../src/leaderboard.ts')
const W = await import('../../shared/week.ts')
const { LEVEL_MIN_XP, WEEK_FROM, XP_WEEK } = await import('../../shared/xp.ts')

let failed = 0
let passed = 0
function check(name, ok, detail) {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}
const eq = (name, a, b) => check(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b })

class KV {
  constructor() {
    this.m = new Map()
    this.ops = 0
  }
  async get(k) {
    this.ops++
    return this.m.get(k)?.value ?? null
  }
  async getWithMetadata(k) {
    this.ops++
    const v = this.m.get(k)
    return v ? { value: v.value, metadata: structuredClone(v.metadata) } : { value: null, metadata: null }
  }
  async put(k, value, opts) {
    this.ops++
    const metadata = opts?.metadata !== undefined ? JSON.parse(JSON.stringify(opts.metadata)) : null
    // Настоящий KV считает байты и отказывает.
    if (metadata && Buffer.byteLength(JSON.stringify(metadata)) > 1024) throw new Error('metadata too large')
    this.m.set(k, { value: String(value), metadata })
  }
  async delete(k) {
    this.ops++
    this.m.delete(k)
  }
  async list({ prefix = '' } = {}) {
    this.ops++
    const keys = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort()
    return { keys: keys.map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })), list_complete: true }
  }
  meta(k) {
    return this.m.get(k)?.metadata
  }
}

globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 })
const TOKEN = 'test-token'
function initData(id) {
  const params = { auth_date: String(Math.floor(clock / 1000)), user: JSON.stringify({ id, first_name: 'Игрок' + id, username: 'secret' + id }) }
  const chk = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('\n')
  const secret = createHmac('sha256', 'WebAppData').update(TOKEN).digest()
  return new URLSearchParams({ ...params, hash: createHmac('sha256', secret).update(chk).digest('hex') }).toString()
}
const envOf = (kv) => ({ BOT_TOKEN: TOKEN, OWNER_CHAT_ID: '1', REFERRALS: kv, ALLOWED_ORIGINS: '*' })
async function post(kv, path, id, body = {}) {
  const jobs = []
  const res = await worker.fetch(new Request('https://w' + path, { method: 'POST', body: JSON.stringify({ initData: initData(id), ...body }) }), envOf(kv), {
    waitUntil: (p) => jobs.push(p),
  })
  await Promise.all(jobs)
  return res.json()
}
async function rebuild(kv) {
  const jobs = []
  await worker.scheduled({ cron: '*/5 * * * *', scheduledTime: clock }, envOf(kv), { waitUntil: (p) => jobs.push(p) })
  await Promise.all(jobs)
}

const H = 3_600_000
const DAY = 24 * H
/** 12:00 МСК дня «Недели»: d(0) — понедельник 18 января. */
const d = (n) => RealDate.UTC(2027, 0, 18 + n, 9)
let seq = 0
const op = (at, prefix = '', extra = {}) => ({
  id: prefix + String(++seq).padStart(12, 'a') + at.toString(36),
  type: 'expense', amount: 1, categoryId: 'food', date: new RealDate(at).toISOString(), ...extra,
})
const snap = (txs, extra = {}) => JSON.stringify({ state: { transactions: txs, currency: 'RUB', streak: { best: 5 }, ...extra }, version: 24 })
let v = 0
const sync = (kv, id, txs, tz = 180, extra) => {
  const prev = kv.m.get(`data:${id}`)
  return post(kv, '/data/put', id, { blob: snap(txs, extra), base: prev ? JSON.parse(prev.value).updatedAt : 0, pid: 'p' + ++v, tz })
}

/* ---------- Уровни ---------- */
check('уровни: порог открывает свой уровень, на единицу меньше — ещё нет',
  LEVEL_MIN_XP.length === 30 && LEVEL_MIN_XP.every((x, i) => levelForXp(x) === i + 1 && (i === 0 || levelForXp(x - 1) === i)))
eq('уровень владельца: 8 890 XP — одиннадцатый', levelForXp(8890), 11)
eq('уровень: выше последнего порога — тридцатый', levelForXp(199_999), 30)

/* ---------- Неделя: номер, очки ---------- */
eq('неделя: 18 января 2027 — понедельник номер 0', [new RealDate(WEEK_FROM).getUTCDay(), W.weekNo(W.weekStart(0)), W.weekKey(0), W.weekKey(1)], [1, 0, '2027-01-18', '2027-01-25'])
eq('неделя: счёт строками и номерами сходится', ['2027-01-17', '2027-01-18', '2027-01-24', '2027-01-25', '2028-02-29'].every((k) => W.weekIndex(W.mondayOf(k)) === W.weekNo(RealDate.parse(k) / DAY)), true)
eq('очки: пусто 0, запись 6, пять и сто — 10, неделя — не больше 70', [W.dayPoints(0), W.dayPoints(1), W.dayPoints(5), W.dayPoints(100), W.weekPoints(Array(7).fill(99))], [0, 6, 10, 10, W.WEEK_POINTS_MAX])

/* ---------- Карточка из блоба ---------- */
{
  const txs = [
    op(d(0)), op(d(0)), op(d(1), 'bot_'), // пн 2, вт 1 (бот считается)
    op(d(1), 'imp_'), op(d(2), '', { adjust: true }), // импорт и сверка — нет
    op(d(-1)), // воскресенье до начала
    ...Array.from({ length: 9 }, () => op(d(2))), // ср — больше пяти
  ]
  const card = buildUserCard(snap(txs), { tz: 180, now: clock })
  eq('карточка: дни недели, пять — потолок дня', [card.wk, card.wc], [0, '2150000'])
  eq('карточка: импорт с 18 января — без опыта, последняя запись бота', [card.ix, card.bt, card.ops], [1, d(1), 15])
  eq('карточка: weekCounts приложения даёт те же очки', W.weekPoints(W.weekCounts(txs, 0, (ms) => writeLocalDay(ms, 180), clock)), W.weekPoints([...card.wc].map(Number)))
  const old = buildUserCard(snap([op(d(-30), 'imp_'), op(d(-9))]), { tz: 180, now: clock })
  eq('карточка: прежний импорт опыт сохраняет, на неделе не записывал — полей нет', ['ix' in old, 'wk' in old, 'bt' in old], [false, false, false])
  const before = buildUserCard(snap([op(d(-2)), op(d(-3), 'bot_')]), { tz: 180, now: d(-1) })
  eq('карточка: до 18 января новых полей нет', ['ix' in before, 'wk' in before, 'bt' in before], [false, false, false])
  // 23:30 воскресенья в Нью-Йорке — уже понедельник в Москве.
  const edge = snap([op(RealDate.UTC(2027, 0, 25, 4, 30))])
  const at = RealDate.UTC(2027, 0, 25, 4, 40)
  eq('карточка: неделя — по поясу человека', [buildUserCard(edge, { tz: -300, now: at }), buildUserCard(edge, { tz: 180, now: at })].map((c) => [c.wk, c.wc]), [[0, '0000001'], [1, '1000000']])
  const junk = JSON.stringify({ state: { transactions: [null, 1, 'x', {}, { id: 5 }, { id: 'imp_' }, op(d(0))] }, version: 24 })
  eq('карточка: мусор в операциях не роняет', buildUserCard(junk, { tz: 180, now: clock }).wc, '1000000')
}

/* ---------- Размер метаданных: самая длинная карточка ---------- */
{
  const DAYS = 3650
  const day0 = clock - DAYS * DAY
  const txs = []
  for (let i = 0; i < DAYS; i++) txs.push(op(day0 + i * DAY + H, i % 2 ? 'bot_' : '', { currency: ['RUB', 'USD', 'EUR', 'AMD', 'KZT', 'GEL', 'TRY', 'AED', 'THB', 'CNY', 'UAH', 'BYN'][i % 12] }))
  for (let i = 0; i < 40; i++) txs.push(op(d(i % 3), i % 2 ? 'bot_' : ''))
  for (let i = 0; i < 12_000; i++) txs.push(op(d(0), 'imp_'))
  const card = buildUserCard(
    snap(txs, {
      lang: 'ru', themeMode: 'system', monthlyBudget: 5, demoMode: true, remindersEnabled: false, streak: { best: 3650 },
      budgets: Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['c' + i, 5])),
      goals: Array(99).fill({}), investments: Array(99).fill({}), customCategories: Array(99).fill({}),
      debts: Array.from({ length: 9 }, (_, i) => ({ due: `2027-02-0${i + 1}` })),
      events: Object.fromEntries(Object.keys(EVENT_CODE).map((k) => [k, 99_999])),
    }),
    { tz: 180, now: clock },
  )
  const meta = { updatedAt: clock, firstSeen: day0, c: card, vm: 'f'.repeat(16), vd: 20_000, seen: clock, tz: -720 }
  const size = metaBytes(meta)
  check('метаданные: худшая настоящая карточка влезает целиком', size <= META_BUDGET && fitMeta(meta) === meta && card.wk === 0 && card.bt && card.ix === 12_000, { size, card })
  // Не влезла (чужие строки в полях) — счёт операций и ix остаются, лимит держится в байтах.
  const fat = { ...meta, c: { ...card, cur: '₿'.repeat(200), lang: 'я'.repeat(200) } }
  const cut = fitMeta(fat)
  check('метаданные: распухшая карточка ужата в байтах, импорт не забыт', metaBytes(cut) <= META_BUDGET && cut.c.ops === card.ops && cut.c.ix === card.ix, { was: metaBytes(fat), now: metaBytes(cut) })
  process.stdout.write(`  худшая карточка — ${size} байт из ${META_BUDGET}\n`)

  // Карточка рейтинга: длинное имя и косметика из трёхбайтных знаков.
  const kv = new KV()
  await sync(kv, 5, [op(d(0))])
  await post(kv, '/profile', 5, { xp: 100, title: '漢'.repeat(99), frame: '漢'.repeat(99), accent: '漢'.repeat(99) })
  check('метаданные: карточка рейтинга в лимите и записана', kv.meta('lb:5')?.wp === 6 && metaBytes(kv.meta('lb:5')) <= 950, kv.meta('lb:5'))
}

/* ---------- Потолок опыта ---------- */
{
  const base = { xpOps: 100, refs: 0, streakBest: 0 }
  const c0 = xpCeiling({ ...base, weeks: 0 })
  eq('потолок: неделя даёт 130, без недель — прежний', [xpCeiling({ ...base, weeks: 1 }) - c0, xpCeiling({ ...base, weeks: -3 }) - c0], [XP_WEEK, 0])
  eq('потолок: недельный опыт — не больше 20 на запись', xpCeiling({ ...base, xpOps: 3, weeks: 50 }) - xpCeiling({ ...base, xpOps: 3, weeks: 0 }), 60)

  // Год записей с пропуском раз в месяц: рекорд серии 30, а рубежи 7/14/30 берутся
  // заново — 11 кругов по 220 XP и 24 дня последнего. Потолок не должен это резать.
  {
    const year = Array.from({ length: 365 }, (_, i) => i).filter((i) => i % 31 !== 30)
    const streakXp = 11 * 220 + 24 * 2 + 60
    for (const [name, prefix] of [['приложение', ''], ['только бот', 'bot_']]) {
      const kv = new KV()
      await sync(kv, 6, year.map((i) => op(clock - (365 - i) * DAY, prefix)), 180, { streak: { best: 30 } })
      const honest = year.length * 12 + 1684 + 435 + streakXp
      await post(kv, '/profile', 6, { xp: honest })
      eq(`профиль: год с пропуском раз в месяц (${name}) — не режем`, kv.meta('lb:6').xp, honest)
    }
  }

  const cap = async (txs, tweak) => {
    const kv = new KV()
    await sync(kv, 7, txs)
    if (tweak) tweak(kv.meta('data:7'), kv)
    await post(kv, '/profile', 7, { xp: 150_000, ops: 9999 })
    return kv.meta('lb:7').xp
  }
  const own = Array.from({ length: 50 }, () => op(d(0)))
  const imp = Array.from({ length: 1000 }, () => op(d(1), 'imp_'))
  const oldImp = Array.from({ length: 1000 }, () => op(d(-40), 'imp_'))
  const plain = await cap(own)
  eq('профиль: импорт с 18 января потолок не поднимает', await cap([...own, ...imp]), plain)
  eq('профиль: прежний импорт поднимает, как раньше', (await cap([...own, ...oldImp])) - plain, 12_000)
  // Урезанная карточка и карточка с нулевым рекордом — по самому блобу, ответ тот же.
  eq('профиль: без карточки — по блобу, импорт тоже без опыта', await cap([...own, ...imp], (m) => delete m.c), plain)
  // Карточка воркера прежней версии: `ix` нет — считаем по всем операциям, честного не режем.
  eq('профиль: карточка старого вида потолок не занижает', (await cap([...own, ...imp], (m) => delete m.c.ix)) - plain, 12_000)

  // Достигнутое не опускается, уровень — по новым порогам.
  const kv = new KV()
  await sync(kv, 8, own)
  kv.m.set('lb:8', { value: '1', metadata: { id: 8, name: 'И', xp: 8890, level: 10, ops: 50, coins: 0, streakBest: 0, refs: 0, at: clock - DAY } })
  await post(kv, '/profile', 8, { xp: 10 })
  eq('профиль: опыт не падает, уровень 11 вместо прежнего 10', [kv.meta('lb:8').xp, kv.meta('lb:8').level], [8890, 11])
  const fresh = new KV()
  await post(fresh, '/profile', 9, { xp: 150_000, ops: 9999 })
  eq('профиль: без облака недели опыта не добавляют', fresh.meta('lb:9').xp, xpCeiling({ xpOps: 50, refs: 0, streakBest: 0, weeks: 0 }))
}

/* ---------- Очередь бота и перенос недели ---------- */
{
  const dayOf = (ms) => writeLocalDay(ms, 180)
  const card = { wk: 0, wc: '1000000', bt: d(0) }
  const queue = [{ at: d(0) }, { at: d(2) }, { at: d(2) + 1 }, { at: d(2), imp: 1 }, {}]
  eq('очередь: новое прибавилось, уже слитое (≤ bt), файл и запись без момента — нет', weekSlice(card, queue, undefined, dayOf, clock), { wk: 0, wp: 6 + 7 })
  eq('очередь: один день приложения и бота — одни сутки', weekSlice({ wk: 0, wc: '0020000' }, [{ at: d(2) }], undefined, dayOf, clock).wp, 8)
  eq('очки недели не убывают', weekSlice(card, [], { wk: 0, wp: 20 }, dayOf, clock), { wk: 0, wp: 20 })
  const next = d(8)
  eq('новая неделя: прошлая уходит в wq', weekSlice({ wk: 1, wc: '1000000' }, [], { wk: 0, wp: 33 }, dayOf, next), { wk: 1, wp: 6, wq: 33 })
  eq('новая неделя: та же ещё раз — wq на месте', weekSlice({ wk: 1, wc: '1100000' }, [], { wk: 1, wp: 6, wq: 33 }, dayOf, next), { wk: 1, wp: 12, wq: 33 })
  eq('на новой неделе не записывал — прошлая как была', weekSlice({ wk: 0, wc: '1000000' }, [], { wk: 0, wp: 6 }, dayOf, next), { wk: 0, wp: 6 })
  eq('пропустил неделю — чужой wq не тянется', weekSlice({ wk: 3, wc: '1000000' }, [], { wk: 1, wp: 9 }, dayOf, d(22)), { wk: 3, wp: 6 })
  eq('облако отстало — номер недели назад не идёт', weekSlice({ wk: 0, wc: '5500000' }, [], { wk: 1, wp: 6 }, dayOf, next), { wk: 1, wp: 6 })
  eq('до 18 января — ничего', weekSlice(undefined, [{ at: d(-1) }], undefined, dayOf, d(-1)), {})

  // Сквозь /profile: запись боту ждёт в очереди, слилась — счёт тот же.
  const kv = new KV()
  const first = op(d(0), 'bot_')
  await sync(kv, 11, [first])
  kv.m.set('inbox:11', { value: JSON.stringify({ items: [{ id: 'a-0', type: 'expense', amount: 1, categoryId: 'food', date: '2027-01-20', at: d(2) }] }), metadata: { n: 2 } })
  await post(kv, '/profile', 11, { xp: 24 })
  eq('профиль: очередь бота в очках', kv.meta('lb:11').wp, 12)
  await sync(kv, 11, [first, op(d(2), 'bot_')])
  await post(kv, '/profile', 11, { xp: 36 })
  eq('профиль: слито, а очередь ещё не очищена — второй раз не считаем', kv.meta('lb:11').wp, 12)
}

/* ---------- Доски ---------- */
const entry = (id, xp, extra = {}) => ({ id, name: 'И' + id, username: 'secret' + id, xp, level: 1, ops: 1, coins: 0, streakBest: 0, refs: 0, at: 5, firstSeen: 1, src: 'ads', vm: 'f', vd: 9, ...extra })
const put = (kv, e) => kv.m.set('lb:' + e.id, { value: '1', metadata: e })
{
  const kv = new KV()
  for (const [id, xp, wk, wp, wq] of [[1, 900, 0, 70], [2, 500, 0, 70], [3, 500, 0, 12], [4, 100, 1, 6, 40], [5, 8890]]) {
    put(kv, entry(id, xp, wk === undefined ? { refs: 3 } : { wk, wp, ...(wq ? { wq } : {}) }))
  }
  await rebuild(kv)
  const r = await post(kv, '/leaderboard', 3, { tz: 180 })
  eq('опыт: равные — на общем месте, следующий — через одно', r.xp.top.map((e) => [e.id, e.rank]), [[5, 1], [1, 2], [2, 3], [3, 3], [4, 5]])
  eq('опыт: своё место общее, на нём двое', [r.xp.me.rank, r.xp.me.same, 'near' in r.xp], [3, 2, false])
  eq('уровень — по опыту, даже если карточка старая', r.xp.top[0].level, 11)
  eq('неделя: общее первое место; кто уже в следующей — с очками этой', r.week.top.map((e) => [e.id, e.wp, e.rank]), [[1, 70, 1], [2, 70, 1], [4, 40, 3], [3, 12, 4]])
  eq('неделя: с какого числа и сколько записывали', [r.week.from, r.week.total, r.week.me.rank], ['2027-01-18', 4, 4])
  eq('неделя: не записывал — своей строки нет', (await post(kv, '/leaderboard', 5, { tz: 180 })).week.me, null)
  const keys = [...new Set(['xp', 'refs', 'week'].flatMap((b) => [...r[b].top, r[b].me]).flatMap((e) => Object.keys(e)))].sort()
  eq('чужим — только игра: без username, at, дней визитов и метки', keys, ['coins', 'id', 'level', 'name', 'ops', 'rank', 'refs', 'same', 'streakBest', 'wp', 'xp'])
  check('очки недели — только на доске недели', !('wp' in r.xp.top[1]) && !('wk' in r.week.top[0]) && !('wq' in r.week.top[2]))
  // Старое приложение: без tz, читает total/xp/refs, top/me.
  const old = await post(kv, '/leaderboard', 3)
  check('старое приложение: прежние поля на месте', old.ok && old.total === 5 && old.xp.top.length === 5 && old.refs.me.id === 3 && old.xp.me.xp === 500, old.xp.me)
  const get = await worker.fetch(new Request('https://w/leaderboard?initData=' + encodeURIComponent(initData(3))), envOf(kv))
  eq('старое приложение: запрос GET', (await get.json()).xp.me.id, 3)
  eq('без подписи — отказ', (await worker.fetch(new Request('https://w/leaderboard', { method: 'POST', body: 'null' }), envOf(kv))).status, 401)

  // Чья неделя: понедельник 25-го наступил во Владивостоке (+10), в Москве — ещё воскресенье.
  clock = RealDate.UTC(2027, 0, 24, 15)
  const vl = await post(kv, '/leaderboard', 3, { tz: 600 })
  const msk = await post(kv, '/leaderboard', 3, { tz: 180 })
  eq('неделя смотрящего: Владивосток видит новую, Москва — старую', [vl.week.from, vl.week.top.map((e) => [e.id, e.wp]), msk.week.from, msk.week.top.length], ['2027-01-25', [[4, 6]], '2027-01-18', 4])
  clock = d(-1)
  check('до 18 января доски недели нет', !('week' in (await post(kv, '/leaderboard', 3, { tz: 180 }))))
  eq('мусорный пояс — как МСК', 'week' in (await post(kv, '/leaderboard', 3, { tz: 'x' })), false)
  clock = d(2)
}

/* ---------- Соседи и топ недели у новичка ---------- */
{
  const kv = new KV()
  for (let i = 1; i <= 620; i++) put(kv, entry(i, 10_000 - i, i > 610 ? { wk: 0, wp: 10 + (i % 7) } : {}))
  await rebuild(kv)
  const shared = JSON.parse(kv.m.get('leaderboard').value)
  check('сборка: топ-500 по опыту и все, кто записывал на неделе', Object.keys(shared).length === 510 && shared['620'], Object.keys(shared).length)
  const r = await post(kv, '/leaderboard', 150, { tz: 180 })
  eq('соседи: по двое с каждой стороны', r.xp.near.map((e) => [e.id, e.rank]), [148, 149, 150, 151, 152].map((n) => [n, n]))
  eq('топ — сто строк, всего участников — все', [r.xp.top.length, r.total], [100, 620])
  eq('соседи: сто первый', (await post(kv, '/leaderboard', 101, { tz: 180 })).xp.near.map((e) => e.id), [99, 100, 101, 102, 103])
  eq('сотый — в топе, соседи не нужны', 'near' in (await post(kv, '/leaderboard', 100, { tz: 180 })).xp, false)
  kv.ops = 0
  await post(kv, '/leaderboard', 150, { tz: 180 })
  eq('KV: рейтинг — два чтения (было три)', kv.ops, 2)
}

/* ---------- Операции KV у профиля ---------- */
{
  const kv = new KV()
  await sync(kv, 21, [op(d(0))])
  await post(kv, '/profile', 21, { xp: 12 })
  kv.ops = 0
  await post(kv, '/profile', 21, { xp: 12 })
  eq('KV: профиль без изменений — три чтения, как раньше', kv.ops, 3)
  await sync(kv, 21, [op(d(0)), op(d(1), 'bot_')])
  await post(kv, '/profile', 21, { xp: 24 })
  kv.ops = 0
  await post(kv, '/profile', 21, { xp: 24 })
  eq('KV: пишет боту — ещё одно чтение, очередь', kv.ops, 4)
}

if (failed) {
  console.error(`test-leaderboard: ${failed} из ${failed + passed} проверок не прошли`)
  process.exit(1)
}
process.stdout.write(`test-leaderboard: ${passed} проверок — уровни, потолок с неделей и импортом, доска недели, места, соседи, метаданные, KV\n`)
