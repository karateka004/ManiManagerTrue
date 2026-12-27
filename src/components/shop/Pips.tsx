import type { Rarity } from '../../lib/rewards'

const FILLED: Record<Rarity, number> = { common: 1, rare: 2, epic: 3, legendary: 4 }

/** Редкость ромбиками: 1–4, цветом редкости. Слово — рядом или в карточке. */
export function Pips({ rarity }: { rarity: Rarity }) {
  return (
    <span className={`shop-pips rarity-text-${rarity}`} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className={i < FILLED[rarity] ? 'on' : undefined} />
      ))}
    </span>
  )
}
