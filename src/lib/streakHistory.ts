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
import { effectiveStreak, streakReward, type StreakState } from './streak'
import { creditToday, type StreakCredit, type StreakPatch, type StreakSlice } from './streakCredit'
import { freezeKey, freezesLeft, season } from './season'
import { STREAK_GIFTS, pickGift } from './rewards'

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

/** Дни серии по истории (записи + окошки в свой день) и дни, спасённые заморозкой. */
function historyDays(records: ReadonlySet<string>, advent: readonly string[]) {
  const days = new Set(records)
  const bridges = new Set<string>()
  for (const k of advent) {
    if (DAY_RE.test(k)) days.add(k)
    else {
      const m = FROZEN_RE.exec(k)
      if (m) bridges.add(m[1])
    }
  }
  return { days, bridges }
}

/**
 * Серия по истории: дни записи + дни окошек адвента, открытых в свой день
 * (ключ 'YYYY-MM-DD' без ':late'); день, спасённый заморозкой (ключ
 * '2026-frz-…'), мостит пропуск, но в счёт не идёт — как в nextStreak.
 * `first` — самый ранний день отрезка. null — отрезок не кончается ни сегодня,
 * ни вчера (серии по истории нет).
 */
export function derivedStreak(
  records: ReadonlySet<string>,
  advent: readonly string[] = [],
  now = dayjs(),
): { count: number; last: string; first: string } | null {
  const { days, bridges } = historyDays(records, advent)
  const today = dayKey(now)
  const last = days.has(today) ? today : days.has(dayKey(now.subtract(1, 'day'))) ? dayKey(now.subtract(1, 'day')) : null
  if (!last) return null
  let count = 0
  let first = last
  for (let k = last; ; k = shiftDay(k, -1)) {
    if (days.has(k)) count++
    else if (!bridges.has(k)) break
    first = k
  }
  return { count, last, first }
}

/**
 * Сшить текущую серию (кончается `st.lastClaim`) с отрезком по истории, если
 * между ними пропуск, который закрывают неистраченные заморозки адвента, — как
 * nextStreak при записи в приложении. Без этого запись бота, слитая позже
 * (пропустил день, на следующий записал только боту), рвала серию, которую та
 * же запись в приложении сохранила бы. Дни между ними с записью идут в счёт,
 * спасённые раньше — мостят. null — сшивать нечего или заморозок не хватает.
 */
function stitch(
  st: StreakState,
  derived: { count: number; last: string; first: string },
  records: ReadonlySet<string>,
  advent: readonly string[],
  now: Date,
): { count: number; lastClaim: string; frozenKeys: string[] } | null {
  if (!st.lastClaim || st.count <= 0 || !DAY_RE.test(st.lastClaim) || derived.first <= st.lastClaim) return null
  const { days, bridges } = historyDays(records, advent)
  const freezes = freezesLeft(advent, now)
  const missing: string[] = []
  let covered = 0
  for (let k = shiftDay(st.lastClaim, 1); k < derived.first; k = shiftDay(k, 1)) {
    if (days.has(k)) covered++
    else if (!bridges.has(k)) {
      missing.push(k)
      if (missing.length > freezes) return null
    }
  }
  const year = season(now).year
  return { count: st.count + covered + derived.count, lastClaim: derived.last, frozenKeys: missing.map((d) => freezeKey(year, d)) }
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
  const yesterday = at.subtract(1, 'day').format('YYYY-MM-DD')
  const derived = derivedStreak(records, s.advent, at)
  const joined = derived ? stitch(s.streak, derived, records, s.advent, now) : null
  const history = longestRun(streakHistoryDays(records, s.advent))
  if (records.has(today) && s.streak.lastClaim !== today) {
    let c: { patch: StreakPatch; credit: StreakCredit } | null
    if (joined && joined.lastClaim === today) {
      // Серия сшита через пропуск заморозками: сегодня — её продолжение. Засчитываем
      // от «вчера» сшитой серии, заморозки — в тот же patch (и в отмену).
      const base = { ...s, streak: { count: joined.count - 1, best: s.streak.best, lastClaim: yesterday }, advent: [...s.advent, ...joined.frozenKeys] }
      c = creditToday(base, now, rnd)
      if (c) {
        c.credit.prev = s.streak
        c.credit.frozenKeys = [...joined.frozenKeys, ...c.credit.frozenKeys]
        c.credit.frozen += joined.frozenKeys.length
        if (!c.patch.advent && joined.frozenKeys.length) c.patch.advent = base.advent
      }
    } else {
      // История до сегодня длиннее продолжения (вчерашняя и сегодняшняя записи
      // бота пришли разом) — день засчитывается её длиной.
      c = creditToday(s, now, rnd, derived?.last === today ? derived.count : 0)
    }
    if (c) {
      const st = c.patch.streak as StreakState
      c.patch.streak = { ...st, best: Math.max(st.best, history) }
      return c
    }
  }
  const st = s.streak
  let count = st.count
  let lastClaim = st.lastClaim
  let frozenKeys: string[] = []
  if (derived) {
    // Сегодня засчитано без записи (окошком или плиткой до 2.16), история —
    // по вчера: сегодняшний день сверху.
    const target = joined ? joined.count : derived.last === yesterday && st.lastClaim === today ? derived.count + 1 : derived.count
    const targetLast = joined ? joined.lastClaim : derived.last === yesterday && st.lastClaim === today ? today : derived.last
    const alive = effectiveStreak(st, at, freezesLeft(s.advent, now))
    if (target > alive && (!st.lastClaim || targetLast >= st.lastClaim)) {
      count = target
      lastClaim = targetLast
      if (joined) frozenKeys = joined.frozenKeys
    }
  }
  const best = Math.max(st.best, count, history)
  if (count === st.count && lastClaim === st.lastClaim && best === st.best) return null
  const patch: StreakPatch = { streak: { count, best, lastClaim } }
  if (frozenKeys.length) patch.advent = [...s.advent, ...frozenKeys]
  // Сегодня уже засчитано, но коротким счётом (запись в приложении успела раньше,
  // чем пришла вчерашняя запись бота): награда за сегодня — по настоящей длине.
  // Доплачиваем разницу и подарок за рубеж; за прошлые дни — по-прежнему ничего.
  if (st.lastClaim === today && lastClaim === today && count > st.count) {
    const was = streakReward(st.count)
    const now2 = streakReward(count)
    const coins = Math.max(0, now2.coins - was.coins)
    const xp = Math.max(0, now2.xp - was.xp)
    if (coins) patch.coins = s.coins + coins
    if (xp) patch.bonusXp = s.bonusXp + xp
    const rarity = STREAK_GIFTS[now2.milestone]
    if (rarity && !STREAK_GIFTS[was.milestone]) {
      const gift = pickGift(s.owned, rarity, rnd)
      if (gift) patch.owned = [...s.owned, gift]
    }
  }
  return { patch, credit: null }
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
