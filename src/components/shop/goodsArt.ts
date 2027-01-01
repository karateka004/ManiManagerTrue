/** Картинки вещей Магазина (катушка, баночки, полка, навес): адрес по имени. Печёт `scripts/skins/bake.cjs goods/<имя>`. */
const FILES = import.meta.glob<string>('../../assets/skins/goods/*.webp', { eager: true, import: 'default', query: '?url' })

export const GOODS_ART: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]),
)
