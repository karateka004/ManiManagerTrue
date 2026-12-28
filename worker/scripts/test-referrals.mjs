/**
 * Рефералы 2.16: друг засчитывается после первой записи — поддельные KV и Telegram.
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-referrals.mjs`
 */
import { claimReferral, settleReferral, readFriends } from '../src/referrals.ts'
import { startParamOf, viaOf } from '../src/sources.ts'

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

/* ---------- 3.0: кто зовёт и каким приглашением ---------- */
{
  const card = { id: 300, name: 'Олег', username: 'oleg_secret', xp: 12_000, level: 13, title: 'title_moon', coins: 5, ops: 9, at: 1 }
  await kv.put('lb:300', '1', { metadata: card })
  const claim = (id, ref, param) => claimReferral(env, { id, first_name: 'Д' }, ref, 1000, (r) => viaOf(startParamOf(new URLSearchParams(param ? { start_param: param } : {}).toString()), r))
  const meta = (id) => kv.m.get('claimed:' + id)?.metadata
  const c = await claim(601, '300_c', 'ref300_c')
  check('друг видит имя, титул и уровень — и ничего больше', JSON.stringify(c.from) === JSON.stringify({ name: 'Олег', level: 13, title: 'title_moon' }), c)
  check('по карточке — v: c', meta(601).v === 'c' && meta(601).at === 1000 && (await kv.get('claimed:601')) === '300', meta(601))
  await claim(602, '300_s', 'ref300_s')
  await claim(603, '300', 'ref300')
  check('из истории — s, обычная — l', meta(602).v === 's' && meta(603).v === 'l')
  await claim(604, '300_c', null)
  await claim(605, '300_c', 'ref999_c')
  check('в подписи параметра нет или он чужой — вид неизвестен, засчёт как обычно', !('v' in meta(604)) && !('v' in meta(605)) && (await kv.get('refp:604')) === '300', [meta(604), meta(605)])
  const before = sent.length
  const again = await claim(601, '300', 'ref300')
  check('та же ссылка ещё раз — приветствие то же, засчёт и сообщение одни', again.reason === 'already' && again.from?.name === 'Олег' && sent.length === before && meta(601).v === 'c', again)
  await kv.put('lb:400', '1', { metadata: { id: 400, name: 'Другой', xp: 0 } })
  check('чужая ссылка после первой — без приветствия', (await claim(601, '400', 'ref400')).from === undefined)
  await settleReferral(env, '601', 1, 5000)
  check('первая запись — f в метаданных, значение прежнее', meta(601).f === 5000 && meta(601).v === 'c' && (await kv.get('claimed:601')) === '300', meta(601))
  check('после первой записи приветствия нет', (await claim(601, '300', 'ref300')).from === undefined)
  await kv.put('data:606', '{}', { metadata: { c: { ops: 4 } } })
  const old = await claim(606, '300', 'ref300')
  const self = await claim(300, '300', 'ref300')
  const ghost = await claim(607, '123456', 'ref123456')
  check('ведёт учёт, своя ссылка, призрак — без приветствия', !old.from && !self.from && !ghost.from && old.reason === 'existing')
  // Титул не по уровню, имя-реклама со служебными знаками, без имени.
  await kv.put('lb:301', '1', { metadata: { id: 301, name: 'a\u202Eб\n' + '👨‍👩‍👧'.repeat(30), xp: 10, title: 'title_moon' } })
  const f = (await claim(608, '301', 'ref301')).from
  check('титул выше уровня не показываем; имя — до 40 знаков, без управляющих', f.title === undefined && [...f.name].length <= 40 && !/[\u202E\n]/.test(f.name) && f.name.includes('\u200D'), f)
  await kv.put('lb:302', '1', { metadata: { id: 302, name: 'Без имени', xp: 10 } })
  check('имени нет — нет и приветствия с именем', (await claim(609, '302', 'ref302')).from === undefined)
  await kv.put('claimed:610', '300')
  await kv.put('refp:610', '300')
  await settleReferral(env, '610', 1)
  check('пришедшим до 3.0 метаданные не выдумываем', !kv.m.get('claimed:610').metadata)
}

console.log(failed ? `test-referrals: упало ${failed}` : `test-referrals: ${passed} проверок — первая запись, ожидание, старые пользователи, кто зовёт`)
if (failed) process.exit(1)
