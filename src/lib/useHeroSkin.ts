import { useStore } from '../store/transactions'
import { getReward } from './rewards'
import { loadRankSkins } from './rankSkins'

/** Класс обложки карты-героя по id награды ('' — классика). См. styles/skins.css. */
export function heroSkinClass(cardId: string | null | undefined): string {
  const r = getReward(cardId)
  if (r?.kind !== 'card' || !r.card) return ''
  // Обложки «Пути» и новых товаров — в ленивом CSS; пока едет, видна классика.
  if (r.price || r.source === 'path') loadRankSkins()
  return `skin-${r.card}`
}

/** Надетая обложка карты-героя: класс для `.hero-surface`. */
export function useHeroSkin(): string {
  return heroSkinClass(useStore((s) => s.equipped.card))
}
