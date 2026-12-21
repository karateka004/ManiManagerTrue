/**
 * «Пора записать регулярный платёж» от бота — поддельные KV и Telegram.
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-recurring.mjs`
 */
import { REM_LOCAL_START, REM_SLOTS, slotForId } from '../src/reminders.ts'
import { duePayments, runRecurringPrompts } from '../src/recurringPrompt.ts'
import { handleTgUpdate } from '../src/bot.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV {
  constructor() { this.m = new Map() }
  async get(k) { const v = this.m.get(k); return v ? v.value : null }
  async getWithMetadata(k) { const v = this.m.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null } }
  async put(k, value, opts) { this.m.set(k, { value: String(value), metadata: opts?.metadata !== undefined ? JSON.parse(JSON.stringify(opts.metadata)) : null }) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { const names = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort(); return { keys: names.map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })), list_complete: true, cursor: '' } }
}
let calls = []
globalThis.fetch = async (url, init) => {
  calls.push({ method: String(url).split('/').pop(), body: init?.body ? JSON.parse(init.body) : {} })
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 })
}
const sent = () => calls.filter((c) => c.method === 'sendMessage')

const SLOT = 1
const now = Date.UTC(2026, 11, 8, REM_LOCAL_START + SLOT - 3, 0, 0) // 8 декабря, вечер МСК
const iso = (y, m, d, h = 12) => new Date(Date.UTC(y, m, d, h - 3)).toISOString()
const rent = [iso(2026, 8, 5), iso(2026, 9, 5), iso(2026, 10, 5)].map((date, i) => ({ id: 'r' + i, type: 'expense', amount: 38000, categoryId: 'home', note: 'Аренда', date }))
const phone = [iso(2026, 8, 7), iso(2026, 9, 7), iso(2026, 10, 7)].map((date, i) => ({ id: 'p' + i, type: 'expense', amount: 650, categoryId: 'phone', date }))
const noise = Array.from({ length: 20 }, (_, i) => ({ id: 'n' + i, type: 'expense', amount: 300 + i * 17, categoryId: 'food', date: iso(2026, 10, 1 + i) }))
const state = (transactions, extra = {}) => ({ currency: 'RUB', lang: 'ru', transactions, ...extra })
const env = (kv) => ({ BOT_TOKEN: 'x', OWNER_CHAT_ID: '1', REMINDERS_MODE: 'all', REFERRALS: kv })
function ids(n) { const out = []; for (let i = 9000; out.length < n; i++) if (slotForId(String(i), REM_SLOTS) === SLOT) out.push(String(i)); return out }
async function putUser(kv, id, st, { seen = now - 3_600_000, tz = 180 } = {}) {
  await kv.put(`data:${id}`, JSON.stringify({ blob: JSON.stringify({ state: st, version: 20 }) }), { metadata: { updatedAt: seen, tz, c: { cur: 'RUB', ops: st.transactions.length } } })
}

// Расчёт.
{
  const d = duePayments(state([...rent, ...phone, ...noise]), [], now, 180)
  check('срок подошёл: аренда (5-го) и связь (7-го)', d.items.length === 2 && d.items[0].amount === 38000 && d.items[0].title === 'Аренда' && d.items[1].title === 'Связь', d.items)
  const paid = duePayments(state([...rent, ...phone, ...noise, { id: 'x', type: 'expense', amount: 38000, categoryId: 'home', date: iso(2026, 11, 6) }]), [], now, 180)
  check('записали аренду — в списке только связь', paid.items.length === 1 && paid.items[0].categoryId === 'phone', paid.items)
  const viaBot = duePayments(state([...rent, ...noise]), [{ type: 'expense', amount: 38000, categoryId: 'home', date: iso(2026, 11, 7) }], now, 180)
  check('записали через бота (ещё в очереди) — не предлагаем', viaBot.items.length === 0, viaBot.items)
  const old = duePayments(state([...rent, ...noise]), [], now + 6 * 86_400_000, 180)
  check('срок прошёл давно — молчим', old.items.length === 0, old.items)
}

// Ручные регулярные (2.16): отмеченная трата — каждый месяц в тот же день.
{
  const created = Date.UTC(2026, 10, 7, 9)
  const gym = { id: 'g1', categoryId: 'health', amount: 2500, day: 7, title: 'Зал', createdAt: created }
  const once = [{ id: 'g0', type: 'expense', amount: 2500, categoryId: 'health', date: iso(2026, 10, 7) }]
  const d = duePayments(state([...once, ...noise], { recurringManual: [gym] }), [], now, 180)
  check('ручной: срок 7-го подошёл — предлагаем записать', d.items.length === 1 && d.items[0].title === 'Зал' && d.items[0].amount === 2500, d.items)
  check('ручной: в общем списке помечен и с id', d.all.some((r) => r.manual && r.manualId === 'g1' && r.id === 'm:g1'), d.all)
  const paid = duePayments(state([...once, { id: 'g2', type: 'expense', amount: 2600, categoryId: 'health', date: iso(2026, 11, 6) }, ...noise], { recurringManual: [gym] }), [], now, 180)
  check('ручной: записали (сумма ±25 %) — следующий в январе', paid.items.length === 0 && paid.all.find((r) => r.manual)?.nextDay > now, paid.all)
  const fresh = duePayments(state([...noise], { recurringManual: [{ ...gym, createdAt: Date.UTC(2026, 11, 8, 9) }] }), [], now, 180)
  check('ручной: отметили после срока — не просрочка, ждём январь', fresh.items.length === 0, fresh.all)
  const auto = duePayments(state([...rent, ...noise], { recurringManual: [{ ...gym, id: 'h1', categoryId: 'home', amount: 38000, day: 5, title: 'Квартира' }] }), [], now, 180)
  check('ручной поверх найденного — одна строка, не две', auto.all.filter((r) => r.categoryId === 'home').length === 1 && auto.items.length === 1 && auto.items[0].title === 'Квартира', auto.all)
  const bad = duePayments(state([...noise], { recurringManual: [{ id: 'z', categoryId: 'x', amount: -5, day: 40 }, 'мусор', null] }), [], now, 180)
  check('ручной: мусор в списке не роняет', bad.all.length === 0, bad.all)
}

{
  const kv = new FakeKV()
  const [both, off, stale, few, demo] = ids(5)
  await putUser(kv, both, state([...rent, ...phone, ...noise]))
  await putUser(kv, off, state([...rent, ...noise])); await kv.put(`remind:${off}`, '0', { metadata: { v: '0' } })
  await putUser(kv, stale, state([...rent, ...noise]), { seen: now - 12 * 86_400_000 })
  await putUser(kv, few, state(rent.slice(0, 3)))
  await putUser(kv, demo, state([...rent, ...noise], { demoMode: true }))

  calls = []
  const got = await runRecurringPrompts(env(kv), now)
  check('предложение ушло одному', sent().length === 1 && got.has(both) && String(sent()[0].body.chat_id) === both, sent().map((c) => c.body.chat_id))
  const m = sent()[0].body
  check('текст: оба платежа', /Пора записать регулярные платежи/.test(m.text) && /Аренда — 38[\s ]?000/.test(m.text) && /Связь — 650/.test(m.text), m.text)
  const kb = m.reply_markup.inline_keyboard
  check('кнопки: по одной на платёж и «Не сейчас»', kb.length === 3 && kb[0][0].callback_data === 'g:0' && /Записать: Аренда/.test(kb[0][0].text) && kb[2][0].callback_data === 'g:x', kb)

  calls = []
  await runRecurringPrompts(env(kv), now + 86_400_000)
  check('о том же сроке второй раз не пишем', sent().length === 0)
  check('в чужой час — никому', (await runRecurringPrompts(env(kv), now + 3_600_000)).size === 0)
  check('уже получившим (skip) не пишем', (await runRecurringPrompts(env(new FakeKV()), now, new Set([both]))).size === 0)

  // Нажали «Записать: Аренда». Кнопку обрабатывает бот по Date.now() — ставим часы
  // на дату фикстуры (с настоящими тест падал, как только она уходила в прошлое).
  const realNow = Date.now.bind(Date)
  const clock = (at) => { const shift = at - realNow(); Date.now = () => realNow() + shift }
  clock(now + 3_600_000)
  calls = []
  await handleTgUpdate({ callback_query: { id: 'q', from: { id: Number(both) }, data: 'g:0', message: { message_id: 9, chat: { id: Number(both) } } } }, env(kv))
  const inbox = JSON.parse((await kv.get(`inbox:${both}`)) ?? '{"items":[]}').items
  check('запись в очереди бота', inbox.length === 1 && inbox[0].amount === 38000 && inbox[0].categoryId === 'home' && inbox[0].note === 'Аренда' && inbox[0].type === 'expense', inbox)
  const edit = calls.find((c) => c.method === 'editMessageReplyMarkup')
  check('под сообщением осталась кнопка второго платежа', edit && edit.body.reply_markup.inline_keyboard.length === 2 && edit.body.reply_markup.inline_keyboard[0][0].callback_data === 'g:1', edit?.body.reply_markup)
  check('бот ответил обычным подтверждением записи', sent().length === 1 && /38[\s ]?000/.test(sent()[0].body.text), sent()[0]?.body.text)

  // Повторное нажатие той же кнопки — без дубля.
  calls = []
  await handleTgUpdate({ callback_query: { id: 'q2', from: { id: Number(both) }, data: 'g:0', message: { message_id: 9, chat: { id: Number(both) } } } }, env(kv))
  const again = JSON.parse(await kv.get(`inbox:${both}`)).items
  check('повторное нажатие не дублирует', again.length === 1 && /уже записан/.test(calls.find((c) => c.method === 'answerCallbackQuery')?.body.text ?? ''), again.length)

  // «Не сейчас» убирает кнопки.
  calls = []
  await handleTgUpdate({ callback_query: { id: 'q3', from: { id: Number(both) }, data: 'g:x', message: { message_id: 9, chat: { id: Number(both) } } } }, env(kv))
  check('«Не сейчас» — кнопок нет, записей не прибавилось', calls.find((c) => c.method === 'editMessageReplyMarkup')?.body.reply_markup.inline_keyboard.length === 0 && JSON.parse(await kv.get(`inbox:${both}`)).items.length === 1)

  // Нажали через шесть дней после срока (сообщение увидели поздно): платёж всё ещё
  // не записан — записываем, а не отвечаем «уже записан».
  {
    const late = new FakeKV()
    const [who] = ids(1)
    await putUser(late, who, state([...rent, ...noise]))
    await runRecurringPrompts(env(late), now)
    clock(now + 6 * 86_400_000)
    calls = []
    await handleTgUpdate({ callback_query: { id: 'q4', from: { id: Number(who) }, data: 'g:0', message: { message_id: 9, chat: { id: Number(who) } } } }, env(late))
    const box = JSON.parse((await late.get(`inbox:${who}`)) ?? '{"items":[]}').items
    check('кнопка через 6 дней после срока — платёж записан', box.length === 1 && box[0].amount === 38000, calls.find((c) => c.method === 'answerCallbackQuery')?.body)
    // Через два месяца платежа уже нет среди регулярных — честно говорим, что устарело.
    clock(now + 70 * 86_400_000)
    calls = []
    const gone = new FakeKV()
    await putUser(gone, who, state([...rent, ...noise]))
    await gone.put(`recur:${who}`, await late.get(`recur:${who}`))
    await handleTgUpdate({ callback_query: { id: 'q5', from: { id: Number(who) }, data: 'g:0', message: { message_id: 9, chat: { id: Number(who) } } } }, env(gone))
    check('кнопка через два месяца — «устарело», записи нет', /устарело/.test(calls.find((c) => c.method === 'answerCallbackQuery')?.body.text ?? '') && !(await gone.get(`inbox:${who}`)), calls.find((c) => c.method === 'answerCallbackQuery')?.body)
  }
  Date.now = realNow

  check('режим off — тишина', (await runRecurringPrompts({ ...env(kv), REMINDERS_MODE: 'off' }, now)).size === 0)
}

console.log(failed ? `test-recurring: упало ${failed}` : `test-recurring: ${passed} проверок — срок, один раз, кнопка записи, без дубля`)
process.exit(failed ? 1 : 0)
