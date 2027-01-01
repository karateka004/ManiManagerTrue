import { useStore } from '../../store/transactions'
import type { Currency } from '../../lib/currencies'
import { detectCurrency } from '../../lib/currencyDetect'
import { CURRENCY_ASKED_KEY, currencyAsked } from '../../lib/currencyAsked'
import { newcomer } from '../../lib/introGate'

/**
 * Валюта региона для новичка: москвич начинает с рублей, а не с «0 $». Только
 * новичку: у того, кто здесь уже был (или приехал с копией из облака), доллар может
 * быть выбором, а бюджет без валюты превратился бы из 500 $ в 500 ₽. Его спросит
 * «Твоя валюта — …?» (home/CurrencyNudge).
 */
export function regionCurrency(): Currency | null {
  const s = useStore.getState()
  if (currencyAsked() || !newcomer() || s.transactions.length > 0 || s.currency !== 'USD') return null
  const d = detectCurrency()
  return d.source !== 'default' && d.currency !== 'USD' ? d.currency : null
}

/** Валюта уже выбрана или её подсказал регион — строку выбора в шторке можно не раскрывать. */
export const regionKnown = () => currencyAsked() || (newcomer() && detectCurrency().source !== 'default')

/**
 * Записать валюту региона в стор — только по действию человека: сохранённый стор
 * значит «уже пользовался». Регион не определился — метку не ставим: в шторке
 * останется раскрытым выбор валюты. Возвращает поставленную валюту.
 */
export function applyRegion(): Currency | null {
  const s = useStore.getState()
  if (currencyAsked() || s.transactions.length > 0) return null
  const c = regionCurrency()
  if (c) s.setCurrency(c)
  if (!regionKnown()) return null
  try {
    localStorage.setItem(CURRENCY_ASKED_KEY, '1')
  } catch {
    /* приватный режим */
  }
  return c
}
