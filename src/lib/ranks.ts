/**
 * Ранги: пять уровней — один ранг, свой материал знака. Имена — `rank.<id>` в
 * lib/dict/items. Ленивый: нужен «Прогрессу», рейтингу и экрану нового уровня.
 */
export type RankId = 'trail' | 'summit' | 'moon' | 'sun' | 'stars' | 'galaxy'

export interface Rank {
  id: RankId
  /** Порядок, 0…5. */
  index: number
  from: number
  to: number
}

const RANK_SIZE = 5

export const RANKS: readonly Rank[] = (['trail', 'summit', 'moon', 'sun', 'stars', 'galaxy'] as const).map((id, index) => ({
  id,
  index,
  from: index * RANK_SIZE + 1,
  to: (index + 1) * RANK_SIZE,
}))

/** Ранг уровня; число не из лестницы (чужой ответ, NaN) — ближайший край. */
export function rankOf(level: number): Rank {
  const i = Math.floor(((Number.isFinite(level) ? level : 1) - 1) / RANK_SIZE)
  return RANKS[Math.min(RANKS.length - 1, Math.max(0, i))]
}

/** Ступень внутри ранга, 1…5. */
export const rankStep = (level: number): number => Math.min(RANK_SIZE, Math.max(1, level - rankOf(level).from + 1))

/** Первая ступень нового ранга выше прежних десяти: 11, 16, 21, 26. */
export const isRankEntry = (level: number): boolean => level > 10 && rankStep(level) === 1
