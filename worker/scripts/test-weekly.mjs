/**
 * Недельный отчёт бота — на поддельном KV и поддельном Telegram.
 * Проверяется: кому и когда (воскресенье, свой час, активен за неделю, ≥ 2 дней
 * с записями), текст (сумма, сравнение только при полной прошлой неделе,
 * категории, бюджет), отказ кнопкой, выключенные напоминания, и что в тот же
 * час напоминание не дублирует отчёт.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-weekly.mjs`
 */
import { REM_LOCAL_START, REM_SLOTS, runDailyReminders, slotForId } from '../src/reminders.ts'
import { isLocalSunday, runWeeklyDigest, setWeeklyChoice, weeklyText, WEEKLY_OFF_BUTTON } from '../src/weekly.ts'
import { handleTgUpdate } from '../src/bot.ts'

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
  check('«Присылать снова» снимает отказ', (await kv.get(`weekly:${good}`)) === null)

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

console.log(failed ? `test-weekly: упало ${failed}` : `test-weekly: ${passed} проверок — кому, когда, текст, отказ, без дубля с напоминанием`)
process.exit(failed ? 1 : 0)
