import type { RewardDef } from '../../../lib/rewards'
import { heroSkinClass } from '../../../lib/useHeroSkin'
import { metal } from '../../shop/Plaque'

/**
 * Вещь из окошка пиксельным рисунком — и в ящичке, и крупно в карточке подарка: катушка палитры (щёчки по редкости),
 * баночка эффекта, рамка, портрет титула; титул Магазина из сундучка — табличкой его металла, имя рядом.
 * Обложка — куском рисунка во всё поле. Кадры в ряд — gifts/<лента>.webp (scripts/skins/gifts), порядок — списки ниже.
 */
export function GiftArt({ reward }: { reward: RewardDef }) {
  const id = reward.id.slice(reward.id.indexOf('_') + 1)
  switch (reward.kind) {
    case 'card':
      return <span className={`ga ga-card hero-surface ${heroSkinClass(reward.id)}`} aria-hidden />
    case 'accent':
      return <Frame strip="spools" list={ACCENTS} id={id} />
    case 'effect':
      return <Frame strip="jars" list={EFFECTS} id={id} />
    case 'frame':
      return <Frame strip="rings" list={RINGS} id={id} />
    case 'title':
      if (TITLES.includes(id)) return <Frame strip="face" list={TITLES} id={id} />
      return (
        <span className="ga ga-plate" aria-hidden>
          <Frame strip="plates" list={PLATES} id={metal(reward)} />
        </span>
      )
  }
}

/** Кадр ленты; вещи нет в списке — первый: рисунок рода лучше пустого места. */
function Frame({ strip, list, id }: { strip: string; list: readonly string[]; id: string }) {
  const n = Math.max(0, list.indexOf(id))
  return <span className={`ga ga-${strip}`} style={{ backgroundSize: `${list.length * 100}% 100%`, backgroundPositionX: `${(n / (list.length - 1)) * 100}%` }} aria-hidden />
}

const TITLES = ['snowman', 'elf', 'tangerine', 'reindeer', 'strategist', 'drifts', 'santa', 'newyear']
const ACCENTS = ['frost', 'cranberry', 'mint', 'ocean', 'lagoon', 'grape', 'sunset', 'gold', 'rose', 'graphite']
const EFFECTS = ['sparks', 'confetti', 'stars', 'coins', 'snow']
const RINGS = ['icerim', 'tinsel', 'candy', 'garland', 'aurora', 'bronze', 'silver', 'ice', 'stitch', 'gold', 'emerald', 'milled', 'week', 'pulse', 'rainbow', 'neon', 'vortex']
const PLATES = ['steel', 'copper', 'silver', 'gold', 'lacquer', 'enamel']
