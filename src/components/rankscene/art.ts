/**
 * Рисунки катсцены ранга — тем же плакатом, что плитки «Прогресса» и «Путь»:
 * ровные плоскости в два-три тона, свет слева сверху, без размытия и сияний.
 * Каждый слой один раз рисуется в свой canvas и дальше только едет: у готового
 * холста нет растрирования на ходу ни в WebKit, ни в Chromium. Размеры — в
 * CSS-пикселях, случайность — с зерном (кадр повторим).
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

function dot(c: C, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
function shape(c: C, fill: string, d: string) {
  c.fillStyle = fill
  c.fill(new Path2D(d))
}
/** Тень-серп справа на круге: светило, монета. */
function crescent(c: C, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, -1.15, 1.95)
  c.arc(x - r * 0.21, y - r * 0.1, r * 1.03, 1.72, -0.96, true)
  c.fill()
}

/* ---------- Город ---------- */

export interface Roofs {
  seed: number
  /** Высота карнизов от верха слоя: средняя и разброс. */
  top: number
  jitter: number
  /** Ширина торца дома; бок — немного другой. */
  width: [number, number]
  /** Торец, бок, скат крыши, край крыши. */
  tones: [string, string, string, string]
  /** Доля горящих окон и размер окна. */
  lit: number
  win: number
  /** Цвет кота на первом коньке. */
  cat?: [string, string]
}

/** Ряд домов вполоборота — тот же городок, что внизу «Пути». */
export const roofs =
  (o: Roofs): Painter =>
  (c, w, h) => {
    const r = rng(o.seed)
    const [wall, side, roof, edge] = o.tones
    let seat: [number, number] | null = null
    c.lineJoin = 'round'
    for (let x = o.cat ? 18 : -o.width[1] * 0.7; x < w; ) {
      const f = o.width[0] + r() * (o.width[1] - o.width[0])
      const s = f * (0.8 + r() * 0.5)
      const y: number = o.top + (seat || !o.cat ? (r() - 0.5) * 2 * o.jitter : 0)
      const k = f * 0.56
      const m = x + f / 2
      const e = f * 0.09
      const right = x + f + s
      if (r() > 0.45) shape(c, side, `M${m + s * 0.35} ${y - k * 1.5}h${f * 0.24}V${y}h${-f * 0.24}z`)
      shape(c, side, `M${x + f} ${y}H${right}V${h}H${x + f}z`)
      shape(c, wall, `M${x} ${h}V${y}L${m} ${y - k}L${x + f} ${y}V${h}z`)
      shape(c, roof, `M${m} ${y - k}H${m + s}L${right + e} ${y + e}H${x + f + e}z`)
      c.strokeStyle = edge
      c.lineWidth = f * 0.11
      c.stroke(new Path2D(`M${x - e} ${y + e}L${m} ${y - k}L${x + f + e} ${y + e}`))
      const pane = (px: number, py: number) => {
        c.fillStyle = r() < o.lit ? '#FFD27A' : side
        c.fillRect(px, py, o.win, o.win * 1.25)
      }
      for (let wy = y + o.win * 0.9; wy < h; wy += o.win * 2.5) {
        for (const px of [0.22, 0.6]) pane(x + f * px, wy)
        c.globalAlpha = 0.85
        for (let wx = x + f + s * 0.2; wx < right - o.win; wx += o.win * 2.4) if (r() < o.lit) pane(wx, wy + o.win * 0.3)
        c.globalAlpha = 1
      }
      seat ??= [m + s * 0.42, y - k]
      x = right - f * 0.12
    }
    if (o.cat && seat) cat(c, ...seat, ...o.cat)
  }

/** Кот на коньке: смотрит вверх, вслед монете. */
function cat(c: C, x: number, y: number, ink: string, back: string) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = ink
  c.lineWidth = 4.6
  c.lineCap = 'round'
  c.stroke(new Path2D('M-9-2.5C-19-1-26-6-23.5-13C-22-17.5-16.5-16.5-17.5-12.5'))
  shape(c, ink, 'M-13 1C-16-13-11-25-3-29.5L8-28C13-20 14.5-9 12.5 1z')
  shape(c, ink, 'M-4.5-38L-4.8-49.5L3-43.5zM5-43.5L12-49L12.5-38z')
  dot(c, 4, -36, 8.8, ink)
  dot(c, 12.2, -37.5, 3.2, ink)
  shape(c, back, 'M-13 1C-16-13-11-25-3-29.5C-8.5-20-9.5-9-7.5 1z')
  c.restore()
}

/* ---------- Кошель ---------- */

function gold(c: C, x: number, y: number, r: number) {
  dot(c, x, y, r, '#FFD27A')
  crescent(c, x, y, r, '#E09A33')
  dot(c, x, y, r * 0.72, '#F0B24A')
}

/** Задняя стенка и монеты в глубине. */
export const purseBack: Painter = (c, w, h) => {
  const m = w / 2
  shape(c, '#7C3338', `M${m - 128} 40Q${m} 6 ${m + 128} 40L${m + 140} ${h}H${m - 140}Z`)
  shape(c, '#4A1C2B', `M${m - 114} 52Q${m} 22 ${m + 114} 52L${m + 122} ${h}H${m - 122}Z`)
  for (const [dx, y, r] of [[-66, 62, 32], [68, 58, 30], [-34, 76, 28], [32, 80, 28]] as const) gold(c, m + dx, y, r)
}

/** Передняя стенка: светлая и тёмная грани, край, строчка, застёжка. Закрывает низ монеты. */
export const purseFront: Painter = (c, w, h) => {
  const m = w / 2
  const d = `M${m - 150} 18Q${m - 152} 4 ${m - 136} 4Q${m} 34 ${m + 136} 4Q${m + 152} 4 ${m + 150} 18Q${m + 178} ${h * 0.6} ${m + 172} ${h}H${m - 172}Q${m - 178} ${h * 0.6} ${m - 150} 18Z`
  shape(c, '#C96A45', d)
  c.save()
  c.clip(new Path2D(d))
  shape(c, '#A24A38', `M${m + 72} 0H${w}V${h}H${m + 24}z`)
  c.lineWidth = 22
  for (const [x0, ink] of [[0, '#E8956A'], [m + 70, '#C96A45']] as const) {
    c.save()
    c.beginPath()
    c.rect(x0, 0, w, h)
    c.clip()
    c.strokeStyle = ink
    c.stroke(new Path2D(`M${m - 152} 4H${m - 136}Q${m} 34 ${m + 136} 4H${m + 152}`))
    c.restore()
  }
  c.restore()
  c.setLineDash([9, 7])
  c.lineCap = 'round'
  c.strokeStyle = '#FBE0BE'
  c.lineWidth = 2.6
  c.stroke(new Path2D(`M${m - 158} ${h}Q${m - 164} ${h * 0.6} ${m - 139} 32Q${m - 138} 25 ${m - 130} 26Q${m} 56 ${m + 130} 26Q${m + 138} 25 ${m + 139} 32Q${m + 164} ${h * 0.6} ${m + 158} ${h}`))
  c.setLineDash([])
  gold(c, m, 88, 15)
}

/* ---------- Монета ---------- */

/** Монета Кошеля с буквой «К» — та же, что стоит на дороге «Пути». */
export const coinFace: Painter = (c, w) => {
  const m = w / 2
  gold(c, m, m, m)
  c.strokeStyle = '#7A4704'
  c.lineCap = c.lineJoin = 'round'
  c.translate(m, m)
  c.scale(w / 36, w / 36)
  c.lineWidth = 3.2
  c.stroke(new Path2D('M-4.5-6.5v13M5-6.5l-9 7.3 9.5 5.7'))
}

/* ---------- Небо ---------- */

/** Верх гряды облаков: округлые верхушки по очереди. */
function puffs(w: number, y: number, h: number, tops: number[]): string {
  let d = `M${-tops[0]} ${h}V${y}`
  for (let x = -tops[0], i = 0; x < w; i++) {
    const r = tops[i % tops.length]
    d += `a${r} ${r * 0.8} 0 0 1 ${2 * r} 0`
    x += 2 * r
  }
  return d + `V${h}z`
}

/** Облако с ровным дном: тёмное, сверху — та же форма светлым, сдвинутая к свету. */
function cloud(c: C, x: number, y: number, s: number) {
  const p = new Path2D(`M${-1.7 * s} 0a${0.42 * s} ${0.42 * s} 0 0 1 ${0.3 * s} ${-0.75 * s}a${0.62 * s} ${0.62 * s} 0 0 1 ${1.05 * s} ${-0.42 * s}a${0.8 * s} ${0.8 * s} 0 0 1 ${1.3 * s} ${0.32 * s}a${0.45 * s} ${0.45 * s} 0 0 1 ${0.55 * s} ${0.85 * s}z`)
  c.save()
  c.translate(x, y)
  c.fillStyle = '#8FBFCB'
  c.fill(p)
  c.clip(p)
  c.translate(-s * 0.16, -s * 0.24)
  c.fillStyle = '#DDF0F2'
  c.fill(p)
  c.restore()
}

/** Отдельные облака, что пролетают мимо: по краям, середина — для монеты. */
export const clouds =
  (seed: number, n: number, size: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    for (let i = 0; i < n; i++) cloud(c, (i % 2 ? 0 : 1) * w + (r() - 0.5) * w * 0.3, h * ((i + 0.6) / n), size * (0.75 + r() * 0.6))
  }

/** Море облаков: к горизонту гряды мельче и светлее. */
export const cloudSea: Painter = (c, w, h) => {
  const tone = ['#9ACBD0', '#74B2BC', '#5197A5', '#377B8B', '#245F70', '#174857']
  tone.forEach((ink, j) => {
    const k = j / (tone.length - 1)
    const s = 13 + k * 44
    const tops = [[1.2, 0.7, 1.5, 0.9], [0.8, 1.4, 0.7, 1.1], [1, 0.6, 1.3, 1.5]][j % 3]
    shape(c, ink, puffs(w, 46 + Math.pow(k, 1.5) * h * 0.72, h, tops.map((t) => t * s)))
  })
}

/** Звёзды: мелкие квадратики, несколько крупнее. */
export const stars =
  (seed: number, n: number, max: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    for (let i = 0; i < n; i++) {
      const s = 1 + Math.pow(r(), 5) * max
      c.globalAlpha = 0.3 + r() * 0.7
      c.fillStyle = r() > 0.8 ? '#FFE3B8' : '#fff'
      c.fillRect(r() * w, r() * h, s, s)
    }
    c.globalAlpha = 1
  }

/** Край Земли: три слоя воздуха, суша и огни городов. Верх кромки — y = 90. */
export const limb: Painter = (c, w, h) => {
  const R = w * 1.9
  const x = w / 2
  const y = 90 + R
  for (const [d, ink] of [[36, '#17536A'], [20, '#2F8099'], [7, '#A9DFE2'], [0, '#0E3B4E']] as const) dot(c, x, y, R + d, ink)
  c.save()
  c.beginPath()
  c.arc(x, y, R, 0, TAU)
  c.clip()
  shape(c, '#165064', `M${w * 0.08} 170L${w * 0.2} 128L${w * 0.4} 116L${w * 0.47} 138L${w * 0.38} 160L${w * 0.42} 190L${w * 0.24} 214zM${w * 0.62} 122L${w * 0.86} 118L${w * 1.1} 150V240L${w * 0.8} 226L${w * 0.7} 176z`)
  c.restore()
  const r = rng(8)
  c.fillStyle = '#FFD27A'
  for (let i = 0; i < 15; i++) {
    const gx = w * (i % 2 ? 0.14 + r() * 0.26 : 0.68 + r() * 0.3)
    const gy = 138 + r() * (h - 190)
    for (let k = 0; k < 6; k++) {
      const s = 1.2 + r()
      c.globalAlpha = 0.5 + r() * 0.5
      c.fillRect(gx + (r() - 0.5) * 40, gy + (r() - 0.5) * 12, s, s)
    }
  }
  c.globalAlpha = 1
}

/* ---------- Дальше Луны ---------- */

/** Клинья-лучи вокруг круга `r`: `n` штук длиной до `len`. */
function rays(c: C, m: number, r: number, len: number, n: number, turn: number, ink: string) {
  c.fillStyle = ink
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const a = ((i + turn) / n) * TAU
    const d = (0.4 / n) * TAU
    c.moveTo(m + Math.cos(a - d) * r, m + Math.sin(a - d) * r)
    c.lineTo(m + Math.cos(a) * len, m + Math.sin(a) * len)
    c.lineTo(m + Math.cos(a + d) * r, m + Math.sin(a + d) * r)
  }
  c.fill()
}

/** Корона затмения: лучи в два ряда вокруг чёрного диска радиуса `w * .19`. */
export const corona: Painter = (c, w) => {
  const m = w / 2
  const R = w * 0.19
  dot(c, m, m, m * 0.98, 'rgb(255 243 211/.07)')
  dot(c, m, m, m * 0.74, 'rgb(255 243 211/.1)')
  rays(c, m, R, R * 1.95, 14, 0.5, '#B5602A')
  rays(c, m, R, R * 1.62, 14, 0, '#EE9427')
  dot(c, m, m, R * 1.12, '#FFD56E')
  dot(c, m, m, R * 1.045, '#FFF3D3')
}

/** Блик-«перстень»: первый луч из-за края диска. */
export const flare: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m * 0.62, 'rgb(255 232 180/.28)')
  dot(c, m, m, m * 0.38, 'rgb(255 238 200/.5)')
  dot(c, m, m, m * 0.2, '#fff')
}

/** Галактика плашмя: рукава в три тона, ядро, звёзды. Наклон даёт transform. */
export const spiral: Painter = (c, w) => {
  const m = w / 2
  const at = (t: number, turn: number, off: number) => {
    const a = turn + t * 6.6
    const d = m * (0.1 + t * 0.82) + off * m
    return [m + Math.cos(a) * d, m + Math.sin(a) * d] as const
  }
  /** Рукав: от ядра наружу, к концу сходится на нет. */
  const arm = (turn: number, wide: number, shift: number, end: number, ink: string) => {
    c.fillStyle = ink
    c.beginPath()
    const n = 60
    for (let i = 0; i <= n; i++) c.lineTo(...at((i / n) * end, turn, shift + wide * Math.sin(Math.PI * Math.pow(i / n, 0.7))))
    for (let i = n; i >= 0; i--) c.lineTo(...at((i / n) * end, turn, shift - wide * Math.sin(Math.PI * Math.pow(i / n, 0.7))))
    c.fill()
  }
  for (const turn of [0, Math.PI]) arm(turn, 0.13, 0, 1, '#33297A')
  for (const turn of [0, Math.PI]) arm(turn, 0.085, 0.01, 0.96, '#5B48AE')
  for (const turn of [0, Math.PI]) arm(turn, 0.04, 0.03, 0.9, '#9A86E6')
  for (const turn of [0.75, 0.75 + Math.PI]) arm(turn, 0.018, 0, 0.62, '#C99BD8')
  const r = rng(77)
  for (let i = 0; i < 150; i++) {
    const s = 1.6 + r() * 2.6
    c.fillStyle = ['#fff', '#FFE3B8', '#C9D2FF'][i % 3]
    const [x, y] = at(r(), (i % 2) * Math.PI + (r() - 0.5) * 0.9, 0)
    c.fillRect(x, y, s, s)
  }
  dot(c, m, m, m * 0.2, '#B87A25')
  dot(c, m, m, m * 0.155, '#F6C869')
  dot(c, m, m, m * 0.09, '#FFF3D3')
}

export type Point = readonly [number, number]
/** Созвездие «Кошель» в квадрате 200×200: горло с оборкой и круглые бока. */
export const PURSE: readonly Point[] = [[70, 24], [100, 37], [130, 24], [114, 58], [148, 92], [156, 134], [128, 168], [72, 168], [44, 134], [52, 92], [86, 58]]
/** Завязка: какие две звезды стягивает. */
export const NECK = [10, 3] as const

/** Звезда-узел созвездия. */
export const node: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m * 0.62, 'rgb(143 189 255/.24)')
  dot(c, m, m, m * 0.36, '#8FBDFF')
  dot(c, m, m, m * 0.22, '#fff')
}

/** Удар вокруг знака: короткие штрихи; один слой, разлёт — масштабом. */
export const sparks =
  (tint: string): Painter =>
  (c, w) => {
    const m = w / 2
    c.lineCap = 'round'
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU
      const long = i % 2 === 0
      c.strokeStyle = long ? tint : '#fff'
      c.lineWidth = long ? 5 : 3.5
      c.beginPath()
      c.moveTo(m + Math.cos(a) * m * 0.74, m + Math.sin(a) * m * 0.74)
      c.lineTo(m + Math.cos(a) * m * (long ? 0.92 : 0.82), m + Math.sin(a) * m * (long ? 0.92 : 0.82))
      c.stroke()
    }
  }

/** Штрихи скорости. */
export const streaks: Painter = (c, w, h) => {
  const r = rng(3)
  c.lineCap = 'round'
  for (let i = 0; i < 18; i++) {
    // Ближе к краям: по центру летит монета.
    const x = w * (i % 2 ? 0.02 + r() * 0.26 : 0.72 + r() * 0.26)
    const y = r() * h * 0.85
    c.strokeStyle = `rgb(251 230 200/${0.12 + r() * 0.2})`
    c.lineWidth = 2 + r() * 1.5
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x, y + h * (0.03 + r() * 0.08))
    c.stroke()
  }
}
