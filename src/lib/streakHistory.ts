/**
 * Серия записей по истории операций (2.16) — ленивый чанк: его грузит
 * refreshStreak стора в простое после запуска, облака и записей бота, а не
 * стартовый код. Засчитать день при записи (lib/streakCredit) история не нужна.
 *
 * Дни записи — по моменту создания операции (хвост id, shared/stamp.ts), а не
 * по её дате: трата «задним числом» засчитывает день, в который её записали.
 * Поэтому запись бота, слитая позже, двигает серию задним числом, а давно
 * пишущие получают серию по истории — без наград за прошлые дни.
 */

import dayjs from 'dayjs'
import { createdAtOf, isImportedId } from '../../shared/stamp'
import { effectiveStreak, type StreakState } from './streak'
import { creditToday, type StreakCredit, type StreakPatch, type StreakSlice } from './streakCredit'
import { freezesLeft } from './season'

const dayKey = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')

/** Местный день момента `at`, YYYY-MM-DD. Без dayjs: зовётся на каждую операцию. */
export function localDay(at: number): string {
  const d = new Date(at)
  const m = d.getMonth() + 1
  const day = d.getDate()
  return `${d.getFullYear()}-${m < 10 ? '0' : ''}${m}-${day < 10 ? '0' : ''}${day}`
}

/** Соседний день строкой (через Date: переход на летнее время сдвигает сутки). */
function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDay(+new Date(y, m - 1, d + delta, 12))
}

export interface RecordLike {
  id: string
  adjust?: boolean
}

/**
 * Местные дни, в которые человек что-то записал, — по моменту создания (хвост
 * id). Не считаются: корректировки «Сверить баланс» (`adjust`), операции из
 * файла ('imp_…') и id не нашего формата.
 */
export function recordDays(transactions: readonly RecordLike[], now = Date.now()): Set<string> {
  const out = new Set<string>()
  for (const t of transactions) {
    if (!t || t.adjust || isImportedId(t.id)) continue
    const at = createdAtOf(t.id, now)
    if (at !== null) out.add(localDay(at))
  }
  return out
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const FROZEN_RE = /^\d{4}-frz-(\d{4}-\d{2}-\d{2})$/

/**
 * Серия по истории: дни записи + дни окошек адвента, открытых в свой день
 * (ключ 'YYYY-MM-DD' без ':late'); день, спасённый заморозкой (ключ
 * '2026-frz-…'), мостит пропуск, но в счёт не идёт — как в nextStreak.
 * null — отрезок не кончается ни сегодня, ни вчера (серии по истории нет).
 */
export function derivedStreak(
  records: ReadonlySet<string>,
  advent: readonly string[] = [],
  now = dayjs(),
): { count: number; last: string } | null {
  const days = new Set(records)
  const bridges = new Set<string>()
  for (const k of advent) {
    if (DAY_RE.test(k)) days.add(k)
    else {
      const m = FROZEN_RE.exec(k)
      if (m) bridges.add(m[1])
    }
  }
  const today = dayKey(now)
  const last = days.has(today) ? today : days.has(dayKey(now.subtract(1, 'day'))) ? dayKey(now.subtract(1, 'day')) : null
  if (!last) return null
  let count = 0
  for (let k = last; ; k = shiftDay(k, -1)) {
    if (days.has(k)) count++
    else if (!bridges.has(k)) break
  }
  return { count, last }
}

/** Самый длинный отрезок дней подряд (для рекорда серии). */
export function longestRun(days: Iterable<string>): number {
  const sorted = [...new Set(days)].filter((k) => DAY_RE.test(k)).sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const k of sorted) {
    run = prev && shiftDay(prev, 1) === k ? run + 1 : 1
    if (run > best) best = run
    prev = k
  }
  return best
}

/** Дни серии по истории (записи + окошки адвента) — для рекорда. */
export function streakHistoryDays(records: ReadonlySet<string>, advent: readonly string[] = []): string[] {
  const out = [...records]
  for (const k of advent) if (DAY_RE.test(k)) out.push(k)
  return out
}

/**
 * Привести серию к истории — после загрузки, облачного слияния и записей бота.
 *  - Сегодня есть запись, а день не засчитан (запись бота, слитая сейчас; запись
 *    с другого телефона) — засчитать сегодня С наградой.
 *  - Серия по истории жива и длиннее текущей (вчерашняя запись бота пришла после
 *    сегодняшней записи; давно пишущий открыл 2.16) — поднять счёт и рекорд БЕЗ
 *    наград за прошлые дни.
 * Идемпотентна; без изменений — null.
 */
export function refreshStreakPatch(
  s: StreakSlice,
  now: Date = new Date(),
  rnd: () => number = Math.random,
): { patch: StreakPatch; credit: StreakCredit | null } | null {
  const at = dayjs(now)
  const records = recordDays(s.transactions, +now)
  const today = at.format('YYYY-MM-DD')
  const derived = derivedStreak(records, s.advent, at)
  const history = longestRun(streakHistoryDays(records, s.advent))
  if (records.has(today) && s.streak.lastClaim !== today) {
    // История до сегодня длиннее продолжения (вчерашняя и сегодняшняя записи
    // бота пришли разом) — день засчитывается её длиной.
    const c = creditToday(s, now, rnd, derived?.last === today ? derived.count : 0)
    if (c) {
      const st = c.patch.streak as StreakState
      c.patch.streak = { ...st, best: Math.max(st.best, history) }
      return c
    }
  }
  const st = s.streak
  let count = st.count
  let lastClaim = st.lastClaim
  if (derived) {
    const yesterday = at.subtract(1, 'day').format('YYYY-MM-DD')
    // Сегодня засчитано без записи (окошком или плиткой до 2.16), история —
    // по вчера: сегодняшний день сверху.
    const target = derived.last === yesterday && st.lastClaim === today ? derived.count + 1 : derived.count
    const targetLast = derived.last === yesterday && st.lastClaim === today ? today : derived.last
    const alive = effectiveStreak(st, at, freezesLeft(s.advent, now))
    if (target > alive && (!st.lastClaim || targetLast >= st.lastClaim)) {
      count = target
      lastClaim = targetLast
    }
  }
  const best = Math.max(st.best, count, history)
  if (count === st.count && lastClaim === st.lastClaim && best === st.best) return null
  return { patch: { streak: { count, best, lastClaim } }, credit: null }
}

/**
 * Снять засчитанный день («Отменить» сразу после записи): вернуть монеты и опыт
 * дня и прежнюю серию. Не снимаем, если выпала вещь-подарок (она уже в
 * купленном, могла быть надета) или день с тех пор засчитан заново.
 */
export function undoCreditPatch(s: Omit<StreakSlice, 'transactions' | 'owned'>, c: StreakCredit): StreakPatch | null {
  if (c.gift || s.streak.lastClaim !== c.day || s.streak.count !== c.count) return null
  const keys = new Set(c.frozenKeys)
  return {
    streak: c.prev,
    coins: Math.max(0, s.coins - c.coins),
    bonusXp: Math.max(0, s.bonusXp - c.xp),
    ...(keys.size ? { advent: s.advent.filter((k) => !keys.has(k)) } : {}),
  }
}
