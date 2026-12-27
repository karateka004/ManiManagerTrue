/**
 * Уровни: 30, шесть рангов по пять (lib/ranks). Пороги — shared/xp.ts, одни на
 * приложение и воркер. Имена — `level.t<n>` в lib/dict/items.
 *
 * XP — записи (12 за каждую) + бонусы (`bonusXp`: задания, серия, неделя, адвент,
 * друзья). Готовое число даёт только `selectXp` стора: что не каждая запись даёт
 * опыт (импорт файла), знает он.
 */
import { LEVEL_MIN_XP, XP_PER_TRANSACTION } from '../../shared/xp'

export interface LevelDef {
  level: number
  /** Минимальный XP, с которого начинается уровень. */
  minXp: number
}

export const LEVELS: LevelDef[] = LEVEL_MIN_XP.map((minXp, i) => ({ level: i + 1, minXp }))
export const MAX_LEVEL = LEVELS.length

/** XP за одну операцию. */
export { XP_PER_TRANSACTION }

export interface LevelProgress {
  level: number
  xp: number
  /** XP, набранный внутри текущего уровня. */
  xpIntoLevel: number
  /** Сколько XP всего нужно пройти на этом уровне до следующего. */
  xpForLevel: number
  /** Прогресс 0..1 внутри уровня. */
  ratio: number
  /** XP до следующего уровня (0, если максимум). */
  toNext: number
  isMax: boolean
}

/** Суммарный XP: `records` — сколько операций дают опыт (shared/xp: xpRecords). */
export function computeXp(records: number, bonusXp = 0): number {
  return records * XP_PER_TRANSACTION + Math.max(0, bonusXp)
}

/** «Около N записей»: сколько записей закроют столько опыта. */
export const recordsFor = (xp: number): number => Math.ceil(Math.max(0, xp) / XP_PER_TRANSACTION)

export function levelFor(xp: number): LevelProgress {
  let level = 1
  while (level < MAX_LEVEL && xp >= LEVEL_MIN_XP[level]) level++
  const min = LEVEL_MIN_XP[level - 1]
  const isMax = level === MAX_LEVEL
  const into = xp - min
  const size = isMax ? into || 1 : LEVEL_MIN_XP[level] - min
  return {
    level,
    xp,
    xpIntoLevel: into,
    xpForLevel: size,
    ratio: isMax ? 1 : Math.min(1, into / size),
    toNext: isMax ? 0 : Math.max(0, size - into),
    isMax,
  }
}
