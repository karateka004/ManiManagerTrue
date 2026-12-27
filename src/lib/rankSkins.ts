/**
 * Обложки и рамки «Пути» и новых товаров — ленивым CSS (styles/skins-ranks.css):
 * рисунки в стартовом CSS были бы у всех, а надеты у немногих. Зовут те, кто их
 * рисует (heroSkinClass, FrameRing), и main.tsx — если вещь надета, до первой
 * отрисовки. Не загрузился (сеть) — вещь остаётся без рисунка, попробуем в
 * следующий раз.
 */
let asked = false
export function loadRankSkins(): void {
  if (asked) return
  asked = true
  import('../styles/skins-ranks.css').catch(() => {
    asked = false
  })
}
