/** Земля и свет для сцен Солнца, Созвездия и Галактики — теми же картами тона, что облака полёта. */
import type { Painter } from './art'
import { dot, grey, line, puff, rng, shape, tuft } from './flightArt'

type C = CanvasRenderingContext2D
const TAU = Math.PI * 2

/** Пологий холм: клуб, сплющенный по высоте. */
export function mound(c: C, x: number, y: number, rx: number, ry: number, hi: number, lo: number) {
  c.save()
  c.translate(x, y)
  c.scale(1, ry / rx)
  puff(c, 0, 0, rx, hi, lo)
  c.restore()
}
export function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fill()
}

export interface Crags {
  seed: number
  /** Высота пиков и ширина у подножия: от и до. */
  high: [number, number]
  wide: [number, number]
  /** Тон освещённой и теневой граней. */
  hi: number
  lo: number
  /** Доля пика под снегом. */
  snow?: number
}
/** Гряда пиков: у каждого ломаный гребень, грань на свету и грань в тени. Низ слоя — сплошной. */
export const crags =
  (o: Crags): Painter =>
  (c, w, h) => {
    const r = rng(o.seed)
    const peaks: [number, number, number][] = []
    for (let x = -o.wide[0] * r(); x < w + o.wide[0]; ) {
      const s = o.wide[0] + r() * (o.wide[1] - o.wide[0])
      peaks.push([x, s, o.high[0] + r() * (o.high[1] - o.high[0])])
      x += s * (0.42 + r() * 0.3)
    }
    // Сначала высокие, потом те, что перед ними.
    peaks.sort((a, b) => b[2] - a[2])
    c.fillStyle = grey(o.lo * 0.7)
    c.fillRect(0, h - o.high[0] * 0.5, w, h)
    for (const [x, s, p] of peaks) {
      const y = h - p
      const n = 5
      // Гребень спускается от вершины к подножию зигзагом.
      const spine: [number, number][] = [[x, y]]
      for (let i = 1; i <= n; i++) spine.push([x + s * (0.02 + 0.05 * i) * (i % 2 ? 1 : -0.35) + s * 0.05, y + (p * i) / n])
      const slope = (d: number) => {
        const out: [number, number][] = []
        for (let i = 1; i <= n; i++) out.push([x + d * s * 0.5 * (i / n + (r() - 0.5) * 0.09), y + p * (i / n) + (i < n ? (r() - 0.5) * p * 0.07 : 0)])
        return out
      }
      const [left, right] = [slope(-1), slope(1)]
      const face = (side: [number, number][], hi: number, lo: number) => {
        const g = c.createLinearGradient(0, y, 0, h)
        g.addColorStop(0, grey(hi))
        g.addColorStop(1, grey(lo))
        c.fillStyle = g
        c.beginPath()
        c.moveTo(x, y)
        for (const q of side) c.lineTo(...q)
        for (const q of [...spine].reverse()) c.lineTo(...q)
        c.fill()
      }
      face(right, o.lo * 1.25, o.lo * 0.75)
      face(left, o.hi, (o.hi + o.lo) * 0.5)
      if (o.snow) {
        // Шапка: рваный нижний край.
        const e = p * o.snow
        const cap = (d: number, tone: number) => {
          c.fillStyle = grey(tone)
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + d * s * 0.5 * o.snow! * 1.02, y + e)
          for (let i = 1; i <= 4; i++) c.lineTo(x + d * s * 0.5 * o.snow! * (1 - i / 4.4), y + e * (i % 2 ? 1.34 : 0.8))
          c.lineTo(x, y + e * 1.1)
          c.fill()
        }
        cap(1, Math.min(1, o.hi * 0.86))
        cap(-1, 1)
      }
    }
  }

/** Лунная равнина против света: кратеры тёмные внутри, светится край, обращённый к горизонту. */
export const plain =
  (seed: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, grey(0.74))
    g.addColorStop(0.16, grey(0.52))
    g.addColorStop(0.6, grey(0.32))
    g.addColorStop(1, grey(0.2))
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 30; i++) {
      const y = h * (0.05 + (0.95 * i) / 30)
      const k = y / h
      mound(c, r() * w, y, (34 + r() * 80) * (0.5 + k * 1.5), (3 + r() * 5) * (0.5 + k * 2.4), 0.7 - 0.3 * k, 0.42 - 0.22 * k)
    }
    const at: [number, number, number][] = []
    for (let i = 0; i < 46; i++) at.push([r() * w, h * (0.03 + Math.pow(r(), 1.25) * 0.95), 4 + Math.pow(r(), 3.2) * 58])
    for (const [x, y, s] of at.sort((a, b) => a[1] - b[1])) {
      const k = y / h
      const rx = s * (0.36 + k * 1.1)
      const ry = rx * (0.15 + 0.13 * k)
      oval(c, x, y, rx * 1.2, ry * 1.34, grey(0.62 - 0.2 * k))
      oval(c, x, y + ry * 0.12, rx * 1.05, ry * 1.12, grey(0.96 - 0.2 * k))
      oval(c, x, y - ry * 0.05, rx, ry, grey(0.05))
      c.save()
      c.beginPath()
      c.ellipse(x, y - ry * 0.05, rx, ry, 0, 0, TAU)
      c.clip()
      oval(c, x + rx * 0.06, y + ry * 0.62, rx * 0.95, ry * 0.9, grey(0.17))
      c.restore()
    }
    for (let i = 0; i < 70; i++) stone(c, r, r() * w, h * (0.08 + r() * 0.9), 0)
  }
/** Камень: верх на свету, лицо тёмное, тень к зрителю. */
function stone(c: C, r: () => number, x: number, y: number, s0: number) {
  const s = s0 || 1 + Math.pow(r(), 3) * 7
  const j = () => 0.8 + r() * 0.4
  oval(c, x, y + s * 0.6, s * 1.25, s * 0.5, grey(0.06))
  shape(c, grey(0.16), `M${x - s} ${y + s * 0.5}L${x - s * 0.8 * j()} ${y - s * 0.3}L${x - s * 0.1} ${y - s * j()}L${x + s * 0.7 * j()} ${y - s * 0.5}L${x + s} ${y + s * 0.5}z`)
  shape(c, grey(0.92), `M${x - s * 0.84} ${y - s * 0.26}L${x - s * 0.1} ${y - s * 1.02}L${x + s * 0.74} ${y - s * 0.52}L${x - s * 0.05} ${y - s * 0.5}z`)
}
/** Ближний вал: тёмный, с горящей кромкой и камнями. */
export const berm =
  (seed: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    const y = (x: number) => h * (0.3 + 0.13 * Math.sin((x / w) * 5.2 + seed) + 0.05 * Math.sin((x / w) * 13 + seed * 2))
    const path = (dy: (x: number) => number) => {
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, y(x) + dy(x))
      c.lineTo(w, h)
      c.fill()
    }
    c.fillStyle = grey(0.95)
    path(() => 0)
    const g = c.createLinearGradient(0, h * 0.2, 0, h)
    g.addColorStop(0, grey(0.36))
    g.addColorStop(0.5, grey(0.16))
    g.addColorStop(1, grey(0.06))
    c.fillStyle = g
    path((x) => 1.6 + 2.2 * Math.abs(Math.sin(x * 0.021 + seed)))
    for (let i = 0; i < 26; i++) {
      const x = r() * w
      stone(c, r, x, y(x) + 3 + r() * h * 0.5, 2 + Math.pow(r(), 2) * 13)
    }
  }

/** Искра с четырьмя лучами. */
export const glint: Painter = (c, w) => {
  const m = w / 2
  shape(c, '#fff', `M${m} 0C${m * 1.05} ${m * 0.8} ${m * 1.2} ${m * 0.95} ${w} ${m}C${m * 1.2} ${m * 1.05} ${m * 1.05} ${m * 1.2} ${m} ${w}C${m * 0.95} ${m * 1.2} ${m * 0.8} ${m * 1.05} 0 ${m}C${m * 0.8} ${m * 0.95} ${m * 0.95} ${m * 0.8} ${m} 0z`)
}
/** Ровное кольцо — разбегающийся свет. */
export const halo: Painter = (c, w) => {
  c.strokeStyle = '#fff'
  c.lineWidth = w * 0.012
  c.beginPath()
  c.arc(w / 2, w / 2, w * 0.49, 0, TAU)
  c.stroke()
}
/** Полоска: луч, нить, след — длину и толщину даёт сцена. */
export const strip: Painter = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(1, '#fff')
  c.fillStyle = g
  c.beginPath()
  c.moveTo(0, h / 2)
  c.lineTo(w - h / 2, 0)
  c.arc(w - h / 2, h / 2, h / 2, -Math.PI / 2, Math.PI / 2)
  c.fill()
}
export const thread: Painter = (c, w, h) => {
  c.fillStyle = '#fff'
  c.fillRect(0, 1, w, h - 2)
}

/** Кот в скафандре со спины-сбоку: шлем, ранец, хвост. Поле 100×150, ступни — y = 148. */
export const astronaut =
  (paint: (c: C) => void): Painter =>
  (c, w) => {
    c.scale(w / 100, w / 100)
    c.lineCap = c.lineJoin = 'round'
    // Хвост в рукаве скафандра.
    c.strokeStyle = '#B79AB4'
    c.lineWidth = 9
    c.stroke(new Path2D('M34 124C14 128 6 112 12 100'))
    c.strokeStyle = '#F2DFD6'
    c.lineWidth = 6
    c.stroke(new Path2D('M33 122C15 125 8 111 13 100'))
    // Ранец.
    shape(c, '#6B4A86', 'M20 78Q20 70 28 70H72Q80 70 80 78V112Q80 118 74 118H26Q20 118 20 112z')
    shape(c, '#8C6BB0', 'M20 78Q20 70 28 70H40V118H26Q20 118 20 112z')
    // Ноги, башмаки.
    shape(c, '#F2DFD6', 'M31 110H48V140H31z')
    shape(c, '#CDB4C4', 'M52 110H69V140H52z')
    for (const x of [28, 51]) {
      shape(c, '#3A2352', `M${x} 139Q${x} 134 ${x + 6} 134H${x + 16}Q${x + 21} 135 ${x + 21} 142V148H${x - 2}z`)
      shape(c, '#E8553F', `M${x + 1} 130H${x + 20}V136H${x + 1}z`)
    }
    // Тело.
    shape(c, '#F6E7DC', 'M27 84Q27 72 40 72H60Q73 72 73 84V114Q73 122 64 122H36Q27 122 27 114z')
    shape(c, '#CDB4C4', 'M60 72Q73 72 73 84V114Q73 122 64 122H56Q66 110 65 94Q65 80 60 72z')
    shape(c, '#E8553F', 'M27 104H73V110H27z')
    shape(c, '#B8353A', 'M64 104H73V110H63z')
    dot(c, 45, 92, 7, '#B87A25')
    dot(c, 45, 92, 6.2, '#FFD27A')
    c.strokeStyle = '#7A4704'
    c.lineWidth = 1.7
    c.stroke(new Path2D('M43 88.500v7M47.500 88.500l-4.300 3.800 4.600 3.200'))
    // Шлем.
    shape(c, '#B87A25', 'M30 70Q50 82 70 70V75Q50 87 30 75z')
    dot(c, 50, 41, 37, '#F2DFD6')
    dot(c, 50, 41, 33.500, '#241A4A')
    c.save()
    c.beginPath()
    c.arc(50, 41, 33.5, 0, TAU)
    c.clip()
    c.translate(50, 41)
    c.scale(1.02, 1.02)
    c.translate(-50, -46)
    paint(c)
    c.restore()
    c.globalAlpha = 0.26
    shape(c, '#fff', 'M22 33C25 19 36 11 50 10C40 16 31 25 28 40z')
    c.globalAlpha = 1
  }
/** Рука: плечо вверху, перчатка внизу. Поле 24×56. */
export const sleeve: Painter = (c, w) => {
  c.scale(w / 24, w / 24)
  shape(c, '#CDB4C4', 'M3 9Q3 1 12 1T21 9V36H3z')
  shape(c, '#F6E7DC', 'M3 9Q3 1 12 1Q15 1 16 4V36H3z')
  shape(c, '#E8553F', 'M3 32H21V37H3z')
  shape(c, '#3A2352', 'M3 37H21V45Q21 54 12 54T3 45z')
}
/** Золотой светофильтр шлема: в нём — то, на что смотрят. */
export const visor: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m, '#B87A25')
  dot(c, m, m, m * 0.95, '#F5B64C')
  c.save()
  c.beginPath()
  c.arc(m, m, m * 0.95, 0, TAU)
  c.clip()
  shape(c, '#E09A33', `M0 ${m * 1.35}Q${m} ${m * 1.05} ${w} ${m * 1.35}V${w}H0z`)
  dot(c, m * 0.98, m * 0.72, m * 0.36, '#FFE7A6')
  dot(c, m * 0.98, m * 0.72, m * 0.24, '#fff')
  c.restore()
}

const at = (r: number, deg: number) => `${(24 + r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(25.5 - r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`
/** Звезда-знак (rewards/RankSign) — без числа. */
export const gem: Painter = (c, w) => {
  c.scale(w / 48, w / 48)
  c.lineJoin = 'round'
  const star = Array.from({ length: 10 }, (_, i) => `${i ? 'L' : 'M'}${at(i % 2 ? 12.6 : 24, i * 36)}`).join('') + 'z'
  shape(c, '#5C96F2', star)
  line(c, '#5C96F2', 1.6, star)
  for (const [side, ink] of [[-1, '#8FBDFF'], [1, '#3568CE']] as const) shape(c, ink, Array.from({ length: 5 }, (_, i) => `M24 25.5L${at(24, i * 72)}L${at(12.6, i * 72 + side * 36)}z`).join(''))
  dot(c, 24, 25.5, 11.2, '#14316F')
}

/* ---------- Глубокий космос ---------- */

/** Клуб туманности: гроздь без дна, рваная по краям. */
export const billow =
  (seed: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    // Ядро и три отрога: силуэт неправильный, клубы разной величины, к свету мельче и светлее.
    const arms = Array.from({ length: 4 }, (_, i) => ({ a: (i / 4) * TAU + r() * 1.2, l: 0.55 + r() * 0.45 }))
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 26 - j * 3; i++) {
        const arm = arms[i % 4]
        const k = Math.pow(r(), 0.7) * arm.l * (1 - j * 0.13)
        const x = w * 0.5 + (Math.cos(arm.a) * k + (r() - 0.5) * 0.42) * w * 0.36
        const y = h * 0.5 + (Math.sin(arm.a) * k + (r() - 0.5) * 0.42) * h * 0.34 - j * h * 0.012
        const s = h * (0.05 + Math.pow(r(), 1.8) * 0.15) * (1.15 - j * 0.09)
        const up = 1 - y / h
        tuft(c, r, x, y, s, 0.5 + j * 0.06 + up * 0.26, 0.08 + j * 0.04 + up * 0.08)
      }
  }
/** Глыба: лицо в тени, грани к свету, пара кратеров. */
export const rock =
  (seed: number): Painter =>
  (c, w) => {
    const r = rng(seed)
    const m = w / 2
    const n = 11
    const p = Array.from({ length: n }, (_, i): [number, number] => {
      const a = (i / n) * TAU
      const d = m * (0.7 + r() * 0.28)
      return [m + Math.cos(a) * d, m + Math.sin(a) * d * (0.78 + r() * 0.1)]
    })
    const poly = (q: [number, number][], tone: number) => {
      c.fillStyle = grey(tone)
      c.beginPath()
      for (const v of q) c.lineTo(...v)
      c.fill()
    }
    poly(p, 0.3)
    const hub: [number, number] = [m * 1.12, m * 1.1]
    // Грани веером от середины: чем ближе к левому верху, тем светлее.
    for (let i = 0; i < n; i++) {
      const [a, b] = [p[i], p[(i + 1) % n]]
      const mx = (a[0] + b[0]) / 2 - m
      const my = (a[1] + b[1]) / 2 - m
      poly([a, b, hub], 0.36 - ((mx + my) / m) * 0.36 + (r() - 0.5) * 0.12)
    }
    for (const [i, k] of [[0, 0.2], [1, 0.12]] as const) {
      const [x, y, s] = [m * (0.7 + i * 0.42 + r() * 0.12), m * (0.74 + i * 0.3 + r() * 0.12), m * k]
      oval(c, x + s * 0.2, y + s * 0.22, s * 1.1, s * 0.9, grey(0.86))
      oval(c, x, y, s, s * 0.82, grey(0.12))
    }
  }
/** Развёртка полосатой планеты: пояса с волнистыми краями, вихри, большое пятно. */
export const gas: Painter = (c, w, h) => {
  const r = rng(17)
  c.fillStyle = '#7A63CE'
  c.fillRect(0, 0, w, h)
  const tones = ['#5F49B0', '#8B75DC', '#9A86E6', '#6D56C0', '#B9A6F2', '#7A63CE', '#9A86E6', '#C99BD8', '#6D56C0', '#8B75DC', '#5F49B0', '#7A63CE', '#4B378F']
  const edge = (y: number, i: number) => (x: number) => y + Math.sin((x / w) * TAU * (2 + (i % 3)) + i * 2) * h * 0.012 + Math.sin((x / w) * TAU * (7 + (i % 4)) + i) * h * 0.005
  tones.forEach((ink, i) => {
    const f = edge(h * (0.1 + i * 0.066 + (r() - 0.5) * 0.02), i)
    c.fillStyle = ink
    c.beginPath()
    c.moveTo(0, h)
    for (let x = 0; x <= w; x += 4) c.lineTo(x, f(x))
    c.lineTo(w, h)
    c.fill()
  })
  c.lineCap = 'round'
  for (let i = 0; i < 90; i++) {
    const [x, y] = [r() * w, h * (0.12 + r() * 0.76)]
    line(c, r() > 0.5 ? 'rgba(217,204,255,.5)' : 'rgba(62,44,130,.42)', 1 + r() * 2.4, `M${x} ${y}q${8 + r() * 20} ${(r() - 0.5) * 6} ${20 + r() * 60} 0`)
  }
  const eye = (x: number, y: number, s: number) => {
    oval(c, x, y, s * 1.9, s, '#4B378F')
    oval(c, x, y, s * 1.66, s * 0.82, '#F3B7C8')
    oval(c, x + s * 0.1, y, s * 1.2, s * 0.54, '#D98AB8')
    oval(c, x + s * 0.2, y, s * 0.6, s * 0.24, '#FFE0DC')
  }
  eye(w * 0.18, h * 0.62, h * 0.07)
  eye(w * 0.66, h * 0.36, h * 0.036)
  eye(w * 0.44, h * 0.71, h * 0.028)
}
/** Половина кольца в сетке знака: дальняя (py = 1) или ближняя (py = 0). Поле 48×10. */
export const hoop =
  (near: boolean): Painter =>
  (c, w) => {
    c.scale(w / 48, w / 48)
    const arc = (k: number, lw: number, ink: string) => {
      c.strokeStyle = ink
      c.lineWidth = lw
      c.beginPath()
      c.ellipse(24, near ? 0 : 10, 22.4 * k, 7.2 * k, 0, near ? 0 : Math.PI, near ? Math.PI : TAU)
      c.stroke()
    }
    arc(1, 3, near ? '#F6C869' : '#B87A25')
    arc(1.036, 0.5, near ? '#FFE3A6' : '#D9973C')
    arc(0.985, 0.3, near ? '#D9973C' : '#8C5A1C')
    arc(0.95, 0.42, near ? '#FFD98A' : '#CE8B32')
    arc(0.925, 0.24, near ? '#D9973C' : '#8C5A1C')
  }
