import { useStore } from '../../store/transactions'
import type { Currency } from '../../lib/currencies'
import { detectCurrency } from '../../lib/currencyDetect'
import { CURRENCY_ASKED_KEY, currencyAsked } from '../../lib/currencyAsked'

/**
 * Валюта региона для того, у кого записей ещё нет: москвич начинает с рублей, а
 * не с «0 $». Выбранную человеком (метка CURRENCY_ASKED_KEY) не трогаем.
 */
export function regionCurrency(): Currency | null {
  const s = useStore.getState()
  if (currencyAsked() || s.transactions.length > 0 || s.currency !== 'USD') return null
  const d = detectCurrency()
  return d.source !== 'default' && d.currency !== 'USD' ? d.currency : null
}

/** Валюта уже выбрана или её подсказал регион — строку выбора в шторке можно не раскрывать. */
export const regionKnown = () => currencyAsked() || detectCurrency().source !== 'default'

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
