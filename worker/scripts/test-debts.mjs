/** Напоминание о долге в день срока — поддельные KV и Telegram. */
import { REM_LOCAL_START, REM_SLOTS, slotForId } from '../src/reminders.ts'
import { buildUserCard } from '../src/analytics.ts'
import { debtsDueOn, runDebtReminders } from '../src/debts.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV {
  constructor() { this.m = new Map() }
  async get(k) { const v = this.m.get(k); return v ? v.value : null }
  async put(k, value, opts) { this.m.set(k, { value: String(value), metadata: opts?.metadata ?? null }) }
  async list({ prefix = '' } = {}) { const names = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort(); return { keys: names.map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })), list_complete: true, cursor: '' } }
}
let calls = []
globalThis.fetch = async (url, init) => { calls.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) }); return new Response(JSON.stringify({ ok: true, result: {} })) }

const SLOT = 2
const realNow = Date.now
const now = Date.UTC(2026, 11, 10, REM_LOCAL_START + SLOT - 3, 0, 0) // 10 декабря, вечер МСК
Date.now = () => now
const debt = (id, extra = {}) => ({ id, dir: 'lent', person: 'Иван', amount: 5000, repaid: 2000, currency: 'RUB', date: '2026-12-01T10:00:00.000Z', due: '2026-12-10', ...extra })
const env = (kv) => ({ BOT_TOKEN: 'x', OWNER_CHAT_ID: '1', REMINDERS_MODE: 'all', REFERRALS: kv })
function ids(n) { const out = []; for (let i = 4000; out.length < n; i++) if (slotForId(String(i), REM_SLOTS) === SLOT) out.push(String(i)); return out }
async function putUser(kv, id, debts, extra = {}) {
  const blob = JSON.stringify({ state: { currency: 'RUB', lang: 'ru', transactions: [], debts, ...extra }, version: 21 })
  await kv.put(`data:${id}`, JSON.stringify({ blob }), { metadata: { updatedAt: now - 40 * 86_400_000, tz: 180, c: buildUserCard(blob) } })
}

{
  const card = buildUserCard(JSON.stringify({ state: { transactions: [], debts: [debt('a'), debt('b', { due: '2026-12-20' }), debt('c', { due: '2026-11-01' }), debt('d', { closedAt: 5 }), debt('e', { due: undefined })] }, version: 21 }))
  check('карточка: ближайшие сроки открытых долгов', JSON.stringify(card.du) === JSON.stringify([Date.UTC(2026, 11, 10) / 86_400_000, Date.UTC(2026, 11, 20) / 86_400_000]), card.du)
  const due = debtsDueOn({ debts: [debt('a'), debt('b', { due: '2026-12-11' }), debt('c', { closedAt: 1 }), debt('d', { repaid: 5000 })] }, '2026-12-10')
  check('срок сегодня: только открытые с остатком', due.length === 1 && due[0].left === 3000, due)
}
{
  const kv = new FakeKV()
  const [a, b, off, later] = ids(4)
  await putUser(kv, a, [debt('d1'), debt('d2', { dir: 'borrowed', person: 'Оля <b>', amount: 1200.5, repaid: 0 })])
  await putUser(kv, b, [debt('d3')], { lang: 'en' })
  await putUser(kv, off, [debt('d4')]); await kv.put(`remind:${off}`, '0', { metadata: { v: '0' } })
  await putUser(kv, later, [debt('d5', { due: '2026-12-12' })])

  calls = []
  const got = await runDebtReminders(env(kv), now)
  const msgs = calls.filter((c) => c.method === 'sendMessage')
  check('напомнили двоим (давно не заходили — всё равно)', got.size === 2 && got.has(a) && got.has(b), [...got])
  const m = msgs.find((c) => String(c.body.chat_id) === a).body.text
  check('текст: оба долга, остаток, имя экранировано', /Сегодня срок долгов/.test(m) && /Иван — вернуть тебе 3[\s ]?000/.test(m) && /Оля &lt;b&gt; — ты возвращаешь 1[\s ]?200,5/.test(m), m)
  check('en', /A debt is due today/.test(msgs.find((c) => String(c.body.chat_id) === b).body.text))
  calls = []
  await runDebtReminders(env(kv), now)
  check('второй раз о том же долге не пишем', calls.length === 0)
  check('чужой час и skip — тишина', (await runDebtReminders(env(new FakeKV()), now + 3_600_000)).size === 0 && calls.length === 0)
}
Date.now = realNow
console.log(failed ? `test-debts: упало ${failed}` : `test-debts: ${passed} проверок — срок сегодня, один раз, кому не пишем`)
process.exit(failed ? 1 : 0)
