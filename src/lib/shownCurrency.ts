import { useSyncExternalStore } from 'react'
import type { Currency } from './currencies'

/**
 * Валюта «пока только на экране»: карточка первой траты (ленивый чанк, там же таблица
 * поясов) ставит сюда валюту региона, пока новичок ничего не коснулся.
 * В стор её писать нельзя — сохранённый стор значит «уже пользовался», — а
 * без неё первый экран москвича был «0 $». Читает только карточка баланса, и
 * только когда операций нет вовсе. Коснулся — валюта уже в сторе, здесь пусто.
 * 'pending' — регион ещё не узнали: «0» без знака, а не доллар на мгновение.
 */
type Shown = Currency | 'pending' | null
let shown: Shown = null
const subs = new Set<() => void>()

export function setShownCurrency(c: Shown) {
  if (c === shown) return
  shown = c
  for (const f of subs) f()
}

export function useShownCurrency(): Shown {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => shown,
  )
}
