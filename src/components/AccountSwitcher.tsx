import { useEffect, type ReactNode } from 'react'
import { useStore, selectAccounts } from '../store/transactions'
import { getCurrency } from '../lib/currencies'
import { hapticSelect } from '../lib/telegram'
import { CurrencyFlag } from './ui/CurrencyFlag'

/**
 * Переключатель «счёта» = валюты. Каждая валюта в данных — отдельный счёт.
 *
 * Сводного вида «Все» здесь нет намеренно: аналитика и списки считаются в
 * одной валюте. Общий итог по курсу (справочный, «≈») — строкой на карточке
 * баланса (`TotalInMain`, lib/rates). В каждый момент показывается ровно одна
 * валюта; невыбранное состояние (account === null) — основная из настроек.
 *
 * Состояние общее (`store.account`) для Главной и Аналитики — пользователь
 * смотрит «один счёт» во всём приложении. Прячется, если валюта одна.
 */
export function AccountSwitcher() {
  const inData = useStore(selectAccounts)
  const account = useStore((s) => s.account)
  const currency = useStore((s) => s.currency)
  const setAccount = useStore((s) => s.setAccount)
  // Основная валюта — всегда счёт, даже без записей. Иначе тот, кто сменил
  // основную валюту, а записи оставил в прежней, видел пустую Главную (она
  // считается в основной) и не мог переключиться на счёт, где лежат записи:
  // чипов не было — валюта в данных одна.
  const accounts = inData.includes(currency) ? inData : [currency, ...inData]

  useEffect(() => {
    // Выбранный счёт исчез из данных (удалили операции) — возвращаемся к основной валюте.
    if (account && !accounts.includes(account)) {
      setAccount(null)
      return
    }
    // Валют стало больше одной, а счёт не выбран — проставляем явно, иначе
    // чип показывал бы одну валюту, а карточка баланса — сразу все.
    if (!account && accounts.length > 1) {
      setAccount(accounts.includes(currency) ? currency : accounts[0])
    }
  }, [account, accounts.join(), currency, setAccount]) // eslint-disable-line react-hooks/exhaustive-deps

  if (accounts.length < 2) return null

  // Невыбранное состояние показываем как основную валюту — она и считается.
  const shown = account ?? currency

  return (
    <div className="mx-4 mb-2 mt-1 flex flex-wrap gap-2">
      {accounts.map((c) => (
        <Chip key={c} active={shown === c} onClick={() => { hapticSelect(); setAccount(c) }}>
          <CurrencyFlag code={c} size={16} />
          {getCurrency(c).symbol === c ? c : `${getCurrency(c).symbol} ${c}`}
        </Chip>
      ))}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-xs font-semibold transition-colors after:absolute after:-inset-x-1 after:-inset-y-2 ${
        active ? 'bg-ink text-surface-raised' : 'bg-surface-sunken text-ink-muted'
      }`}
    >
      {children}
    </button>
  )
}
