/**
 * Год — горный хребет: двенадцать вершин по месяцам, высота — сколько потрачено.
 * Горы поднимаются из тумана с января по декабрь, на самой высокой — флаг, к ней
 * едет вагончик с котом, из-за неё встаёт солнце.
 */
import { clamp, cloud, hash, ink, layer, line, noise, out, put, rect, seeded, smooth, sprite, stamp, trim, type Build, type Layer, type Ramp } from './core'
import { M, blink, catHead, common, mount, pine, stars, twinkle } from './kit'

export interface PeaksData {
  /** Доля каждого месяца от самого дорогого, 0…1; 0 — трат не было. */
  months: readonly number[]
}

const NIGHT: Ramp = ['#0b1540', '#10204f', '#182c60', '#233a72', '#334a83', '#485b92', '#626c9d', '#7f7da5', '#9d8dab', '#b99cad', '#d2aaac', '#e5b8a8']
const DAWN: Ramp = ['#17387a', '#1f4b8f', '#2d62a3', '#437ab2', '#6492bd', '#8ba7c1', '#b2b5bd', '#d4bcb2', '#eec1a2', '#fbc88f', '#ffd684', '#ffe89c']
const T = { rock: M.own, ice: M.own + 1, far: M.own + 2, far2: M.own + 3, fog: M.own + 4, sun: M.own + 5, red: M.own + 6, cab: M.own + 7, near: M.own + 8, nearSnow: M.own + 9 }

export function* peaks(W: number, H: number, d: PeaksData, free = 0): Build {
  const tight = H < 430
  const yb = H - (tight ? 46 : 78)
  const maxH = Math.round(Math.max(110, Math.min(H * 0.47, tight ? 210 : 290, yb - free - 26)))
  const base = layer(W, H)
  const hz = yb - maxH * 0.38
  for (let y = 0; y < H; y++) {
    if (y % 30 === 29) yield
    for (let x = 0; x < W; x++) {
      // Под подписью небо остаётся тёмным: рассвет начинается ниже.
      const k = clamp((y + 30 - free * 0.6) / (hz + 30 - free * 0.6))
      let tone = k ** 1.15 * 14
      if (k > 0.3) {
        const [b, side] = cloud(x + 60, y, 0.51)
        tone += (b * 1.5 + side * 2.2) * clamp((k - 0.3) * 4)
      }
      base.d[y * W + x] = ink(M.sky, clamp(tone, 0, 15))
    }
  }
  stars(base, 70, hz * 0.45)
  yield

  /* Дальние хребты в дымке: те же горы, но бледнее и тише. */
  const range = function* (seed: number, y0: number, amp: number, n: number, mat: number): Generator<void, Layer, void> {
    const l = layer(W + 40, H)
    const all = Array.from({ length: n }, (_, i) => ({ x: ((i + 0.2 + hash(i, seed) * 0.6) / n) * l.w, h: Math.round(amp * (0.5 + hash(i, seed + 1) * 0.5)), i })).sort((p, q) => q.h - p.h)
    for (const p of all) {
      const half = p.h * (0.7 + hash(p.i, seed + 2) * 0.35)
      stamp(l, mount(p.h, half, p.i * 7 + seed, p.h * 0.5, mat, mat), Math.round(p.x - half), y0 - p.h)
      yield
    }
    for (let x = 0; x < l.w; x++) for (let y = y0 - 26; y < H; y++) if (y >= y0 || hash(x, y) < (y - y0 + 26) / 30) put(l, x, y, ink(mat, 13))
    return trim(l)
  }
  const back2 = yield* range(11, Math.round(yb - maxH * 0.16), maxH * 0.52, 9, T.far2)
  yield
  const back1 = yield* range(23, Math.round(yb - maxH * 0.02), maxH * 0.44, 10, T.far)
  yield

  /* Двенадцать вершин. */
  const peakX = (m: number) => Math.round(((m + 0.5) / 12) * (W - 14) + 7)
  const topM = d.months.reduce((a, v, i, all) => (v > all[a] ? i : a), 0)
  const list: { m: number; l: Layer; h: number; x: number; y: number }[] = []
  for (let m = 0; m < 12; m++) {
    const v = d.months[m]
    const h = Math.round(v > 0 ? 34 + (maxH - 34) * v ** 1.15 : 15 + hash(m, 3) * 8)
    const half = h * (0.4 + hash(m, 8) * 0.1) + 14
    const l = trim(mount(h, half, m * 13 + 3, h * (0.34 + v * 0.22), T.rock, T.ice))
    list.push({ m, l, h, x: Math.round(peakX(m) - half), y: yb - h })
    yield
  }
  list.sort((a, b) => b.h - a.h)
  const top = list.find((p) => p.m === topM)!
  const px = peakX(topM)
  const py = yb - top.h
  yield

  /* Лес: два ряда, ближний темнее и крупнее. */
  const rnd = seeded(12)
  const wood = layer(W + 60, H)
  for (let x = 0; x < wood.w; x++) {
    const g = yb + 4 + (noise(x * 0.03, 5) - 0.5) * 14
    for (let y = Math.round(g); y < H; y++) put(wood, x, y, ink(M.snow, 9 + (noise(x * 0.06, y * 0.3) - 0.5) * 4 - (y - g) * 0.05))
  }
  for (let i = 0; i < W / 5; i++) {
    const x = rnd() * wood.w
    pine(wood, Math.round(x), Math.round(yb + 6 + (noise(x * 0.03, 5) - 0.5) * 14 + rnd() * 10), 15 + rnd() * 17, i + 4)
  }
  yield
  const near = layer(W + 110, H)
  for (let x = 0; x < near.w; x++) {
    const g = H - (tight ? 16 : 26) + (noise(x * 0.022, 8) - 0.5) * 18
    for (let y = Math.round(g); y < H; y++) put(near, x, y, ink(T.nearSnow, 8 + (noise(x * 0.05, y * 0.25) - 0.5) * 4 - (y - g) * 0.1 + (y - g < 1 ? 4 : 0)))
  }
  const spots = Array.from({ length: Math.round(W / 15) }, () => [rnd() * near.w, rnd()]).sort((a, b) => a[1] - b[1])
  for (const [x, z] of spots) {
    pine(near, Math.round(x), Math.round(H - 14 + z * 14 + (noise(x * 0.022, 8) - 0.5) * 18), 34 + rnd() * (tight ? 14 : 34), Math.round(x) + 3, T.near, T.nearSnow, 0.8)
    if (z > 0.8) yield
  }
  yield

  /* Канатка: от нижней станции к вершине. */
  const left = px > W / 2
  const from: [number, number] = [left ? -14 : W + 14, Math.min(H - 60, yb - maxH * 0.13)]
  const to: [number, number] = [px + (left ? -9 : 9), py + 15]
  const cable = layer(W, H)
  const sag = (k: number) => Math.sin(k * Math.PI) * 11
  let prev: [number, number] = from
  for (let i = 1; i <= 40; i++) {
    const k = i / 40
    const p: [number, number] = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + sag(k)]
    line(cable, prev[0], prev[1], p[0], p[1], ink(M.dark, 5))
    prev = p
  }
  const wire = trim(cable)
  const cabin = layer(24, 27)
  rect(cabin, 11, 0, 2, 7, ink(M.dark, 8))
  rect(cabin, 8, 0, 8, 2, ink(M.dark, 6))
  rect(cabin, 1, 8, 22, 17, ink(T.cab, 9))
  rect(cabin, 1, 8, 2, 17, ink(T.cab, 13))
  rect(cabin, 20, 8, 3, 17, ink(T.cab, 5))
  rect(cabin, 1, 22, 22, 3, ink(T.cab, 4))
  rect(cabin, 2, 25, 20, 1, ink(T.cab, 2))
  rect(cabin, 2, 6, 20, 2, ink(M.snow, 14))
  rect(cabin, 5, 5, 14, 1, ink(M.snow, 15))
  rect(cabin, 4, 11, 15, 10, ink(M.glow, 10))
  rect(cabin, 4, 11, 15, 2, ink(M.glow, 13))
  stamp(cabin, catHead, 6, 13)
  rect(cabin, 3, 21, 17, 1, ink(T.cab, 12))
  const hut = sprite(['....s......', '...sss.....', '..sssss.c..', '.sssssssc..', 'sssssssssss', '.wwwwwwwww.', '.wyywwwddw.', '.wyywwwddw.', '.WWWWWWddW.'], {
    s: ink(M.snow, 14), c: ink(M.dark, 6), w: ink(M.wood, 9), W: ink(M.wood, 5), y: ink(M.glow, 13), d: ink(M.wood, 3),
  })

  const mats = [
    ...common({ sky: NIGHT, snow: ['#26366b', '#3d5088', '#5f73a6', '#8a9bc2', '#b6c0d8', '#dbdfe8', '#f7f1ec'], pine: ['#0a1c33', '#102b42', '#194150', '#28585c', '#43766b', '#6d9a80'] }),
    { ramp: ['#1d2350', '#2b3266', '#3d437b', '#545789', '#6f6c94', '#8f839b', '#b39da0', '#d6b9a4'] },
    { ramp: ['#34427f', '#4a5c9b', '#6a7cb4', '#8f9fca', '#b7c2dd', '#dbe0ea', '#f6efe9', '#fffaf0'] },
    { ramp: ['#3f5590', '#546aa0', '#6d80af', '#8a97bb', '#a8adc4', '#c7c4cc', '#e3d8d2'], take: 0.5 },
    { ramp: ['#6078a9', '#788cb4', '#92a0bd', '#acb1c3', '#c5c1c8', '#dbd0cc', '#efe0d2'], take: 0.4 },
    { ramp: ['#6f83b4', '#9aa6c6', '#c4c4d2', '#e6d9d6', '#fbeedd'], take: 0.5 },
    { ramp: ['#ffb765', '#ffd27a', '#ffe99a', '#fff8cf', '#ffffff'], glow: true },
    { ramp: ['#5a1230', '#a01f3a', '#e23a44', '#ff5f50', '#ff9a78'], glow: true },
    { ramp: ['#4a1a34', '#86263c', '#c83c40', '#ee6a4a', '#ffa764', '#ffd69a'], take: 0.6 },
    { ramp: ['#070f26', '#0b1a36', '#112846', '#1b3b55', '#2c5262', '#4c7472'] },
    { ramp: ['#1b2958', '#2b3d72', '#43588e', '#6479aa', '#8c9fc4', '#b9c6dc', '#e3e9f0'] },
  ]
  const mix = (k: number) => NIGHT.map((c, i) => {
    const a = parseInt(c.slice(1), 16)
    const b = parseInt(DAWN[i].slice(1), 16)
    const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k)
    return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0')
  })
  const GR = 118
  const glow = new Uint8Array(GR * GR * 4)
  for (let y = 0; y < GR * 2; y++) for (let x = 0; x < GR * 2; x++) glow[y * GR * 2 + x] = 255 * clamp(1 - Math.hypot(x - GR, y - GR) / GR) ** 1.25
  // Все вершины одним слоем: когда год вырос, рисуем его за раз.
  const all = layer(W, H)
  for (const p of list) stamp(all, p.l, p.x, p.y)
  const massif = trim(all)
  yield
  const woods = trim(wood)
  const front = trim(near)
  let hour = -1
  // Туман — заранее посчитанная ткань: кадр только сдвигает её.
  const FW = 512
  const FH = 128
  const fog = new Uint8Array(FW * FH)
  for (let y = 0; y < FH; y++) {
    if (y % 24 === 23) yield
    for (let x = 0; x < FW; x++) {
      const k = x / FW
      const f = (a: number) => noise(a * 0.022, y * 0.09) * 0.7 + noise(a * 0.06, y * 0.2 + 7) * 0.3
      fog[y * FW + x] = 255 * (f(x) * (1 - k) + f(x - FW) * k)
    }
  }

  return {
    full: 5.2,
    frame(g, t) {
      if (g.mats !== mats) {
        g.paints(mats, { a: '#ff9d5c', b: '#ffd9a0' })
        hour = -1
      }
      const q = Math.round(smooth(0.6, 5, t) * 16) / 16
      if (q !== hour) {
        hour = q
        g.paint(M.sky, mix(q))
      }
      // Камера поднимается вместе с горами.
      const cam = 1 - out(0, 3.4, t)
      g.base(base)
      if (q < 0.8) twinkle(g, t, 26, hz * 0.4)

      const sunY = Math.round(py + 104 - smooth(1.6, 5.2, t) * 118)
      const sunX = px + (left ? 22 : -22)
      for (let y = -19; y <= 19; y++) for (let x = -19; x <= 19; x++) {
        const dd = Math.hypot(x, y)
        if (dd < 19) g.dot(sunX + x, sunY + y, ink(T.sun, 13 - dd * 0.32 - (y > 0 ? y * 0.14 : 0)))
      }
      // Зарево — тоном неба: рядом с солнцем оно уходит в золото.
      const dawn = smooth(1.2, 4.6, t)
      if (dawn > 0) for (let y = Math.max(0, sunY - GR); y < Math.min(yb, sunY + GR); y++) for (let x = Math.max(0, sunX - GR); x < Math.min(W, sunX + GR); x++) {
        const i = y * W + x
        const v = g.px[i]
        if (v >> 8 !== M.sky) continue
        const a = glow[(y - sunY + GR) * GR * 2 + x - sunX + GR]
        if (!a) continue
        const tone = v & 255
        const low = y > free ? 1 : Math.max(0, 1 - (free - y) / 34)
        g.px[i] = (M.sky << 8) | Math.round(tone + (Math.max(tone, 236) - tone) * (a / 255) * dawn * low)
      }

      g.draw(back2, -20 - t * 0.5, cam * 12)
      g.draw(back1, -20 - t * 0.9, cam * 22)
      /* Туман в долине. */
      const mist = (y0: number, h: number, sp: number, th: number) => {
        for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, y0 + h); y++) {
          const e = Math.sin(((y - y0) / h) * Math.PI)
          const row = (y & (FH - 1)) * FW
          const s = Math.floor(t * sp)
          for (let x = 0; x < W; x++) {
            const v = (fog[row + ((x + s) & (FW - 1))] / 255) * e
            if (v > th || (v > th - 0.07 && ((x + y) & 1) === 0)) g.px[y * W + x] = ink(T.fog, 5 + (v - th) * 26)
          }
        }
      }
      mist(yb - maxH * 0.42 + cam * 18, maxH * 0.3, 5, 0.52)
      // Год растёт: месяц за месяцем.
      if (t > 3.8) g.draw(massif, 0, Math.round(cam * 30))
      else for (const p of list) {
        const k = out(0.35 + p.m * 0.17, 1.75 + p.m * 0.17, t)
        if (k > 0) g.draw(p.l, p.x, p.y + Math.round((1 - k) * p.h * 1.02 + cam * 30))
      }
      // Рассвет ложится на вершину.
      const up = out(0.35 + topM * 0.17, 1.75 + topM * 0.17, t)
      const lift = Math.round((1 - up) * top.h * 1.02 + cam * 30)
      if (up > 0) {
        g.lamp('a', px, py + lift, Math.round(maxH * 0.5), 0.34 * smooth(2, 5, t))
        /* Канатка, домик и флаг растут вместе с горой. */
        g.draw(wire, 0, lift)
        const t1 = 1.4 + topM * 0.17
        const ride = 0.04 + smooth(t1, t1 + 4.6, t) * 0.8
        const cx = from[0] + (to[0] - from[0]) * ride
        const cyy = from[1] + (to[1] - from[1]) * ride + sag(ride) + lift
        g.draw(cabin, cx - 12, cyy)
        g.lamp('a', cx, cyy + 15, 16, 0.3)
        if (blink(t)) for (const x of [9, 12]) g.dot(cx - 12 + x, cyy + 16, ink(M.cat, 6))
        g.draw(hut, to[0] - (left ? 9 : 1), to[1] - 2 + lift)
        const fy = py + lift
        for (let y = 0; y < 23; y++) g.dot(px, fy - y + 1, ink(M.dark, 8))
        for (let x = 0; x < 17; x++) {
          const wv = Math.round(Math.sin(x * 0.5 - t * 5.5) * (0.5 + x * 0.09))
          for (let y = 0; y < 10 - Math.floor(x / 7); y++) g.dot(px + (left ? -1 - x : 1 + x), fy - 21 + y + wv + Math.floor(x / 7), ink(T.red, 9 + Math.sin(x * 0.5 - t * 5.5) * 3.4 - y * 0.3))
        }
      }

      mist(yb - 34 + cam * 34, 46, 9, 0.5)
      g.draw(woods, -18 - t * 1.6, cam * 44)
      mist(yb + 6 + cam * 44, 34, 13, 0.56)
      g.draw(front, -30 - t * 3.4, cam * 74)

      // Стая птиц.
      for (let i = 0; i < 7; i++) {
        const row = Math.ceil(i / 2)
        const bx = -24 + t * 13 - row * 9
        const by = Math.max(py - 34, free + 26) - t * 2 + (i % 2 ? 1 : -1) * row * 6 + Math.sin(t * 2 + i) * 1.2
        const f = Math.floor(t * 6 + i * 0.7) % 3
        g.dot(bx, by, ink(M.dark, 3))
        for (const s of [-1, 1]) {
          g.dot(bx + s, by - (f === 0 ? 1 : f === 1 ? 0 : 0), ink(M.dark, 3))
          g.dot(bx + s * 2, by - (f === 0 ? 2 : f === 1 ? 0 : -1), ink(M.dark, 4))
        }
      }
      g.resolve()
    },
  }
}
