/**
 * Пиксельный движок «Итогов года»: рисует кадр в массив, без DOM и холста —
 * поэтому сцены проверяются в Node (scripts/lab/year-shot.mjs), а в приложении
 * кадр уходит на холст одним putImageData.
 *
 * Пиксель сцены — не цвет, а «материал + тон» (два байта). Цвет выбирает таблица:
 * материал × свет А × свет Б × тон. Свет — две добавочные карты (тёплая и
 * цветная), копятся за кадр и ложатся ступенями с сеткой Байера: огонёк лампы
 * меняет палитру снега и стен, а не накрывает их полупрозрачным пятном. Отсюда и
 * вид: красок мало, переходы сеткой, а свет живой.
 */

/* ---------- Случай и шум ---------- */

export type Rnd = () => number
/** Повторяемый случай: одно зерно — одна и та же картинка. */
export function seeded(seed: number): Rnd {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Случай точки: 0…1. */
export function hash(x: number, y = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const ease = (t: number) => t * t * (3 - 2 * t)
export function noise(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = ease(x - xi)
  const v = ease(y - yi)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export const fbm = (x: number, y: number, oct = 3): number => {
  let s = 0
  let k = 0.5
  let n = 0
  for (let i = 0; i < oct; i++) {
    s += noise(x, y) * k
    n += k
    k *= 0.5
    x = x * 2 + 17.3
    y = y * 2 + 9.1
  }
  return s / n
}

/** Облако в точке: [плотность 0…1, светлее/темнее]. Верх освещён, низ в тени. */
export function cloud(x: number, y: number, th = 0.5): [number, number] {
  const wx = x + (noise(x * 0.02, y * 0.05) - 0.5) * 46
  const c = fbm(wx * 0.013, y * 0.05, 4)
  const up = fbm(wx * 0.013, (y - 5) * 0.05, 4)
  const b = clamp((c - th) * 7)
  return [b, clamp((c - up) * 16, -1, 1) * b]
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Доля пути t от a до b, плавно. */
export const smooth = (a: number, b: number, t: number) => ease(clamp((t - a) / (b - a)))
/** Быстрый старт, мягкая остановка. */
export const out = (a: number, b: number, t: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3

/* ---------- Краски ---------- */

type RGB = [number, number, number]
export const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const mixc = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
export const hexOf = (c: RGB) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')

export type Ramp = readonly string[]
/** Палитра в дымке: воздушная перспектива — дальнее уходит в цвет неба. */
export const haze = (r: Ramp, sky: string, k: number): string[] => r.map((c) => hexOf(mixc(rgb(c), rgb(sky), k)))
/** Палитра из одного цвета: тени — холоднее и гуще, света — теплее. */
export function rampOf(hex: string, n = 6): string[] {
  const c = rgb(hex)
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    out.push(hexOf(k < 0.6 ? mixc(mixc(c, [22, 12, 58], 0.82), c, k / 0.6) : mixc(c, [255, 240, 205], ((k - 0.6) / 0.4) * 0.62)))
  }
  return out
}

export interface Mat {
  ramp: Ramp
  /** Светит сам: чужой свет его не красит. */
  glow?: boolean
  /** Насколько поддаётся свету, 1 — как всё. */
  take?: number
}

export interface Lights {
  a: string
  b: string
}

/** Материал и тон 0…15 одним числом. */
export const ink = (mat: number, tone: number): number => (mat << 8) | (tone < 0 ? 0 : tone > 15 ? 255 : (tone * 16) | 0)

// Сетка чуть уже ступени: у каждой краски остаётся чистая полоса, рябит меньше.
const BAYER = Uint8Array.of(2, 8, 3, 10, 11, 5, 13, 6, 4, 10, 2, 9, 14, 7, 12, 6)

/* ---------- Слой ---------- */

/** Рисунок «материал + тон»; 0 — пусто. */
export interface Layer {
  w: number
  h: number
  d: Uint16Array
  /** Обрезанный слой помнит, где лежал, и где в каждой строке начинается и кончается рисунок. */
  x?: number
  y?: number
  row?: Int16Array
}
export const layer = (w: number, h: number): Layer => ({ w: w | 0, h: h | 0, d: new Uint16Array((w | 0) * (h | 0)) })

/** Обрезать слой по рисунку: кадр не перебирает пустоту. */
export function trim(l: Layer): Layer {
  const row = new Int16Array(l.h * 2)
  let x0 = l.w
  let x1 = 0
  let y0 = l.h
  let y1 = 0
  for (let y = 0; y < l.h; y++) {
    let a = 0
    while (a < l.w && !l.d[y * l.w + a]) a++
    if (a === l.w) continue
    let b = l.w
    while (!l.d[y * l.w + b - 1]) b--
    row[y * 2] = a
    row[y * 2 + 1] = b
    x0 = Math.min(x0, a)
    x1 = Math.max(x1, b)
    y0 = Math.min(y0, y)
    y1 = y + 1
  }
  const t = layer(Math.max(1, x1 - x0), Math.max(1, y1 - y0))
  t.x = x0
  t.y = y0
  t.row = new Int16Array(t.h * 2)
  for (let y = y0; y < y1; y++) {
    t.d.set(l.d.subarray(y * l.w + x0, y * l.w + x1), (y - y0) * t.w)
    t.row[(y - y0) * 2] = Math.max(0, row[y * 2] - x0)
    t.row[(y - y0) * 2 + 1] = Math.max(0, row[y * 2 + 1] - x0)
  }
  return t
}

export const put = (l: Layer, x: number, y: number, v: number) => {
  x |= 0
  y |= 0
  if (x >= 0 && y >= 0 && x < l.w && y < l.h) l.d[y * l.w + x] = v
}
export const at = (l: Layer, x: number, y: number): number => (x >= 0 && y >= 0 && x < l.w && y < l.h ? l.d[y * l.w + x] : 0)
/** Сделать точку светлее или темнее, не меняя материала. */
export const shade = (l: Layer, x: number, y: number, dt: number) => {
  const v = at(l, x, y)
  if (v) l.d[y * l.w + x] = (v & 0xff00) | clamp((v & 255) + dt * 16, 0, 255)
}
export function rect(l: Layer, x: number, y: number, w: number, h: number, v: number) {
  const x0 = Math.max(0, x | 0)
  const x1 = Math.min(l.w, (x | 0) + (w | 0))
  const y1 = Math.min(l.h, (y | 0) + (h | 0))
  for (let j = Math.max(0, y | 0); j < y1; j++) l.d.fill(v, j * l.w + x0, j * l.w + Math.max(x0, x1))
}
/** Вертикальный переход тона (сетку на стыках даёт раскраска). */
export function grad(l: Layer, x: number, y: number, w: number, h: number, mat: number, t0: number, t1: number) {
  for (let j = 0; j < h; j++) rect(l, x, y + j, w, 1, ink(mat, lerp(t0, t1, h > 1 ? j / (h - 1) : 0)))
}
export function line(l: Layer, x0: number, y0: number, x1: number, y1: number, v: number) {
  x0 |= 0
  y0 |= 0
  x1 |= 0
  y1 |= 0
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1 ? 1 : -1
  const sy = y0 < y1 ? 1 : -1
  let e = dx + dy
  for (;;) {
    put(l, x0, y0, v)
    if (x0 === x1 && y0 === y1) break
    const e2 = 2 * e
    if (e2 >= dy) {
      e += dy
      x0 += sx
    }
    if (e2 <= dx) {
      e += dx
      y0 += sy
    }
  }
}
/** Залить многоугольник; цвет точки — число или функция. */
export function poly(l: Layer, pts: readonly (readonly [number, number])[], v: number | ((x: number, y: number) => number)) {
  let lo = Infinity
  let hi = -Infinity
  for (const p of pts) {
    lo = Math.min(lo, p[1])
    hi = Math.max(hi, p[1])
  }
  const xs: number[] = []
  for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(l.h - 1, Math.ceil(hi)); y++) {
    xs.length = 0
    const c = y + 0.5
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[(i + 1) % pts.length]
      if (ay <= c !== by <= c) xs.push(ax + ((c - ay) / (by - ay)) * (bx - ax))
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.max(0, Math.round(xs[i])); x < Math.min(l.w, Math.round(xs[i + 1])); x++) l.d[y * l.w + x] = typeof v === 'number' ? v : v(x, y)
  }
}
export function ell(l: Layer, cx: number, cy: number, rx: number, ry: number, v: number | ((x: number, y: number, dx: number, dy: number) => number)) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx
      const dy = (y + 0.5 - cy) / ry
      if (dx * dx + dy * dy <= 1) {
        const c = typeof v === 'number' ? v : v(x, y, dx, dy)
        if (c) put(l, x, y, c)
      }
    }
}
/** Рисунок из строк: символ → краска, точка и пробел — пусто. */
export function sprite(rows: readonly string[], key: Record<string, number>): Layer {
  const s = layer(Math.max(...rows.map((r) => r.length)), rows.length)
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const v = key[r[x]]
      if (v) s.d[y * s.w + x] = v
    }
  })
  return s
}
export function stamp(l: Layer, s: Layer, x: number, y: number, flip = false) {
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    const v = s.d[j * s.w + (flip ? s.w - 1 - i : i)]
    if (v) put(l, x + i, y + j, v)
  }
}
/** Снег на всём, что смотрит вверх: шапка от 1 до max точек, края тоньше. */
export function snowcap(l: Layer, mat: number, max: number, opt: { x0?: number; x1?: number; y0?: number; y1?: number; tone?: number; skip?: (v: number) => boolean; seed?: number } = {}) {
  const { x0 = 0, x1 = l.w, y0 = 0, y1 = l.h, tone = 13, skip, seed = 0 } = opt
  for (let x = Math.max(0, x0); x < Math.min(l.w, x1); x++)
    for (let y = Math.max(1, y0); y < Math.min(l.h, y1); y++) {
      const v = l.d[y * l.w + x]
      if (!v || l.d[(y - 1) * l.w + x] || v >> 8 === mat || skip?.(v)) continue
      const n = 1 + Math.floor(noise(x * 0.31 + seed, y * 0.11 + 3) * max)
      for (let k = 0; k < n && at(l, x, y + k); k++) l.d[(y + k) * l.w + x] = ink(mat, tone - (k === n - 1 && n > 1 ? 4 : 0))
    }
}
/** Кромка света: точка у пустоты с нужной стороны светлеет. */
export function rim(l: Layer, dx: number, dy: number, dt: number) {
  const src = l.d.slice()
  for (let y = 0; y < l.h; y++)
    for (let x = 0; x < l.w; x++) {
      const v = src[y * l.w + x]
      if (!v) continue
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h || !src[ny * l.w + nx]) l.d[y * l.w + x] = (v & 0xff00) | clamp((v & 255) + dt * 16, 0, 255)
    }
}

/* ---------- Кадр ---------- */

const DISC = new Map<number, Uint8Array>()
/** Пятно света радиуса r: ярко в середине, к краю сходит на нет. */
function disc(r: number): Uint8Array {
  let t = DISC.get(r)
  if (t) return t
  const n = r * 2 + 1
  t = new Uint8Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - r, y - r) / (r + 0.5)
      t[y * n + x] = d >= 1 ? 0 : Math.round(255 * (1 - d) ** 1.7)
    }
  DISC.set(r, t)
  return t
}

export interface LightMap {
  d: Uint8Array
  x0: number
  x1: number
  y0: number
  y1: number
}
/** Сложить лампы в карту: [x, y, радиус, сила]. */
export function lightMap(w: number, h: number, lamps: readonly (readonly [number, number, number, number])[]): LightMap {
  const g = new Stage(w, h)
  const m: LightMap = { d: g.la, x0: w, x1: 0, y0: h, y1: 0 }
  for (const [x, y, r, p] of lamps) {
    g.lamp('a', x, y, r, p)
    m.x0 = Math.max(0, Math.min(m.x0, x - r))
    m.x1 = Math.min(w, Math.max(m.x1, x + r + 1))
    m.y0 = Math.max(0, Math.min(m.y0, y - r))
    m.y1 = Math.min(h, Math.max(m.y1, y + r + 1))
  }
  return m
}

export class Stage {
  readonly w: number
  readonly h: number
  readonly px: Uint16Array
  readonly la: Uint8Array
  readonly lb: Uint8Array
  readonly rgba: Uint32Array
  private readonly lut = new Uint32Array(1 << 16)
  /** Чьи краски сейчас в таблице: сцена, вернувшись, видит чужие и кладёт свои. */
  mats: Mat[] = []
  /** Краски поверх сцен (заголовок): номер материала → краски, свет их не трогает. */
  over: Record<number, Ramp> = {}
  /** Зовётся сразу после подложки: заголовок стоит в небе, а горы, снег и искры — перед ним. */
  title: ((g: Stage) => void) | null = null
  private lights: Lights = { a: '#ffb45a', b: '#ff5fa0' }

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.px = new Uint16Array(w * h)
    this.la = new Uint8Array(w * h)
    this.lb = new Uint8Array(w * h)
    this.rgba = new Uint32Array(w * h)
  }

  /** Краски сцены: номер материала — место в списке, нулевой пуст. */
  paints(mats: Mat[], lights: Lights) {
    this.mats = mats
    this.lights = lights
    for (let m = 1; m < mats.length; m++) this.paint(m, mats[m].ramp)
    this.paintOver()
  }

  paintOver() {
    for (const m of Object.keys(this.over)) this.paint(+m, this.over[+m], true)
  }

  /** Сменить палитру одного материала — вечер переходит в ночь без перерисовки. */
  paint(m: number, ramp: Ramp, flat = false) {
    const { glow = false, take = 1 } = flat ? { glow: true } : this.mats[m]
    const cols = ramp.map(rgb)
    const A = rgb(this.lights.a)
    const B = rgb(this.lights.b)
    const n = cols.length
    const pick = (t: number) => cols[Math.min(n - 1, Math.max(0, Math.floor((t / 16) * n)))]
    const lit = (c: RGB, L: RGB, k: number): RGB => {
      const g = k * 0.72
      return [
        c[0] * (1 - g) + g * (c[0] * 0.35 + (L[0] * (c[0] + 70)) / 215),
        c[1] * (1 - g) + g * (c[1] * 0.35 + (L[1] * (c[1] + 70)) / 215),
        c[2] * (1 - g) + g * (c[2] * 0.35 + (L[2] * (c[2] + 70)) / 215),
      ]
    }
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 8; b++)
        for (let t = 0; t < 16; t++) {
          const ka = glow ? 0 : (a / 7) * take
          const kb = glow ? 0 : (b / 7) * take
          let c = pick(t + (ka + kb) * 4.6)
          if (ka) c = lit(c, A, ka)
          if (kb) c = lit(c, B, kb)
          const r = Math.min(255, c[0]) | 0
          const g = Math.min(255, c[1]) | 0
          const bl = Math.min(255, c[2]) | 0
          this.lut[(m << 10) | (a << 7) | (b << 4) | t] = 0xff000000 | (bl << 16) | (g << 8) | r
        }
  }

  /** Начать кадр с готовой подложки во весь экран (сдвиг — на сколько точек вниз). */
  base(l: Layer, dy = 0) {
    const { w, h } = this
    this.la.fill(0)
    this.lb.fill(0)
    const from = Math.max(0, -dy)
    const rows = Math.min(h - Math.max(0, dy), l.h - from)
    this.px.set(l.d.subarray(from * w, (from + rows) * w), Math.max(0, dy) * w)
    // Подложка короче экрана — тянем край.
    for (let y = Math.max(0, dy) + rows; y < h; y++) this.px.copyWithin(y * w, (y - 1) * w, y * w)
    for (let y = Math.max(0, dy) - 1; y >= 0; y--) this.px.copyWithin(y * w, (y + 1) * w, (y + 2) * w)
    this.title?.(this)
  }

  /** Слой поверх: где он непрозрачен, прежний свет гаснет — дальний фонарь не светит на ближнюю ветку. */
  draw(l: Layer, ox = 0, oy = 0, flip = false) {
    const { w, h, px, la, lb } = this
    ox = Math.floor(ox) + (l.x ?? 0)
    oy = Math.floor(oy) + (l.y ?? 0)
    const d = l.d
    const lo = Math.max(0, -ox)
    const hi = Math.min(l.w, w - ox)
    const y1 = Math.min(l.h, h - oy)
    const span = flip ? undefined : l.row
    for (let y = Math.max(0, -oy); y < y1; y++) {
      const row = y * l.w
      const to = (y + oy) * w + ox
      const x0 = span ? Math.max(lo, span[y * 2]) : lo
      const x1 = span ? Math.min(hi, span[y * 2 + 1]) : hi
      for (let x = x0; x < x1; x++) {
        const v = d[flip ? row + l.w - 1 - x : row + x]
        if (v !== 0) {
          px[to + x] = v
          la[to + x] = 0
          lb[to + x] = 0
        }
      }
    }
  }

  /** Слой по кругу вбок: бесконечная дорога. */
  loop(l: Layer, ox: number, oy = 0, period = l.w) {
    const s = ((Math.floor(ox) % period) + period) % period
    for (let x = -s; x < this.w; x += period) this.draw(l, x, oy)
  }

  dot(x: number, y: number, v: number) {
    x = Math.floor(x)
    y = Math.floor(y)
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = v
  }

  /** Лампа: карта 'a' (тёплая) или 'b', радиус, сила 0…1, сплющенность. */
  lamp(ch: 'a' | 'b', cx: number, cy: number, r: number, power: number, flat = 1) {
    if (power <= 0 || r < 1) return
    r = Math.round(r)
    cx = Math.round(cx)
    cy = Math.round(cy)
    const { w, h } = this
    const map = ch === 'a' ? this.la : this.lb
    const t = disc(r)
    const n = r * 2 + 1
    const p = Math.round(power * 256)
    const ry = Math.round(r * flat)
    for (let y = Math.max(0, cy - ry); y <= Math.min(h - 1, cy + ry); y++) {
      const ty = (flat === 1 ? y - cy + r : Math.round((y - cy) / flat) + r) * n
      const row = y * w
      for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
        const v = t[ty + x - cx + r]
        if (v) {
          const s = map[row + x] + ((v * p) >> 8)
          map[row + x] = s > 255 ? 255 : s
        }
      }
    }
  }

  /** Готовая карта света (та же сетка, что у кадра): сотни окон — одним проходом. */
  shine(ch: 'a' | 'b', m: LightMap, power = 1) {
    const map = ch === 'a' ? this.la : this.lb
    const p = Math.round(power * 256)
    for (let y = m.y0; y < m.y1; y++)
      for (let i = y * this.w + m.x0, e = y * this.w + m.x1; i < e; i++) {
        const v = m.d[i]
        if (v !== 0) {
          const s = map[i] + ((v * p) >> 8)
          map[i] = s > 255 ? 255 : s
        }
      }
  }

  /** Всё, что выше кромки воды, — вниз головой: рябь короткими строками, темнее на ступень, с просветами воды. */
  mirror(y0: number, t: number, opt: { depth?: number; dim?: number; wave?: number; x0?: number; x1?: number; only?: readonly number[] } = {}) {
    const { w, h, px, la, lb } = this
    const { depth = h - y0, dim = 2, wave = 1, x0 = 0, x1 = w, only } = opt
    for (let j = 0; j < depth && y0 + j < h; j++) {
      const from = y0 - 1 - Math.floor(j + Math.sin(j * 0.83 + t * 2.1) * wave * 1.5)
      if (from < 0) break
      const amp = wave * Math.min(1.5, 0.45 + j * 0.012)
      const sh = Math.round((Math.sin(j * 1.9 + t * 1.6) * 0.8 + Math.sin(j * 0.31 - t * 0.9) * 0.7 + Math.sin(j * 3.7 - t * 2.3) * 0.5) * amp)
      const to = (y0 + j) * w
      const ph = (j * 23 + Math.floor(t * 5 + Math.sin(j) * 9)) & 63
      const gap = 6 + Math.min(16, j * 0.12)
      for (let x = Math.max(0, x0); x < x1 && x < w; x++) {
        const sx = x + sh
        const i = from * w + (sx < 0 ? 0 : sx >= w ? w - 1 : sx)
        const v = px[i]
        if (only && !only.includes(v >> 8)) continue
        const dash = ((x + ph + (j & 3) * 17) & 63) < gap
        const tone = (v & 255) - (dash ? dim + 1.6 : dim) * 16
        px[to + x] = (v & 0xff00) | (tone < 0 ? 0 : tone)
        const k = dash ? 90 : 190
        la[to + x] = (la[i] * k) >> 8
        lb[to + x] = (lb[i] * k) >> 8
      }
    }
  }

  /** Раскрасить кадр: тон и свет округляются по сетке 4 × 4. */
  resolve() {
    const { w, h, px, la, lb, rgba, lut } = this
    let i = 0
    for (let y = 0; y < h; y++) {
      const by = (y & 3) << 2
      for (let x = 0; x < w; x++, i++) {
        const v = px[i]
        const d = BAYER[by | (x & 3)]
        let t = ((v & 255) + d) >> 4
        if (t > 15) t = 15
        const wa = la[i]
        const wb = lb[i]
        let a = 0
        let b = 0
        if (wa !== 0) {
          a = (wa + d * 2) >> 5
          if (a > 7) a = 7
        }
        if (wb !== 0) {
          b = (wb + d * 2) >> 5
          if (b > 7) b = 7
        }
        rgba[i] = lut[((v >> 8) << 10) | (a << 7) | (b << 4) | t]
      }
    }
  }
}

/* ---------- Сцена ---------- */

export interface Scene {
  /** Нарисовать момент t (секунды от начала сцены). Кадр зависит только от t. */
  frame: (g: Stage, t: number) => void
  /** Когда рисунок собрался: кадр для «меньше движения» и картинки. */
  full: number
}
/** Сцена строится кусками: между ними проигрыватель отдаёт управление браузеру. */
export type Build = Generator<void, Scene, void>
