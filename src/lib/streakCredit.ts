/**
 * Засчитать день серии записей (2.16) — чистые функции над полями стора, в
 * стартовом чанке: их зовёт commitTransaction (первая запись дня) и «Отменить».
 * Серия по истории операций — lib/streakHistory (ленивый). Ничего не меняют
 * сами: отдают patch для одного setState. Тест — `scripts/test-streak.mjs`.
 */

import dayjs from 'dayjs'
import { type StreakState, nextStreak, streakReward } from './streak'
import { STREAK_GIFTS, pickGift } from './rewards'
import { freezeKey, freezesLeft, season } from './season'

/** Поля стора, которые трогает серия. */
export interface StreakSlice {
  /** Операции (серии по истории — lib/streakHistory); здесь не читаются. */
  transactions: readonly { id: string; adjust?: boolean }[]
  streak: StreakState
  advent: string[]
  coins: number
  bonusXp: number
  owned: string[]
}

/** Что дал засчитанный день: для тоста и для «Отменить». */
export interface StreakCredit {
  /** Засчитанный день, YYYY-MM-DD. */
  day: string
  count: number
  coins: number
  xp: number
  /** Рубеж серии (3/7/14/30) или 0. */
  milestone: number
  /** Вещь-подарок за рубеж (id) — такой день «Отменить» не снимает. */
  gift: string | null
  /** Сколько пропущенных дней закрыли заморозки адвента. */
  frozen: number
  /** Серия до засчёта и потраченные ключи заморозок — для отмены. */
  prev: StreakState
  frozenKeys: string[]
}

export type StreakPatch = Partial<Omit<StreakSlice, 'transactions'>>

/**
 * Засчитать сегодня (с наградой), если сегодня ещё не засчитано: продолжение
 * серии (nextStreak, с заморозками адвента). `minCount` — длина серии по
 * истории (lib/streakHistory), если она длиннее: тогда заморозки не тратим.
 */
export function creditToday(
  s: StreakSlice,
  now: Date = new Date(),
  rnd: () => number = Math.random,
  minCount = 0,
): { patch: StreakPatch; credit: StreakCredit } | null {
  const inc = nextStreak(s.streak, dayjs(now), freezesLeft(s.advent, now))
  if (!inc) return null
  let count = inc.state.count
  let frozen = inc.frozen
  if (minCount >= count) {
    count = minCount
    frozen = []
  }
  const reward = streakReward(count)
  const rarity = STREAK_GIFTS[reward.milestone]
  const gift = rarity ? pickGift(s.owned, rarity, rnd) : null
  const best = Math.max(s.streak.best, count)
  const frozenKeys = frozen.map((d) => freezeKey(season(now).year, d))
  const patch: StreakPatch = {
    streak: { count, best, lastClaim: inc.state.lastClaim },
    coins: Math.max(0, s.coins + reward.coins),
    bonusXp: Math.max(0, s.bonusXp + reward.xp),
    ...(gift ? { owned: [...s.owned, gift] } : {}),
    ...(frozenKeys.length ? { advent: [...s.advent, ...frozenKeys] } : {}),
  }
  return {
    patch,
    credit: {
      day: inc.state.lastClaim as string,
      count,
      coins: reward.coins,
      xp: reward.xp,
      milestone: reward.milestone,
      gift,
      frozen: frozen.length,
      prev: s.streak,
      frozenKeys,
    },
  }
}
