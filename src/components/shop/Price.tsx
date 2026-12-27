import { Coins } from 'lucide-react'
import { fmtNum } from '../../lib/fmtNum'
import { useStore } from '../../store/transactions'

/** Цена: зачёркнутая полная (если есть скидка) и та, что спишется. */
export function Price({ price, full, className = '', size = 14 }: { price: number; full: number; className?: string; size?: number }) {
  const lang = useStore((s) => s.lang)
  return (
    <span className={`shop-price ${className}`}>
      <Coins size={size} strokeWidth={2.4} aria-hidden />
      {price < full && <s>{fmtNum(lang, full)}</s>}
      <span>{fmtNum(lang, price)}</span>
    </span>
  )
}
