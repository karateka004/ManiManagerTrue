/**
 * Рисунки катсцены ранга. Каждый слой один раз рисуется в свой canvas и дальше
 * только едет: у готового холста нет растрирования на ходу ни в WebKit, ни в
 * Chromium. Размеры — в CSS-пикселях, случайность — с зерном (кадр повторим).
 */
type C = CanvasRenderingContext2D
export type Painter = (c: C, w: number, h: number) => void

const TAU = Math.PI * 2

function rng(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function lin(c: C, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  for (const [o, s] of stops) g.addColorStop(o, s)
  return g
}
function rad(c: C, x: number, y: number, r: number, stops: [number, string][], fx = x, fy = y, r0 = 0) {
  const g = c.createRadialGradient(fx, fy, r0, x, y, r)
  for (const [o, s] of stops) g.addColorStop(o, s)
  return g
}
function dot(c: C, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function shape(c: C, fill: string | CanvasGradient, d: string) {
  c.fillStyle = fill
  c.fill(new Path2D(d))
}

/* ---------- Город ---------- */

export interface Roofs {
  seed: number
  /** Высота крыш от верха слоя: средняя и разброс. */
  top: number
  jitter: number
  width: [number, number]
  /** Верх и низ стен, кромка света на крыше. */
  wall: [string, string]
  rim: string
  /** Доля горящих окон и размер окна; 0 — силуэт без окон. */
  lit: number
  win: number
}

/** Ряд старых крыш: щипцы, мансарды, трубы, антенны, купол; тёплые окна. */
export const roofs =
  (o: Roofs): Painter =>
  (c, w, h) => {
    const r = rng(o.seed)
    const wall = lin(c, 0, o.top - o.jitter, 0, h, [[0, o.wall[0]], [1, o.wall[1]]])
    c.lineJoin = 'round'
    for (let x = -r() * 30; x < w; ) {
      const bw = o.width[0] + r() * (o.width[1] - o.width[0])
      const y = o.top + (r() - 0.5) * 2 * o.jitter
      const kind = r()
      const peak = kind < 0.45 ? bw * (0.34 + r() * 0.2) : kind < 0.7 ? bw * 0.2 : kind > 0.94 ? bw * 0.5 : 0
      // Трубы и антенна — за скатом.
      c.fillStyle = o.wall[0]
      const chim = o.win * (1.1 + r() * 0.6)
      const cx = x + bw * (0.18 + r() * 0.5)
      c.fillRect(cx, y - peak - chim * (0.4 + r()), chim, peak + chim * 2)
      if (r() > 0.6) {
        const ax = x + bw * 0.8
        c.fillRect(ax, y - peak - o.win * 4, Math.max(1, o.win * 0.12), peak + o.win * 4)
        c.fillRect(ax - o.win * 0.9, y - peak - o.win * 3.4, o.win * 1.8, Math.max(1, o.win * 0.12))
        c.fillRect(ax - o.win * 0.6, y - peak - o.win * 2.8, o.win * 1.2, Math.max(1, o.win * 0.12))
      }
      const p = new Path2D()
      p.moveTo(x, h)
      p.lineTo(x, y)
      if (kind < 0.45) p.lineTo(x + bw / 2, y - peak)
      else if (kind < 0.7) {
        p.lineTo(x + bw * 0.14, y - peak)
        p.lineTo(x + bw * 0.86, y - peak)
      } else if (kind > 0.94) p.arc(x + bw / 2, y, bw / 2, Math.PI, 0)
      p.lineTo(x + bw, y)
      p.lineTo(x + bw, h)
      c.fillStyle = wall
      c.fill(p)
      c.strokeStyle = o.rim
      c.lineWidth = Math.max(0.7, o.win * 0.12)
      c.stroke(p)
      if (o.lit) {
        const cols = Math.max(1, Math.floor((bw - o.win) / (o.win * 2)))
        const gap = bw / cols
        for (let wy = y + o.win * 1.5; wy < h; wy += o.win * 2.7)
          for (let i = 0; i < cols; i++) {
            const on = r() < o.lit
            const wx = x + gap * (i + 0.5) - o.win / 2
            c.fillStyle = on ? (r() < 0.7 ? '#ffcf83' : '#ffb45c') : 'rgb(0 0 0/.22)'
            c.globalAlpha = on ? 0.5 + r() * 0.5 : o.win < 4 ? 0 : 1
            c.fillRect(wx, wy, o.win, o.win * 1.45)
            c.globalAlpha = 1
            if (on) {
              c.fillStyle = 'rgb(60 30 5/.45)'
              c.fillRect(wx + o.win * 0.45, wy, o.win * 0.1, o.win * 1.45)
            }
          }
      }
      x += bw - 1
    }
  }

export const CAT = [28, 98, 1.15, '#0a0e14'] as const

/** Кот на коньке: смотрит вверх, вслед монете. */
export const cat =
  (x: number, y: number, s: number, ink: string): Painter =>
  (c) => {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    shape(c, ink, 'M-9 0C-10-9-6-14-3-17C-5-20-5-24-2.500-26L-3-31L1-28.500L5-30.500L4.800-26C7-24 7-20 4.500-18C8-13 9-6 8 0Z')
    c.strokeStyle = ink
    c.lineWidth = 2.6
    c.lineCap = 'round'
    c.stroke(new Path2D('M7-1.500C14 0 17-6 13.500-11'))
    c.restore()
  }

/* ---------- Кошель ---------- */

/** Задняя стенка с кольцом нити и чужими монетами в глубине. */
export const purseBack: Painter = (c, w, h) => {
  const m = w / 2
  shape(c, lin(c, 0, 0, 0, h, [[0, '#4a2a19'], [1, '#1c0e08']]), `M${m - 128} 40Q${m} 6 ${m + 128} 40L${m + 140} ${h}H${m - 140}Z`)
  shape(c, 'rgb(0 0 0/.42)', `M${m - 112} 52Q${m} 22 ${m + 112} 52L${m + 120} ${h}H${m - 120}Z`)
  for (const [dx, y, r] of [[-64, 62, 34], [66, 58, 32], [-34, 74, 30], [32, 78, 30]] as const) {
    const x = m + dx
    dot(c, x, y, r, lin(c, x - r, y - r, x + r, y + r, [[0, '#e9b13c'], [0.5, '#b97a16'], [1, '#6d4206']]))
    c.strokeStyle = 'rgb(255 232 170/.55)'
    c.lineWidth = 1.2
    c.beginPath()
    c.arc(x, y, r - 5, 0, TAU)
    c.stroke()
  }
}

/** Передняя стенка: кожа, строчка, тиснёная монета. Закрывает низ монеты. */
export const purseFront: Painter = (c, w, h) => {
  const m = w / 2
  const d = `M${m - 150} 18Q${m - 152} 4 ${m - 136} 4Q${m} 34 ${m + 136} 4Q${m + 152} 4 ${m + 150} 18Q${m + 178} ${h * 0.6} ${m + 172} ${h}H${m - 172}Q${m - 178} ${h * 0.6} ${m - 150} 18Z`
  shape(c, 'rgb(0 0 0/.35)', d.replace(' 4 ', ' 0 '))
  shape(c, lin(c, m - 90, 0, m + 80, h, [[0, '#8a5230'], [0.35, '#5f341d'], [1, '#26130a']]), d)
  c.save()
  c.clip(new Path2D(d))
  // Мягкий свет по коже и мелкая фактура.
  c.fillStyle = rad(c, m - 60, 40, 190, [[0, 'rgb(255 205 150/.2)'], [1, 'rgb(255 205 150/0)']])
  c.fillRect(0, 0, w, h)
  const r = rng(5)
  for (let i = 0; i < 900; i++) {
    c.fillStyle = r() > 0.5 ? 'rgb(255 220 180/.05)' : 'rgb(0 0 0/.1)'
    c.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1)
  }
  c.restore()
  c.lineCap = 'round'
  c.strokeStyle = 'rgb(255 214 168/.42)'
  c.lineWidth = 1.2
  c.stroke(new Path2D(`M${m - 146} 8Q${m - 140} 3 ${m - 132} 5Q${m} 35 ${m + 132} 5Q${m + 140} 3 ${m + 146} 8`))
  // Нить.
  c.setLineDash([8, 6])
  for (const [dy, s] of [[1.4, 'rgb(0 0 0/.5)'], [0, '#e8c79a']] as const) {
    c.strokeStyle = s
    c.lineWidth = 2.2
    c.stroke(new Path2D(`M${m - 160} ${h}Q${m - 166} ${h * 0.6} ${m - 139} ${24 + dy}Q${m - 138} ${16 + dy} ${m - 130} ${17 + dy}Q${m} ${47 + dy} ${m + 130} ${17 + dy}Q${m + 138} ${16 + dy} ${m + 139} ${24 + dy}Q${m + 166} ${h * 0.6} ${m + 160} ${h}`))
  }
  c.setLineDash([])
}

/* ---------- Монета ---------- */

/** Золотой с насечкой и числом 10: им был знак Императора. */
export const coinFace: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m, lin(c, w * 0.15, 0, w * 0.85, w, [[0, '#fff0b8'], [0.45, '#e2a52f'], [1, '#8f560c']]))
  const teeth = 60
  c.strokeStyle = 'rgb(110 62 4/.5)'
  c.lineWidth = w * 0.012
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU
    c.beginPath()
    c.moveTo(m + Math.cos(a) * m * 0.93, m + Math.sin(a) * m * 0.93)
    c.lineTo(m + Math.cos(a) * m, m + Math.sin(a) * m)
    c.stroke()
  }
  dot(c, m, m, m * 0.86, '#8a5208')
  dot(c, m, m + w * 0.006, m * 0.845, lin(c, w * 0.2, w * 0.1, w * 0.8, w * 0.95, [[0, '#ffdf86'], [0.5, '#eeb23c'], [1, '#c07c17']]))
  c.textAlign = 'center'
  c.font = `800 ${w * 0.42}px "Manrope Variable",Manrope,sans-serif`
  for (const [dy, ink] of [[0.012, '#fff1bd'], [0, '#7d4a05']] as const) {
    c.fillStyle = ink
    c.fillText('10', m - w * 0.012, m + w * (0.15 + dy))
  }
  // Блик наискось.
  c.save()
  c.beginPath()
  c.arc(m, m, m, 0, TAU)
  c.clip()
  c.fillStyle = lin(c, 0, 0, w, w, [[0.22, 'rgb(255 255 255/0)'], [0.32, 'rgb(255 255 255/.42)'], [0.4, 'rgb(255 255 255/0)']])
  c.fillRect(0, 0, w, w)
  c.restore()
}

/* ---------- Небо ---------- */

/** Клуб облака: освещён сверху слева, край тает. `rgb` — «r g b». */
function puff(c: C, x: number, y: number, r: number, hi: string, a = 1) {
  dot(c, x, y, r, rad(c, x, y, r, [[0, `rgb(${hi}/${a})`], [0.5, `rgb(${hi}/${a * 0.62})`], [1, `rgb(${hi}/0)`]], x - r * 0.12, y - r * 0.22))
}

/** Кучевое облако: тёмное дно, поверх — всё более светлые клубы к верху. */
function cumulus(c: C, r: () => number, x: number, y: number, s: number) {
  for (let layer = 0; layer < 4; layer++) {
    const hi = ['66 82 102', '104 124 148', '150 170 194', '208 221 236'][layer]
    const n = 16
    for (let i = 0; i < n; i++) {
      const k = (i / (n - 1)) * 2 - 1
      const lift = (1 - k * k) * (0.35 + layer * 0.2)
      const q = s * (0.34 + r() * 0.3) * (1.05 - Math.abs(k) * 0.55) * (1 - layer * 0.13)
      puff(c, x + k * s * (1.75 - layer * 0.2) + (r() - 0.5) * s * 0.3, y - lift * s * (0.6 + r() * 0.5), q, hi, 0.5)
    }
  }
}

/** Отдельные облака, что пролетают мимо: по краям, середина — для монеты. */
export const clouds =
  (seed: number, n: number, size: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    for (let i = 0; i < n; i++) cumulus(c, r, (i % 2 ? 0 : 1) * w + (r() - 0.5) * w * 0.3, h * ((i + 0.6) / n), size * (0.75 + r() * 0.6))
  }

/** Море облаков: гряды к горизонту мельче и светлее, верх каждой освещён. */
export const cloudSea: Painter = (c, w, h) => {
  const r = rng(21)
  c.fillStyle = lin(c, 0, 30, 0, h, [[0, 'rgb(122 142 166/0)'], [0.1, 'rgb(112 132 156)'], [0.5, 'rgb(62 80 102)'], [1, 'rgb(34 47 64)']])
  c.fillRect(0, 30, w, h)
  for (let j = 0; j < 7; j++) {
    const k = j / 6
    const s = 24 + k * 70
    for (let x = -s * r(); x < w + s; x += s * (1.5 + r() * 0.7)) cumulus(c, r, x, 58 + Math.pow(k, 1.6) * h * 0.72 + r() * s * 0.3, s * (0.7 + r() * 0.5))
  }
}

/** Звёзды: много мелких и несколько с сиянием. */
export const stars =
  (seed: number, n: number, max: number, tint = '#ffffff'): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    for (let i = 0; i < n; i++) {
      const x = r() * w
      const y = r() * h
      const s = 0.35 + Math.pow(r(), 5) * max
      c.globalAlpha = 0.28 + r() * 0.72
      if (s > max * 0.55) dot(c, x, y, s * 6, rad(c, x, y, s * 6, [[0, 'rgb(190 214 255/.34)'], [1, 'rgb(190 214 255/0)']]))
      dot(c, x, y, s, r() > 0.8 ? '#ffe3b8' : tint)
    }
    c.globalAlpha = 1
  }

/** Край Земли: огни городов, голубая кромка воздуха. Верх кромки — y = 90. */
export const limb: Painter = (c, w, h) => {
  const R = w * 1.9
  const x = w / 2
  const y = 90 + R
  dot(c, x, y, R + 90, rad(c, x, y, R + 90, [[0, 'rgb(90 160 255/0)'], [0.0001, 'rgb(120 190 255/.5)'], [0.25, 'rgb(84 150 240/.2)'], [1, 'rgb(60 110 220/0)']], x, y, R - 2))
  dot(c, x, y, R, rad(c, x, y, R, [[0, '#060a11'], [0.55, '#0a121d'], [0.86, '#16304c'], [0.97, '#4d8fc9'], [1, '#d3efff']], x, y, R * 0.86))
  const r = rng(8)
  for (let i = 0; i < 26; i++) {
    const gx = r() * w
    const gy = 135 + r() * (h - 150)
    for (let k = 0; k < 16; k++) {
      c.globalAlpha = 0.2 + r() * 0.6
      dot(c, gx + (r() - 0.5) * 58, gy + (r() - 0.5) * 13, 0.4 + r() * 0.8, '#ffcb80')
    }
  }
  c.globalAlpha = 1
}

/* ---------- Дальше Луны ---------- */

/** Корона затмения: лучи неровной длины вокруг чёрного диска радиуса `w * .19`. */
export const corona: Painter = (c, w) => {
  const m = w / 2
  const R = w * 0.19
  const r = rng(12)
  dot(c, m, m, m, rad(c, m, m, m, [[0, 'rgb(255 214 140/.0)'], [0.36, 'rgb(255 220 150/.62)'], [0.5, 'rgb(255 176 84/.24)'], [1, 'rgb(255 150 60/0)']]))
  for (let i = 0; i < 420; i++) {
    const a = r() * TAU
    // Длинные лучи — вдоль экватора Солнца, как у настоящей короны.
    const l = R * (0.2 + r() * 0.6) * (0.7 + 1.1 * Math.pow(Math.abs(Math.cos(a - 0.45)), 3))
    const d = 0.02 + r() * 0.06
    const bend = (r() - 0.5) * 0.14
    c.fillStyle = rad(c, m, m, R + l, [[0, 'rgb(255 246 222/.13)'], [0.45, 'rgb(255 236 196/.09)'], [1, 'rgb(255 210 150/0)']], m, m, R * 0.95)
    c.beginPath()
    c.moveTo(m + Math.cos(a - d) * R * 0.97, m + Math.sin(a - d) * R * 0.97)
    c.lineTo(m + Math.cos(a + bend) * (R + l), m + Math.sin(a + bend) * (R + l))
    c.lineTo(m + Math.cos(a + d) * R * 0.97, m + Math.sin(a + d) * R * 0.97)
    c.fill()
  }
  c.strokeStyle = 'rgb(255 250 235/.9)'
  c.lineWidth = 1.6
  c.beginPath()
  c.arc(m, m, R, 0, TAU)
  c.stroke()
}

/** Блик-«перстень»: точка света с крестом. */
export const flare: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m, rad(c, m, m, m, [[0, 'rgb(255 255 255)'], [0.08, 'rgb(255 250 230/.95)'], [0.2, 'rgb(255 214 140/.4)'], [1, 'rgb(255 170 80/0)']]))
  for (const [a, b] of [[1, 0.018], [0.018, 0.8]] as const) {
    c.save()
    c.translate(m, m)
    c.scale(a, b)
    dot(c, 0, 0, m, rad(c, 0, 0, m, [[0, 'rgb(255 252 240/.95)'], [1, 'rgb(255 220 160/0)']]))
    c.restore()
  }
}

/** Галактика плашмя: два рукава, ядро, пыль. Наклон даёт transform. */
export const spiral: Painter = (c, w) => {
  const m = w / 2
  const r = rng(77)
  dot(c, m, m, m * 0.95, rad(c, m, m, m * 0.95, [[0, 'rgb(150 120 220/.34)'], [0.5, 'rgb(80 70 190/.2)'], [1, 'rgb(50 50 150/0)']]))
  for (let i = 0; i < 5200; i++) {
    const t = Math.pow(r(), 0.8)
    const arm = i % 2 ? Math.PI : 0
    const a = arm + t * 7.4 + (r() + r() - 1) * (0.75 - t * 0.3)
    const d = m * (0.07 + t * 0.88) + (r() - 0.5) * m * 0.07
    const x = m + Math.cos(a) * d
    const y = m + Math.sin(a) * d
    const big = r() > 0.965
    c.globalAlpha = (0.25 + r() * 0.6) * (1 - t * 0.5)
    if (i % 9 === 0) dot(c, x, y, m * 0.07, rad(c, x, y, m * 0.07, [[0, t < 0.4 ? 'rgb(236 170 120/.2)' : i % 4 ? 'rgb(110 110 250/.2)' : 'rgb(210 110 210/.18)'], [1, 'rgb(90 80 220/0)']]))
    dot(c, x, y, big ? 1.5 : 0.45 + r() * 0.55, t < 0.32 ? '#ffe2a8' : big ? '#fff' : r() > 0.5 ? '#c9d2ff' : '#eac6ff')
  }
  c.globalAlpha = 1
  dot(c, m, m, m * 0.34, rad(c, m, m, m * 0.34, [[0, '#fffaf0'], [0.18, 'rgb(255 232 180/.9)'], [0.5, 'rgb(240 176 90/.34)'], [1, 'rgb(220 140 70/0)']]))
}

export type Point = readonly [number, number]
/** Созвездие «Кошель» в квадрате 200×200: горло с оборкой и круглые бока. */
export const PURSE: readonly Point[] = [[70, 24], [100, 37], [130, 24], [114, 58], [148, 92], [156, 134], [128, 168], [72, 168], [44, 134], [52, 92], [86, 58]]
/** Завязка: какие две звезды стягивает. */
export const NECK = [10, 3] as const

/** Свечение звезды-узла созвездия. */
export const node: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m, rad(c, m, m, m, [[0, '#fff'], [0.14, '#fff'], [0.24, 'rgb(170 205 255/.6)'], [1, 'rgb(110 160 255/0)']]))
}

/** Искры вокруг знака: один слой, разлёт — масштабом. */
export const sparks =
  (tint: string): Painter =>
  (c, w) => {
    const m = w / 2
    const r = rng(41)
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU + r() * 0.2
      const d = m * (0.62 + r() * 0.34)
      c.globalAlpha = 0.5 + r() * 0.5
      dot(c, m + Math.cos(a) * d, m + Math.sin(a) * d, 0.8 + r() * 1.7, i % 3 ? tint : '#fff')
    }
    c.globalAlpha = 1
  }

/** Штрихи скорости. */
export const streaks: Painter = (c, w, h) => {
  const r = rng(3)
  for (let i = 0; i < 18; i++) {
    // Ближе к краям: по центру летит монета.
    const x = w * (i % 2 ? 0.02 + r() * 0.26 : 0.72 + r() * 0.26)
    const y = r() * h * 0.85
    const l = h * (0.03 + r() * 0.08)
    c.fillStyle = lin(c, 0, y, 0, y + l, [[0, 'rgb(220 235 250/0)'], [0.5, `rgb(220 235 250/${0.1 + r() * 0.22})`], [1, 'rgb(220 235 250/0)']])
    c.fillRect(x, y, 1 + r() * 1.2, l)
  }
}
