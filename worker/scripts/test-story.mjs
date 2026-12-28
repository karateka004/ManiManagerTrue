/** Картинка для истории: приём JPEG, отказ чужому, выдача по адресу. */
import worker from '../src/index.ts'
import { putStory, serveStory, STORY_MAX_BYTES } from '../src/story.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV {
  constructor() { this.m = new Map(); this.opts = new Map() }
  async get(k, type) { const v = this.m.get(k); return v === undefined ? null : type === 'arrayBuffer' ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v }
  async put(k, v, o) { this.m.set(k, v); this.opts.set(k, o) }
}
const jpeg = (n) => { const b = new Uint8Array(n); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[n - 2] = 0xff; b[n - 1] = 0xd9; return b }
const b64 = (bytes) => Buffer.from(bytes).toString('base64')
const kv = new FakeKV()
const env = { BOT_TOKEN: 'x', REFERRALS: kv }

const ok = await putStory(env, b64(jpeg(5000)))
check('JPEG принят, id — 32 hex', 'id' in ok && /^[0-9a-f]{32}$/.test(ok.id), ok)
check('срок хранения — час', kv.opts.get('story:' + ok.id)?.expirationTtl === 3600)
const day = await putStory(env, b64(jpeg(5000)), 86400)
check('карточка титула — сутки', kv.opts.get('story:' + day.id)?.expirationTtl === 86400)
const res = await serveStory(env, `/story/${ok.id}.jpg`)
check('отдаётся как image/jpeg', res.status === 200 && res.headers.get('Content-Type') === 'image/jpeg' && (await res.arrayBuffer()).byteLength === 5000)
check('чужой адрес — 404', (await serveStory(env, '/story/' + '0'.repeat(32) + '.jpg')).status === 404 && (await serveStory(env, '/story/../data:1.jpg')).status === 404)
const png = jpeg(5000); png[0] = 0x89
check('не JPEG — отказ', (await putStory(env, b64(png))).error === 'bad_image' && (await putStory(env, 'мусор')).error === 'bad_image' && (await putStory(env, 42)).error === 'bad_image')
check('слишком большой — отказ', (await putStory(env, b64(jpeg(STORY_MAX_BYTES + 10)))).error === 'too_large')
const r = await worker.fetch(new Request('https://w.test/story', { method: 'POST', body: JSON.stringify({ initData: 'fake', image: b64(jpeg(5000)) }) }), env)
check('без подписи входа — 401', r.status === 401)
const g = await worker.fetch(new Request(`https://w.test/story/${ok.id}.jpg`), env)
check('GET через маршрут воркера', g.status === 200)

console.log(failed ? `test-story: упало ${failed}` : `test-story: ${passed} проверок — приём, отказ, выдача`)
process.exit(failed ? 1 : 0)
