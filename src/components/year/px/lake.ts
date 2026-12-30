/**
 * Серия: дни подряд — фонарики над ночным озером. Каждый день серии — свой огонёк,
 * кот отпускает их с лодки. Всё небо видно в воде.
 */
import { clamp, cloud, hash, ink, layer, line, noise, out, put, rect, seeded, sprite, stamp, trim, type Build, type Ramp } from './core'
import { M, blink, catSit, catTail, common, mount, pine, stars, twinkle } from './kit'

export interface LakeData {
  /** Дней подряд. */
  days: number
}

const SKY: Ramp = ['#04061c', '#060a28', '#081035', '#0b1842', '#0e214e', '#132c5a', '#193865', '#22466f', '#2f5578', '#3f6581', '#54768b', '#6d8896']
const T = { far: M.own, hill: M.own + 1, lan: M.own + 2, aur: M.own + 3, aur2: M.own + 4, boat: M.own + 5 }

export function* lake(W: number, H: number, d: LakeData, from = 0.32): Build {
  const tight = H < 430
  const shore = Math.round(H * (tight ? 0.62 : 0.665))
  const base = layer(W, H)
  for (let y = 0; y < H; y++) {
    if (y % 30 === 29) yield
    for (let x = 0; x < W; x++) {
      const [b, side] = cloud(x + 300, y, 0.54)
      base.d[y * W + x] = ink(M.sky, clamp(clamp(y / shore) ** 1.2 * 12 + b * 0.7 + side, 0, 15))
    }
  }
  stars(base, 170, shore * 0.8, 33)
  // Млечный Путь наискось.
  const r = seeded(6)
  for (let i = 0; i < 260; i++) {
    const k = r()
    const x = k * W * 1.2 - W * 0.1
    const y = shore * 0.62 - k * shore * 0.55 + (r() + r() + r() - 1.5) * 40
    if (y > 0) put(base, x, y, ink(M.star, r() * 7))
  }
  yield

  /* Горы и лес на том берегу. */
  const hills = layer(W, H)
  const chain = (y0: number, amp: number, f: number, mat: number, seed: number) => {
    for (let x = 0; x < W; x++) {
      const e = (v: number) => y0 - (1 - Math.abs(noise(v * f + seed, seed) * 2 - 1)) * amp - noise(v * f * 5, seed + 2) * amp * 0.2
      const top = Math.round(e(x))
      const lit = e(x - 2) > e(x)
      for (let y = top; y < shore; y++) put(hills, x, y, ink(mat, (y - top < 7 + noise(x * 0.2, y * 0.2 + seed) * 16 ? (lit ? 13 : 8) : lit ? 7 : 4) + (y > shore - 20 ? (y - shore + 20) * 0.16 : 0)))
    }
  }
  const big = Array.from({ length: 8 }, (_, i) => ({ x: ((i + 0.5 + (hash(i, 71) - 0.5) * 0.7) / 8) * (W + 40) - 20, h: Math.round((tight ? 58 : 104) * (0.5 + hash(i, 72) * 0.5)), i })).sort((a, b) => b.h - a.h)
  for (const p of big) {
    const half = p.h * (0.66 + hash(p.i, 73) * 0.3)
    stamp(hills, mount(p.h, half, p.i * 11 + 5, p.h * 0.55, T.hill, T.far), Math.round(p.x - half), shore - 10 - p.h)
  }
  yield
  chain(shore - 6, tight ? 12 : 20, 0.03, T.hill, 9)
  yield
  for (let i = 0; i < W / 3.4; i++) {
    const x = Math.round(r() * W)
    const side = Math.abs(x / W - 0.5) * 2
    pine(hills, x, shore + 1, 8 + r() * 8 + side ** 2 * (tight ? 20 : 38), i, M.pine, M.snow, 0.25)
  }
  // Домик на берегу: окно и дым.
  const hx = Math.round(W * 0.7)
  rect(hills, hx, shore - 8, 14, 8, ink(M.wood, 6))
  for (let i = 0; i < 8; i++) rect(hills, hx - 2 + i, shore - 9 - i, 18 - i * 2, 1, ink(M.snow, i === 7 ? 14 : 11 - (i & 1)))
  rect(hills, hx + 3, shore - 6, 3, 3, ink(M.glow, 13))
  rect(hills, hx + 9, shore - 6, 3, 6, ink(M.wood, 2))
  rect(hills, 0, shore - 1, W, 1, ink(M.snow, 6))
  const land = trim(hills)
  yield

  /* Фонарики: крупные ближе, мелкие дальше. */
  const n = Math.max(1, Math.min(240, d.days))
  const boatX = Math.round(W * 0.36)
  const boatY = H - (tight ? 34 : 66)
  const y0 = Math.round(H * from)
  const y1 = shore - (tight ? 26 : 40)
  const size = (i: number) => (i < Math.min(5, n) ? 3 : i < Math.min(26, n * 0.45) ? 2 : i < 90 ? 1 : 0)
  const spots: { x: number; y: number; s: number; at: number }[] = []
  for (let i = 0; i < n; i++) {
    const s = size(i)
    // Лучшее из нескольких мест: огоньки не слипаются.
    let best = [0, 0]
    let far = -1
    for (let q = 0; q < 14; q++) {
      const x = 8 + hash(i * 17 + q, 5) * (W - 16)
      const y = s === 3 ? y0 + 6 + hash(i * 17 + q, 6) * (y1 - y0) * 0.72 : y0 - (s ? 0 : 26) + hash(i * 17 + q, 6) ** 0.8 * (y1 - y0 + (s ? 0 : 34))
      let m = 1e9
      for (const p of spots) m = Math.min(m, Math.hypot(p.x - x, (p.y - y) * 0.8) - (p.s + s) * 3)
      if (m > far) {
        far = m
        best = [x, y]
      }
    }
    spots.push({ x: best[0], y: best[1], s, at: 0 })
  }
  // Первым улетает дальний, последним — ближний: небо заполняется вглубь к нам.
  spots.forEach((p, i) => {
    p.at = 0.2 + (1 - i / Math.max(1, n)) * 2.7
  })
  spots.reverse()
  const art = [
    ['o', 'y'],
    ['.oo.', 'ooyo', 'oyyo', '.yy.'],
    ['..ooo..', '.oOOoo.', 'oOOyoor', 'oOyYyor', 'oOyYyor', '.yYYyo.', '.yYYyr.', '..ryr..'],
    ['...rrrrr...', '..rooooor..', '.roOOooorr.', 'roOOOoooorr', 'roOOyyooorr', 'roOyYYyoorr', 'roOyYYyoorr', 'rrOyYWYyorr', '.royYWYyor.', '.rryYWYyrr.', '..ryYYYyr..', '..rrryrrr..', '....rYr....'],
  ].map((rows) => sprite(rows, { r: ink(T.lan, 4), o: ink(T.lan, 7), O: ink(T.lan, 9), y: ink(T.lan, 11), Y: ink(T.lan, 13), W: ink(T.lan, 15) }))
  yield

  /* Лодка. */
  const boat = layer(74, 24)
  for (let x = 0; x < 74; x++) {
    const k = Math.abs(x - 37) / 37
    const top = Math.round(3 - k * k * 0 + (1 - k * k) * 5)
    const bot = Math.round(17 - k ** 3 * 11)
    for (let y = top; y <= bot; y++) put(boat, x, y, ink(T.boat, y === top ? 14 : y === top + 1 ? 10 : 8 - (y - top) * 0.45 - ((y - top) % 4 === 3 ? 2 : 0) + (x < 20 ? 1 : 0)))
  }
  rect(boat, 12, 7, 6, 2, ink(T.boat, 11))
  rect(boat, 50, 7, 7, 2, ink(T.boat, 11))
  line(boat, 66, 4, 73, 13, ink(M.wood, 9))
  const hull = trim(boat)
  const mats = [
    ...common({ sky: SKY, snow: ['#0d1c46', '#152a5a', '#213d70', '#355788', '#5478a0', '#7c9bb8', '#abc3d2', '#dfeef0'], pine: ['#04091e', '#060f2a', '#091838', '#0e2446', '#173556', '#264b66'] }),
    { ramp: ['#13255a', '#1a3066', '#254073', '#355481', '#4c6b90', '#6a879f', '#8fa7b2', '#bccccc'], take: 0.5 },
    { ramp: ['#091640', '#0d1e4d', '#142b5b', '#1e3c6a', '#2f537a', '#49708c', '#7093a2'], take: 0.7 },
    { ramp: ['#8f2f1c', '#c24a1e', '#ee7424', '#ff9a34', '#ffbe54', '#ffdd84', '#fff2bc', '#fffdf0'], glow: true },
    { ramp: ['#0f3a5c', '#13586a', '#1c7a78', '#2fa588', '#5cd09a', '#a4f0b8'], glow: true },
    { ramp: ['#241f66', '#3a2a80', '#5a3a98', '#8650b0', '#b872c4', '#e6a4d8'], glow: true },
    { ramp: ['#1a0c1c', '#331826', '#582a2c', '#854634', '#b56c42', '#dc9a5c', '#f6c988'] },
  ]

  return {
    full: 4.6,
    frame(g, t) {
      if (g.mats !== mats) {
        g.paints(mats, { a: '#ff9c3e', b: '#4ff0b0' })
      }
      g.base(base)
      twinkle(g, t, 60, shore * 0.7, 12)
      /* Сияние: занавес из вертикальных лент, цвет бежит вдоль. */
      const glow = 0.5 + 0.5 * out(0, 3, t)
      for (let x = 0; x < W; x++) {
        for (let c = 0; c < 2; c++) {
          const u = x * 0.017 + c * 9 + t * 0.05
          const foot = shore * (c ? 0.4 : 0.56) + Math.sin(u * 2.1 + t * 0.22) * 22 + Math.sin(u * 5.3 - t * 0.31) * 9
          const ray = noise(x * 0.16 + t * (c ? -0.9 : 0.7), c * 5)
          const len = (30 + ray * 74 * glow) * (c ? 0.8 : 1)
          const amp = clamp(noise(u * 1.4 - t * 0.09, 3 + c) * 2 - 0.55) * glow
          if (amp < 0.1) continue
          for (let q = 0; q < len; q++) {
            const y = Math.round(foot - q)
            if (y < 0 || y >= shore) continue
            const v = (1 - q / len) ** 1.3 * amp * (q < 4 ? q / 4 : 1)
            // Прозрачность — сеткой.
            if (v * 17 < ((x & 3) * 5 + (y & 3) * 7 + (x & y & 1) * 3) % 16) continue
            const i = y * W + x
            if (g.px[i] >> 8 !== M.sky) continue
            g.px[i] = ink(q > len * 0.5 || c ? T.aur2 : T.aur, 3 + v * 12)
          }
        }
      }
      g.draw(land)
      g.lamp('a', hx + 4, shore - 5, 12, 0.6)

      for (let i = 0; i < spots.length; i++) {
        const p = spots[i]
        const k = out(p.at, p.at + 2.6, t)
        if (k <= 0) continue
        const lift = Math.max(0, t - p.at - 2.6) * (0.5 + p.s * 0.42)
        const sway = Math.sin(t * 0.7 + i * 1.9) * (1 + p.s * 0.7)
        const s = art[p.s]
        const x = boatX + 20 + (p.x - boatX - 20) * k ** 1.4 + sway
        const y = boatY - 26 + (p.y - boatY + 26) * k - lift
        const f = 0.86 + 0.14 * Math.sin(t * (5 + (i % 5)) + i)
        g.lamp('a', x, y + s.h * 0.4, [4, 9, 18, 30][p.s], [0.5, 0.62, 0.66, 0.72][p.s] * f)
        g.draw(s, Math.round(x - s.w / 2), Math.round(y - s.h / 2))
      }

      g.mirror(shore, t, { dim: 2.2, wave: 1.2 })
      // Блики волн и лунная рябь.
      for (let y = shore + 2; y < H; y += 1) {
        const k = (y - shore) / (H - shore)
        const m = 5 + k * 13
        for (let i = 0; i < 5; i++) {
          const x = Math.floor(hash(y, i) * (W + 40) + Math.sin(t * 0.5 + y) * 6 + t * (2 + k * 4)) % (W + 40) - 20
          const a = Math.sin(t * 1.4 + y * 1.7 + i * 2)
          if (a > 0.35) for (let q = 0; q < m * (a - 0.3); q++) if (x + q >= 0 && x + q < W) {
            const p = y * W + x + q
            g.px[p] = (g.px[p] & 0xff00) | Math.min(255, (g.px[p] & 255) + 30)
          }
        }
      }

      /* Лодка с котом: своё отражение. */
      const bob = Math.round(Math.sin(t * 1.1) * 1.2)
      const bx = boatX - 26
      catTail(g, bx + 24, boatY + bob - 2, t, -1, 11)
      g.draw(catSit, bx + 22, boatY - 15 + bob)
      if (blink(t)) for (const x of [11, 14]) g.dot(bx + 22 + x, boatY - 11 + bob, ink(M.cat, 6))
      // Следующий фонарик у кота в лапах.
      const s = art[3]
      const fl = 0.85 + 0.15 * Math.sin(t * 7)
      g.lamp('a', bx + 48, boatY - 6 + bob, 34, 0.75 * fl)
      g.draw(s, bx + 43, boatY - 12 + bob)
      g.draw(hull, bx, boatY - 4 + bob)
      g.lamp('a', bx + 46, boatY + 4 + bob, 24, 0.4 * fl)
      g.mirror(boatY + 14, t, { x0: bx - 6, x1: bx + 82, depth: 30, dim: 2.4, wave: 1.2, only: [T.boat, T.lan, M.cat, M.white, M.scarf, M.dark, M.wood] })
      for (let i = 0; i < 40; i++) {
        const x = bx + 4 + i * 1.7
        if (Math.sin(t * 2 + i) > -0.3) g.dot(x, boatY + 14, ink(M.snow, 11))
      }
      g.resolve()
    },
  }
}
