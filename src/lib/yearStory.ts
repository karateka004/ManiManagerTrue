/**
 * «Итоги года»: какие факты достойны экрана. Чистые функции — без стора, DOM и часов.
 *
 * Экранов от трёх до шести: первый (сколько дней прожито с Кошелём) и последний
 * (ранг) есть всегда, между ними — до четырёх самых сильных фактов. Мало записей —
 * истории нет вовсе. Суммы считаем в одной валюте: разные не складываются.
 */
import type { Transaction } from '../store/transactions'
import { DAY_MS, parseDay } from './day'
import { findHabits } from './insight-lab'

export type YearFact =
  /** Дни с записью: месяц × 31 + число − 1. */
  | { kind: 'open'; records: number; lit: number[] }
  /** Самая частая покупка по заметкам, нет заметок — самая частая категория (title пуст). */
  | { kind: 'habit'; title: string; categoryId: string; count: number; total: number }
  /** Самый дорогой месяц; months — все двенадцать, 0…1 от него. */
  | { kind: 'month'; month: number; spent: number; months: number[] }
  /** День, когда на покупки ушло больше всего. parts — покупки, крупные первыми. */
  | { kind: 'day'; at: number; spent: number; count: number; parts: { categoryId: string; share: number }[] }
  | { kind: 'left'; left: number; share: number }
  | { kind: 'streak'; days: number }
  | { kind: 'end'; records: number; days: number; streak: number; level: number }

export type YearKind = YearFact['kind']
export type YearOf<K extends YearKind> = Extract<YearFact, { kind: K }>

export interface YearInput {
  transactions: readonly Transaction[]
  year: number
  now: number
  /** Основная валюта; если пишут чаще в другой — считаем в той. */
  currency: string
  /** Регулярный платёж: аренда и подписки — не привычка и не щедрый день. */
  isRegular?: (t: Transaction) => boolean
  /** Рекорд серии (стор) и дни, в которые что-то записывали: 'ГГГГ-ММ-ДД'. */
  best: number
  recordDays: ReadonlySet<string>
  level: number
}
export interface YearStory {
  year: number
  currency: string
  facts: YearFact[]
}

const MIN_RECORDS = 5
const MIN_DAYS = 3
const MAX_FACTS = 4

const cents = (v: number) => Math.round(v * 100) / 100

export function buildYearStory(x: YearInput): YearStory | null {
  const from = +new Date(x.year, 0, 1)
  const to = +new Date(x.year + 1, 0, 1)
  const list: { tx: Transaction; day: number }[] = []
  const days = new Set<number>()
  const inCurrency = new Map<string, number>()
  let first = Infinity
  for (const tx of x.transactions) {
    if (tx.adjust) continue
    const day = parseDay(tx.date)
    if (day < first) first = day
    // Записанное наперёд — ещё не прожито.
    if (!(day >= from && day < to && day <= x.now)) continue
    list.push({ tx, day })
    days.add(day)
    const c = tx.currency ?? x.currency
    inCurrency.set(c, (inCurrency.get(c) ?? 0) + 1)
  }
  if (list.length < MIN_RECORDS || days.size < MIN_DAYS) return null

  let currency = x.currency
  for (const [c, n] of inCurrency) if (n > 2 * (inCurrency.get(currency) ?? 0)) currency = c
  const own = list.filter(({ tx }) => (tx.currency ?? x.currency) === currency && Number.isFinite(tx.amount) && tx.amount > 0)
  const buys = own.filter(({ tx }) => tx.type === 'expense' && !x.isRegular?.(tx))

  const lit = [...days].map((d) => new Date(d)).map((d) => d.getMonth() * 31 + d.getDate() - 1).sort((a, b) => a - b)
  const streak = bestStreak(x, first >= from)
  const pool: [YearFact, number][] = []
  const add = (f: YearFact | null, score: number) => f && pool.push([f, score])

  const habit = findHabit(buys)
  add(habit, habit ? (habit.title ? 92 : 58) + Math.min(6, habit.count / 25) : 0)
  add(topMonth(own), 80)
  const day = topDay(buys, days.size)
  add(day, day ? (day.count > 1 ? 70 : 52) + Math.min(6, day.count) : 0)
  add(leftOver(own), 84)
  add(streak >= 3 ? { kind: 'streak', days: streak } : null, 56 + Math.min(34, streak))

  const best = new Set([...pool].sort((a, b) => b[1] - a[1]).slice(0, MAX_FACTS).map((p) => p[0]))
  return {
    year: x.year,
    currency,
    facts: [
      { kind: 'open', records: list.length, lit },
      ...pool.map((p) => p[0]).filter((f) => best.has(f)),
      { kind: 'end', records: list.length, days: days.size, streak, level: x.level },
    ],
  }
}

type Row = { tx: Transaction; day: number }

function findHabit(buys: Row[]): YearOf<'habit'> | null {
  // Важна частота, а не сумма: «кофе 126 раз» говорит о годе больше, чем «мебель 4 раза».
  let top: YearOf<'habit'> | null = null
  for (const h of findHabits(buys)) if (h.count >= 6 && h.count > (top?.count ?? 0)) top = { kind: 'habit', title: h.title, categoryId: h.categoryId, count: h.count, total: h.total }
  if (top) return top
  const by = new Map<string, { n: number; sum: number; days: Set<number> }>()
  for (const { tx, day } of buys) {
    let c = by.get(tx.categoryId)
    if (!c) by.set(tx.categoryId, (c = { n: 0, sum: 0, days: new Set() }))
    c.n++
    c.sum += tx.amount
    c.days.add(day)
  }
  for (const [id, c] of by) if (c.n >= 5 && c.days.size >= 3 && c.n > (top?.count ?? 0)) top = { kind: 'habit', title: '', categoryId: id, count: c.n, total: cents(c.sum) }
  return top
}

function topMonth(own: Row[]): YearOf<'month'> | null {
  const sums = new Array<number>(12).fill(0)
  for (const { tx, day } of own) if (tx.type === 'expense') sums[new Date(day).getMonth()] += tx.amount
  // Сравнивать нечего: один-два месяца — ещё не хребет.
  if (sums.filter((v) => v > 0).length < 3) return null
  const max = Math.max(...sums)
  return { kind: 'month', month: sums.indexOf(max), spent: cents(max), months: sums.map((v) => Math.round((v / max) * 1000) / 1000) }
}

function topDay(buys: Row[], tracked: number): YearOf<'day'> | null {
  if (tracked < 5 || buys.length < 6) return null
  const by = new Map<number, Transaction[]>()
  for (const { tx, day } of buys) by.set(day, [...(by.get(day) ?? []), tx])
  if (by.size < 4) return null
  let at = 0
  let spent = 0
  for (const [d, txs] of by) {
    const s = txs.reduce((a, t) => a + t.amount, 0)
    if (s > spent) [at, spent] = [d, s]
  }
  const parts = [...by.get(at)!].sort((a, b) => b.amount - a.amount)
  return { kind: 'day', at, spent: cents(spent), count: parts.length, parts: parts.slice(0, 9).map((t) => ({ categoryId: t.categoryId, share: t.amount / parts[0].amount })) }
}

function leftOver(own: Row[]): YearOf<'left'> | null {
  let income = 0
  let spent = 0
  const months = new Set<number>()
  for (const { tx, day } of own) {
    if (tx.type === 'income') {
      income += tx.amount
      months.add(new Date(day).getMonth())
    } else spent += tx.amount
  }
  const left = income - spent
  // Один доход без трат — не «осталось», а «ещё не записано».
  if (months.size < 2 || spent < income * 0.05 || left < income * 0.01) return null
  return { kind: 'left', left: cents(left), share: left / income }
}

/** Рекорд серии за год: пришёл в этом году — рекорд стора целиком его, иначе считаем по дням записи. */
function bestStreak(x: YearInput, thisYear: boolean): number {
  let run = 0
  let best = 0
  let prev = -2
  for (const k of [...x.recordDays].sort()) {
    if (!k.startsWith(x.year + '-')) continue
    const n = Math.round(Date.parse(k + 'T00:00:00Z') / DAY_MS)
    run = n === prev + 1 ? run + 1 : 1
    prev = n
    if (run > best) best = run
  }
  return thisYear ? Math.max(best, x.best) : best
}
