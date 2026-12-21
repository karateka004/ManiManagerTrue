/**
 * Уведомление о лимите категории: бот пишет, когда траты месяца дошли до 80 %
 * лимита и когда лимит превышен. Раньше это было видно только в приложении и в
 * ответе бота на запись — а кто записывает в приложении, узнавал о перерасходе,
 * только открыв «Планирование».
 *
 * КОГДА. При синхронизации приложения (`/data/put`): считаем уровни по новому
 * снимку и сравниваем с меткой `limal:<id>` = { m: 'ГГГГ-ММ', s: { категория: 80|100 } }.
 * Уровень вырос — пишем один раз на порог в месяц. Новый месяц — всё с нуля.
 *
 * НЕ ПИШЕМ: тем, кто выключил напоминания или кому бот писать не может; в первый
 * раз, когда метки ещё нет (выкат не должен разом сообщить всем о давно
 * превышенных лимитах — запоминаем как есть); когда запись сделана в боте — там
 * лимит уже назван в ответе (`noteLimitLevels` молча двигает метку).
 */
import type { Env } from './env'
import type { ParsedBlob } from './analytics'
import { APP_URL, BTN_OPEN } from './app'
import { dayOfDate, todayOf, type UserContext } from './context'
import { CATEGORY_EN, plural, roundMoney } from './facts'
import { formatMoney } from './money'
import { extrasAllowed, localDay, markUnreachable, reminderClock } from './reminders'
import { escapeHtml, sendMessage } from './tg'
import { DEFAULT_CATEGORIES } from '../../shared/categories'

export const LIMIT_ALERT_PREFIX = 'limal:'
const DAY_MS = 86_400_000
export type LimitLevel = 0 | 80 | 100

export interface LimitState {
  id: string
  name: string
  limit: number
  spent: number
  level: LimitLevel
}

const levelOf = (spent: number, limit: number): LimitLevel => (spent > limit ? 100 : spent >= limit * 0.8 ? 80 : 0)
const monthKeyOf = (day: number) => {
  const d = new Date(day * DAY_MS)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * Пояс, в котором считаем месяц лимитов, — как у напоминаний и выжимки бота:
 * присланный приложением, без него — по основной валюте, иначе МСК. Иначе у
 * живущих западнее вечер последнего числа уже считался новым месяцем, а
 * восточнее первые часы нового — ещё старым.
 */
const zoneFor = (state: Record<string, unknown>, tz: unknown): number => reminderClock(tz, state.currency).tz

/**
 * Лимиты и траты месяца по снимку приложения (основная валюта, без корректировок).
 * `tz` — пояс из приложения (минуты от UTC); нет — по валюте, иначе МСК.
 */
export function limitStates(
  state: Record<string, unknown>,
  nowMs: number,
  tz?: unknown,
): { rows: LimitState[]; currency?: string; lang: 'ru' | 'en'; daysLeft: number } {
  const zone = zoneFor(state, tz)
  const today = localDay(nowMs, zone)
  const month = monthKeyOf(today)
  const currency = typeof state.currency === 'string' ? state.currency : undefined
  const lang = state.lang === 'en' ? 'en' : 'ru'
  const budgets = state.budgets && typeof state.budgets === 'object' ? (state.budgets as Record<string, unknown>) : {}
  const limits = Object.entries(budgets).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0) as [string, number][]
  const d = new Date(today * DAY_MS)
  const daysLeft = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() - d.getUTCDate() + 1
  if (!limits.length) return { rows: [], currency, lang, daysLeft }

  const spent = new Map<string, number>()
  const txs = Array.isArray(state.transactions) ? (state.transactions as Record<string, unknown>[]) : []
  for (const t of txs) {
    if (!t || t.type !== 'expense' || t.adjust === true) continue
    if (typeof t.currency === 'string' && t.currency !== currency) continue
    const amount = Number(t.amount)
    const id = typeof t.categoryId === 'string' ? t.categoryId : ''
    if (!id || !(amount > 0) || typeof t.date !== 'string') continue
    const day = dayOfDate(t.date, zone)
    if (!Number.isFinite(day) || monthKeyOf(day) !== month || day > today) continue
    spent.set(id, (spent.get(id) ?? 0) + amount)
  }
  const names = new Map<string, string>(DEFAULT_CATEGORIES.map((c) => [c.id, (lang === 'en' && CATEGORY_EN[c.id]) || c.name]))
  for (const c of (Array.isArray(state.customCategories) ? state.customCategories : []) as { id?: unknown; name?: unknown }[]) {
    if (typeof c?.id === 'string' && typeof c?.name === 'string') names.set(c.id, c.name.slice(0, 40))
  }
  const rows = limits.map(([id, limit]) => {
    const s = spent.get(id) ?? 0
    return { id, name: names.get(id) ?? id, limit, spent: s, level: levelOf(s, limit) }
  })
  return { rows, currency, lang, daysLeft }
}

interface Mark {
  m: string
  s: Record<string, number>
}

async function readMark(env: Env, id: string | number): Promise<Mark | null> {
  try {
    const raw = await env.REFERRALS.get(`${LIMIT_ALERT_PREFIX}${id}`)
    const v = raw ? (JSON.parse(raw) as Mark) : null
    return v && typeof v.m === 'string' && v.s && typeof v.s === 'object' ? v : null
  } catch {
    return null
  }
}

const marksOf = (rows: { id: string; level: LimitLevel }[]) => Object.fromEntries(rows.filter((r) => r.level > 0).map((r) => [r.id, r.level]))
const sameMarks = (a: Record<string, number>, b: Record<string, number>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v)

export function limitAlertText(r: LimitState, currency: string | undefined, lang: 'ru' | 'en', daysLeft: number): string {
  const money = (n: number) => formatMoney(roundMoney(n), currency)
  const name = escapeHtml(r.name)
  if (r.level === 100) {
    return lang === 'en'
      ? `🚫 <b>“${name}” limit exceeded</b>\nSpent ${money(r.spent)} of ${money(r.limit)} — over by ${money(r.spent - r.limit)}.`
      : `🚫 <b>Лимит «${name}» превышен</b>\nПотрачено ${money(r.spent)} из ${money(r.limit)} — сверх на ${money(r.spent - r.limit)}.`
  }
  const pct = Math.round((r.spent / r.limit) * 100)
  return lang === 'en'
    ? `⚠️ <b>“${name}” limit: ${pct}% used</b>\n${money(r.limit - r.spent)} left for ${daysLeft} d.`
    : `⚠️ <b>Лимит «${name}»: уже ${pct}%</b>\nОсталось ${money(r.limit - r.spent)} на ${plural(daysLeft, ['день', 'дня', 'дней'])}.`
}

/**
 * После синхронизации приложения: написать о лимитах, уровень которых вырос.
 * `tz` — пояс человека из той же синхронизации (минуты от UTC); месяц — по нему.
 * `blob` — снимок строкой или уже разобранный (/data/put разбирает его один раз:
 * у кого лимитов нет, тех отсеивает `limitStates` — пустые строки, без записи).
 */
export async function checkLimitAlerts(
  env: Env,
  id: string | number,
  blob: string | ParsedBlob,
  nowMs: number,
  tz?: unknown,
): Promise<number> {
  let state: Record<string, unknown> | undefined
  if (typeof blob === 'string') {
    try {
      // Дёшево отсеять тех, у кого лимитов нет вовсе, — не разбирая весь снимок.
      if (!/"budgets":\{"/.test(blob)) return 0
      state = (JSON.parse(blob) as { state?: Record<string, unknown> })?.state
    } catch {
      return 0
    }
  } else state = blob?.state as Record<string, unknown> | undefined
  if (!state || typeof state !== 'object' || state.demoMode === true) return 0
  const { rows, currency, lang, daysLeft } = limitStates(state, nowMs, tz)
  if (!rows.length) return 0
  const month = monthKeyOf(localDay(nowMs, zoneFor(state, tz)))
  const now = marksOf(rows)
  const mark = await readMark(env, id)
  const key = `${LIMIT_ALERT_PREFIX}${id}`
  // Первой метки нет — запоминаем как есть и молчим (см. шапку файла).
  if (!mark) {
    await env.REFERRALS.put(key, JSON.stringify({ m: month, s: now } satisfies Mark))
    return 0
  }
  const before = mark.m === month ? mark.s : {}
  const grown = rows.filter((r) => r.level > (before[r.id] ?? 0))
  // Метка хранит достигнутое за месяц: удалил трату — второй раз о том же пороге не пишем.
  const next: Record<string, number> = { ...before }
  for (const r of grown) next[r.id] = r.level
  if (mark.m !== month || !sameMarks(before, next)) await env.REFERRALS.put(key, JSON.stringify({ m: month, s: next } satisfies Mark))
  if (!grown.length || !extrasAllowed(env, id)) return 0

  const choice = await env.REFERRALS.get(`remind:${id}`)
  if (choice === '0' || choice === 'b' || choice === 'n') return 0
  const text = grown
    .sort((a, b) => b.level - a.level)
    .slice(0, 3)
    .map((r) => limitAlertText(r, currency, lang, daysLeft))
    .join('\n\n')
  const r = await sendMessage(env, id, text, { inline_keyboard: [[{ text: BTN_OPEN, web_app: { url: APP_URL } }]] })
  if (r.status === 403) await markUnreachable(env, String(id), r.description)
  return r.ok ? grown.length : 0
}

/** Запись через бота: лимит уже назван в ответе — молча двигаем метку. */
export async function noteLimitLevels(env: Env, id: string | number, ctx: UserContext, nowMs: number): Promise<void> {
  if (!ctx.limits.length) return
  // Месяц — местный, в поясе выжимки: тот же, за который в ней посчитаны траты.
  const month = monthKeyOf(todayOf(ctx, nowMs))
  const rows = ctx.limits.map((l) => ({ id: l.id, level: levelOf(ctx.byCategory.find((c) => c.id === l.id)?.sum ?? l.spent, l.limit) }))
  const mark = await readMark(env, id)
  const before = mark && mark.m === month ? mark.s : {}
  const next: Record<string, number> = { ...before }
  for (const r of rows) if (r.level > (next[r.id] ?? 0)) next[r.id] = r.level
  if (mark && mark.m === month && sameMarks(before, next)) return
  await env.REFERRALS.put(`${LIMIT_ALERT_PREFIX}${id}`, JSON.stringify({ m: month, s: next } satisfies Mark))
}
