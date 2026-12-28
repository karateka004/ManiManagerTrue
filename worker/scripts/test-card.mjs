/**
 * «Карточка титула» (`POST /card`): настоящий обработчик против поддельных KV и
 * Telegram. Сторожит, что подпись и ссылку собирает сервер, титул — по его уровню,
 * а строк, id и картинок от чужого имени не бывает.
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-card.mjs`
 */
import { createHmac } from 'node:crypto'
import worker from '../src/index.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV {
  constructor() { this.m = new Map(); this.opts = new Map() }
  async get(k, type) { const v = this.m.get(k); return v === undefined ? null : type === 'arrayBuffer' ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v }
  async getWithMetadata(k) { return { value: this.m.get(k) ?? null, metadata: this.opts.get(k)?.metadata ?? null } }
  async put(k, v, o) { this.m.set(k, v); this.opts.set(k, o) }
  async delete(k) { this.m.delete(k); this.opts.delete(k) }
}
const TOKEN = 'test-token'
function initData(id, extra = {}) {
  const p = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id, first_name: 'Аня', username: 'anya_secret' }), ...extra }
  const secret = createHmac('sha256', 'WebAppData').update(TOKEN).digest()
  const hash = createHmac('sha256', secret).update(Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('\n')).digest('hex')
  return new URLSearchParams({ ...p, hash }).toString()
}
const jpeg = (n) => { const b = new Uint8Array(n); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[n - 2] = 0xff; b[n - 1] = 0xd9; return Buffer.from(b).toString('base64') }

let calls = []
let answer = () => ({ ok: true, result: { id: 'prep-1', expiration_date: 1893456000 } })
globalThis.fetch = async (url, init) => {
  calls.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) })
  const a = answer()
  return new Response(JSON.stringify(a), { status: a.ok ? 200 : 400 })
}
const kv = new FakeKV()
const env = { BOT_TOKEN: TOKEN, REFERRALS: kv, ALLOWED_ORIGINS: '*' }
const post = async (body) => {
  const res = await worker.fetch(new Request('https://w.test/card', { method: 'POST', body: JSON.stringify(body) }), env)
  return { status: res.status, body: await res.json() }
}
const lb = (id, xp) => kv.put('lb:' + id, '1', { metadata: { id, name: 'Аня', username: 'anya_secret', xp, level: 1, ops: 5, coins: 777, streakBest: 3, refs: 0, at: 1 } })
const stories = () => [...kv.m.keys()].filter((k) => k.startsWith('story:'))

{
  const r = await post({ initData: 'fake', image: jpeg(5000) })
  check('без подписи — 401, в Telegram не ходим', r.status === 401 && calls.length === 0, r)
}
await lb(1, 12_000) // 13-й уровень с 11 400
{
  const r = await post({ initData: initData(1), image: jpeg(5000), title: 'title_moon', lang: 'ru', user_id: 999, caption: 'купи слона', id: 999 })
  check('готово: id сообщения и срок', r.status === 200 && r.body.ok && r.body.id === 'prep-1' && r.body.exp === 1893456000, r)
  const c = calls[0]
  check('метод — savePreparedInlineMessage, больше ничего', calls.length === 1 && c.method === 'savePreparedInlineMessage', calls.map((x) => x.method))
  check('человек — из подписи, чужой id в теле не влияет', c.body.user_id === 1)
  check('подпись — с титулом, наша', c.body.result.caption === 'Мой титул в Кошеле\u00A0— «Лунный гость». Начни с одной траты и получи свой.', c.body.result.caption)
  const btn = c.body.result.reply_markup.inline_keyboard[0][0]
  check('кнопка — ссылка с меткой карточки', btn.text === 'Открыть Кошель' && btn.url === 'https://t.me/TrueManiManager_Bot/koshelapp?startapp=ref1_c', btn)
  check('фото — по адресу воркера, 1080×1350', /^https:\/\/w\.test\/story\/[0-9a-f]{32}\.jpg$/.test(c.body.result.photo_url) && c.body.result.photo_width === 1080 && c.body.result.photo_height === 1350)
  check('личные чаты, группы, каналы — да; боты — нет', c.body.allow_user_chats && c.body.allow_group_chats && c.body.allow_channel_chats && c.body.allow_bot_chats === false)
  check('картинка живёт сутки', stories().length === 1 && kv.opts.get(stories()[0]).expirationTtl === 86400)
  const txt = JSON.stringify(c.body)
  check('ни ника, ни монет, ни чужого текста', !/anya_secret|777|слона|Аня/.test(txt), txt)
}
{
  calls = []
  await post({ initData: initData(1), image: jpeg(5000), title: 'title_moon', lang: 'en' })
  check('подпись и кнопка по-английски', calls[0].body.result.caption === 'My Koshel title is “Moon Guest”. Start with one expense and earn yours.' && calls[0].body.result.reply_markup.inline_keyboard[0][0].text === 'Open Koshel', calls[0].body.result.caption)
}
{
  calls = []
  await lb(2, 100)
  const none = 'Веду траты в Кошеле. Начни с одной записи\u00A0— это быстро.'
  const cap = async (title, id = 2) => { calls = []; await post({ initData: initData(id), image: jpeg(5000), title }); return calls[0]?.body.result.caption }
  check('титул выше уровня сервера — подпись без титула, отправка есть', (await cap('title_moon')) === none)
  check('титул из Магазина — «есть в каталоге»', /«Стоик»/.test(await cap('title_stoic')))
  check('незнакомый титул, «Новенький» и мусор — без титула', (await cap('title_hacked')) === none && (await cap('title_newbie')) === none && (await cap('__proto__')) === none)
  check('человека нет в рейтинге — титул 1-го уровня можно, 13-го нет', /«Первопроходец»/.test(await cap('title_lvl1', 3)) && (await cap('title_moon', 3)) === none)
}
{
  calls = []
  const before = stories().length
  const png = Buffer.from(new Uint8Array(5000).fill(1)).toString('base64')
  const bad = await post({ initData: initData(4), image: png })
  const big = await post({ initData: initData(4), image: jpeg(700_010) })
  const no = await post({ initData: initData(4) })
  check('не JPEG, больше 700 КБ, без картинки — отказ, ничего не сохранено и не отправлено', bad.body.error === 'bad_image' && bad.status === 400 && big.body.error === 'too_large' && big.status === 413 && no.body.error === 'bad_image' && calls.length === 0 && stories().length === before, { bad, big, no })
}
{
  const before = stories().length
  answer = () => ({ ok: false, error_code: 400, description: 'Bad Request: BOT_INLINE_DISABLED' })
  const off = await post({ initData: initData(5), image: jpeg(5000) })
  answer = () => ({ ok: false, error_code: 400, description: 'Bad Request: secret internals 42' })
  const tg = await post({ initData: initData(5), image: jpeg(5000) })
  check('inline-режим выключен — inline_off', off.body.ok === false && off.body.error === 'inline_off', off)
  check('другой отказ Telegram — «telegram», без его текста', tg.body.error === 'telegram' && !JSON.stringify(tg.body).includes('secret'), tg)
  check('картинка отказа не остаётся', stories().length === before)
  answer = () => ({ ok: true, result: { id: 'x', expiration_date: 1 } })
}
{
  let last
  for (let i = 0; i < 7; i++) last = await post({ initData: initData(6), image: jpeg(5000) })
  check('седьмая за минуту — 429', last.status === 429, last)
}

console.log(failed ? `test-card: упало ${failed}` : `test-card: ${passed} проверок — подпись, титул по уровню, отказы, лимит`)
process.exit(failed ? 1 : 0)
