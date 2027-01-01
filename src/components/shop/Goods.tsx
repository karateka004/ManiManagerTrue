import { User } from 'lucide-react'
import type { AccentPalette, Rarity, RewardDef, SaveEffect } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { FrameRing } from '../rewards/FrameRing'
import { GOODS_ART } from './goodsArt'
import { Plaque, metal } from './Plaque'

/** Слой вещи: картинка во всё поле. */
const Pic = ({ name, className = '' }: { name: string; className?: string }) => <img src={GOODS_ART[name]} alt="" draggable={false} decoding="async" className={`absolute inset-0 h-full w-full max-w-none ${className}`} />

/** Намотанная нить и хвостик в поле 62×66: ровный цвет палитры, объём кладёт картинка сверху. */
const THREAD =
  'M8.0 16V21.2Q7.1 22.6 8.0 24.0Q7.1 25.2 8.0 26.7Q7.1 27.9 8.0 29.4Q7.2 30.5 8.0 32.0Q7.3 33.3 8.0 34.5Q7.3 36.0 8.1 37.2Q7.3 38.3 8.2 39.8Q7.4 41.0 8.3 42.5Q7.7 43.5 8.3 45.5V48C8.5 59.8 47.6 59.8 47.7 48V45.0Q48.1 43.3 47.8 42.7Q48.3 40.9 47.9 39.8Q48.4 38.2 48.0 37.3Q48.4 36.2 48.0 34.7Q48.4 33.2 48.1 32.0Q48.5 30.9 48.1 29.4Q48.5 28.2 48.1 26.7Q48.5 25.2 48.1 24.0Q48.5 23.0 48.1 21.2V16ZM41.6 49.7Q43.7 49.9 44.7 50.1Q45.7 50.4 46.7 50.8Q47.7 51.2 48.4 51.7Q49.2 52.2 49.6 52.9Q50.0 53.6 50.2 54.5Q50.4 55.4 50.5 56.6Q50.6 57.8 50.8 58.9Q50.9 59.9 51.2 60.9Q51.5 61.8 52.1 62.7Q52.6 63.5 53.6 64.0Q54.5 64.4 55.6 64.4Q56.6 64.4 57.6 64.0Q58.6 63.7 59.3 63.1Q60.1 62.5 60.9 60.8A1.3 1.3 0 0 0 58.5 59.9Q58.1 60.8 57.7 61.1Q57.3 61.4 56.7 61.6Q56.1 61.8 55.5 61.8Q55.0 61.9 54.7 61.7Q54.4 61.6 54.2 61.2Q53.9 60.9 53.7 60.1Q53.5 59.4 53.3 58.4Q53.2 57.5 53.1 56.3Q53.0 55.2 52.7 53.9Q52.4 52.6 51.7 51.5Q51.0 50.4 50.0 49.6Q48.9 48.9 47.7 48.4Q46.5 47.9 45.3 47.6Q44.1 47.3 41.7 47.1A1.3 1.3 0 0 0 41.6 49.7Z'

/** Катушка ниток цвета палитры: щёчки богаче с редкостью, нить общая (у легендарной — шёлковая). Рисунки — `scripts/skins/goods/_spool.glsl` (bake.cjs). */
export function Spool({ palette, rarity, size = 66 }: { palette: AccentPalette; rarity: Rarity; size?: number }) {
  return (
    <span className="relative block" style={{ width: (size * 62) / 66, height: size }} aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 62 66">
        <path d={THREAD} fill={`rgb(${palette[500]})`} />
      </svg>
      <Pic name={rarity === 'legendary' ? 'spool-silk' : 'spool-thread'} />
      <Pic name={`spool-${rarity}`} />
    </span>
  )
}

/** Баночка эффекта записи; `live` — то, что летает внутри, покачивается. */
export function Jar({ effect, size = 68, live = false }: { effect: SaveEffect; size?: number; live?: boolean }) {
  return (
    <span className="relative block" style={{ width: (size * 58) / 68, height: size }} aria-hidden>
      <Pic name={`jar-${effect}`} />
      {effect !== 'none' && <Pic name={`air-${effect}`} className={live ? `shop-air shop-air-${effect}` : ''} />}
    </span>
  )
}

/** Обложка-карточка: сама поверхность. Крупная (`live`) — с движением. */
export function Cover({ id, live = false }: { id: string; live?: boolean }) {
  return <span className={`shop-cover hero-surface ${heroSkinClass(id)}${live ? ' shop-cover-deal cover-live' : ''}`} aria-hidden />
}

/** Рамка на кружке с твоей буквой. Без движения: на полках ничего не крутится. */
export function Ring({ id, size }: { id: string; size: number }) {
  const letter = tg.user?.first_name?.[0]?.toUpperCase()
  return (
    <FrameRing frameId={id} size={size} animate={false}>
      <span className="shop-face" style={{ fontSize: Math.round(size * 0.36) }} {...MASK}>
        {letter ?? <User size={Math.round(size * 0.44)} strokeWidth={2} />}
      </span>
    </FrameRing>
  )
}

/** Вещь целиком — на полке или крупно, в витрине дня (`big`). */
export function Good({ reward, big = false, ring }: { reward: RewardDef; big?: boolean; ring: number }) {
  switch (reward.kind) {
    case 'card':
      return <Cover id={reward.id} live={big} />
    case 'frame':
      return <Ring id={reward.id} size={ring} />
    case 'title':
      return big ? <BigPlaque reward={reward} /> : <Plaque reward={reward} />
    case 'accent':
      return reward.palette ? <Spool palette={reward.palette} rarity={reward.rarity} size={big ? 124 : 66} /> : null
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={big ? 132 : 68} live={big} />
  }
}

/** Табличка крупно; по золоту, лаку и эмали изредка проходит отблеск. */
export function BigPlaque({ reward }: { reward: RewardDef }) {
  return (
    <span className="shop-plate">
      <Plaque reward={reward} className="shop-plq-big" />
      {!/steel|copper/.test(metal(reward)) && <span className="shop-sheen" aria-hidden />}
    </span>
  )
}

/** Мелкая вещь второй строки витрины. */
export function GoodMini({ reward }: { reward: RewardDef }) {
  switch (reward.kind) {
    case 'card':
      return <span className={`shop-cover-mini hero-surface ${heroSkinClass(reward.id)}`} aria-hidden />
    case 'frame':
      return <Ring id={reward.id} size={44} />
    case 'title':
      return <span className="block w-[44px]" aria-hidden><Plaque reward={reward} className="shop-plq-mini" /></span>
    case 'accent':
      return reward.palette ? <Spool palette={reward.palette} rarity={reward.rarity} size={44} /> : null
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={46} />
  }
}
