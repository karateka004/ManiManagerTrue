/**
 * «Карточка титула» — афиша, которую человек сам отправляет другу или ставит в
 * историю (ленивый модуль). Пейзаж тот же, что на «Пути», табличка — как в Магазине; у
 * ранга своя земля внизу (пиксельный мир «Пути», адреса картинок — из его стилей, path/Sky), а мотив —
 * подброшенная монета: она улетела с дороги в небо.
 *
 * На картинке только имя, титул, уровень и за что титул. Сумм, категорий, числа
 * записей, монет, места в рейтинге, @ника и id здесь нет и быть не должно.
 */
import type { RankId } from './ranks'

export type Metal = 'steel' | 'silver' | 'copper' | 'gold' | 'enamel' | 'lacquer'

export interface CardData {
  rank: RankId
  /** Титул или имя уровня. */
  title: string
  metal: Metal
  /** Пустое — строки имени нет. */
  name: string
  why: string
  foot: string
  bot: string
}

type C = CanvasRenderingContext2D
type P = [number, number]

const W = 1080
const TAU = Math.PI * 2
const FONT = '"Manrope Variable", Manrope, system-ui, sans-serif'
const font = (c: C, weight: number, px: number) => { c.font = `${weight} ${px}px ${FONT}` }

/** Материал таблички — те же слои, что у `.plq-*` в styles/pg-plaque.css (меняешь там — меняй здесь). */
interface Material {
  ink: string
  /** Тёмные (лак, эмаль, серебро): глянец сверху, тень под буквами вместо света. */
  dark?: boolean
  /** Основа: угол linear-gradient и остановки. */
  base: [deg: number, ...stops: [number, string][]]
  /** Отсвет: radial-gradient — полуоси и центр в долях таблички, цвет, где гаснет. */
  glow?: [rx: number, ry: number, x: number, y: number, rgb: string, alpha: number, end: number]
  /** Кромка: свет сверху и тень снизу. */
  rim: [string, string]
  /** Вложенная рамка по краю (у тёмных). */
  edge?: string
}
const METAL: Record<Metal, Material> = {
  steel: { ink: '#14191d', base: [174, [0, '#d3dbe2'], [0.5, '#aab6c0'], [1, '#8b98a4']], rim: ['rgba(255,255,255,.8)', 'rgba(30,42,54,.5)'] },
  copper: { ink: '#2c1205', base: [176, [0, '#e6ab85'], [0.58, '#cf8a61'], [1, '#c27c53']], glow: [0.75, 1.3, 0.26, -0.2, '255,236,218', 0.62, 0.7], rim: ['rgba(255,244,232,.75)', 'rgba(78,32,8,.5)'] },
  gold: { ink: '#382104', base: [102, [0, '#f1cf80'], [0.34, '#e7ba58'], [0.56, '#f5d88f'], [0.82, '#dca945'], [1, '#e6bb60']], glow: [0.6, 1.2, 0.24, -0.1, '255,251,232', 0.8, 0.72], rim: ['rgba(255,252,236,.95)', 'rgba(94,56,4,.6)'] },
  lacquer: { ink: '#f6dca0', dark: true, base: [168, [0, '#2b2724'], [0.46, '#15130f'], [1, '#0c0b0a']], glow: [0.9, 0.9, 0.88, 1.18, '196,128,40', 0.3, 0.7], rim: ['rgba(255,255,255,.22)', 'rgba(0,0,0,.5)'], edge: 'rgba(226,180,92,.34)' },
  enamel: { ink: '#fff3d2', dark: true, base: [168, [0, '#24469f'], [0.48, '#152c78'], [1, '#0d1c56']], glow: [0.85, 1.1, 0.84, 1.2, '72,146,255', 0.5, 0.7], rim: ['rgba(255,255,255,.22)', 'rgba(0,0,0,.5)'], edge: 'rgba(226,190,110,.5)' },
  silver: { ink: '#f2f6ff', dark: true, base: [168, [0, '#4b5872'], [0.5, '#2c3650'], [1, '#1d2539']], glow: [0.85, 1.1, 0.84, 1.2, '150,178,224', 0.42, 0.7], rim: ['rgba(255,255,255,.22)', 'rgba(0,0,0,.5)'], edge: 'rgba(206,222,244,.42)' },
}

/** Место ранга с «Пути»: верх неба и цвет ближнего слоя земли (scripts/skins/path, `TOP`; у солнца и звёзд — свой, `-c`). */
const SKY: Record<RankId, [top: string, field: string]> = {
  trail: ['#39245f', '#432a6b'],
  summit: ['#17365f', '#39245f'],
  moon: ['#0d2d37', '#17365f'],
  sun: ['#4a2430', '#45202a'],
  stars: ['#15215f', '#121a4e'],
  galaxy: ['#0b0a1a', '#15215f'],
}

/** Картинка слоя «Пути»: адрес — из стилей образца. Не загрузилась — карточка без неё. */
async function layerOf(art: Element, selector: string): Promise<HTMLImageElement | null> {
  const el = art.querySelector(selector)
  const url = el && /url\("?([^")]+)/.exec(getComputedStyle(el).backgroundImage)?.[1]
  if (!url) return null
  const img = new Image()
  img.src = url
  return img.decode().then(() => img, () => null)
}

/** Случайность с зерном: карточка одного ранга всегда одинаковая. */
function seeded(n: number) {
  let s = n
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

const dot = (c: C, x: number, y: number, r: number) => {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}

function stars(c: C, rnd: () => number, n: number, h: number) {
  c.fillStyle = '#fff'
  for (let i = 0; i < n; i++) {
    const y = rnd() * h
    const big = rnd()
    c.globalAlpha = (0.2 + rnd() * 0.65) * (1 - (y / h) ** 2)
    const a = big > 0.95 ? 8 : big > 0.75 ? 5 : 3
    c.fillRect(rnd() * W, y, a, a)
  }
  c.globalAlpha = 1
}

/** Монета в полёте: чеканный диск с толстым рубчатым ребром; k — сжатие (повёрнута к нам). */
function coin(c: C, x: number, y: number, r: number, k: number, tilt: number) {
  const across = (...stops: string[]) => {
    const g = c.createLinearGradient(-r, 0, r, 0)
    stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v))
    return g
  }
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  // Ребро: гурт темнеет к краям, по нему — насечка.
  const edge = r * 0.24
  c.save()
  c.shadowColor = 'rgba(6,8,20,.45)'
  c.shadowBlur = 34
  c.shadowOffsetY = 20
  c.fillStyle = across('#6e3c08', '#d9952f', '#ffdc86', '#c27f20', '#5e3206')
  c.beginPath()
  c.ellipse(0, edge, r, r * k, 0, 0, Math.PI)
  c.lineTo(-r, 0)
  c.ellipse(0, 0, r, r * k, 0, Math.PI, TAU)
  c.closePath()
  c.fill()
  c.restore()
  c.strokeStyle = 'rgba(84,42,2,.42)'
  c.lineWidth = 2
  c.beginPath()
  for (let a = 0.1; a < Math.PI; a += 0.085) {
    const ex = Math.cos(a) * r
    const ey = Math.sin(a) * r * k
    c.moveTo(ex, ey + 3)
    c.lineTo(ex, ey + edge - 2)
  }
  c.stroke()
  // Лицо: буртик, утопленное поле, знак.
  c.scale(1, k)
  const disc = (rad: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill
    dot(c, 0, 0, rad)
  }
  const slope = (rad: number, a: string, b: string, d: string) => {
    const g = c.createLinearGradient(-rad * 0.6, -rad, rad * 0.6, rad)
    g.addColorStop(0, a)
    g.addColorStop(0.5, b)
    g.addColorStop(1, d)
    return g
  }
  disc(r, slope(r, '#fff6cf', '#f2bf55', '#c17c1e'))
  disc(r * 0.82, slope(r * 0.82, '#a9661a', '#d99636', '#ffe7a1'))
  const field = c.createRadialGradient(-r * 0.3, -r * 0.36, r * 0.06, 0, 0, r * 0.86)
  field.addColorStop(0, '#ffe9a6')
  field.addColorStop(0.5, '#f3bb4c')
  field.addColorStop(1, '#d48f2a')
  disc(r * 0.77, field)
  c.lineCap = c.lineJoin = 'round'
  c.save()
  c.scale(r / 18, r / 18)
  c.lineWidth = 3.3
  const sign = new Path2D('M-4.5-6.5v13M5-6.5l-9 7.3 9.5 5.7')
  for (const [d, ink] of [[0.75, '#ffefb8'], [-0.45, '#8a4f0c'], [0, '#a8641a']] as const) {
    c.save()
    c.translate(d * 0.7, d)
    c.strokeStyle = ink
    c.stroke(sign)
    c.restore()
  }
  c.restore()
  // Блик окна дугой по буртику.
  c.strokeStyle = 'rgba(255,255,255,.85)'
  c.lineWidth = r * 0.055
  c.beginPath()
  c.arc(0, 0, r * 0.91, -2.75, -1.75)
  c.stroke()
  c.restore()
}

/** Графемы: эмодзи из нескольких знаков режутся целиком. */
export function clip(text: string, max: number): string {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter
  const g = Seg ? [...new Seg(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : [...text]
  return g.length > max ? g.slice(0, max - 1).join('').trimEnd() + '…' : text
}

/** Титул: 104 px, не влез — ужимаем до 72, дальше две строки. */
function layoutTitle(c: C, text: string, maxW: number): { lines: string[]; size: number } {
  const wide = (s: string, px: number) => (font(c, 800, px), c.measureText(s).width)
  for (let px = 104; px >= 72; px -= 2) if (wide(text, px) <= maxW) return { lines: [text], size: px }
  const words = text.split(' ')
  let best = [text]
  let bestW = Infinity
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const w = Math.max(...lines.map((l) => wide(l, 100)))
    if (w < bestW) { best = lines; bestW = w }
  }
  let px = 92
  while (px > 40 && Math.max(...best.map((l) => wide(l, px))) > maxW) px -= 2
  return { lines: best, size: px }
}

/** Табличка нарисована в пикселях Магазина (крупная, 76 px) и увеличена: рамка и блики — той же доли. */
const PLQ = 2.7

/** Рамка и ромб — те же svg, что в стилях: берём из переменных класса. `grow` — сразу крупно, чтобы не мылило. */
async function inlay(art: Element, m: Metal): Promise<{ frame?: HTMLImageElement; gem?: HTMLImageElement }> {
  const probe = document.createElement('span')
  probe.className = `plq plq-${m} shop-plq-big`
  art.append(probe)
  const css = getComputedStyle(probe)
  const urls = ['--inlay', '--gem'].map((v) => css.getPropertyValue(v).trim())
  probe.remove()
  const [frame, gem] = await Promise.all(urls.map(async (raw) => {
    const src = raw.match(/^url\((["']?)(.+)\1\)$/s)?.[2].replace(/\\(["'])/g, '$1')
    if (!src) return undefined
    const img = new Image()
    img.src = src.replace(/width='(\d+)' height='(\d+)'/, (_, w: string, h: string) => `viewBox='0 0 ${w} ${h}' width='${+w * 4}' height='${+h * 4}'`)
    return img.decode().then(() => img, () => undefined)
  }))
  return { frame, gem }
}

/** border-image: углы как есть, стороны растянуты, середина пустая. */
function nine(c: C, img: HTMLImageElement, x: number, y: number, w: number, h: number, b: number) {
  const s = (b / 80) * img.width
  const mid = img.width - 2 * s
  const cols = [[0, s, x, b], [s, mid, x + b, w - 2 * b], [s + mid, s, x + w - b, b]] as const
  const rows = [[0, s, y, b], [s, mid, y + b, h - 2 * b], [s + mid, s, y + h - b, b]] as const
  rows.forEach(([sy, sh, dy, dh], i) => cols.forEach(([sx, sw, dx, dw], k) => {
    if (i !== 1 || k !== 1) c.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
  }))
}

/** Табличка титула — та же вещь, что в Магазине и на «Пути» (styles/pg-plaque.css). */
async function plate(c: C, art: Element, y: number, wide: number, high: number, m: Metal) {
  const { frame, gem } = await inlay(art, m)
  const { dark, base, glow, rim, edge } = METAL[m]
  const w = wide / PLQ
  const h = high / PLQ
  const box = (d: number, r: number) => {
    c.beginPath()
    c.roundRect(d, d, w - 2 * d, h - 2 * d, r)
  }
  /** linear-gradient(deg, …) по правилам CSS. */
  const linear = (deg: number, stops: readonly (readonly [number, string])[]) => {
    const a = (deg * Math.PI) / 180
    const sx = Math.sin(a)
    const sy = -Math.cos(a)
    const len = (Math.abs(w * sx) + Math.abs(h * sy)) / 2
    const g = c.createLinearGradient(w / 2 - sx * len, h / 2 - sy * len, w / 2 + sx * len, h / 2 + sy * len)
    stops.forEach(([at, color]) => g.addColorStop(at, color))
    return g
  }
  c.save()
  c.translate((W - wide) / 2, y)
  c.scale(PLQ, PLQ)
  c.save()
  c.shadowColor = 'rgba(5,7,18,.5)'
  c.shadowBlur = 46
  c.shadowOffsetY = 22
  c.fillStyle = base[1][1]
  box(0, 12)
  c.fill()
  c.restore()
  c.save()
  box(0, 12)
  c.clip()
  const [deg, ...stops] = base
  c.fillStyle = linear(deg, stops)
  c.fillRect(0, 0, w, h)
  if (m === 'steel') {
    // Шлифовка и косой отсвет.
    for (let i = 0; i < h; i += 3) {
      c.fillStyle = 'rgba(255,255,255,.13)'
      c.fillRect(0, i, w, 1)
      c.fillStyle = 'rgba(34,48,62,.06)'
      c.fillRect(0, i + 1.5, w, 1)
    }
    c.fillStyle = linear(104, [[0.1, 'rgba(255,255,255,0)'], [0.3, 'rgba(255,255,255,.46)'], [0.46, 'rgba(255,255,255,0)'], [0.72, 'rgba(255,255,255,0)'], [0.84, 'rgba(255,255,255,.2)'], [0.94, 'rgba(255,255,255,0)']])
    c.fillRect(0, 0, w, h)
  }
  if (m === 'enamel') {
    // Гильош: лучи из-под таблички.
    c.fillStyle = 'rgba(255,255,255,.055)'
    c.beginPath()
    for (let a = -90; a < 90; a += 4) {
      c.moveTo(w / 2, h * 1.5)
      c.arc(w / 2, h * 1.5, w * 2, ((a - 90) * Math.PI) / 180, ((a - 88) * Math.PI) / 180)
    }
    c.fill()
  }
  if (glow) {
    const [rx, ry, gx, gy, rgb, alpha, end] = glow
    c.save()
    c.translate(w * gx, h * gy)
    c.scale(w * rx, h * ry)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, `rgba(${rgb},${alpha})`)
    g.addColorStop(end, `rgba(${rgb},0)`)
    c.fillStyle = g
    c.fillRect(-9, -9, 18, 18)
    c.restore()
  }
  if (dark) {
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(255,255,255,.13)')
    g.addColorStop(0.46, 'rgba(255,255,255,0)')
    g.addColorStop(0.8, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,.3)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  c.lineWidth = 1
  if (edge) {
    c.strokeStyle = edge
    box(0.5, 11.5)
    c.stroke()
  }
  c.strokeStyle = linear(180, [[0, rim[0]], [0.3, 'rgba(255,255,255,0)'], [0.7, 'rgba(0,0,0,0)'], [1, rim[1]]])
  box(0.5, 11.5)
  c.stroke()
  if (!frame) {
    // Сталь и медь: канавка резцом — тёмный штрих, под ним светлый. И запас, если рамка не прочиталась.
    const [cut, lit] = dark ? ['rgba(0,0,0,.4)', edge!] : m === 'steel' ? ['rgba(30,42,54,.34)', 'rgba(255,255,255,.55)'] : ['rgba(92,40,12,.36)', 'rgba(255,232,212,.55)']
    for (const [d, ink] of [[1, lit], [0, cut]] as const) {
      c.strokeStyle = ink
      c.save()
      c.translate(0, d)
      box(5.5, 7.5)
      c.stroke()
      c.restore()
    }
  } else {
    if (m === 'gold') {
      // Светлая нижняя кромка резьбы.
      c.shadowColor = 'rgba(255,250,225,.75)'
      c.shadowOffsetY = PLQ
      c.globalAlpha = 0.85
    }
    nine(c, frame, 6, 6, w - 12, h - 12, 28)
    c.shadowColor = 'transparent'
    c.globalAlpha = 1
    if (gem) for (const gy of [5, h - 15]) c.drawImage(gem, w / 2 - 13, gy, 26, 10)
  }
  c.restore()
  c.restore()
}

/** Рисунок svg со страницы — на полотно: переменные темы подставляем значениями, число пишем шрифтом. */
async function drawSvg(c: C, el: SVGSVGElement, at: readonly [number, number, number, number]): Promise<void> {
  const css = getComputedStyle(el)
  const texts: SVGTextElement[] = []
  const copy = el.cloneNode(true) as SVGSVGElement
  copy.querySelectorAll('text').forEach((t) => { texts.push(t); t.remove() })
  // Край знака (тень и контур) раскрашен стилями — в картинке без них он залился бы чёрным.
  copy.querySelectorAll('.rs-rim').forEach((g) => g.remove())
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(at[2]))
  copy.setAttribute('height', String(at[3]))
  copy.style.color = css.color
  const img = new Image()
  img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy).replace(/var\((--[\w-]+)\)/g, (_, v: string) => css.getPropertyValue(v).trim()))
  await img.decode().then(() => c.drawImage(img, ...at)).catch(() => {})
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  for (const t of texts) {
    const n = (a: string) => (Number(t.getAttribute(a)) / 48) * at[2]
    font(c, 800, n('font-size'))
    c.fillStyle = t.getAttribute('fill') ?? '#fff'
    c.fillText(t.textContent ?? '', at[0] + n('x'), at[1] + n('y'))
  }
}

/** Знак уровня — тот же, что в приложении. */
async function drawSign(c: C, node: Element, x: number, y: number, size: number): Promise<void> {
  const box = node.getBoundingClientRect()
  const k = size / box.width
  for (const el of node.querySelectorAll('svg')) {
    const r = el.getBoundingClientRect()
    await drawSvg(c, el, [x + (r.left - box.left) * k, y + (r.top - box.top) * k, r.width * k, r.height * k])
  }
  // У первых десяти уровней число — кружком в углу, обычной разметкой.
  const chip = node.querySelector<HTMLElement>('span.tabular')
  if (chip) {
    const r = chip.getBoundingClientRect()
    const d = r.width * k
    const cx = x + (r.left - box.left) * k + d / 2
    const cy = y + (r.top - box.top) * k + d / 2
    c.fillStyle = 'rgba(14,16,24,.92)'
    dot(c, cx, cy, d / 2)
    c.fillStyle = getComputedStyle(chip).backgroundColor
    dot(c, cx, cy, d / 2 - 9)
    font(c, 800, d * 0.54)
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    c.fillStyle = '#fff'
    c.fillText(chip.textContent ?? '', cx, cy + d * 0.19)
  }
}

/**
 * Нарисовать карточку: для сообщения 1080×1350 или для истории 1080×1920 (сверху
 * 250 и снизу 340 px Telegram закрывает своим интерфейсом). `art` — скрытый на
 * странице образец: первым знак уровня, за ним место ранга с «Пути».
 */
export async function paintCard(d: CardData, art: Element, story: boolean): Promise<HTMLCanvasElement> {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
  const sample = d.title + d.name + d.why + d.foot + d.bot
  await Promise.race([Promise.all([800, 700, 600].map((w) => document.fonts.load(`${w} 60px ${FONT}`, sample))).catch(() => {}), wait(1500)])

  const H = story ? 1920 : 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const rnd = seeded(d.rank.length * 97 + d.rank.charCodeAt(0))
  const [top, field] = SKY[d.rank]
  const y0 = story ? 300 : 82
  const fy = story ? H - 440 : H - 112
  /** Точка рисунка «Пути» — целое число точек полотна; земля стоит на ровном поле под подписью. */
  const z = story ? 4 : 3
  const floor = fy - 52
  const [sky, land, hero] = await Promise.all(['.pth-sky', '.pth-land > .pth-l', '.pth-land > .pa-b'].map((q) => layerOf(art, q)))

  c.fillStyle = top
  c.fillRect(0, 0, W, H)
  c.imageSmoothingEnabled = false
  // Небо тянем целым числом раз до верха карточки: полосы перехода остаются ровными.
  if (sky) { const k = Math.ceil(floor / sky.height); for (let x = 0; x < W; x += sky.width * k) c.drawImage(sky, x, floor - sky.height * k, sky.width * k, sky.height * k) }
  stars(c, rnd, story ? 130 : 95, floor * 0.7)
  // Плоские круги и лучи за знаком: взгляд — на него.
  const signY = y0 + 76
  const t = layoutTitle(c, d.title, 780)
  // Титул в две строки — знак меньше, чтобы подпись не легла на рисунок земли.
  const SIGN = t.lines.length > 1 ? 236 : 324
  const mids: P = [W / 2, signY + SIGN / 2]
  c.fillStyle = 'rgba(255,255,255,.045)'
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    c.moveTo(...mids)
    c.arc(...mids, 1700, ((i - 0.25) / 16) * TAU, ((i + 0.25) / 16) * TAU)
  }
  c.fill()
  c.fillStyle = 'rgba(255,255,255,.08)'
  dot(c, ...mids, 232)

  for (const l of [land, hero]) if (l) c.drawImage(l, W - l.width * z, floor - l.height * z, l.width * z, l.height * z)
  c.imageSmoothingEnabled = true
  c.fillStyle = field
  c.fillRect(0, floor - 1, W, H - floor + 1)

  // След броска: пунктир дороги от земли к монете, над знаком.
  const cx = 898
  const cyc = y0 + 96
  c.strokeStyle = '#FFD27A'
  c.lineCap = 'round'
  c.lineWidth = 9
  c.setLineDash([20, 24])
  c.stroke(new Path2D(`M84 ${fy}C40 ${y0 + 260} 330 ${y0 - 170} ${cx - 136} ${cyc - 20}`))
  c.setLineDash([])
  coin(c, cx, cyc, 104, 0.8, 0.38)

  await drawSign(c, art.firstElementChild!, (W - SIGN) / 2, signY, SIGN)

  // Титул на табличке.
  font(c, 800, t.size)
  const tw = Math.max(...t.lines.map((l) => c.measureText(l).width))
  const lh = t.size * 1.08
  const ph = lh * t.lines.length + 100
  const pw = Math.min(980, Math.max(640, tw + 190))
  const py = signY + SIGN + 50
  await plate(c, art, py, pw, ph, d.metal)
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  font(c, 800, t.size)
  const { ink, dark } = METAL[d.metal]
  t.lines.forEach((l, i) => {
    const ly = py + 50 + lh * (i + 0.5) + t.size * 0.355
    c.fillStyle = dark ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.4)'
    c.fillText(l, W / 2, ly + 3)
    c.fillStyle = ink
    c.fillText(l, W / 2, ly)
  })

  // Имя и за что.
  let y = py + ph + 100
  const line = (text: string, weight: number, px: number, color: string) => {
    font(c, weight, px)
    c.fillStyle = color
    let s = px
    while (s > px * 0.6 && c.measureText(text).width > 820) font(c, weight, (s -= 2))
    c.fillText(text, W / 2, y)
  }
  if (d.name) {
    c.direction = /^[^\p{L}]*[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(d.name) ? 'rtl' : 'ltr'
    line(d.name, 800, 64, '#fff')
    c.direction = 'ltr'
    y += 70
  }
  line(d.why, 600, 44, 'rgba(255,255,255,.92)')

  // Низ: что это и где искать.
  y = fy
  line(d.foot, 600, 36, 'rgba(255,255,255,.8)')
  y = fy + (story ? 72 : 56)
  line(d.bot, 800, story ? 60 : 44, '#fff')
  return canvas
}

export const toJpeg = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/jpeg', 0.88))
