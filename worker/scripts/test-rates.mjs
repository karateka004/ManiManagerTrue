/** Курсы валют: источник, запасной, кэш на 12 часов, отказ сети. */
import worker from '../src/index.ts'
import { getRates } from '../src/rates.ts'

let failed = 0, passed = 0
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : '')) } }
class FakeKV { constructor() { this.m = new Map() } async get(k) { return this.m.get(k) ?? null } async put(k, v) { this.m.set(k, v) } }
const CODES = ['USD', 'EUR', 'UAH', 'RUB', 'KZT', 'BYN', 'UZS', 'KGS', 'TJS', 'TMT', 'AZN', 'AMD', 'GEL', 'MDL', 'GBP', 'CHF', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'SEK', 'NOK', 'DKK', 'ISK', 'RSD', 'TRY', 'ILS', 'AED', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'JOD', 'EGP', 'MAD', 'TND', 'ZAR', 'NGN', 'KES', 'GHS', 'ETB', 'TZS', 'UGX', 'CNY', 'JPY', 'KRW', 'HKD', 'TWD', 'SGD', 'MYR', 'THB', 'VND', 'IDR', 'PHP', 'INR']
const full = Object.fromEntries(CODES.map((c, i) => [c, c === 'USD' ? 1 : 2 + i]))
let hits = [], mode = 'main'
globalThis.fetch = async (url) => {
  hits.push(String(url))
  if (String(url).includes('er-api')) {
    if (mode === 'main') return new Response(JSON.stringify({ result: 'success', rates: { ...full, XXX: 5, EUR: 0.9 } }))
    return new Response('boom', { status: 500 })
  }
  if (mode === 'backup') return new Response(JSON.stringify({ usd: Object.fromEntries(Object.entries(full).map(([k, v]) => [k.toLowerCase(), v])) }))
  if (mode === 'junk') return new Response(JSON.stringify({ usd: { usd: 1, eur: 'x' } }))
  throw new Error('сеть')
}
const kv = new FakeKV(), env = { REFERRALS: kv, BOT_TOKEN: 'x' }
const t0 = Date.UTC(2026, 11, 8, 10)

let r = await getRates(env, t0)
check('курсы получены, только наши валюты', r.usd.EUR === 0.9 && r.usd.USD === 1 && r.usd.XXX === undefined && r.at === t0, r && Object.keys(r.usd).length)
hits = []
r = await getRates(env, t0 + 3_600_000)
check('в течение 12 часов в сеть не ходим', hits.length === 0 && r.at === t0)
mode = 'backup'; hits = []
r = await getRates(env, t0 + 13 * 3_600_000)
check('основной упал — берём запасной', hits.length === 2 && r.at === t0 + 13 * 3_600_000 && r.usd.EUR === full.EUR, hits)
mode = 'down'
r = await getRates(env, t0 + 40 * 3_600_000)
check('сети нет — отдаём прошлые курсы', r.at === t0 + 13 * 3_600_000)
mode = 'junk'
r = await getRates(env, t0 + 41 * 3_600_000)
check('битый ответ не затирает сохранённое', r.usd.EUR === full.EUR)
check('пусто и сети нет — null', (await getRates({ REFERRALS: new FakeKV() }, t0)) === null)

mode = 'main'
const res = await worker.fetch(new Request('https://w.test/rates'), { REFERRALS: new FakeKV(), BOT_TOKEN: 'x' })
const body = await res.json()
check('GET /rates: без входа, с кэшем на час', res.status === 200 && body.ok && body.usd.EUR === 0.9 && /max-age=3600/.test(res.headers.get('Cache-Control')), body)
mode = 'down'
check('GET /rates без курсов — 503', (await worker.fetch(new Request('https://w.test/rates'), { REFERRALS: new FakeKV(), BOT_TOKEN: 'x' })).status === 503)

console.log(failed ? `test-rates: упало ${failed}` : `test-rates: ${passed} проверок — источник, запасной, кэш, отказ сети`)
process.exit(failed ? 1 : 0)
