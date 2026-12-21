import { useSyncExternalStore } from 'react'
import type { Currency } from './currencies'

/**
 * Валюта «пока только на экране»: обучение новичка (ленивый чанк, там же таблица
 * поясов) ставит сюда валюту региона, пока человек не ответил на предложение.
 * В стор её писать нельзя — сохранённый стор значит «уже пользовался», — а
 * без неё первый экран москвича был «0 $». Читает только карточка баланса, и
 * только когда операций нет вовсе. Ответил — валюта уже в сторе, здесь пусто.
 */
let shown: Currency | null = null
const subs = new Set<() => void>()

export function setShownCurrency(c: Currency | null) {
  if (c === shown) return
  shown = c
  for (const f of subs) f()
}

export function useShownCurrency(): Currency | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => shown,
  )
}
