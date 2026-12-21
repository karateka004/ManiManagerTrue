/**
 * Недельный отчёт бота — на поддельном KV и поддельном Telegram.
 * Проверяется: кому и когда (воскресенье, свой час, активен за неделю, ≥ 2 дней
 * с записями), текст (сумма, сравнение только при полной прошлой неделе,
 * категории, бюджет), отказ кнопкой, выключенные напоминания, и что в тот же
 * час напоминание не дублирует отчёт. 2.16: итог недели отдельно от напоминаний —
 * `weekly:<id>` = '1' шлёт и при выключенных напоминаниях, но не при 'b'/'n';
 * без ключа — как раньше; `/reminders` пишет и читает `weekly`, а запрос
 * приложения 2.15 (только `enabled`) отвечает ровно как раньше.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-weekly.mjs`
 */
import { createHmac } from 'node:crypto'
import { REM_LOCAL_START, REM_SLOTS, runDailyReminders, slotForId } from '../src/reminders.ts'
import { isLocalSunday, readWeeklyChoice, runWeeklyDigest, setWeeklyChoice, weeklyAllowed, weeklyText, WEEKLY_OFF_BUTTON } from '../src/weekly.ts'
import { handleTgUpdate } from '../src/bot.ts'
import worker from '../src/index.ts'

let failed = 0
let passed = 0
function check(name, ok, detail) {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}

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
  return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 })
}
const sent = () => calls.filter((c) => c.method === 'sendMessage')

const DAY = 86_400_000
// Воскресенье 11 октября 2026; неделя — с понедельника 5 октября.
const SLOT = 1
const sunday = Date.UTC(2026, 9, 11, REM_LOCAL_START + SLOT - 3, 0, 0) // МСК
const iso = (d, h = 12) => new Date(Date.UTC(2026, 9, d, h - 3, 0, 0)).toISOString()
function ids(count) {
  const out = []
  for (let n = 5000; out.length < count; n++) if (slotForId(String(n), REM_SLOTS) === SLOT) out.push(String(n))
  return out
}
const env = (kv) => ({ BOT_TOKEN: 'x', OWNER_CHAT_ID: '1', REMINDERS_MODE: 'all', REFERRALS: kv })
const tx = (d, amount, categoryId = 'food', type = 'expense') => ({ id: 'x' + d + amount, type, amount, categoryId, date: iso(d) })
async function putUser(kv, id, transactions, { tz = 180, updatedAt = sunday - DAY, state = {}, rm } = {}) {
  const blob = JSON.stringify({ state: { currency: 'RUB', lang: 'ru', transactions, ...state }, version: 20 })
  await kv.put(`data:${id}`, JSON.stringify({ blob }), { metadata: { updatedAt, tz, c: { cur: 'RUB', ...(rm !== undefined ? { rm } : {}) } } })
}

check('воскресенье по местным суткам', isLocalSunday(sunday, 180) && !isLocalSunday(sunday - DAY, 180))
check('западнее: воскресный вечер, хотя по МСК уже понедельник', isLocalSunday(Date.UTC(2026, 9, 12, 0, 0, 0), -300))

{
  const kv = new FakeKV()
  const [good, oneDay, off, weeklyOff, stale, rmOff, withBudget, newcomer] = ids(8)
  const week = [tx(5, 1000), tx(6, 500, 'cafe'), tx(8, 2500, 'transport'), tx(9, 300)]
  const lastWeek = [{ ...tx(1, 5000), date: new Date(Date.UTC(2026, 8, 30, 9)).toISOString() }, { ...tx(1, 1, 'food'), date: new Date(Date.UTC(2026, 8, 20, 9)).toISOString() }]
  await putUser(kv, good, [...week, ...lastWeek])
  await putUser(kv, oneDay, [tx(7, 900)])
  await putUser(kv, off, week); await kv.put(`remind:${off}`, '0', { metadata: { v: '0' } })
  await putUser(kv, weeklyOff, week); await setWeeklyChoice(env(kv), weeklyOff, false)
  await putUser(kv, stale, week, { updatedAt: sunday - 9 * DAY })
  await putUser(kv, rmOff, week, { rm: 0 })
  await putUser(kv, withBudget, week, { state: { monthlyBudget: 30000, budgets: { transport: 2000 } } })
  await putUser(kv, newcomer, week)

  calls = []
  const got = await runWeeklyDigest(env(kv), sunday)
  const to = new Set(sent().map((c) => String(c.body.chat_id)))
  check('получили: активные с ≥ 2 днями записей', to.has(good) && to.has(withBudget) && to.has(newcomer), [...to])
  check('один день записей — не шлём', !to.has(oneDay))
  check('напоминания выключены — не шлём', !to.has(off) && !to.has(rmOff))
  check('отказался от отчётов — не шлём', !to.has(weeklyOff))
  check('не заходил больше недели — не шлём', !to.has(stale))
  check('вернули тех, кому ушло', got.size === to.size && got.has(good))

  const msg = (id) => sent().find((c) => String(c.body.chat_id) === id)?.body
  const g = msg(good)
  check('текст: сумма недели', /Итоги недели/.test(g.text) && /4[\s ]?300/.test(g.text), g.text)
  check('текст: сравнение с прошлой неделей (5000 → 4300, −14%)', /на 14% меньше/.test(g.text), g.text)
  check('текст: главные категории по убыванию', g.text.indexOf('Транспорт') < g.text.indexOf('Еда') && /Кафе/.test(g.text), g.text)
  check('текст: дней с записями', /Дней с записями: 4 из 7/.test(g.text), g.text)
  check('новичку без прошлой недели — без сравнения', !/прошлой неделе/.test(msg(newcomer).text), msg(newcomer).text)
  check('бюджет и лимит', /Бюджет месяца: осталось/.test(msg(withBudget).text) && /Сверх лимита: Транспорт/.test(msg(withBudget).text), msg(withBudget).text)
  check('кнопки: приложение и отказ', g.reply_markup.inline_keyboard[0][0].web_app && g.reply_markup.inline_keyboard[1][0].text === WEEKLY_OFF_BUTTON)

  // Тот же час: напоминание тем же людям не идёт.
  calls = []
  await runDailyReminders(env(kv), sunday, got)
  check('после отчёта напоминания в тот же час нет', !sent().some((c) => got.has(String(c.body.chat_id))), sent().map((c) => c.body.chat_id))

  // Не воскресенье и не свой час — тишина.
  calls = []
  await runWeeklyDigest(env(kv), sunday - DAY)
  await runWeeklyDigest(env(kv), sunday + 3_600_000)
  check('суббота и чужой час — никому', sent().length === 0, sent().length)

  // Кнопка отказа.
  calls = []
  await handleTgUpdate({ callback_query: { id: 'q', from: { id: Number(good) }, data: 'w:0', message: { message_id: 5, chat: { id: Number(good) } } } }, env(kv))
  check('кнопка «Не присылать» записала отказ', (await kv.get(`weekly:${good}`)) === '0')
  calls = []
  await runWeeklyDigest(env(kv), sunday)
  check('после отказа отчёт не приходит', !sent().some((c) => String(c.body.chat_id) === good))
  await handleTgUpdate({ callback_query: { id: 'q', from: { id: Number(good) }, data: 'w:1', message: { message_id: 5, chat: { id: Number(good) } } } }, env(kv))
  check('«Присылать снова» — явное согласие (тот же ключ, что у тумблера в приложении)', (await kv.get(`weekly:${good}`)) === '1' && kv.m.get(`weekly:${good}`).metadata?.v === '1')
  // Выключил напоминания уже после «Присылать снова» — итог всё равно идёт.
  await kv.put(`remind:${good}`, '0', { metadata: { v: '0' } })
  calls = []
  await runWeeklyDigest(env(kv), sunday)
  check('после «Присылать снова» итог идёт и при выключенных напоминаниях', sent().some((c) => String(c.body.chat_id) === good))
  await kv.delete(`remind:${good}`)

  // Режим «только владельцу» и «выключено».
  calls = []
  await runWeeklyDigest({ ...env(kv), REMINDERS_MODE: 'off' }, sunday)
  await runWeeklyDigest({ ...env(kv), REMINDERS_MODE: 'owner' }, sunday)
  check('off и owner — людям ничего', sent().length === 0)
  calls = []
  await runWeeklyDigest({ ...env(kv), BOT_EXTRAS: 'owner' }, sunday)
  await runWeeklyDigest({ ...env(kv), BOT_EXTRAS: 'off' }, sunday)
  check('BOT_EXTRAS owner/off — людям ничего', sent().length === 0)
}

// 2.16: итог недели отдельно от напоминаний — чистое правило.
{
  const cases = [
    // remind, rm, weekly → шлём?
    [null, undefined, null, true, 'нет выбора нигде — как напоминания (включены по умолчанию)'],
    ['1', 0, null, true, 'нет выбора: «1» на сервере важнее тумблера в карточке'],
    ['0', undefined, null, false, 'нет выбора, напоминания выключены — как раньше, не шлём'],
    [null, 0, null, false, 'нет выбора, тумблер в карточке выключен — как раньше, не шлём'],
    ['0', undefined, '1', true, 'напоминания выключены + итог «1» — шлём'],
    [null, 0, '1', true, 'тумблер в карточке выключен + итог «1» — шлём'],
    ['1', undefined, '0', false, 'напоминания включены + итог «0» — не шлём'],
    ['b', undefined, '1', false, 'итог «1», но бот заблокирован — не шлём'],
    ['n', undefined, '1', false, 'итог «1», но Start не нажимал — не шлём'],
    ['b', undefined, null, false, 'бот заблокирован, выбора нет — не шлём'],
  ]
  for (const [remind, rm, weekly, want, name] of cases) check('правило: ' + name, weeklyAllowed(remind, rm, weekly) === want)
}

// 2.16: рассылка — напоминания выключены, а итог недели просил сам.
{
  const kv = new FakeKV()
  const [offYes, rmYes, blockedYes, noAccessYes, onNo, offNone] = ids(6)
  const week = [tx(5, 1000), tx(6, 500, 'cafe'), tx(8, 2500, 'transport')]
  for (const id of [offYes, rmYes, blockedYes, noAccessYes, onNo, offNone]) await putUser(kv, id, week, id === rmYes ? { rm: 0 } : {})
  const remind = (id, v) => kv.put(`remind:${id}`, v, { metadata: { v } })
  await remind(offYes, '0'); await setWeeklyChoice(env(kv), offYes, true)
  await setWeeklyChoice(env(kv), rmYes, true)
  await remind(blockedYes, 'b'); await setWeeklyChoice(env(kv), blockedYes, true)
  await remind(noAccessYes, 'n'); await setWeeklyChoice(env(kv), noAccessYes, true)
  await remind(onNo, '1'); await setWeeklyChoice(env(kv), onNo, false)
  await remind(offNone, '0')
  calls = []
  const got = await runWeeklyDigest(env(kv), sunday)
  const to = new Set(sent().map((c) => String(c.body.chat_id)))
  check('напоминания выключены («0») + итог «1» — отчёт ушёл', to.has(offYes) && got.has(offYes), [...to])
  check('тумблер в карточке выключен + итог «1» — отчёт ушёл', to.has(rmYes))
  check('итог «1» + бот заблокирован — не шлём', !to.has(blockedYes))
  check('итог «1» + Start не нажимал — не шлём', !to.has(noAccessYes))
  check('итог «0» при включённых напоминаниях — не шлём', !to.has(onNo))
  check('без ключа итога и с выключенными напоминаниями — как раньше, не шлём', !to.has(offNone))
  check('явный выбор читается', (await readWeeklyChoice(env(kv), offYes)) === true && (await readWeeklyChoice(env(kv), onNo)) === false && (await readWeeklyChoice(env(kv), offNone)) === null)
  // Кому ушёл итог, тому в этот час напоминание не идёт — и здесь напоминаний нет вовсе.
  calls = []
  await runDailyReminders(env(kv), sunday, got)
  check('вечернее напоминание выключившим не уходит', !sent().some((c) => [offYes, rmYes].includes(String(c.body.chat_id))), sent().map((c) => c.body.chat_id))
}

// 2.16: бот заблокировали — у того, кто сам выключил напоминания («0»), выбор не затираем:
// 'b' + blocked: превратились бы после возвращения (forgetBlock) в «напоминания снова идут».
{
  const kv = new FakeKV()
  const [offYes, onYes] = ids(2)
  const week = [tx(5, 1000), tx(6, 500, 'cafe'), tx(8, 2500, 'transport')]
  for (const id of [offYes, onYes]) await putUser(kv, id, week)
  await kv.put(`remind:${offYes}`, '0', { metadata: { v: '0' } }); await setWeeklyChoice(env(kv), offYes, true)
  await kv.put(`remind:${onYes}`, '1', { metadata: { v: '1' } }); await setWeeklyChoice(env(kv), onYes, true)
  const ok = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop()
    const body = init?.body ? JSON.parse(init.body) : {}
    calls.push({ method, body })
    if (method === 'sendMessage') return new Response(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }), { status: 403 })
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 })
  }
  calls = []
  const got = await runWeeklyDigest(env(kv), sunday)
  globalThis.fetch = ok
  check('403 на итоге: попытка была, в «ушло» не попал', sent().length === 2 && !got.has(offYes) && !got.has(onYes), sent().length)
  check('403 на итоге: свой «0» у напоминаний остался, blocked: не ставим', (await kv.get(`remind:${offYes}`)) === '0' && (await kv.get(`blocked:${offYes}`)) === null)
  check('403 на итоге: у включённых напоминаний — «заблокировал», как раньше', (await kv.get(`remind:${onYes}`)) === 'b' && (await kv.get(`blocked:${onYes}`)) === '1')
}

// 2.16: свой час напоминаний — итог недели приходит в него, а не в слот окна.
{
  const { setReminderHour } = await import('../src/reminders.ts')
  const kv = new FakeKV()
  const [picked, plain] = ids(2)
  const week = [tx(5, 1000), tx(6, 500, 'cafe'), tx(8, 2500, 'transport')]
  for (const id of [picked, plain]) await putUser(kv, id, week)
  await setReminderHour(env(kv), picked, 10)
  calls = []
  let got = await runWeeklyDigest(env(kv), sunday)
  check('свой час: в слот окна итог не идёт, без выбора — идёт', !got.has(picked) && got.has(plain), [...got])
  calls = []
  got = await runWeeklyDigest(env(kv), Date.UTC(2026, 9, 11, 10 - 3, 0, 0))
  check('свой час 10:00 — итог в 10:00', got.has(picked) && !got.has(plain), [...got])
}

// 2.16: /reminders и /reminders/get — поле weekly.
{
  const kv = new FakeKV()
  const e = { ...env(kv), ALLOWED_ORIGINS: '*' }
  const ctx = { waitUntil() {}, passThroughOnException() {} }
  const initData = (userId) => {
    const params = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: userId, first_name: 'Т' }) }
    const line = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('\n')
    const secret = createHmac('sha256', 'WebAppData').update(e.BOT_TOKEN).digest()
    return new URLSearchParams({ ...params, hash: createHmac('sha256', secret).update(line).digest('hex') }).toString()
  }
  const call = async (path, id, body) => (await worker.fetch(new Request('https://w' + path, { method: 'POST', body: JSON.stringify({ initData: initData(id), ...body }) }), e, ctx)).json()

  // Приложение 2.15: только enabled — ответ и ключи ровно как раньше.
  let r = await call('/reminders', 801, { enabled: false })
  check('2.15: { enabled } — ответ как раньше, без weekly', JSON.stringify(r) === '{"ok":true,"enabled":false}', r)
  check('2.15: ключ итога не тронут', (await kv.get('weekly:801')) === null && (await kv.get('remind:801')) === '0')
  r = await call('/reminders/get', 801, {})
  check('чтение: выбора итога нет — weekly null', r.ok && r.enabled === false && r.weekly === null, r)

  // Новое приложение: итог отдельно.
  r = await call('/reminders', 801, { weekly: true })
  check('{ weekly: true } — «1», напоминания не тронуты', r.ok && r.weekly === true && !('enabled' in r) && (await kv.get('weekly:801')) === '1' && (await kv.get('remind:801')) === '0', r)
  r = await call('/reminders/get', 801, {})
  check('чтение: weekly true, напоминания по-прежнему выключены', r.enabled === false && r.weekly === true, r)
  r = await call('/reminders', 801, { weekly: false })
  check('{ weekly: false } — «0»', r.weekly === false && (await kv.get('weekly:801')) === '0', r)
  r = await call('/reminders/get', 801, { weekly: true })
  check('/reminders/get ничего не пишет', r.weekly === false && (await kv.get('weekly:801')) === '0', r)
  r = await call('/reminders', 801, { weekly: 'да' })
  check('мусор в weekly — не запись, а чтение', r.weekly === false && 'enabled' in r && (await kv.get('weekly:801')) === '0', r)

  // Итог обучения «Только итог недели»: одним запросом.
  r = await call('/reminders', 802, { enabled: false, weekly: true })
  check('{ enabled: false, weekly: true } — напоминания «0», итог «1»', r.ok && r.enabled === false && r.weekly === true && (await kv.get('remind:802')) === '0' && (await kv.get('weekly:802')) === '1', r)

  // Разрешил боту писать и просит итог — прошлый отказ Telegram ('n'/'b') снят.
  await kv.put('remind:803', 'n', { metadata: { v: 'n' } })
  await kv.put('remind:804', 'b', { metadata: { v: 'b' } }); await kv.put('blocked:804', '1')
  await kv.put('remind:805', '0', { metadata: { v: '0' } })
  await call('/reminders', 803, { weekly: true })
  await call('/reminders', 804, { weekly: true })
  await call('/reminders', 805, { weekly: true })
  check('просит итог — «не нажимал Start» снято', (await kv.get('remind:803')) === null && (await kv.get('weekly:803')) === '1')
  check('просит итог — «заблокировал» снято', (await kv.get('remind:804')) === null && (await kv.get('blocked:804')) === null)
  check('просит итог — свой «0» у напоминаний остаётся', (await kv.get('remind:805')) === '0' && (await kv.get('weekly:805')) === '1')
}

// Западный пояс: воскресенье 18:00 в UTC−5 = понедельник 02:00 МСК — неделя не «новая пустая».
{
  const kv = new FakeKV()
  let id
  const tz = -300
  for (let n = 7000; ; n++) if (slotForId(String(n), REM_SLOTS) === 0) { id = String(n); break }
  const now = Date.UTC(2026, 9, 11, REM_LOCAL_START + 5, 0, 0)
  await putUser(kv, id, [tx(6, 100), tx(8, 200), tx(10, 300)], { tz, updatedAt: now - DAY })
  calls = []
  await runWeeklyDigest(env(kv), now)
  check('UTC−5: отчёт за закончившуюся неделю', /600/.test(sent()[0]?.body.text ?? ''), sent()[0]?.body.text)
}

// Английский и чистая функция.
{
  const base = { lang: 'en', currency: 'USD', categories: [{ id: 'food', name: 'Еда', kind: 'expense' }], weekActiveDays: 3, spentThisWeek: 120, spentLastWeek: 100, firstDay: 0, weekByCategory: [{ id: 'food', sum: 120 }], monthlyBudget: 0, spentMonth: 0, daysLeft: 5, limits: [] }
  const t = weeklyText(base, 20737)
  check('en: заголовок, +20%, категория по-английски', /Your week/.test(t) && /20% more/.test(t) && /Groceries/.test(t), t)
  check('нет трат — null', weeklyText({ ...base, spentThisWeek: 0 }, 20737) === null)
}

console.log(failed ? `test-weekly: упало ${failed}` : `test-weekly: ${passed} проверок — кому, когда, текст, отказ, без дубля с напоминанием, итог отдельно от напоминаний`)
process.exit(failed ? 1 : 0)
