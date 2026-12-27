/**
 * Награды «Прогресса»: «Путь» (по одной за уровень) и «Неделя» (отметки 3/5/7
 * дней и испытание). Чистые функции над полями стора, ленивый чанк; выдача —
 * одним patch (`prizePatch`), в сторе — список ключей `prizes`. Условие проверяет
 * этот модуль, а не кнопка; повтор по ключу не платит. Тест — scripts/test-prizes.mjs.
 *
 * React и сама выдача — lib/usePrizes.
 */
import { WEEK_FROM, xpRecords } from '../../shared/xp'
import { addDays, mondayOf, weekIndex } from '../../shared/week'
import { BOT_ID_PREFIX, createdAtOf, isImportedId } from '../../shared/stamp'
import { parseDay } from './day'
import { computeXp, levelFor, LEVELS } from './levels'
import { getReward } from './rewards'
import { rankOf, type RankId } from './ranks'
import type { StreakState } from './streak'
import { localDay, recordDays } from './streakHistory'

export interface PrizeTx {
  id: string
  categoryId: string
  date: string
  note?: string
  adjust?: boolean
}

/** Поля стора, которые читают и меняют награды. */
export interface PrizeSlice {
  transactions: readonly PrizeTx[]
  streak: StreakState
  prizes: readonly string[]
  owned: readonly string[]
  coins: number
  bonusXp: number
}

/* ---------- «Дни учёта» ---------- */

const daysCache = new WeakMap<object, number>()

/**
 * Дни учёта: сколько всего дней человек что-то записывал, но не меньше рекорда
 * серии. Пропуск их не обнуляет.
 */
export function trackedDays(s: Pick<PrizeSlice, 'transactions' | 'streak'>): number {
  let n = daysCache.get(s.transactions)
  if (n === undefined) {
    n = recordDays(s.transactions).size
    daysCache.set(s.transactions, n)
  }
  return Math.max(n, s.streak.best)
}

/** Сколько местных дней прошло с последней записи; null — записей не было. */
export function pauseDays(s: Pick<PrizeSlice, 'transactions'>, now: Date = new Date()): number | null {
  let last = 0
  for (const t of s.transactions) {
    if (t.adjust || isImportedId(t.id)) continue
    const at = createdAtOf(t.id, +now)
    if (at !== null && at > last) last = at
  }
  if (!last) return null
  return Math.max(0, Math.round((Date.parse(localDay(+now)) - Date.parse(localDay(last))) / 86_400_000))
}

/* ---------- «Путь» ---------- */

export interface PathDef {
  level: number
  key: string
  /** Вещь из каталога или null — тогда только монеты. */
  reward: string | null
  coins: number
  /** Сколько дней учёта нужно вдобавок к уровню; 0 — без условия. */
  needDays: number
}

/** 11–30: в каждом ранге один узор — обложка · монеты · титул · монеты · рамка. */
const LADDER = ['card', 80, 'title', 100, 'frame'] as const

function pathDef(level: number): PathDef {
  const key = `l:${level}`
  if (level <= 10) {
    const reward = `title_lvl${level}`
    return { level, key, reward, coins: 20, needDays: getReward(reward)?.unlockDays ?? 0 }
  }
  const rank = rankOf(level)
  const step = LADDER[level - rank.from]
  // Вход в ранг — без второго условия: «Луна открыта» и тут же обложка.
  const needDays = level === rank.from ? 0 : 80 + (level - 11) * 10
  return typeof step === 'number'
    ? { level, key, reward: null, coins: step, needDays }
    : { level, key, reward: `${step}_${rank.id}`, coins: 30, needDays }
}

export const PATH: readonly PathDef[] = LEVELS.map((l) => pathDef(l.level))

/** 'days' — уровень взят, но не хватает дней учёта; 'locked' — не хватает опыта. */
export type PathStepState = 'taken' | 'ready' | 'days' | 'locked'

export interface PathStep extends PathDef {
  minXp: number
  rank: RankId
  state: PathStepState
  /** Сколько ещё дней учёта (0 — хватает). */
  daysLeft: number
  /** Сколько ещё опыта до уровня (0 — взят). */
  xpLeft: number
}

export interface PathState {
  level: number
  xp: number
  /** Дни учёта. */
  days: number
  steps: PathStep[]
  /** Ключи наград, которые можно забрать сейчас. */
  ready: string[]
  readyCoins: number
  /** Награда следующего уровня; null — все уровни взяты. */
  next: PathStep | null
  /** Ближайшая награда взятого уровня, которой не хватает только дней учёта. */
  nextDays: PathStep | null
}

export const xpOf = (s: Pick<PrizeSlice, 'transactions' | 'bonusXp'>): number => computeXp(xpRecords(s.transactions), s.bonusXp)

export function pathState(s: PrizeSlice): PathState {
  const xp = xpOf(s)
  const { level } = levelFor(xp)
  const days = trackedDays(s)
  const taken = new Set(s.prizes)
  const steps = PATH.map((d, i): PathStep => {
    const daysLeft = Math.max(0, d.needDays - days)
    // Титул 1–10, полученный до «Пути», — условие уже выполнено: остались монеты.
    const had = d.reward !== null && s.owned.includes(d.reward)
    const state = taken.has(d.key) ? 'taken' : had || (level >= d.level && daysLeft === 0) ? 'ready' : level >= d.level ? 'days' : 'locked'
    return { ...d, minXp: LEVELS[i].minXp, rank: rankOf(d.level).id, state, daysLeft, xpLeft: Math.max(0, LEVELS[i].minXp - xp) }
  })
  const ready = steps.filter((x) => x.state === 'ready')
  return {
    level,
    xp,
    days,
    steps,
    ready: ready.map((x) => x.key),
    readyCoins: ready.reduce((a, x) => a + x.coins, 0),
    next: steps.find((x) => x.state === 'locked') ?? null,
    nextDays: steps.find((x) => x.state === 'days') ?? null,
  }
}

/* ---------- «Неделя» ---------- */

/** Отметки недели: сколько дней с записью и что за это. */
const MARKS = [
  { need: 3, xp: 20, coins: 10 },
  { need: 5, xp: 30, coins: 15 },
  { need: 7, xp: 40, coins: 20 },
] as const
const CHALLENGE = { xp: 40, coins: 25 } as const
export const WEEK_TOTAL_XP = MARKS.reduce<number>((a, m) => a + m.xp, CHALLENGE.xp)
// Равен XP_WEEK (потолок рейтинга в воркере): совпадение сверяет scripts/test-xp.mjs.

export type ChallengeId = 'fresh' | 'cats' | 'notes' | 'bot'
/**
 * Испытания по кругу, номер — от WEEK_FROM. Состав и порядок для прошедших недель
 * не менять: несобранное пересчитывается из истории, и старая неделя стала бы
 * другой. Новый пул — только с новой даты начала.
 */
const POOL: readonly { id: ChallengeId; need: number }[] = [
  { id: 'fresh', need: 4 }, // дней, где трата записана в тот же день
  { id: 'cats', need: 5 }, // разных категорий
  { id: 'notes', need: 3 }, // дней с заметкой от трёх букв
  { id: 'bot', need: 2 }, // записей из чата
]
export const challengeOf = (monday: string): { id: ChallengeId; need: number } => {
  const i = weekIndex(monday) % POOL.length
  return POOL[i < 0 ? i + POOL.length : i]
}

export interface WeekPrize {
  key: string
  need: number
  have: number
  xp: number
  coins: number
  done: boolean
  taken: boolean
  ready: boolean
}

export interface WeekDay {
  /** 'YYYY-MM-DD', понедельник первым. */
  day: string
  /** 'tap' — день серии засчитан без записи: в отметки не идёт. */
  state: 'record' | 'tap' | 'empty' | 'future'
  today: boolean
  /** Сколько записей создано в этот день. */
  records: number
}

export interface WeekState {
  monday: string
  days: WeekDay[]
  /** Дней с записью, 0…7. */
  recorded: number
  marks: WeekPrize[]
  challenge: WeekPrize & { id: ChallengeId }
  /** Все четыре награды недели забраны. */
  closed: boolean
  /** Ключи этой недели, которые можно забрать. */
  ready: string[]
  /** Несобранное за прошлые недели — не сгорает. */
  past: { keys: string[]; xp: number; coins: number }
}

interface WeekFacts {
  days: Map<string, number>
  fresh: Set<string>
  cats: Set<string>
  notes: Set<string>
  bot: number
}
const newFacts = (): WeekFacts => ({ days: new Map(), fresh: new Set(), cats: new Set(), notes: new Set(), bot: 0 })

const LETTER = /\p{L}/gu

/** Записи с WEEK_FROM по неделям создания (понедельник → факты). */
function weekFacts(list: readonly PrizeTx[], now: number): Map<string, WeekFacts> {
  const out = new Map<string, WeekFacts>()
  // Полночь WEEK_FROM в самом восточном поясе: всё, что раньше, отсекаем без дат.
  const from = Date.parse(WEEK_FROM) - 14 * 3_600_000
  for (const t of list) {
    if (t.adjust || isImportedId(t.id)) continue
    const at = createdAtOf(t.id, now)
    if (at === null || at < from) continue
    const day = localDay(at)
    if (day < WEEK_FROM) continue
    const monday = mondayOf(day)
    let f = out.get(monday)
    if (!f) out.set(monday, (f = newFacts()))
    f.days.set(day, (f.days.get(day) ?? 0) + 1)
    f.cats.add(t.categoryId)
    const spent = parseDay(t.date)
    if (Number.isFinite(spent) && localDay(spent) === day) f.fresh.add(day)
    if ((t.note?.match(LETTER)?.length ?? 0) >= 3) f.notes.add(day)
    if (t.id.startsWith(BOT_ID_PREFIX)) f.bot++
  }
  return out
}

function weekPrizes(monday: string, f: WeekFacts, taken: ReadonlySet<string>): { marks: WeekPrize[]; challenge: WeekState['challenge'] } {
  const prize = (mark: string | number, need: number, have: number, g: { xp: number; coins: number }): WeekPrize => {
    const key = `w:${monday}:${mark}`
    const done = have >= need
    const got = taken.has(key)
    return { key, need, have: Math.min(have, need), xp: g.xp, coins: g.coins, done: done || got, taken: got, ready: done && !got }
  }
  const c = challengeOf(monday)
  return {
    marks: MARKS.map((m) => prize(m.need, m.need, f.days.size, m)),
    challenge: { ...prize('c', c.need, c.id === 'bot' ? f.bot : f[c.id].size, CHALLENGE), id: c.id },
  }
}

/** Неделя сейчас и несобранное за прошлые; null — «Неделя» ещё не началась. */
export function weekState(s: Pick<PrizeSlice, 'transactions' | 'streak' | 'prizes'>, now: Date = new Date()): WeekState | null {
  const today = localDay(+now)
  if (today < WEEK_FROM) return null
  const monday = mondayOf(today)
  const facts = weekFacts(s.transactions, +now)
  const taken = new Set(s.prizes)
  const cur = facts.get(monday) ?? newFacts()
  const { marks, challenge } = weekPrizes(monday, cur, taken)
  // Дни серии: count дней подряд, заканчивая lastClaim. Без записи — касание плитки.
  const { count, lastClaim } = s.streak
  const from = lastClaim && count > 0 && /^\d{4}-\d{2}-\d{2}$/.test(lastClaim) ? addDays(lastClaim, 1 - count) : null
  const days = Array.from({ length: 7 }, (_, i): WeekDay => {
    const day = addDays(monday, i)
    const records = cur.days.get(day) ?? 0
    const tap = from !== null && day >= from && day <= (lastClaim as string)
    return { day, today: day === today, records, state: records ? 'record' : day > today ? 'future' : tap ? 'tap' : 'empty' }
  })
  const past: WeekState['past'] = { keys: [], xp: 0, coins: 0 }
  for (const m of [...facts.keys()].sort()) {
    if (m >= monday) continue
    const w = weekPrizes(m, facts.get(m) as WeekFacts, taken)
    for (const p of [...w.marks, w.challenge]) {
      if (!p.ready) continue
      past.keys.push(p.key)
      past.xp += p.xp
      past.coins += p.coins
    }
  }
  const all = [...marks, challenge]
  return {
    monday,
    days,
    recorded: cur.days.size,
    marks,
    challenge,
    closed: all.every((p) => p.taken),
    ready: all.filter((p) => p.ready).map((p) => p.key),
    past,
  }
}

/* ---------- Выдача ---------- */

const WEEK_KEY = /^w:\d{4}-\d{2}-\d{2}:([357c])$/

/** Что даёт награда по ключу (для слияния облака); незнакомый ключ — ничего. */
export function prizeGift(key: string): { xp: number; coins: number } | undefined {
  const w = WEEK_KEY.exec(key)
  if (w) {
    const g = w[1] === 'c' ? CHALLENGE : MARKS.find((m) => String(m.need) === w[1])
    return g && { xp: g.xp, coins: g.coins }
  }
  const p = PATH.find((x) => x.key === key)
  return p && { xp: 0, coins: p.coins }
}

export interface PrizeGain {
  keys: string[]
  xp: number
  coins: number
  /** Вещи, которых не было. */
  rewards: string[]
  /** Уровни «Пути», за которые выдано. */
  levels: number[]
}

export interface PrizePatch {
  prizes: string[]
  coins: number
  bonusXp: number
  owned?: string[]
}

/**
 * Забрать награды одним изменением стора. `keys` — какие; без них — всё готовое.
 * Не готово, уже забрано или ключ незнаком — пропускаем; нечего выдавать — null.
 */
export function prizePatch(s: PrizeSlice, keys?: readonly string[], now: Date = new Date()): { patch: PrizePatch; gain: PrizeGain } | null {
  const want = keys ? new Set(keys) : null
  const w = weekState(s, now)
  const weekKeys = w ? [...w.past.keys, ...w.ready].filter((k) => !want || want.has(k)) : []
  let xp = 0
  let coins = 0
  for (const k of weekKeys) {
    const g = prizeGift(k)
    if (!g) continue
    xp += g.xp
    coins += g.coins
  }
  // Опыт недели мог поднять уровень — «Забрать всё» отдаёт и его награду.
  const path = pathState({ ...s, bonusXp: s.bonusXp + xp })
  const steps = path.steps.filter((x) => x.state === 'ready' && (!want || want.has(x.key)))
  const got = [...weekKeys, ...steps.map((x) => x.key)]
  if (!got.length) return null
  const rewards: string[] = []
  for (const x of steps) {
    coins += x.coins
    if (x.reward && !s.owned.includes(x.reward)) rewards.push(x.reward)
  }
  return {
    patch: {
      prizes: [...s.prizes, ...got],
      coins: Math.max(0, s.coins + coins),
      bonusXp: Math.max(0, s.bonusXp + xp),
      ...(rewards.length ? { owned: [...s.owned, ...rewards] } : {}),
    },
    gain: { keys: got, xp, coins, rewards, levels: steps.map((x) => x.level) },
  }
}
