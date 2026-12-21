/**
 * «Пора записать» от бота: в день регулярного платежа (аренда, связь, подписка)
 * бот предлагает внести его одной кнопкой.
 *
 * Сами платежи находит тот же расчёт, что в приложении (shared/recurring.ts:
 * одна сумма в одной категории примерно раз в месяц, три раза и больше). В
 * приложении подсказка «Пора записать» уже есть — но её видит только тот, кто
 * открыл Главную; бот приносит её в чат.
 *
 * КОМУ И КОГДА. В вечерний час-слот человека (тот же, что у напоминаний), тем,
 * кто был за последние 10 дней и у кого достаточно записей, чтобы повтор было
 * из чего увидеть. Об одном сроке одного платежа — один раз (`recur:<id>`).
 * Срок прошёл больше трёх дней назад — молчим: платёж, видимо, закончился.
 * Выключенные напоминания — тоже молчим. Кому ушло предложение, тому в этот
 * вечер обычное напоминание не идёт.
 */
import type { Env } from './env'
import { DATA_PREFIX, type DataMeta } from './analytics'
import { readInbox } from './inbox'
import { DAY_MS } from './days'
import { CATEGORY_EN } from './facts'
import { formatMoney } from './money'
import { extrasAllowed, REM_SLOTS, localHour, markUnreachable, readChoices, reminderClock, slotForId } from './reminders'
import { escapeHtml, sendMessage } from './tg'
import { DEFAULT_CATEGORIES, type Category } from '../../shared/categories'
import { buildRecurring, cleanManual, type ManualRecur, type RecurTx, type Recurring } from '../../shared/recurring'

export const RECUR_PREFIX = 'recur:'
/** Срок прошёл больше стольких дней назад — уже не предлагаем. */
export const RECUR_FRESH_DAYS = 3
const ACTIVE_WINDOW_DAYS = 10
/** Меньше записей — трёх повторов с месячным шагом там быть не может. */
const MIN_OPS = 6
const MAX_ITEMS = 3
const MARK_TTL = 45 * 86_400
/** Блобов за один запуск крона: потолок подзапросов вызова. */
const MAX_READS = 300

export interface DueItem {
  /** Ключ платежа (категория|сумма в копейках). */
  k: string
  /** День срока (номер суток). */
  d: number
  amount: number
  categoryId: string
  title: string
  currency?: string
}

interface Mark {
  /** О каком сроке каждого платежа уже писали. */
  p: Record<string, number>
  /** Платежи последнего сообщения — кнопки ссылаются на них по номеру. */
  items: DueItem[]
}

/** Дата операции как местный календарный день 'ГГГГ-ММ-ДД' (пояс — минуты от UTC). */
const localDate = (date: string, tz: number): string => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  const ms = Date.parse(date)
  return Number.isFinite(ms) ? new Date(ms + tz * 60_000).toISOString().slice(0, 10) : ''
}

/**
 * Платежи, срок которых подошёл, по снимку приложения и очереди бота.
 * Воркер живёт в UTC: даты переводим в местные дни и считаем, будто UTC — местное время.
 */
export function duePayments(
  state: Record<string, unknown>,
  inbox: { type: string; amount: number; categoryId: string; date: string; note?: string; currency?: string }[],
  nowMs: number,
  tz: number,
): { items: DueItem[]; all: Recurring[]; names: Map<string, string>; currency?: string; lang: 'ru' | 'en' } {
  const currency = typeof state.currency === 'string' ? state.currency : undefined
  const lang = state.lang === 'en' ? 'en' : 'ru'
  const byId = new Map<string, Category>(DEFAULT_CATEGORIES.map((c) => [c.id, c]))
  const names = new Map<string, string>(DEFAULT_CATEGORIES.map((c) => [c.id, (lang === 'en' && CATEGORY_EN[c.id]) || c.name]))
  for (const c of (Array.isArray(state.customCategories) ? state.customCategories : []) as Category[]) {
    if (typeof c?.id === 'string' && typeof c?.name === 'string') {
      byId.set(c.id, c)
      names.set(c.id, c.name.slice(0, 40))
    }
  }
  const history: RecurTx[] = []
  const txs = Array.isArray(state.transactions) ? (state.transactions as Record<string, unknown>[]) : []
  for (const t of [...txs, ...inbox] as Record<string, unknown>[]) {
    if (!t || t.type !== 'expense' || t.adjust === true || typeof t.date !== 'string' || typeof t.categoryId !== 'string') continue
    const amount = Number(t.amount)
    const date = localDate(t.date, tz)
    if (!(amount > 0) || !date) continue
    history.push({
      type: 'expense',
      amount,
      categoryId: t.categoryId,
      date,
      ...(typeof t.note === 'string' ? { note: t.note } : {}),
      ...(typeof t.currency === 'string' ? { currency: t.currency } : {}),
    })
  }
  const localNow = nowMs + tz * 60_000
  const today = Math.floor(localNow / DAY_MS)
  const manual = (Array.isArray(state.recurringManual) ? state.recurringManual : [])
    .map(cleanManual)
    .filter((x): x is ManualRecur => !!x)
  const all = buildRecurring(history, localNow, byId, currency ?? '', manual)
  const items = all
    .filter((r) => r.due && today - Math.floor(r.nextDay / DAY_MS) <= RECUR_FRESH_DAYS)
    .slice(0, MAX_ITEMS)
    .map((r) => ({
      k: r.id,
      d: Math.floor(r.nextDay / DAY_MS),
      amount: r.amount,
      categoryId: r.categoryId,
      title: r.title || names.get(r.categoryId) || r.categoryId,
      ...(r.currency ? { currency: r.currency } : {}),
    }))
  return { items, all, names, currency, lang }
}

export async function readRecurMark(env: Env, id: string | number): Promise<Mark> {
  try {
    const v = JSON.parse((await env.REFERRALS.get(`${RECUR_PREFIX}${id}`)) || 'null') as Mark | null
    if (v && v.p && typeof v.p === 'object' && Array.isArray(v.items)) return v
  } catch {
    /* битая метка — как будто её нет */
  }
  return { p: {}, items: [] }
}

export const writeRecurMark = (env: Env, id: string | number, mark: Mark) =>
  env.REFERRALS.put(`${RECUR_PREFIX}${id}`, JSON.stringify(mark), { expirationTtl: MARK_TTL })

export function recurButtonText(it: DueItem, lang: 'ru' | 'en'): string {
  const label = `${it.title} ${formatMoney(it.amount, it.currency)}`
  return (lang === 'en' ? 'Log: ' : 'Записать: ') + (label.length > 40 ? label.slice(0, 39) + '…' : label)
}

/** Клавиатура предложения: по кнопке на платёж (кроме уже записанных) и «Не сейчас». */
export function recurKeyboard(items: DueItem[], lang: 'ru' | 'en', done: ReadonlySet<number> = new Set()) {
  const rows = items.flatMap((it, i) => (done.has(i) ? [] : [[{ text: recurButtonText(it, lang), callback_data: `g:${i}` }]]))
  if (!rows.length) return { inline_keyboard: [] }
  return { inline_keyboard: [...rows, [{ text: lang === 'en' ? 'Not now' : 'Не сейчас', callback_data: 'g:x' }]] }
}

export function recurText(items: DueItem[], lang: 'ru' | 'en'): string {
  const line = (it: DueItem) => `• ${escapeHtml(it.title)} — ${formatMoney(it.amount, it.currency)}`
  if (lang === 'en') {
    return `🔁 <b>${items.length > 1 ? 'Regular payments are due' : 'A regular payment is due'}</b>\n${items.map(line).join('\n')}\n\nLog ${items.length > 1 ? 'them' : 'it'} in one tap?`
  }
  return `🔁 <b>${items.length > 1 ? 'Пора записать регулярные платежи' : 'Пора записать регулярный платёж'}</b>\n${items.map(line).join('\n')}\n\nЗаписать одним нажатием?`
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Крон каждый час: предложить платежи тем, у кого сейчас их вечерний час. Возвращает, кому ушло. */
export async function runRecurringPrompts(env: Env, nowMs: number, skip?: ReadonlySet<string>): Promise<Set<string>> {
  const sent = new Set<string>()
  if ((env.REMINDERS_MODE ?? 'off').trim() !== 'all') return sent

  const due: { id: string; tz: number; rm?: number }[] = []
  let cursor: string | undefined
  do {
    const page: KVNamespaceListResult<DataMeta> = await env.REFERRALS.list<DataMeta>({ prefix: DATA_PREFIX, cursor })
    for (const k of page.keys) {
      const id = k.name.slice(DATA_PREFIX.length)
      const m = k.metadata
      if (!id || !/^\d+$/.test(id) || skip?.has(id) || !m || !extrasAllowed(env, id)) continue
      if ((m.c?.ops ?? 0) < MIN_OPS) continue
      const seen = Math.max(typeof m.updatedAt === 'number' ? m.updatedAt : 0, typeof m.seen === 'number' ? m.seen : 0)
      if (!(seen > nowMs - ACTIVE_WINDOW_DAYS * DAY_MS)) continue
      const clock = reminderClock(m.tz, m.c?.cur)
      if (localHour(nowMs, clock.tz) !== clock.start + slotForId(id, REM_SLOTS)) continue
      due.push({ id, tz: clock.tz, rm: m.c?.rm })
    }
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  if (!due.length) return sent

  const choices = await readChoices(env)
  for (const c of due.slice(0, MAX_READS)) {
    try {
      if (await promptOne(env, c, nowMs, choices)) {
        sent.add(c.id)
        await sleep(40)
      }
    } catch (e) {
      console.error('[recurring] не отправлено', e)
    }
  }
  if (sent.size) console.log(`[recurring] предложений отправлено: ${sent.size}`)
  return sent
}

async function promptOne(
  env: Env,
  c: { id: string; tz: number; rm?: number },
  nowMs: number,
  choices: Map<string, string | null>,
): Promise<boolean> {
  const listed = choices.get(c.id)
  const choice = listed === undefined ? null : listed ?? (await env.REFERRALS.get(`remind:${c.id}`))
  if (choice === '0' || choice === 'b' || choice === 'n') return false
  if (choice !== '1' && c.rm === 0) return false

  const state = await readState(env, c.id)
  if (!state || state.demoMode === true) return false
  const inbox = await readInbox(env, c.id)
  const { items, lang } = duePayments(state, inbox.items, nowMs, c.tz)
  if (!items.length) return false
  const mark = await readRecurMark(env, c.id)
  const fresh = items.filter((it) => mark.p[it.k] !== it.d)
  if (!fresh.length) return false

  const r = await sendMessage(env, c.id, recurText(fresh, lang), recurKeyboard(fresh, lang))
  if (r.status === 403) {
    await markUnreachable(env, c.id, r.description)
    return false
  }
  if (!r.ok) return false
  // Метку пишем после отправки: не дошло — предложим в следующий вечер.
  const p: Record<string, number> = {}
  for (const it of items) p[it.k] = mark.p[it.k] ?? it.d
  for (const it of fresh) p[it.k] = it.d
  await writeRecurMark(env, c.id, { p, items: fresh })
  return true
}

/** Состояние приложения из облака; null — блоба нет или он битый. */
export async function readState(env: Env, id: string | number): Promise<Record<string, unknown> | null> {
  try {
    const raw = await env.REFERRALS.get(`${DATA_PREFIX}${id}`)
    if (!raw) return null
    const state = (JSON.parse(String((JSON.parse(raw) as { blob?: string }).blob ?? '')) as { state?: Record<string, unknown> })?.state
    return state && typeof state === 'object' ? state : null
  } catch {
    return null
  }
}
