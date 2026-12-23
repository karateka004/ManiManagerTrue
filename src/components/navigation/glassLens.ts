/**
 * Край капсулы как у толстого стекла: страница под ним изгибается и отражается, середина прямая.
 * Делает это SVG-фильтр внутри backdrop-filter по карте сдвигов, посчитанной под размер капсулы.
 * Только Chromium (Android, Telegram Desktop): WebKit такой фильтр в backdrop-filter не рисует —
 * https://bugs.webkit.org/show_bug.cgi?id=245510. Ленивый чанк: первому кадру он не нужен.
 */
const NS = 'http://www.w3.org/2000/svg'
/** Ширина изогнутого края и сдвиг на самой кромке, px. */
const BEZEL = 18
const PULL = 24

/** Карта: R и G — сдвиг по x и y (128 — на месте), у кромки — внутрь капсулы. */
function edgeMap(w: number, h: number): string {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const img = g.createImageData(w, h)
  const r = h / 2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - Math.min(Math.max(x + 0.5, r), w - r)
      const dy = y + 0.5 - r
      const len = Math.hypot(dx, dy) || 1
      const k = 1 - Math.max(r - len, 0) / BEZEL
      const m = k > 0 ? (127 * k ** 2.2) / len : 0
      img.data.set([128 - m * dx, 128 - m * dy, 128, 255], (y * w + x) * 4)
    }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

/** Ставит линзу на капсулу и держит карту по её размеру; возвращает «снять». */
export function mountLens(bar: HTMLElement): () => void {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('class', 'bottom-tabbar-liquid-defs')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML =
    '<filter id="bottom-bar-lens" filterUnits="userSpaceOnUse" x="0" y="0" color-interpolation-filters="sRGB">' +
    '<feImage x="0" y="0" preserveAspectRatio="none" result="map"/>' +
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${PULL * 2}" xChannelSelector="R" yChannelSelector="G"/></filter>`
  document.body.append(svg)
  const map = svg.querySelector('feImage')!
  let size = ''
  const fit = () => {
    const { offsetWidth: w, offsetHeight: h } = bar
    if (!w || size === `${w}×${h}`) return
    size = `${w}×${h}`
    for (const el of [map.parentElement!, map]) {
      el.setAttribute('width', String(w))
      el.setAttribute('height', String(h))
    }
    map.setAttribute('href', edgeMap(w, h))
    // Атрибут, а не класс: className капсулы переписывает React.
    bar.dataset.lens = ''
  }
  const ro = new ResizeObserver(fit)
  ro.observe(bar)
  return () => {
    ro.disconnect()
    delete bar.dataset.lens
    svg.remove()
  }
}
