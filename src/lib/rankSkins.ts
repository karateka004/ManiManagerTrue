/**
 * Рисунки обложек (styles/covers.css) и кольца рамок «Пути» (styles/skins-ranks.css) —
 * ленивым CSS: в стартовом они были бы у всех, а надеты у немногих. Зовут те, кто их
 * рисует (heroSkinClass, FrameRing), и main.tsx — если вещь надета, до первой отрисовки.
 * Второй раз файл не запрашивается. Не загрузился (сеть) — вещь остаётся без рисунка.
 */
const ignore = () => {}
export const loadRankSkins = (): Promise<unknown> => import('../styles/skins-ranks.css').catch(ignore)
export const loadCovers = (): Promise<unknown> => import('../styles/covers.css').catch(ignore)
