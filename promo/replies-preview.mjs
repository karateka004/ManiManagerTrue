/**
 * Чат с ботом для карточки предпросмотра (ru и en) — ответы настоящим кодом воркера, без модели:
 * так ответят любому, без Кошель+.
 *
 *   node --import ./worker/scripts/ts-resolve.mjs promo/replies-preview.mjs → promo/out/previews/chat.json
 */
import { mkdirSync, writeFileSync } from 'node:fs'

let NOW = Date.UTC(2026, 10, 18, 7, 12)
Date.now = () => NOW
const { handleTgUpdate } = await import('../worker/src/bot.ts')

class FakeKV {
  constructor() { this.m = new Map() }
  async get(k) { return this.m.get(k)?.value ?? null }
  async getWithMetadata(k) { const v = this.m.get(k); return v ? { value: v.value, metadata: v.metadata } : { value: null, metadata: null } }
  async put(k, value, opts) { this.m.set(k, { value: String(value), metadata: opts?.metadata ?? null }) }
  async delete(k) { this.m.delete(k) }
  async list({ prefix = '' } = {}) { return { keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true } }
}
const SAY = {
  ru: [['Ушло 5 на кофе', 8, 12], ['Такси до работы за 12', 8, 40], ['Сколько я потратил сегодня?', 19, 5]],
  en: [['Spent 5 on coffee', 8, 12], ['Taxi to work for 12', 8, 40], ['How much did I spend today?', 19, 5]],
}
const out = {}
for (const lang of ['ru', 'en']) {
  const at = (day, h = 12) => new Date(Date.UTC(2026, 10, day, h - 1)).toISOString()
  const txs = []
  const add = (type, categoryId, amount, day) => txs.push({ id: `t${txs.length}`, type, categoryId, amount, date: at(day), currency: 'USD' })
  add('income', 'salary', 3250, 5)
  add('expense', 'home', 800, 3)
  for (let d = 1; d < 18; d++) add('expense', d % 3 ? 'food' : 'cafe', d % 3 ? 34 : 12, d)
  const kv = new FakeKV()
  const spent = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  await kv.put('data:777', JSON.stringify({ blob: JSON.stringify({ state: { currency: 'USD', lang, monthlyBudget: spent + 60 * 13, transactions: txs }, version: 24 }), updatedAt: NOW }), { metadata: { tz: -60, lang } })
  const sent = []
  globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').pop()
    const body = init?.body ? JSON.parse(init.body) : {}
    if (method === 'sendMessage') sent.push({ text: body.text, buttons: body.reply_markup?.inline_keyboard?.map((r) => r.map((b) => b.text)) ?? [] })
    return new Response(JSON.stringify({ ok: true, result: { message_id: 5 } }), { status: 200 })
  }
  const env = { BOT_TOKEN: 'x', OWNER_CHAT_ID: '1', REFERRALS: kv }
  out[lang] = []
  for (const [text, h, m] of SAY[lang]) {
    NOW = Date.UTC(2026, 10, 18, h - 1, m)
    sent.length = 0
    await handleTgUpdate({ message: { message_id: 1, date: NOW / 1000, chat: { id: 777, type: 'private' }, from: { id: 777, first_name: 'A', language_code: lang }, text } }, env)
    out[lang].push({ me: text, at: `${h}:${String(m).padStart(2, '0')}`, bot: sent.map((q) => ({ ...q })) })
  }
}
mkdirSync(new URL('./out/previews/', import.meta.url), { recursive: true })
writeFileSync(new URL('./out/previews/chat.json', import.meta.url), JSON.stringify(out, null, 1))
console.log(JSON.stringify(out, null, 1))
