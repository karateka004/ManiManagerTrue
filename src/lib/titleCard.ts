/**
 * «Карточка титула» — афиша, которую человек сам отправляет другу или ставит в
 * историю (ленивый модуль). Мотив — подброшенная монета: она улетает с крыш в
 * небо, и небо меняется с рангом (крыши, горы, Луна, Солнце, Созвездие, Галактика).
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

/** Металл таблички: светлое, тёмное, отблеск, буквы. Те же, что у таблички титула в Магазине. */
const METAL: Record<Metal, [string, string, string, string]> = {
  steel: ['#c3cacc', '#7f888b', '#a3abad', '#15191a'],
  silver: ['#f4f7f9', '#a3adb6', '#cdd4da', '#27303a'],
  copper: ['#f0c9a2', '#a86f3c', '#d6a070', '#351b07'],
  gold: ['#ffedb5', '#c98f24', '#efc76c', '#452800'],
  enamel: ['#5b8cec', '#14306d', '#2b52aa', '#ffffff'],
  lacquer: ['#44464d', '#101114', '#292b30', '#ffe0a0'],
}

/** Небо ранга: верх, середина, у горизонта, свечение, нить следа. */
const SKY: Record<RankId, [string, string, string, string, string]> = {
  trail: ['#0b1626', '#3b3c63', '#f0a067', '#ffb27a', '#ffe0bd'],
  summit: ['#110f2c', '#4b3a86', '#ea94b4', '#ff9fc4', '#ffdcec'],
  moon: ['#05080d', '#17222f', '#4b6076', '#b9d2ea', '#e4eef8'],
  sun: ['#1c0803', '#8f310a', '#ffb23e', '#ffc55c', '#fff0c4'],
  stars: ['#040818', '#0f2560', '#3f78dc', '#6fa4ff', '#dbe8ff'],
  galaxy: ['#050409', '#17112b', '#3a2350', '#f0b54a', '#ffe3a6'],
}

/** Случайность с зерном: карточка одного ранга всегда одинаковая. */
function seeded(n: number) {
  let s = n
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function glow(c: C, x: number, y: number, r: number, color: string, a: number, sy = 1) {
  c.save()
  c.translate(x, y)
  c.scale(1, sy)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, color)
  g.addColorStop(0.45, color + '55')
  g.addColorStop(1, color + '00')
  c.globalAlpha = a
  c.fillStyle = g
  c.fillRect(-r, -r, r * 2, r * 2)
  c.restore()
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
    dot(c, rnd() * W, y, big > 0.95 ? 3.6 : big > 0.75 ? 2.3 : 1.3)
  }
  c.globalAlpha = 1
}

/** Монета в полёте: наклонённый диск с гуртом; k — сжатие (повёрнута к нам). */
function coin(c: C, x: number, y: number, r: number, k: number, tilt: number) {
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  const thick = r * 0.2
  const edge = c.createLinearGradient(-r, 0, r, 0)
  ;['#7a4b09', '#f7cf6c', '#a56c14', '#ffe7a4', '#8a560c'].forEach((s, i) => edge.addColorStop(i / 4, s))
  c.fillStyle = edge
  for (let i = thick; i >= 0; i -= 1) {
    c.beginPath()
    c.ellipse(0, i, r, r * k, 0, 0, TAU)
    c.fill()
  }
  // Насечки гурта.
  c.strokeStyle = 'rgba(70,38,0,.4)'
  c.lineWidth = r * 0.022
  for (let a = 0.06; a < Math.PI; a += 0.11) {
    c.beginPath()
    c.moveTo(Math.cos(a) * r, Math.sin(a) * r * k)
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * k + thick)
    c.stroke()
  }
  c.scale(1, k)
  const face = c.createLinearGradient(-r * 0.7, -r, r * 0.6, r)
  ;['#fff6d6', '#ffd977', '#e7a835', '#ffdf8c'].forEach((s, i) => face.addColorStop(i / 3, s))
  c.fillStyle = face
  dot(c, 0, 0, r)
  c.strokeStyle = 'rgba(140,84,8,.55)'
  c.lineWidth = r * 0.05
  c.beginPath()
  c.arc(0, 0, r * 0.8, 0, TAU)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  font(c, 800, r * 1.02)
  c.fillStyle = 'rgba(255,250,225,.9)'
  c.fillText('K', r * 0.02, r * 0.09)
  c.fillStyle = '#9a6210'
  c.fillText('K', 0, r * 0.05)
  c.restore()
}

/** Горная цепь: от края до края, вершины через неравные шаги, снег на высоких. */
function ridge(c: C, rnd: () => number, base: number, amp: number, step: number, color: string, h: number, snow?: string) {
  const pts: P[] = [[-20, h]]
  const tops: P[] = []
  let x = -60
  let up = true
  while (x < W + 120) {
    const y = up ? base - amp * (0.55 + rnd() * 0.45) : base - amp * rnd() * 0.22
    pts.push([x, y])
    if (up) tops.push([x, y])
    up = !up
    x += step * (0.7 + rnd() * 0.6)
  }
  pts.push([W + 120, h])
  c.fillStyle = color
  poly(c, pts)
  c.fill()
  if (!snow) return
  c.save()
  c.clip()
  c.fillStyle = snow
  for (const [tx, ty] of tops) {
    const d = amp * 0.34
    poly(c, [[tx, ty - 4], [tx + d * 1.5, ty + d * 1.15], [tx + d * 0.62, ty + d * 0.86], [tx + d * 0.2, ty + d * 1.3], [tx - d * 0.3, ty + d * 0.8], [tx - d * 1.3, ty + d * 1.2]])
    c.fill()
  }
  c.restore()
}

/** Что под небом: своё у каждого ранга. `h` — низ картинки, `g` — линия горизонта. */
const SCENE: Record<RankId, (c: C, h: number, g: number, rnd: () => number) => void> = {
  trail(c, h, g, rnd) {
    // Город на рассвете: два ряда крыш, трубы, тёплые окна.
    for (const [base, color, w0, lit] of [[g + 40, '#4a3a58', 120, 0], [g + 130, '#1a1a2b', 170, 1]] as const) {
      let x = -30
      while (x < W) {
        const w = w0 * (0.75 + rnd() * 0.7)
        const y = base - rnd() * 110
        const roof = 34 + rnd() * 44
        c.fillStyle = color
        poly(c, rnd() > 0.35 ? [[x, h], [x, y], [x + w / 2, y - roof], [x + w, y], [x + w, h]] : [[x, h], [x, y - 14], [x + w, y - 14], [x + w, h]])
        c.fill()
        c.fillRect(x + w * 0.7, y - roof * 1.1, 17, roof)
        if (lit) {
          for (let wy = y + 36; wy < h; wy += 56) {
            for (let wx = x + 26; wx < x + w - 36; wx += 46) {
              if (rnd() > 0.42) continue
              c.fillStyle = rnd() > 0.5 ? '#ffc978' : '#e08f55'
              c.fillRect(wx, wy, 19, 26)
            }
          }
        }
        x += w + 4
      }
    }
  },
  summit(c, h, g, rnd) {
    ridge(c, rnd, g + 20, h > 1500 ? 330 : 230, 190, '#7a5a9c', h, '#f7c9dc')
    glow(c, W / 2, g + 40, 700, '#ffc2da', 0.4, 0.2)
    ridge(c, rnd, g + 100, 260, 160, '#43316e', h, '#b79bd6')
    glow(c, W / 2, g + 130, 800, '#c79be0', 0.3, 0.16)
    ridge(c, rnd, g + 190, 170, 130, '#1c1638', h)
  },
  moon(c, h, g, rnd) {
    // Край Луны под ногами, кратеры сплющены к краю; вдали — Земля.
    const R = 1500
    const cy = g + 10 + R
    c.save()
    c.shadowColor = 'rgba(200,222,245,.7)'
    c.shadowBlur = 80
    c.fillStyle = down(c, g, h + 120, '#f1f6fb', '#a5b2c0', '#4f5d6c')
    dot(c, W / 2, cy, R)
    c.restore()
    c.save()
    c.beginPath()
    c.arc(W / 2, cy, R, 0, TAU)
    c.clip()
    for (let i = 0; i < 26; i++) {
      const y = g + 40 + (i / 26) ** 1.4 * (h - g)
      const x = rnd() * W
      const r = 16 + rnd() * 34 + (y - g) * 0.13
      const lip = 0.32 + ((y - g) / (h - g)) * 0.2
      c.fillStyle = 'rgba(40,54,70,.34)'
      c.beginPath()
      c.ellipse(x, y, r, r * lip, 0, 0, TAU)
      c.fill()
      c.fillStyle = 'rgba(255,255,255,.32)'
      c.beginPath()
      c.ellipse(x, y, r, r * lip, 0, 0.2, Math.PI - 0.2)
      c.ellipse(x, y - r * 0.09, r, r * lip, 0, Math.PI - 0.2, 0.2, true)
      c.fill()
    }
    c.restore()
  },
  sun(c, h, g, rnd) {
    // Огромное солнце встаёт снизу: лучи, диск, полосы облаков.
    const cy = g + 420
    c.save()
    c.translate(W / 2, cy)
    for (let i = 0; i < 44; i++) {
      c.rotate(TAU / 44)
      c.fillStyle = `rgba(255,226,140,${i % 2 ? 0.05 : 0.11})`
      poly(c, [[0, 0], [-90, -2300], [90, -2300]])
      c.fill()
    }
    c.restore()
    glow(c, W / 2, cy, 900, '#ffdf8a', 0.85)
    c.fillStyle = down(c, cy - 470, cy + 200, '#fffbe6', '#ffd257', '#f08a1c')
    dot(c, W / 2, cy, 470)
    for (let i = 0; i < 9; i++) {
      const y = g + 90 + i * 40
      const w = 240 + rnd() * 460
      const x = rnd() * W - 160
      c.fillStyle = i % 2 ? 'rgba(130,44,6,.62)' : 'rgba(196,84,18,.55)'
      c.beginPath()
      c.roundRect(x, y, w, 24 + rnd() * 18, 22)
      c.fill()
      c.beginPath()
      c.roundRect(x + w * 0.2, y - 18, w * 0.45, 34, 20)
      c.fill()
    }
    c.fillStyle = down(c, h - 270, h, '#5a1c0400', '#3a1003f2')
    c.fillRect(0, h - 270, W, 270)
  },
  stars(c, h, g, rnd) {
    // Созвездие во весь лист и ночные холмы.
    const at: P[] = [[96, 250], [214, 118], [404, 176], [560, 70], [742, 128], [968, 372], [900, 620], [1010, 860]]
    c.strokeStyle = 'rgba(190,214,255,.5)'
    c.lineWidth = 2.5
    c.beginPath()
    at.forEach(([x, y], i) => (i ? c.lineTo(x, y + g * 0.02) : c.moveTo(x, y + g * 0.02)))
    c.moveTo(96, 250 + g * 0.02)
    c.lineTo(66, 540)
    c.lineTo(150, 800)
    c.stroke()
    for (const [x, y] of [...at.map(([x, y]): P => [x, y + g * 0.02]), [66, 540] as P, [150, 800] as P]) {
      glow(c, x, y, 46, '#9cc0ff', 0.9)
      c.fillStyle = '#fff'
      dot(c, x, y, 7)
      c.globalAlpha = 0.7
      c.fillRect(x - 24, y - 1, 48, 2)
      c.fillRect(x - 1, y - 24, 2, 48)
      c.globalAlpha = 1
    }
    glow(c, W / 2, g + 120, 760, '#6fa4ff', 0.55, 0.3)
    ridge(c, rnd, g + 110, 80, 210, '#17357f', h)
    ridge(c, rnd, g + 190, 90, 170, '#0a1a45', h)
    // Ели на ближнем холме.
    c.fillStyle = '#050c24'
    for (let x = -20; x < W + 40; x += 34 + rnd() * 30) {
      const s = 60 + rnd() * 90
      const y = g + 250 + rnd() * 20
      for (let k = 0; k < 3; k++) {
        poly(c, [[x, y - s + k * s * 0.24], [x + s * (0.14 + k * 0.07), y - s * 0.5 + k * s * 0.26], [x - s * (0.14 + k * 0.07), y - s * 0.5 + k * s * 0.26]])
        c.fill()
      }
    }
    c.fillRect(0, g + 240, W, h)
  },
  galaxy(c, h, g, rnd) {
    // Спираль из звёзд за титулом и край кольца внизу.
    c.save()
    c.translate(W / 2, g * 0.42)
    c.rotate(-0.42)
    c.scale(1, 0.42)
    glow(c, 0, 0, 760, '#8a5bd8', 0.75)
    glow(c, 0, 0, 420, '#ffcf73', 0.75)
    for (let i = 0; i < 2600; i++) {
      const t = rnd() ** 0.7
      const arm = (i % 2) * Math.PI
      const a = arm + t * 5.4 + (rnd() - 0.5) * (0.9 - t * 0.35)
      const r = 60 + t * 700
      c.globalAlpha = (1 - t) * 0.75 + 0.12
      c.fillStyle = t < 0.4 ? '#ffe6ab' : i % 3 ? '#c9a6ff' : '#fff'
      dot(c, Math.cos(a) * r, Math.sin(a) * r, 1 + rnd() * 2.6)
    }
    c.restore()
    c.globalAlpha = 1
    c.save()
    c.translate(W / 2, h + 250)
    c.rotate(-0.12)
    const ring = c.createLinearGradient(-W * 0.7, 0, W * 0.7, 0)
    ;['#4a2c08', '#e2a33a', '#fff0c8', '#d9962c', '#3a2106'].forEach((s, i) => ring.addColorStop(i / 4, s))
    c.strokeStyle = ring
    for (const [rx, ry, lw, a] of [[900, 420, 30, 1], [940, 452, 8, 0.7], [856, 388, 12, 0.5], [980, 486, 3, 0.5]]) {
      c.globalAlpha = a
      c.lineWidth = lw
      c.beginPath()
      c.ellipse(0, 0, rx, ry, 0, Math.PI, TAU)
      c.stroke()
    }
    c.restore()
    c.globalAlpha = 1
  },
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

function plate(c: C, y: number, w: number, h: number, m: Metal) {
  const [lit, dark, back] = METAL[m]
  const x = (W - w) / 2
  const shape = (d = 0) => {
    c.beginPath()
    c.roundRect(x + d, y + d, w - d * 2, h - d * 2, 30 - d)
  }
  c.save()
  c.shadowColor = 'rgba(0,0,0,.55)'
  c.shadowBlur = 60
  c.shadowOffsetY = 26
  const g = c.createLinearGradient(x, y, x + w * 0.35, y + h * 1.25)
  g.addColorStop(0, lit)
  g.addColorStop(0.62, dark)
  g.addColorStop(1, back)
  c.fillStyle = g
  shape()
  c.fill()
  c.restore()
  // Отблеск наискось — как на полированном металле.
  c.save()
  shape()
  c.clip()
  const s = c.createLinearGradient(x + w * 0.12, y, x + w * 0.5, y + h)
  s.addColorStop(0, 'rgba(255,255,255,0)')
  s.addColorStop(0.5, 'rgba(255,255,255,.34)')
  s.addColorStop(0.56, 'rgba(255,255,255,.06)')
  s.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = s
  c.fillRect(x, y, w, h)
  c.restore()
  c.lineWidth = 3
  c.strokeStyle = down(c, y, y + h, 'rgba(255,255,255,.75)', 'rgba(255,255,255,.08)')
  shape(1.5)
  c.stroke()
  c.lineWidth = 2
  c.strokeStyle = m === 'lacquer' ? 'rgba(255,224,160,.5)' : m === 'enamel' ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.2)'
  shape(16)
  c.stroke()
}

/** Знак уровня — тот же, что в приложении: картинки и svg узла переносим, число пишем шрифтом. */
async function drawSign(c: C, node: Element, x: number, y: number, size: number): Promise<void> {
  const box = node.getBoundingClientRect()
  const k = size / box.width
  for (const el of node.querySelectorAll<SVGSVGElement | HTMLImageElement>('img, svg')) {
    const r = el.getBoundingClientRect()
    const at = [x + (r.left - box.left) * k, y + (r.top - box.top) * k, r.width * k, r.height * k] as const
    const img = new Image()
    const texts: SVGTextElement[] = []
    if (el instanceof HTMLImageElement) img.src = el.src
    else {
      const copy = el.cloneNode(true) as SVGSVGElement
      copy.querySelectorAll('text').forEach((t) => { texts.push(t); t.remove() })
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      copy.setAttribute('width', String(at[2]))
      copy.setAttribute('height', String(at[3]))
      copy.style.color = getComputedStyle(el).color
      img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))
    }
    await img.decode().then(() => c.drawImage(img, ...at)).catch(() => {})
    c.textAlign = 'center'
    c.textBaseline = 'alphabetic'
    for (const t of texts) {
      const n = (a: string) => (Number(t.getAttribute(a)) / 48) * at[2]
      font(c, 800, n('font-size'))
      c.globalAlpha = Number(t.getAttribute('fill-opacity') ?? 1)
      c.fillStyle = t.getAttribute('fill') ?? '#fff'
      c.fillText(t.textContent ?? '', at[0] + n('x'), at[1] + n('y'))
      c.globalAlpha = 1
    }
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
 * 250 и снизу 340 px Telegram закрывает своим интерфейсом). `sign` — нарисованный
 * на странице знак уровня.
 */
export async function paintCard(d: CardData, sign: Element, story: boolean): Promise<HTMLCanvasElement> {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
  const sample = d.title + d.name + d.why + d.foot + d.bot
  await Promise.race([Promise.all([800, 700, 600].map((w) => document.fonts.load(`${w} 60px ${FONT}`, sample))).catch(() => {}), wait(1500)])

  const H = story ? 1920 : 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  const rnd = seeded(d.rank.length * 97 + d.rank.charCodeAt(0))
  const [top, mid, low, light, thread] = SKY[d.rank]
  const g = H - (story ? 560 : 300)
  const y0 = story ? 300 : 96

  c.fillStyle = down(c, 0, g + 120, top, mid, low)
  c.fillRect(0, 0, W, H)
  stars(c, rnd, story ? 260 : 190, g * 0.95)
  glow(c, W / 2, g + 60, 820, light, 0.5, 0.45)
  SCENE[d.rank](c, H, g, rnd)

  // Под текстом неба чуть темнее: имя и «за что» читаются на любом ранге.
  const signY = y0 + 60
  glow(c, W / 2, signY + 640, 640, '#000000', 0.42, 0.42)

  // След броска: нить от горизонта к монете.
  const cx = 872
  const cyc = y0 + 84
  c.save()
  c.strokeStyle = thread
  c.lineCap = 'round'
  c.lineWidth = 7
  c.setLineDash([22, 20])
  const path = new Path2D(`M${120} ${g + 40}C${70} ${g - 520} ${300} ${cyc - 40} ${cx - 104} ${cyc + 22}`)
  c.globalAlpha = 0.85
  c.shadowColor = 'rgba(0,0,0,.35)'
  c.shadowBlur = 10
  c.stroke(path)
  c.restore()
  glow(c, cx, cyc, 230, '#ffd877', 0.75)
  coin(c, cx, cyc, 96, 0.74, 0.42)

  // Знак уровня.
  c.save()
  c.shadowColor = 'rgba(0,0,0,.5)'
  c.shadowBlur = 50
  c.shadowOffsetY = 18
  await drawSign(c, sign, W / 2 - 130, signY, 260)
  c.restore()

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
  const engraved = ink === '#ffffff' || d.metal === 'lacquer' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.6)'
  t.lines.forEach((l, i) => {
    const ly = py + 46 + lh * (i + 0.5) + t.size * 0.355
    c.fillStyle = engraved
    c.fillText(l, W / 2, ly + 3)
    c.fillStyle = ink
    c.fillText(l, W / 2, ly)
  })

  // Имя и за что.
  c.shadowColor = 'rgba(0,0,0,.6)'
  c.shadowBlur = 22
  c.shadowOffsetY = 3
  let y = py + ph + 92
  const line = (text: string, weight: number, px: number, color: string) => {
    font(c, weight, px)
    c.fillStyle = color
    let s = px
    while (s > px * 0.6 && c.measureText(text).width > 920) font(c, weight, (s -= 2))
    c.fillText(text, W / 2, y)
  }
  if (d.name) {
    c.direction = /^[^\p{L}]*[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(d.name) ? 'rtl' : 'ltr'
    line(d.name, 800, 52, '#fff')
    c.direction = 'ltr'
    y += 62
  }
  line(d.why, 600, 40, 'rgba(255,255,255,.86)')

  // Низ: что это и где искать.
  const fy = story ? H - 440 : H - 112
  c.fillStyle = down(c, fy - 180, H, 'rgba(0,0,0,0)', ...(story ? ['rgba(0,0,0,.6)', 'rgba(0,0,0,.6)'] : ['rgba(0,0,0,.66)']))
  c.shadowColor = 'transparent'
  c.fillRect(0, fy - 180, W, H)
  c.shadowColor = 'rgba(0,0,0,.6)'
  y = fy
  line(d.foot, 600, 36, 'rgba(255,255,255,.86)')
  y = fy + (story ? 72 : 56)
  line(d.bot, 800, story ? 60 : 44, '#fff')
  c.shadowColor = 'transparent'
  return canvas
}

export const toJpeg = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('canvas'))), 'image/jpeg', 0.88))
