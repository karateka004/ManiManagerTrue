import { Coins } from 'lucide-react'

/** Цена: зачёркнутая полная (если есть скидка) и та, что спишется. */
export function Price({ price, full, className = '', size = 14 }: { price: number; full: number; className?: string; size?: number }) {
  return (
    <span className={`shop-price ${className}`}>
      <Coins size={size} strokeWidth={2.4} aria-hidden />
      {price < full && <s>{full.toLocaleString('ru-RU')}</s>}
      <span>{price.toLocaleString('ru-RU')}</span>
    </span>
  )
}
