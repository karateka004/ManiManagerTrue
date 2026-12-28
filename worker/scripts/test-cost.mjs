/**
 * Цена запросов воркера: сколько раз разбирается блоб и сколько операций KV
 * уходит на запрос и на запуск крона. Поведение проверяют остальные тесты, этот
 * сторожит, чтобы оптимизации 21.12.2026 не откатились молча:
 *   - /data/put разбирает новый снимок один раз (было до трёх) и не трогает
 *     прежний, пока новый не пуст;
 *   - /profile берёт счёт операций и рекорд серии из карточки метаданных, не
 *     разбирая блоб, — и потолок XP тот же, что по самому блобу;
 *   - ежечасный крон перебирает `data:` и `inbox:` один раз на запуск, а недельный
 *     отчёт вне воскресенья (ни в одном поясе) не читает списков вовсе;
 *   - крон рейтинга читает общий ключ один раз;
 *   - formatMoney с запомненными форматтерами печатает то же, что свежий Intl.
 *
 * Запуск: `node --import ./scripts/ts-resolve.mjs scripts/test-cost.mjs`
 */
import { createHmac } from 'node:crypto'
import worker from '../src/index.ts'
import { runWeeklyDigest, sundayAnywhere } from '../src/weekly.ts'
import { CURRENCY_META, formatMoney } from '../src/money.ts'

let failed = 0
let passed = 0
function check(name, ok, detail) {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}

/** Поддельный KV со счётчиком операций по виду и семейству ключа («list data:»). */
class CountingKV {
  constructor() {
    this.m = new Map()
    this.ops = {}
  }
  bump(op, key) {
    const k = `${op} ${String(key).split(':')[0]}:`
    this.ops[k] = (this.ops[k] ?? 0) + 1
  }
  n(op, fam) {
    return this.ops[`${op} ${fam}`] ?? 0
  }
  async get(k) {
    this.bump('get', k)
    return this.m.get(k)?.value ?? null
  }
  async getWithMetadata(k) {
    this.bump('getWithMetadata', k)
    const v = this.m.get(k)
    return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null }
  }
  async put(k, value, opts) {
    this.bump('put', k)
    this.m.set(k, { value: String(value), metadata: opts?.metadata !== undefined ? JSON.parse(JSON.stringify(opts.metadata)) : null })
  }
  async delete(k) {
    this.bump('delete', k)
    this.m.delete(k)
  }
  async list({ prefix = '', cursor, limit = 1000 } = {}) {
    this.bump('list', prefix)
    const names = [...this.m.keys()].filter((k) => k.startsWith(prefix)).sort()
    const start = cursor ? Number(cursor) : 0
    const next = start + limit
    return {
      keys: names.slice(start, next).map((name) => ({ name, metadata: this.m.get(name).metadata ?? undefined })),
      list_complete: next >= names.length,
      cursor: String(next),
    }
  }
}

globalThis.fetch = async () => new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 })
console.log = () => {}

const TOKEN = 'test-token'
function initData(userId) {
  const params = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({ id: userId, first_name: 'Т' }) }
  const chk = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('\n')
  const secret = createHmac('sha256', 'WebAppData').update(TOKEN).digest()
  const hash = createHmac('sha256', secret).update(chk).digest('hex')
  return new URLSearchParams({ ...params, hash }).toString()
}
const envOf = (kv) => ({ BOT_TOKEN: TOKEN, OWNER_CHAT_ID: '1', REFERRALS: kv, ALLOWED_ORIGINS: '*', REMINDERS_MODE: 'all', BOT_EXTRAS: 'all' })
async function post(kv, path, body) {
  const jobs = []
  const res = await worker.fetch(new Request('https://w' + path, { method: 'POST', body: JSON.stringify(body) }), envOf(kv), {
    waitUntil: (p) => jobs.push(p),
    passThroughOnException() {},
  })
  while (jobs.length) await jobs.shift()
  return res.json()
}

/** Сколько раз JSON.parse получил ровно эту строку. */
function countParses(targets) {
  const orig = JSON.parse
  const counts = targets.map(() => 0)
  JSON.parse = function (text, reviver) {
    const i = targets.indexOf(text)
    if (i >= 0) counts[i]++
    return orig.call(this, text, reviver)
  }
  return () => {
    JSON.parse = orig
    return counts
  }
}

const NOW = Date.now()
const DAY = 86_400_000
function snapshot(n, extra = {}) {
  const txs = []
  for (let i = 0; i < n; i++) {
    const t = NOW - (n - i) * 3 * 3_600_000
    txs.push({ id: 'c' + String(i).padStart(8, '0') + t.toString(36), type: 'expense', amount: 100 + i, categoryId: i % 2 ? 'food' : 'cafe', date: new Date(t).toISOString() })
  }
  return JSON.stringify({ state: { transactions: txs, currency: 'RUB', lang: 'ru', budgets: { food: 500, cafe: 100000 }, streak: { best: 9 }, ...extra }, version: 23 })
}

/* ---------- /data/put: новый снимок — один разбор ---------- */
{
  const kv = new CountingKV()
  const id = 501
  const a = snapshot(200)
  await post(kv, '/data/put', { initData: initData(id), blob: a, updatedAt: 1, base: 0, pid: 'a1', tz: 180 })
  const v1 = JSON.parse(kv.m.get(`data:${id}`).value).updatedAt
  const b = snapshot(201)
  kv.ops = {}
  const done = countParses([a, b])
  const r = await post(kv, '/data/put', { initData: initData(id), blob: b, updatedAt: 2, base: v1, pid: 'b1', tz: 180 })
  const [prevParses, nextParses] = done()
  check('/data/put принят', r.ok && !r.conflict && !r.skipped, r)
  check('/data/put: новый снимок разобран один раз (карточка, страховка, лимиты)', nextParses === 1, { nextParses })
  check('/data/put: прежний блоб не разбирается, пока новый не пуст', prevParses === 0, { prevParses })
  check(
    '/data/put: KV — чтение и запись data: и метка лимитов, больше ничего',
    kv.n('getWithMetadata', 'data:') === 1 && kv.n('put', 'data:') === 1 && kv.n('get', 'limal:') === 1 &&
      Object.keys(kv.ops).every((k) => / (data|limal):$/.test(k)),
    kv.ops,
  )
  check('/data/put: карточка посчитана по новому снимку', kv.m.get(`data:${id}`).metadata?.c?.ops === 201, kv.m.get(`data:${id}`).metadata?.c)

  // Пустой снимок поверх операций — страховка на месте (и тут прежний разбирается).
  const empty = JSON.stringify({ state: { transactions: [] }, version: 23 })
  const v2 = JSON.parse(kv.m.get(`data:${id}`).value).updatedAt
  const e = await post(kv, '/data/put', { initData: initData(id), blob: empty, updatedAt: 3, base: v2, pid: 'e1' })
  check('/data/put: пустой снимок поверх операций — отклонён', e.skipped === true && e.reason === 'empty_guard', e)
}

/* ---------- Первая запись друга: одна лишняя запись KV за всё время ---------- */
{
  const kv = new CountingKV()
  kv.m.set('lb:9', { value: '1', metadata: { id: 9, name: 'Олег', xp: 0 } })
  const id = 502
  await post(kv, '/referral', { initData: initData(id), ref: '9_c' })
  check('/referral: пригласившего читаем один раз', kv.n('get', 'lb:') + kv.n('getWithMetadata', 'lb:') === 1, kv.ops)
  const put = async (n, base, pid) => {
    kv.ops = {}
    await post(kv, '/data/put', { initData: initData(id), blob: snapshot(n), updatedAt: n, base, pid })
    return JSON.parse(kv.m.get(`data:${id}`).value).updatedAt
  }
  const v = await put(3, 0, 'f1')
  check('/data/put с первыми записями: claimed — одно чтение и одна запись', kv.n('put', 'claimed:') === 1 && kv.n('getWithMetadata', 'claimed:') === 1 && kv.n('put', 'count:') === 1, kv.ops)
  await put(4, v, 'f2')
  check('/data/put дальше — рефералов не касается', Object.keys(kv.ops).every((k) => / (data|limal):$/.test(k)), kv.ops)
}

/* ---------- /profile: счёт и серия — из карточки, потолок тот же ---------- */
{
  // Один и тот же человек дважды: с карточкой в метаданных и без неё (старый путь по блобу).
  const blob = snapshot(120)
  const xpOf = async (withCard) => {
    const kv = new CountingKV()
    const id = 700
    await post(kv, '/data/put', { initData: initData(id), blob, updatedAt: 1, base: 0, pid: 'p1', tz: 180 })
    const rec = kv.m.get(`data:${id}`)
    if (!withCard) rec.metadata = { updatedAt: rec.metadata.updatedAt, firstSeen: rec.metadata.firstSeen }
    const done = countParses([rec.value, blob])
    await post(kv, '/profile', { initData: initData(id), xp: 10_000_000, level: 1, ops: 120, coins: 1, streakBest: 9 })
    const parses = done()
    return { xp: kv.m.get(`lb:${id}`)?.metadata?.xp, ops: kv.m.get(`lb:${id}`)?.metadata?.ops, parses }
  }
  const viaCard = await xpOf(true)
  const viaBlob = await xpOf(false)
  check('/profile: потолок XP по карточке = по блобу', viaCard.xp === viaBlob.xp && viaCard.ops === viaBlob.ops && viaCard.ops === 120, { viaCard, viaBlob })
  check('/profile: с карточкой блоб не разбирается', viaCard.parses[0] === 0 && viaCard.parses[1] === 0, viaCard.parses)
  check('/profile: без карточки — по блобу, один разбор', viaBlob.parses[0] === 1 && viaBlob.parses[1] === 1, viaBlob.parses)
}

/* ---------- Ежечасный крон: списки — один проход на запуск ---------- */
{
  const kv = new CountingKV()
  const blob = snapshot(60)
  for (let i = 0; i < 40; i++) {
    const id = String(9000 + i)
    const seen = NOW - (i % 5) * DAY
    kv.m.set(`data:${id}`, { value: JSON.stringify({ blob, updatedAt: seen }), metadata: { updatedAt: seen, firstSeen: seen - 20 * DAY, seen, tz: [180, 60, -300][i % 3], c: { ops: 60, cur: 'RUB', wn: 3, ...(i % 4 ? {} : { du: [Math.floor(NOW / DAY)] }) } } })
    if (i % 3 === 0) kv.m.set(`inbox:${id}`, { value: '{"items":[]}', metadata: { l: seen, f: seen - DAY, n: 2 } })
  }
  const run = async (t) => {
    kv.ops = {}
    const jobs = []
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: t }, envOf(kv), { waitUntil: (p) => jobs.push(p), passThroughOnException() {} })
    while (jobs.length) await jobs.shift()
    return { ...kv.ops }
  }
  const H = 3_600_000
  // Каждый час недели: data: и inbox: — не больше одного прохода.
  const monday = Date.UTC(2026, 11, 14, 0, 0, 0)
  let worst = { data: 0, inbox: 0 }
  for (let h = 0; h < 168; h++) {
    const ops = await run(monday + h * H)
    worst = { data: Math.max(worst.data, ops['list data:'] ?? 0), inbox: Math.max(worst.inbox, ops['list inbox:'] ?? 0) }
  }
  check('ежечасный крон: data: и inbox: — по одному проходу за запуск', worst.data === 1 && worst.inbox === 1, worst)
  kv.ops = {}
  const tuesday = Date.UTC(2026, 11, 15, 15, 0, 0) // 18:00 МСК
  const got = await runWeeklyDigest(envOf(kv), tuesday)
  check('недельный отчёт во вторник: никому и без единой операции KV', got.size === 0 && Object.keys(kv.ops).length === 0, kv.ops)
  check('воскресенье хоть где-то: суббота 10:00 UTC — да, 09:59 — нет; понедельник 11:59 — да, 12:00 — нет',
    sundayAnywhere(Date.UTC(2026, 11, 19, 10, 0)) && !sundayAnywhere(Date.UTC(2026, 11, 19, 9, 59)) &&
      sundayAnywhere(Date.UTC(2026, 11, 21, 11, 59)) && !sundayAnywhere(Date.UTC(2026, 11, 21, 12, 0)) &&
      !sundayAnywhere(Date.UTC(2026, 11, 16, 12, 0)))
}

/* ---------- Крон рейтинга: общий ключ — одно чтение ---------- */
{
  const kv = new CountingKV()
  for (let i = 0; i < 5; i++) kv.m.set(`lb:${i + 1}`, { value: '1', metadata: { id: i + 1, name: 'И' + i, xp: 100 * i, level: 1, ops: i, coins: 0, streakBest: 0, refs: 0, at: NOW } })
  const run = async () => {
    kv.ops = {}
    const jobs = []
    await worker.scheduled({ cron: '*/5 * * * *', scheduledTime: NOW }, envOf(kv), { waitUntil: (p) => jobs.push(p), passThroughOnException() {} })
    while (jobs.length) await jobs.shift()
    return { ...kv.ops }
  }
  const first = await run()
  const lb = JSON.parse(kv.m.get('leaderboard').value)
  check('крон рейтинга: общий ключ собран', Object.keys(lb).length === 5 && kv.m.get('leaderboard').metadata?.total === 5, first)
  const second = await run()
  check('крон рейтинга: общий ключ прочитан один раз, без изменений — не записан',
    (second['get leaderboard:'] ?? 0) + (second['getWithMetadata leaderboard:'] ?? 0) === 1 && !second['put leaderboard:'], second)
}

/* ---------- formatMoney: запомненный форматтер = свежий Intl ---------- */
{
  const fresh = (value, currency) => {
    const meta = currency ? CURRENCY_META[currency] : undefined
    const f = new Intl.NumberFormat(meta?.locale ?? 'ru-RU', { minimumFractionDigits: value % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(Math.abs(value))
    return meta ? `${f}${String.fromCharCode(160)}${meta.symbol}` : f
  }
  let bad = 0
  for (const c of [undefined, 'XXX', ...Object.keys(CURRENCY_META)]) {
    for (const v of [0, 7, -7, 3.5, 12.345, 1234.5, 98765, -1234567.89, NaN]) if (formatMoney(v, c) !== fresh(v, c)) bad++
  }
  check('formatMoney: все валюты и суммы — как свежий Intl.NumberFormat', bad === 0, { bad })
}

if (failed) {
  console.error(`test-cost: ${failed} из ${failed + passed} проверок не прошли`)
  process.exit(1)
}
process.stdout.write(`test-cost: ${passed} проверок — один разбор блоба на синхронизацию, профиль по карточке, списки крона один раз, рейтинг одним чтением, форматтеры\n`)
