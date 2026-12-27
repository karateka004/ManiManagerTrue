/**
 * «Путь» и «Неделя» для экранов: состояние из стора и выдача одним setState.
 * Правила и числа — lib/prizes. Импортировать только из ленивых экранов.
 */
import { memo1, useStore, type State } from '../store/transactions'
import { pathState, pauseDays, prizePatch, weekState, type PathState, type PrizeGain, type WeekState } from './prizes'
import { localDay } from './streakHistory'

export type { PathState, PathStep, PathStepState, PrizeGain, WeekDay, WeekPrize, WeekState, ChallengeId } from './prizes'

export const selectPath: (s: State) => PathState = memo1(pathState, (s) => [s.transactions, s.bonusXp, s.streak, s.prizes, s.owned])

export const selectWeek: (s: State) => WeekState | null = memo1(
  (s) => weekState(s),
  (s) => [s.transactions, s.streak, s.prizes, localDay(Date.now())],
)

export const usePath = (): PathState => useStore(selectPath)
export const useWeek = (): WeekState | null => useStore(selectWeek)

/** Сколько наград «Пути» можно забрать сейчас. */
export const usePrizeCount = (): number => useStore((s) => selectPath(s).ready.length)

/** Сколько местных дней прошло с последней записи (для «С возвращением»). */
export const selectPauseDays: (s: State) => number | null = memo1(
  (s) => pauseDays(s),
  (s) => [s.transactions, localDay(Date.now())],
)

/**
 * Забрать награды: `keys` — какие, без них — всё готовое («Путь» и «Неделя»).
 * null — забирать нечего (повторное касание, условие не выполнено).
 */
export function claimPrizes(keys?: readonly string[]): PrizeGain | null {
  let gain: PrizeGain | null = null
  useStore.setState((s) => {
    const r = prizePatch(s, keys)
    if (!r) return s
    gain = r.gain
    return r.patch
  })
  return gain
}
