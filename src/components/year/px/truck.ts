/**
 * Самый щедрый день: ночной грузовик везёт всё, что куплено за сутки. Коробок
 * столько, сколько покупок, размер — по цене. За рулём кот, фары ведут по снегу.
 */
import { clamp, cloud, ell, hash, ink, layer, line, noise, poly, put, rampOf, rect, seeded, stamp, trim, type Build, type Layer, type Ramp, type Stage } from './core'
import { M, blink, catHead, common, pine, snowfall, stars, twinkle } from './kit'

export interface TruckData {
  /** Покупки дня: доля от самой крупной (0…1) и цвет категории. */
  boxes: readonly { size: number; color: string }[]
}

const SKY: Ramp = ['#040720', '#06092b', '#080d38', '#0b1346', '#0f1b55', '#152563', '#1d3170', '#283f7c', '#365086', '#48638f', '#5f7898', '#7b8ea2']
const SNOW: Ramp = ['#0b1440', '#131f55', '#1f2f6b', '#324783', '#4d659c', '#7088b5', '#9db0cf', '#d2deec', '#f7fbff']
const T = { far: M.own, mid: M.own + 1, body: M.own + 2, steel: M.own + 3, moon: M.own + 4, tail: M.own + 5, cloud: M.own + 6, near: M.own + 7, box: 40 }

export function* truck(W: number, H: number, d: TruckData): Build {
  const tight = H < 430
  const road = H - (tight ? 34 : 62)
  const base = layer(W, H)
  const hz = road - (tight ? 70 : 104)
  const mx = Math.round(W * 0.76)
  const my = Math.round(hz - (tight ? 24 : 62))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const near = 1 - clamp(Math.hypot(x - mx, (y - my) * 1.1) / 120)
      let tone = clamp(y / hz) * 11 + near * near * 4.5
      const [b, side] = cloud(x + 20, y, 0.5)
      tone += b * (0.6 + near * 3) + side * (1 + near * 2.4)
      base.d[y * W + x] = ink(M.sky, clamp(tone, 0, 15))
    }
  stars(base, 90, hz * 0.8, 21)
  // Луна с морями: серп тени снизу.
  ell(base, mx, my, 21, 21, (x, y, dx, dy) => {
    const sea = noise(x * 0.17, y * 0.17 + 3)
    return ink(T.moon, 14 - (sea > 0.58 ? 3.4 : 0) - clamp((dx * 0.7 + dy * 0.8) * 4 - 0.8, 0, 7) + (Math.hypot(dx, dy) > 0.92 ? -1 : 0))
  })
  yield

  const rnd = seeded(9)
  /** Лес полосой по кругу. */
  const forest = (w: number, y0: number, wob: number, n: number, h0: number, h1: number, mat: number, snowMat: number, load: number, seed: number): Layer => {
    const l = layer(w, H)
    const gnd = (x: number) => y0 + Math.sin((x / w) * Math.PI * 4 + seed) * wob
    for (let x = 0; x < w; x++) for (let y = Math.round(gnd(x)); y < H; y++) put(l, x, y, ink(snowMat, 7 + (noise(x * 0.07, y * 0.3) - 0.5) * 3))
    for (let i = 0; i < n; i++) {
      const x = Math.round(((i + rnd() * 0.8) / n) * w)
      const h = h0 + rnd() * (h1 - h0)
      pine(l, x, Math.round(gnd(x)) + 3, h, i * 7 + seed, mat, snowMat, load)
      if (x < h * 0.3) pine(l, x + w, Math.round(gnd(x)) + 3, h, i * 7 + seed, mat, snowMat, load)
      if (x > w - h * 0.3) pine(l, x - w, Math.round(gnd(x)) + 3, h, i * 7 + seed, mat, snowMat, load)
    }
    return l
  }
  const f0 = trim(forest(W + 90, hz + 26, 7, Math.round(W / 6), 20, 46, T.far, T.far, 0.2, 1))
  yield
  const f1 = trim(forest(W + 150, road - 26, 5, Math.round(W / 13), tight ? 40 : 56, tight ? 70 : 104, T.mid, M.snow, 0.5, 2))
  yield
  const f2 = trim(forest(W + 230, road - 8, 3, Math.round(W / 34), tight ? 58 : 84, tight ? 86 : 150, M.pine, M.snow, 0.8, 3))
  yield

  /* Дорога и отвалы снега. */
  const rl = layer(W + 120, H)
  for (let x = 0; x < rl.w; x++) {
    const p = (x / rl.w) * Math.PI * 2
    const bank = road - 7 + Math.sin(p * 3) * 2 + Math.sin(p * 11 + 1) * 1
    for (let y = Math.round(bank); y < H; y++) {
      const dd = y - road
      const wv = Math.sin(p * 7 + y * 0.6) + Math.sin(p * 19 - y)
      let tone: number
      if (y < road) tone = 11 - (y - bank) * 0.9
      else if (dd < 26) tone = 7.4 + wv * 0.5 + (dd === 9 || dd === 10 || dd === 18 || dd === 19 ? -2.6 : 0) + (dd === 11 || dd === 20 ? 1.2 : 0)
      else tone = 10 - (dd - 26) * 0.22 + wv * 0.6
      if (y - bank < 1) tone = 13
      put(rl, x, y, ink(M.snow, clamp(Math.round(tone), 0, 15)))
    }
  }
  const roadL = trim(rl)
  // Ветка у самого объектива — тёмная, мелькает.
  const fg = layer(W * 3, H)
  for (const [x, h] of [[W * 0.7, H * 0.13], [W * 0.78, H * 0.09], [W * 1.9, H * 0.15], [W * 2.5, H * 0.1]] as const) pine(fg, Math.round(x), H + 16, h, Math.round(x), T.near, T.near, 0.15)
  const fgL = trim(fg)
  yield

  /* Грузовик 138 × 84: кабина справа, борта из досок. */
  const TW = 142
  const tr = layer(TW, 64)
  const by = 34
  rect(tr, 4, by + 11, 128, 6, ink(T.steel, 3))
  for (let y = 0; y < 13; y++) for (let x = 3; x < 88; x++) put(tr, x, by - 2 + y, ink(M.wood, y % 5 === 4 ? 3 : 9 - (y % 5) * 0.7 + (hash(x >> 3, (y / 5) | 0) - 0.5) * 2.4))
  for (const x of [3, 24, 45, 66, 86]) {
    rect(tr, x, by - 4, 3, 16, ink(M.wood, 5))
    rect(tr, x, by - 4, 1, 16, ink(M.wood, 11))
  }
  rect(tr, 3, by - 3, 86, 1, ink(M.snow, 13))
  // Кабина: покатая крыша, капот, крыло.
  poly(tr, [[90, by + 12], [90, 8], [94, 3], [112, 3], [118, 7], [122, 21], [122, by + 12]], (x, y) => ink(T.body, y < 5 ? 13 : 9.4 - (y > 26 ? 2 : 0) - (x < 93 ? 3 : 0)))
  poly(tr, [[120, 21], [134, 23], [138, 27], [138, by + 10], [120, by + 10]], (_x, y) => ink(T.body, y < 25 ? 13 : y > 36 ? 5 : 9))
  rect(tr, 90, 27, 48, 1, ink(T.body, 12))
  rect(tr, 90, 28, 48, 2, ink(M.white, 11))
  poly(tr, [[96, 8], [111, 8], [117, 21], [96, 21]], ink(M.glow, 7))
  poly(tr, [[96, 8], [111, 8], [112, 11], [96, 11]], ink(M.glow, 11))
  stamp(tr, catHead, 101, 12)
  line(tr, 96, 22, 118, 22, ink(T.body, 3))
  rect(tr, 98, 24, 5, 1, ink(T.steel, 13))
  rect(tr, 93, 1, 20, 3, ink(M.snow, 13))
  rect(tr, 96, 0, 14, 1, ink(M.snow, 15))
  rect(tr, 123, 20, 10, 2, ink(M.snow, 13))
  for (let y = 0; y < 9; y += 2) rect(tr, 135, 27 + y, 4, 1, ink(T.steel, 12))
  rect(tr, 134, 40, 8, 4, ink(T.steel, 11))
  rect(tr, 134, 43, 8, 1, ink(T.steel, 5))
  ell(tr, 135, 33, 3.4, 3.4, ink(M.glow, 15))
  rect(tr, 1, 41, 4, 3, ink(T.tail, 12))
  // Надкрылья.
  for (const x of [28, 118]) ell(tr, x, 50, 14, 13, (_x, y) => (y < 45 ? ink(T.body, 5) : ink(M.dark, 0)))
  const lorry = trim(tr)
  const wheel = (a: number) => {
    const l = layer(23, 23)
    ell(l, 11.5, 11.5, 11, 11, (_x, _y, dx, dy) => {
      const r = Math.hypot(dx, dy)
      if (r > 0.62) return ink(M.dark, r > 0.9 ? 6 : 3 + (Math.sin(Math.atan2(dy, dx) * 14 + a * 7) > 0.3 ? 2 : 0))
      const an = Math.atan2(dy, dx) + a
      return ink(T.steel, r < 0.18 ? 13 : Math.abs(Math.sin(an * 2.5)) > 0.55 ? 10 : 4)
    })
    return trim(l)
  }
  const wheels = Array.from({ length: 6 }, (_, i) => wheel((i / 6) * (Math.PI / 2.5)))
  yield

  /* Груз: коробки ложатся рядами, крупные вниз. */
  const all = [...d.boxes].slice(0, 16)
  const packs = all.map((b, i) => ({ ...b, i, w: Math.round(13 + 24 * Math.sqrt(clamp(b.size))), h: Math.round(11 + 18 * Math.sqrt(clamp(b.size)) + hash(i, 4) * 4) })).sort((a, b) => b.w * b.h - a.w * a.h)
  const span = 82
  const rows: (typeof packs)[] = []
  for (const p of packs) {
    let row = rows.find((r) => r.reduce((s, q) => s + q.w + 1, 0) + p.w <= span - (rows.indexOf(r) * 5))
    if (!row) rows.push((row = []))
    row.push(p)
  }
  const colors = [...new Set(all.map((b) => b.color))].slice(0, 10)
  const cargo: { l: Layer; x: number; y: number; row: number }[] = []
  let floor = 0
  rows.forEach((r, ri) => {
    const w = r.reduce((s, q) => s + q.w + 1, -1)
    let x = 5 + Math.round((span - w) * (ri === 0 ? 0.5 : 0.35 + hash(ri, 2) * 0.3))
    const h = Math.max(...r.map((q) => q.h))
    for (const p of r) {
      const mat = T.box + Math.max(0, colors.indexOf(p.color))
      const l = layer(p.w, p.h + 5)
      for (let y = 0; y < p.h; y++) for (let xx = 0; xx < p.w; xx++) {
        const edge = xx > p.w - 4
        put(l, xx, 5 + y, ink(mat, edge ? 4 : 9 - y * 0.12 + (y === 0 ? 3 : 0) + (xx === 0 ? 2 : 0) - (y === p.h - 1 ? 3 : 0)))
      }
      // Лента крестом и бант, снег на крышке.
      const mid = Math.round((p.w - 3) / 2)
      rect(l, mid - 1, 5, 3, p.h, ink(M.white, 12))
      rect(l, mid + 1, 5, 1, p.h, ink(M.white, 7))
      if (p.i % 2) {
        rect(l, 0, 5 + Math.round(p.h * 0.45), p.w - 3, 3, ink(M.white, 11))
        rect(l, p.w - 3, 5 + Math.round(p.h * 0.45), 3, 3, ink(M.white, 5))
      }
      for (const [bx, byy] of [[-4, 1], [-3, 0], [-2, 1], [-3, 2], [2, 1], [3, 0], [4, 1], [3, 2], [-1, 3], [0, 3], [1, 3], [-2, 3], [2, 3]]) put(l, mid + bx, byy + 1, ink(M.white, 14))
      cargo.push({ l: trim(l), x, y: by - 3 - floor - p.h - 5, row: ri })
      x += p.w + 1
    }
    floor += Math.min(h, ...r.map((q) => q.h)) - 1
  })
  yield

  const ty = road - 44
  const tx = Math.round(W / 2 - TW / 2 - 6)
  const mats = [
    ...common({ sky: SKY, snow: SNOW, pine: ['#050d26', '#091636', '#0f2447', '#183858', '#285168', '#437079'], wood: ['#120a22', '#241430', '#45253a', '#6e3f42', '#99634c', '#c69060'] }),
    { ramp: ['#0d1a4a', '#152658', '#1f3566', '#2d4875', '#426084'], take: 0.3 },
    { ramp: ['#07113a', '#0c1a49', '#132858', '#1e3b68', '#305478', '#4c738a'], take: 0.6 },
    { ramp: ['#0c2a38', '#114250', '#1a6468', '#2a8b80', '#4cb89a', '#90e2bc', '#d6fbe0'] },
    { ramp: ['#0d1028', '#1b2141', '#343d62', '#5c688c', '#929db8', '#d3dae6'] },
    { ramp: ['#5d6a8e', '#8d97b0', '#bfc4cc', '#e8e4d8', '#fff8e4', '#ffffff'], glow: true },
    { ramp: ['#4a0a1c', '#a01428', '#ff3c3c', '#ff9a7a'], glow: true },
    { ramp: ['#16245a', '#26386e'], take: 0.4 },
    { ramp: ['#02051a', '#040823', '#060c2c', '#0a1238'], take: 0.5 },
  ]
  colors.forEach((c, i) => {
    mats[T.box + i] = { ramp: rampOf(c, 7) }
  })
  for (let i = 0; i < mats.length; i++) mats[i] ??= { ramp: ['#000000'] }
  let tuned: Stage | null = null
  const V = 78

  return {
    full: 4,
    frame(g, t) {
      if (tuned !== g) {
        g.paints(mats, { a: '#ffc772', b: '#ff4a3c' })
        tuned = g
      }
      const s = t * V
      g.base(base)
      twinkle(g, t, 24, hz * 0.6)
      g.loop(f0, s * 0.06, 0, W + 90)
      g.loop(f1, s * 0.24, 0, W + 150)
      g.loop(f2, s * 0.58, 0, W + 230)
      g.loop(roadL, s, 0, W + 120)

      // Рессоры: кузов и каждая коробка вздрагивают по очереди.
      const bump = (lag: number) => (Math.sin((s - lag) * 0.19) + Math.sin((s - lag) * 0.071) > 1.15 ? -1 : 0)
      const hop = bump(0)
      const drive = tx + Math.round(Math.sin(t * 0.7) * 5)
      cargo.forEach((c, i) => {
        const k = clamp((t - 0.35 - i * Math.min(0.24, 2.6 / cargo.length)) / 0.5)
        if (k <= 0) return
        const land = k < 0.72 ? -(1 - (k / 0.72) ** 2) * (ty + c.y + 60) : -Math.round(Math.sin(((k - 0.72) / 0.28) * Math.PI) * 3)
        g.draw(c.l, drive + c.x, ty + c.y + land + hop + bump(6 + c.row * 5) * (c.row ? 1 : 0))
      })
      g.draw(lorry, drive, ty + hop)
      if (blink(t, 1.3)) for (const x of [104, 107]) g.dot(drive + x, ty + hop + 15, ink(M.cat, 6))
      const f = wheels[Math.floor(s * 0.35) % 6]
      for (const x of [17, 107]) g.draw(f, drive + x, ty + 39)
      // Тень под машиной.
      for (let x = 6; x < 136; x++) for (let y = 0; y < 4; y++) if (((x + y) & 1) === 0 || (y < 2 && x > 10 && x < 130)) {
        const X = drive + x
        const Y = road + 16 + y
        if (X >= 0 && X < W && Y < H && g.px[Y * W + X] >> 8 === M.snow) g.px[Y * W + X] = ink(M.snow, 3)
      }

      /* Фары: сноп света ступенями, в нём видно каждую снежинку. */
      const hx = drive + 138
      const hy = ty + 33 + hop
      for (let x = Math.max(0, hx); x < W; x++) {
        const dd = x - hx
        const up = 2 + dd * 0.17
        const dn = 3 + dd * 0.34
        const p = 230 * (1 - clamp(dd / 150)) ** 1.1
        for (let y = Math.max(0, Math.round(hy - up)); y < Math.min(H, hy + dn); y++) {
          const e = 1 - Math.abs((y - hy) / (y < hy ? up : dn)) ** 2
          const i = y * W + x
          const v = g.la[i] + p * e * (g.px[i] >> 8 === M.sky ? 0.42 : 0.9)
          g.la[i] = v > 255 ? 255 : v
        }
      }
      g.lamp('a', hx - 3, hy, 15, 0.9)
      g.lamp('a', hx + 34, road + 15, 46, 0.75, 0.22)
      g.lamp('a', drive + 107, ty + 14 + hop, 20, 0.35)
      g.lamp('b', drive + 2, ty + 42 + hop, 17, 0.85)
      g.lamp('b', drive - 4, road + 16, 20, 0.5, 0.3)

      // Снежная пыль из-под колёс и выхлоп.
      for (let i = 0; i < 34; i++) {
        const a = (t * (1.1 + hash(i, 2) * 0.8) + hash(i, 1)) % 1
        const x0 = drive + (i % 2 ? 18 : 108)
        g.dot(x0 - a * (22 + hash(i, 3) * 34), road + 16 - Math.sin(a * Math.PI) * (3 + hash(i, 4) * 9), ink(M.flake, 13 - a * 10))
      }
      for (let i = 0; i < 6; i++) {
        const a = (t * 0.9 + i / 6) % 1
        const r = 1 + a * 3.6
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y < r * r && hash(x + i * 9, y + Math.floor(t * 9)) > a) g.dot(drive - 2 - a * 30 + x, ty + 44 - a * 9 + y, ink(M.snow, 9 - a * 3))
      }
      g.loop(fgL, s * 1.9, 0, W * 3)
      snowfall(g, t + 8, Math.round(W * 0.5), { wind: -92, speed: 1.1, big: 0.14, seed: 3 })
      g.resolve()
    },
  }
}
