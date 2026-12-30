/** Факты года из стора: то, что чистому lib/yearStory знать неоткуда. */
import { activeTransactions, selectXp, useStore } from '../../store/transactions'
import { regularKeysEver, regularTest } from '../../../shared/recurring'
import { levelFor } from '../../lib/levels'
import { recordDays } from '../../lib/streakHistory'
import { buildYearStory, type YearStory } from '../../lib/yearStory'

export function yearStoryOf(year: number, now = Date.now()): YearStory | null {
  const s = useStore.getState()
  const transactions = activeTransactions(s)
  return buildYearStory({
    transactions,
    year,
    now,
    currency: s.currency,
    isRegular: regularTest(regularKeysEver(transactions, s.demoMode ? [] : s.recurringManual)),
    best: Math.max(s.streak.best, s.streak.count),
    recordDays: recordDays(s.transactions, now),
    level: levelFor(selectXp(s)).level,
  })
}
