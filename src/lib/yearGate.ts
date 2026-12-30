/**
 * «Итоги года»: пора ли звать. Крошечный модуль стартового чанка; сами факты
 * (lib/yearStory) и карточка (components/year/YearCard) — ленивые.
 *
 * `koshel:year` — год, итоги которого уже открывали или закрыли: на Главной
 * больше не зовём, пересмотреть можно в Профиле. Ссылка `?startapp=year`
 * открывает историю сразу, даже просмотренную.
 */
import { useSyncExternalStore } from 'react'
import { useStore } from '../store/transactions'
import { storyYear } from './season'
import { tg } from './telegram'

const KEY = 'koshel:year'

export const yearLinked = () => tg.startParam === 'year'

let due: number | null | undefined
const subs = new Set<() => void>()

/** Решаем один раз за запуск: открытая история не должна уводить карточку из-под пальца. */
function dueNow(): number | null {
  if (due !== undefined) return due
  due = storyYear()
  try {
    if (due && !yearLinked() && localStorage.getItem(KEY) === String(due)) due = null
  } catch {
    /* приватный режим — покажем ещё раз */
  }
  return due
}

/** Открыли — в следующий раз не зовём. */
export function markYear(year: number) {
  try {
    localStorage.setItem(KEY, String(year))
  } catch {
    /* приватный режим */
  }
}

/** Закрыли, или рассказывать нечего: место свободно для других карточек. */
export function endYear() {
  due = null
  subs.forEach((f) => f())
}

const sub = (f: () => void) => {
  subs.add(f)
  return () => void subs.delete(f)
}

/** Год, итоги которого сейчас зовёт смотреть Главная; остальные карточки ждут. */
export function useYearFirst(): number | null {
  const year = useSyncExternalStore(sub, dueNow)
  return useStore((s) => !s.demoMode && s.transactions.length >= 5) ? year : null
}
