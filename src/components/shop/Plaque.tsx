import type { RewardDef } from '../../lib/rewards'
import { translate } from '../../lib/i18n'
import '../../lib/dict/items'
import { useStore } from '../../store/transactions'
import '../../styles/pg-plaque.css'

/** Металл таблички: у титулов «Пути» — материал ранга, у остальных — по редкости. */
export function metal(r: RewardDef): string {
  switch (r.id) {
    case 'title_moon':
      return 'silver'
    case 'title_sun':
      return 'gold'
    case 'title_stars':
      return 'enamel'
    case 'title_galaxy':
      return 'lacquer'
  }
  return { common: 'steel', rare: 'copper', epic: 'gold', legendary: 'lacquer' }[r.rarity]
}

/** Титул — гравированной табличкой. Ширину задаёт родитель, длинный текст переносится. */
export function Plaque({ reward, className = '' }: { reward: RewardDef; className?: string }) {
  const lang = useStore((s) => s.lang)
  return <span className={`plq plq-${metal(reward)} ${className}`}>{translate(lang, 'reward.' + reward.id + '.name')}</span>
}
