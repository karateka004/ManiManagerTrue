/**
 * Рефералы 2.16: друг засчитывается после первой записи — поддельные KV и Telegram.
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-referrals.mjs`
 */
import { claimReferral, settleReferral, readFriends } from '../src/referrals.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV {
  constructor() { this.m = new Map() }
  async get(k) { const v = this.m.get(k); return v ? v.value : null }
  async getWithMetadata(k) { const v = this.m.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null } }
  async put(k, value, opts) { this.m.set(k, { value: String(value), metadata: opts?.metadata ?? null, ttl: opts?.expirationTtl }) }
  async delete(k) { this.m.delete(k) }
}
let sent = []
globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ ok: true, result: {} })) }

const kv = new FakeKV()
const env = { BOT_TOKEN: 'x', REFERRALS: kv }
const ana = { id: 501, first_name: 'Аня', username: 'anya' }
const old = { id: 502, first_name: 'Старый' }

// Приглашающий — настоящий пользователь приложения (есть карточка рейтинга).
await kv.put('lb:100', '1', { metadata: { id: 100 } })
{
  const r = await claimReferral(env, ana, '100')
  check('новичок по ссылке — ждём первую запись', r.pending === true && r.counted === false, r)
  check('источник отмечен сразу (claimed)', (await kv.get('claimed:501')) === '100')
  check('ожидание со сроком', (await kv.get('refp:501')) === '100' && kv.m.get('refp:501').ttl > 0)
  check('счёт пригласившего не вырос', (await kv.get('count:100')) === null)
  const f = readFriends(await kv.get('refs:100'))
  check('в списке друзей — с пометкой pending', f.length === 1 && f[0].pending === true && f[0].name === 'Аня', f)
  check('пригласившему — «засчитается после первой записи»', sent.length === 1 && sent[0].chat_id === '100' && /первую запись/.test(sent[0].text), sent)
  const again = await claimReferral(env, ana, '200')
  check('вторая ссылка — не перехватывает', again.reason === 'already')
}
{
  sent = []
  check('синк без записей — ничего', (await settleReferral(env, '501', 0)) === null && sent.length === 0)
  const total = await settleReferral(env, '501', 3)
  check('первая запись — друг засчитан', total === 1 && (await kv.get('count:100')) === '1', total)
  check('ожидание снято', (await kv.get('refp:501')) === null)
  const f = readFriends(await kv.get('refs:100'))
  check('пометка pending снята', f.length === 1 && f[0].pending === undefined, f)
  check('пригласившему — «друг засчитан»', sent.length === 1 && /засчитан/.test(sent[0].text) && /Всего друзей: <b>1<\/b>/.test(sent[0].text), sent)
  check('повторный синк — второй раз не считает', (await settleReferral(env, '501', 5)) === null && (await kv.get('count:100')) === '1')
}
{
  sent = []
  await kv.put('data:502', '{}', { metadata: { c: { ops: 40 } } })
  const r = await claimReferral(env, old, '100')
  check('уже ведёт учёт — не засчитываем', r.reason === 'existing' && (await kv.get('claimed:502')) === null && sent.length === 0, r)
  check('сам себя — нет', (await claimReferral(env, { id: 7 }, '7')).reason === 'self_or_empty')
  check('мусорная ссылка — нет', (await claimReferral(env, { id: 8 }, 'abc')).reason === 'self_or_empty')
  const ghost = await claimReferral(env, { id: 9, first_name: 'z' }, '999999')
  check('приглашающий-призрак — не записываем и не пишем боту', ghost.reason === 'unknown_inviter' && sent.length === 0, { ghost, sent })
  check('битый список друзей читается пустым', readFriends('{oops').length === 0 && readFriends('{"a":1}').length === 0)
}

console.log(failed ? `test-referrals: упало ${failed}` : `test-referrals: ${passed} проверок — первая запись, ожидание, старые пользователи`)
if (failed) process.exit(1)
