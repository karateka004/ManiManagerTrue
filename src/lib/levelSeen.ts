import { useStore, selectXp } from '../store/transactions'
import { levelFor } from './levels'

/** До какого уровня уже праздновали — отдельный ключ, не в синкаемом блобе. */
const KEY = 'koshel:celebratedLevel'

/** Последний уровень, который видели или отпраздновали; 0 — ещё не запоминали, null — хранилища нет. */
export function seenLevel(): number | null {
  try {
    return Number(localStorage.getItem(KEY)) || 0
  } catch {
    return null
  }
}

/** Запомнить уровень (по умолчанию — нынешний) без праздника. Только вверх. */
export function rememberLevel(level = levelFor(selectXp(useStore.getState())).level): void {
  try {
    if (level > (seenLevel() ?? 0)) localStorage.setItem(KEY, String(level))
  } catch {
    /* приватный режим */
  }
}
