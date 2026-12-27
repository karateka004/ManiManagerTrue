import { Coins } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { fmtNum } from '../../lib/fmtNum'
import { Odometer } from './Odometer'

/**
 * Счётчик монет в шапке Магазина и «Пути». Барабаном: покупка и награда видны как
 * смена суммы; сюда же прилетают монетки (`data-coin-target`).
 */
export function CoinChip() {
  const coins = useStore((s) => s.coins)
  const lang = useStore((s) => s.lang)
  return (
    <span
      data-coin-target
      className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-raised px-3 py-2 text-[15px] font-bold tabular-nums text-ink shadow-soft"
    >
      <Coins size={16} strokeWidth={2.4} className="gold-ink" aria-hidden />
      <Odometer text={fmtNum(lang, coins)} />
    </span>
  )
}
