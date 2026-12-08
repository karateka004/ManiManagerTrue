/**
 * Уведомления о лимитах категорий — поддельные KV и Telegram.
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-limits.mjs`
 */
import { checkLimitAlerts, limitStates, noteLimitLevels } from '../src/limitAlerts.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }

class FakeKV {
  constructor() { this.m = new Map(); this.puts = 0 }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null }
  async put(k, v) { this.puts++; this.m.set(k, String(v)) }
  async delete(k) { this.m.delete(k) }
}
let calls = []
let status = 200
globalThis.fetch = async (url, init) => {
  calls.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) })
  return new Response(JSON.stringify(status === 200 ? { ok: true, result: {} } : { ok: false, description: 'Forbidden: bot was blocked by the user' }), { status })
}
const now = Date.UTC(2026, 11, 8, 12)
const iso = (d, m = 11) => new Date(Date.UTC(2026, m, d, 9)).toISOString()
const tx = (amount, categoryId = 'cafe', d = 5, extra = {}) => ({ id: 'i' + Math.random(), type: 'expense', amount, categoryId, date: iso(d), ...extra })
const blob = (transactions, extra = {}) => JSON.stringify({ state: { currency: 'RUB', lang: 'ru', budgets: { cafe: 5000, food: 10000 }, transactions, ...extra }, version: 20 })
const env = (kv) => ({ BOT_TOKEN: 'x', REFERRALS: kv })

// Расчёт уровней.
{
  const { rows } = limitStates(JSON.parse(blob([tx(3900), tx(200), tx(9000, 'cafe', 5, { currency: 'EUR' }), tx(7000, 'cafe', 20, { }), tx(500, 'cafe', 28, undefined), tx(4000, 'food', 3), tx(99999, 'cafe', 2, { adjust: true }), { ...tx(800), date: iso(30, 10) }])).state, now)
  const cafe = rows.find((r) => r.id === 'cafe'), food = rows.find((r) => r.id === 'food')
  check('траты месяца: без другой валюты, будущих дат, прошлого месяца и корректировок', cafe.spent === 4100 && cafe.level === 80, cafe)
  check('ниже 80 % — уровень 0', food.level === 0 && food.name === 'Еда', food)
}

{
  const kv = new FakeKV()
  calls = []
  let n = await checkLimitAlerts(env(kv), 7, blob([tx(4500)]), now)
  check('первый раз (метки нет) — молчим и запоминаем', n === 0 && calls.length === 0 && /"cafe":80/.test(await kv.get('limal:7')))
  n = await checkLimitAlerts(env(kv), 7, blob([tx(4500), tx(100)]), now)
  check('уровень тот же — молчим, лишней записи нет', n === 0 && calls.length === 0 && kv.puts === 1, kv.puts)
  n = await checkLimitAlerts(env(kv), 7, blob([tx(4500), tx(900)]), now)
  check('превышен — одно сообщение', n === 1 && calls.length === 1 && /Лимит «Кафе» превышен/.test(calls[0].body.text) && /сверх на 400/.test(calls[0].body.text), calls[0]?.body.text)
  check('кнопка приложения', !!calls[0].body.reply_markup.inline_keyboard[0][0].web_app)
  calls = []
  await checkLimitAlerts(env(kv), 7, blob([tx(4500), tx(900), tx(300)]), now)
  check('повторно о том же пороге не пишем', calls.length === 0)
  await checkLimitAlerts(env(kv), 7, blob([tx(1000)]), now)
  await checkLimitAlerts(env(kv), 7, blob([tx(1000), tx(4500)]), now)
  check('удалил и снова превысил в том же месяце — не пишем', calls.length === 0)
  await checkLimitAlerts(env(kv), 7, blob([tx(1000), tx(4500), tx(8500, 'food')]), now)
  check('другая категория дошла до 80 %', calls.length === 1 && /Лимит «Еда»: уже 85%/.test(calls[0].body.text) && /Осталось 1[\s ]?500/.test(calls[0].body.text), calls[0]?.body.text)

  // Новый месяц — пороги с нуля.
  calls = []
  const jan = Date.UTC(2027, 0, 10, 12)
  const janTx = (a) => ({ ...tx(a), date: new Date(Date.UTC(2027, 0, 5, 9)).toISOString() })
  await checkLimitAlerts(env(kv), 7, blob([tx(5400), janTx(4200)]), jan)
  check('новый месяц — снова пишем о 80 %', calls.length === 1 && /уже 84%/.test(calls[0].body.text), calls[0]?.body.text)
}

// Кому не пишем.
{
  const kv = new FakeKV()
  await kv.put('limal:8', JSON.stringify({ m: '2026-12', s: {} }))
  await kv.put('remind:8', '0')
  calls = []
  await checkLimitAlerts(env(kv), 8, blob([tx(6000)]), now)
  check('напоминания выключены — не пишем, но порог запомнен', calls.length === 0 && /"cafe":100/.test(await kv.get('limal:8')))
  await kv.put('limal:9', JSON.stringify({ m: '2026-12', s: {} }))
  await checkLimitAlerts(env(kv), 9, blob([tx(6000)], { demoMode: true }), now)
  await checkLimitAlerts(env(kv), 9, JSON.stringify({ state: { transactions: [tx(6000)] } }), now)
  await checkLimitAlerts(env(kv), 9, 'мусор', now)
  check('демо, без лимитов, битый снимок — тишина', calls.length === 0)
  status = 403
  await checkLimitAlerts(env(kv), 9, blob([tx(6000)]), now)
  check('403 — человек помечен как недоступный', (await kv.get('remind:9')) === 'b')
  status = 200
}

// Английский и запись через бота.
{
  const kv = new FakeKV()
  await kv.put('limal:10', JSON.stringify({ m: '2026-12', s: {} }))
  calls = []
  await checkLimitAlerts(env(kv), 10, blob([tx(4100)], { lang: 'en', currency: 'USD' }), now)
  check('en', /“Cafe” limit: 82% used/.test(calls[0]?.body.text ?? ''), calls[0]?.body.text)

  await kv.put('limal:11', JSON.stringify({ m: '2026-12', s: {} }))
  await noteLimitLevels(env(kv), 11, { limits: [{ id: 'cafe', limit: 5000, spent: 0 }], byCategory: [{ id: 'cafe', sum: 5200 }] }, now)
  calls = []
  await checkLimitAlerts(env(kv), 11, blob([tx(5200)]), now)
  check('запись в боте — после синхронизации без повтора', calls.length === 0 && /"cafe":100/.test(await kv.get('limal:11')))
}

// Рубильник BOT_EXTRAS: owner — только владельцу, off — никому; метка всё равно двигается.
{
  const kv = new FakeKV()
  await kv.put('limal:12', JSON.stringify({ m: '2026-12', s: {} }))
  await kv.put('limal:1', JSON.stringify({ m: '2026-12', s: {} }))
  calls = []
  await checkLimitAlerts({ ...env(kv), BOT_EXTRAS: 'owner', OWNER_CHAT_ID: '1' }, 12, blob([tx(6000)]), now)
  check('BOT_EXTRAS=owner: чужому не пишем, порог запомнен', calls.length === 0 && /"cafe":100/.test(await kv.get('limal:12')))
  await checkLimitAlerts({ ...env(kv), BOT_EXTRAS: 'owner', OWNER_CHAT_ID: '1' }, 1, blob([tx(6000)]), now)
  check('BOT_EXTRAS=owner: владельцу пишем', calls.length === 1)
}

console.log(failed ? `test-limits: упало ${failed}` : `test-limits: ${passed} проверок — пороги 80/100 %, один раз в месяц, кому не пишем`)
process.exit(failed ? 1 : 0)
