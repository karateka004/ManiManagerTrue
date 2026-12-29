/**
 * «Карточка титула» — афиша, которую человек сам отправляет другу или ставит в
 * историю (ленивый модуль). Рисунок тот же, что на «Пути»: ровные плоскости, у
 * ранга свой край земли внизу (его svg берём прямо со страницы, path/Sky), а мотив —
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

/** Табличка: три грани и буквы — как у таблички титула (styles/pg-plaque.css). */
const METAL: Record<Metal, [string, string, string, string]> = {
  steel: ['#b9c4ca', '#a3b0b8', '#8b99a3', '#12181b'],
  silver: ['#eef3f6', '#d9e1e7', '#bfcad3', '#1f2830'],
  copper: ['#eab184', '#dc9862', '#c37d47', '#331703'],
  gold: ['#ffdf94', '#f7c863', '#e0a53c', '#3a2202'],
  enamel: ['#3f74d6', '#2f5fbd', '#214a9b', '#ffffff'],
  lacquer: ['#33363d', '#25272d', '#191a1f', '#f3d591'],
}

/** Небо ранга: верх, середина, у горизонта — и цвет ближнего слоя земли (переменная «Пути»). */
const SKY: Record<RankId, [string, string, string, string]> = {
  trail: ['#251748', '#6a4179', '#d98a7c', '--ra'],
  summit: ['#112a50', '#37609a', '#8fabd8', '--ta'],
  moon: ['#081f28', '#164b58', '#378597', '--pa'],
  sun: ['#35172a', '#87432a', '#e09a43', '--ma'],
  stars: ['#0f1848', '#1f4192', '#5584d6', '--ua'],
  galaxy: ['#0b0a1a', '#261b57', '#5746a8', '--sa'],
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

function poly(c: C, pts: P[]) {
  c.beginPath()
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
}

function down(c: C, y0: number, y1: number, ...stops: string[]) {
  const g = c.createLinearGradient(0, y0, 0, y1)
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
  return g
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

/** Монета в полёте: наклонённый диск с ребром; k — сжатие (повёрнута к нам). */
function coin(c: C, x: number, y: number, r: number, k: number, tilt: number) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  for (const [i, ink] of [[r * 0.2, '#A9651B'], [0, '#FFD27A']] as const) {
    c.fillStyle = ink
    c.beginPath()
    c.ellipse(0, i, r, r * k, 0, 0, TAU)
    if (i) c.rect(-r, 0, 2 * r, i)
    c.fill()
  }
  c.scale(1, k)
  c.fillStyle = '#E09A33'
  c.beginPath()
  c.arc(0, 0, r, -1.15, 1.95)
  c.arc(-r * 0.21, -r * 0.1, r * 1.03, 1.72, -0.96, true)
  c.fill()
  c.fillStyle = '#F0B24A'
  dot(c, 0, 0, r * 0.72)
  c.strokeStyle = '#7A4704'
  c.lineCap = c.lineJoin = 'round'
  c.scale(r / 18, r / 18)
  c.lineWidth = 3.2
  c.stroke(new Path2D('M-4.5-6.5v13M5-6.5l-9 7.3 9.5 5.7'))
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

/** Табличка: плоская тень вправо-вниз, три грани наискось, кромка и заклёпки. */
function plate(c: C, y: number, w: number, h: number, m: Metal) {
  const x = (W - w) / 2
  const shape = (d = 0) => {
    c.beginPath()
    c.roundRect(x + d, y + d, w, h, [30, 30, 12, 12])
  }
  c.fillStyle = 'rgba(11,10,26,.28)'
  shape(18)
  c.fill()
  c.save()
  shape()
  c.clip()
  const [lit, base, dark, ink] = METAL[m]
  // Тот же угол, что у linear-gradient(112deg) таблички в приложении.
  const slant = h * 0.4
  ;([[lit, 0], [base, 0.3], [dark, 0.74]] as const).forEach(([color, at]) => {
    c.fillStyle = color
    const e = x + w * at
    poly(c, [[at ? e + slant / 2 : x, y], [x + w, y], [x + w, y + h], [at ? e - slant / 2 : x, y + h]])
    c.fill()
  })
  c.fillStyle = m === 'lacquer' ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.55)'
  c.fillRect(x, y, w, 4)
  c.fillStyle = 'rgba(0,0,0,.22)'
  c.fillRect(x, y + h - 5, w, 5)
  c.restore()
  c.fillStyle = m === 'lacquer' ? 'rgba(236,211,155,.5)' : ink + '66'
  dot(c, x + 28, y + h / 2, 7)
  dot(c, x + w - 28, y + h / 2, 7)
}

/** Рисунок svg со страницы — на полотно: переменные темы подставляем значениями, число пишем шрифтом. */
async function drawSvg(c: C, el: SVGSVGElement, at: readonly [number, number, number, number]): Promise<void> {
  const css = getComputedStyle(el)
  const texts: SVGTextElement[] = []
  const copy = el.cloneNode(true) as SVGSVGElement
  copy.querySelectorAll('text').forEach((t) => { texts.push(t); t.remove() })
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
  const [top, mid, low, near] = SKY[d.rank]
  const y0 = story ? 300 : 96
  /** Край земли с «Пути» (поле 390×120) — во всю ширину; под подписью внизу — его ближний слой. */
  const k = W / 390
  const ground = story ? 1112 : 890
  const horizon = ground + 60 * k

  c.fillStyle = down(c, 0, horizon + 60, top, mid, low)
  c.fillRect(0, 0, W, H)
  stars(c, rnd, story ? 130 : 95, horizon * 0.8)
  // Плоские круги и лучи за знаком: взгляд — на него.
  const signY = y0 + 60
  const mids: P = [W / 2, signY + 130]
  c.fillStyle = 'rgba(255,255,255,.045)'
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    c.moveTo(...mids)
    c.arc(...mids, 1700, ((i - 0.25) / 16) * TAU, ((i + 0.25) / 16) * TAU)
  }
  c.fill()
  c.fillStyle = 'rgba(255,255,255,.08)'
  dot(c, ...mids, 196)

  const land = art.querySelector('.pth-land')
  const field = land ? getComputedStyle(land).getPropertyValue(near) : top
  for (const el of land?.querySelectorAll('svg') ?? []) {
    const wide = el.cloneNode(true) as SVGSVGElement
    wide.setAttribute('viewBox', '0 -20 390 210')
    // Пока копия на странице, у неё те же переменные темы.
    el.after(wide)
    await drawSvg(c, wide, [0, ground - 20 * k, W, 210 * k])
    wide.remove()
  }

  // След броска: пунктир дороги от земли к монете, над знаком.
  const fy = story ? H - 440 : H - 112
  const cx = 880
  const cyc = y0 + 84
  c.strokeStyle = '#FFD27A'
  c.lineCap = 'round'
  c.lineWidth = 9
  c.setLineDash([20, 24])
  c.stroke(new Path2D(`M84 ${fy}C40 ${y0 + 260} 330 ${y0 - 160} ${cx - 124} ${cyc - 14}`))
  c.setLineDash([])
  // Ближний холм — ровное поле под подписью.
  c.fillStyle = field
  c.fill(new Path2D(`M0 ${fy - 58}C300 ${fy - 112} 620 ${fy - 44} ${W} ${fy - 84}V${H}H0z`))
  coin(c, cx, cyc, 92, 0.76, 0.4)

  await drawSign(c, art.firstElementChild!, W / 2 - 130, signY, 260)

  // Титул на табличке.
  const t = layoutTitle(c, d.title, 830)
  font(c, 800, t.size)
  const tw = Math.max(...t.lines.map((l) => c.measureText(l).width))
  const lh = t.size * 1.08
  const ph = lh * t.lines.length + 92
  const pw = Math.min(956, Math.max(560, tw + 128))
  const py = signY + 306
  plate(c, py, pw, ph, d.metal)
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  const ink = METAL[d.metal][3]
  const engraved = ink === '#ffffff' || d.metal === 'lacquer' ? 'rgba(0,0,0,.5)' : 'rgba(255,255,255,.4)'
  t.lines.forEach((l, i) => {
    const ly = py + 46 + lh * (i + 0.5) + t.size * 0.355
    c.fillStyle = engraved
    c.fillText(l, W / 2, ly + 3)
    c.fillStyle = ink
    c.fillText(l, W / 2, ly)
  })

  // Имя и за что.
  let y = py + ph + 92
  const line = (text: string, weight: number, px: number, color: string) => {
    font(c, weight, px)
    c.fillStyle = color
    let s = px
    while (s > px * 0.6 && c.measureText(text).width > 820) font(c, weight, (s -= 2))
    c.fillText(text, W / 2, y)
  }
  if (d.name) {
    c.direction = /^[^\p{L}]*[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(d.name) ? 'rtl' : 'ltr'
    line(d.name, 800, 52, '#fff')
    c.direction = 'ltr'
    y += 62
  }
  line(d.why, 600, 40, 'rgba(255,255,255,.92)')

  // Низ: что это и где искать.
  y = fy
  line(d.foot, 600, 36, 'rgba(255,255,255,.8)')
  y = fy + (story ? 72 : 56)
  line(d.bot, 800, story ? 60 : 44, '#fff')
  return canvas
}

export const toJpeg = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/jpeg', 0.88))
