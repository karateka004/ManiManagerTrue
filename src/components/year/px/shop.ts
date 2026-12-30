/**
 * Лавка привычки: дождливый вечер, витрина, на полках — ровно столько предметов,
 * сколько раз это было за год. Кот смотрит снаружи. Асфальт мокрый — всё видно дважды.
 */
import { clamp, ell, grad, hash, ink, layer, line, noise, put, rect, seeded, smooth, trim, type Build, type Ramp } from './core'
import { M, bigCat, bigTail, common, lampPost, skyline, smoke } from './kit'
import { Q, THING_RAMPS, thing, type Thing } from './things'

export interface ShopData {
  thing: Thing
  count: number
}

const SKY: Ramp = ['#050a1c', '#081026', '#0b1832', '#0f213f', '#142b4b', '#1b3657', '#254362', '#31516c']
const WET: Ramp = ['#060a18', '#0a1122', '#0f1a2e', '#16253c', '#20344c', '#2f4a62', '#4a6a80', '#7c9cab']
const T = { brick: M.own, wall: M.own + 1, frame: M.own + 2, awn: M.own + 3, road: M.own + 4, neon: M.own + 5, far: M.own + 6, warm: M.own + 7, glass: M.own + 8, tile: M.own + 9 }

/** free — сколько точек сверху занято текстом: дом встаёт под ним. */
export function* shop(W: number, H: number, d: ShopData, free = 0): Build {
  const tight = H < 430
  const gy = H - (tight ? 70 : Math.min(112, Math.round(H * 0.2)))
  const sw = Math.min(W - 26, 262)
  const sx = Math.round((W - sw) / 2)
  // Витрина уступает высоту вывеске: она стоит между маркизой и крышей.
  const winH = Math.max(76, Math.min(tight ? 116 : 172, Math.round(H * 0.3), gy - 96 - free))
  const winY = gy - winH - 13
  const awnY = winY - 17
  const upper = awnY - 118 >= free + 6 && !tight
  const roof = Math.max(20, awnY - (upper ? 118 : 62))

  const base = layer(W, H)
  for (let y = 0; y < H; y++) {
    if (y % 30 === 29) yield
    for (let x = 0; x < W; x++) {
      const c = noise(x * 0.02, y * 0.05) * 0.6 + noise(x * 0.06, y * 0.12 + 9) * 0.4
      base.d[y * W + x] = ink(M.sky, clamp((y / gy) * 11 + (c - 0.5) * 7, 0, 15))
    }
  }
  skyline(base, { y: gy, min: gy - roof - 30, max: gy - roof + 40, width: [16, 30], mat: T.far, tone: 7, win: T.warm, lit: 0.12, seed: 31, big: true })
  yield

  /* Дом: кирпич рядами, сверху тонет в темноте. */
  const b = layer(W, H)
  for (let y = roof; y < gy; y++)
    for (let x = 0; x < W; x++) {
      const row = Math.floor(y / 4)
      const bx = Math.floor((x + (row % 2) * 4) / 8)
      const seam = y % 4 === 3 || (x + (row % 2) * 4) % 8 === 7
      const depth = clamp((y - roof) / 80)
      put(b, x, y, ink(T.brick, (seam ? 2.5 : 5 + hash(bx, row) * 2.6) * (0.45 + depth * 0.55) + (y % 4 === 0 && !seam ? 0.8 : 0)))
    }
  rect(b, 0, roof - 4, W, 5, ink(T.brick, 5))
  rect(b, 0, roof - 4, W, 1, ink(T.brick, 9))
  for (let x = 3; x < W; x += 9) rect(b, x, roof + 1, 4, 3, ink(T.brick, 4))
  // Окна второго этажа.
  const upY = roof + (tight ? 10 : 22)
  const uw = 20
  const n2 = Math.floor((W - 50) / 44)
  if (upper) for (let i = 0; i < n2; i++) {
    const x = Math.round(W / 2 + (i - (n2 - 1) / 2) * ((W - 60) / Math.max(1, n2 - 1)) - uw / 2)
    const on = i === 1
    rect(b, x - 2, upY - 2, uw + 4, 34, ink(T.brick, 3))
    rect(b, x - 3, upY - 4, uw + 6, 3, ink(T.brick, 8))
    if (on) {
      grad(b, x, upY, uw, 30, T.warm, 9, 6)
      rect(b, x, upY, 4, 30, ink(Q.red, 6))
      rect(b, x + 1, upY, 1, 30, ink(Q.red, 9))
      rect(b, x + uw - 4, upY, 4, 30, ink(Q.red, 5))
      rect(b, x + 9, upY + 18, 6, 12, ink(M.dark, 5))
      ell(b, x + 12, upY + 16, 3, 3.4, ink(M.dark, 5))
    } else for (let yy = 0; yy < 30; yy++) for (let xx = 0; xx < uw; xx++) put(b, x + xx, upY + yy, ink(T.glass, 3 + ((xx + yy) % 17 < 4 ? 4 : 0) + (yy < 6 ? 1 : 0)))
    rect(b, x + uw / 2 - 1, upY, 1, 30, ink(T.frame, 5))
    rect(b, x, upY + 12, uw, 1, ink(T.frame, 5))
    rect(b, x - 3, upY + 31, uw + 6, 2, ink(T.brick, 9))
    if (i % 2) for (let k = 0; k < 18; k++) put(b, x + 1 + k, upY + 30 - Math.round(noise(k * 0.6, i) * 4), ink(Q.grn, 4 + (k % 3) * 3))
  }
  yield

  /* Витрина. */
  const doorW = sw > 200 ? 38 : 30
  const vx = sx + 5
  const vw = sw - doorW - 16
  rect(b, sx, winY - 6, sw, gy - winY + 6, ink(T.frame, 6))
  rect(b, sx, winY - 6, 2, gy - winY + 6, ink(T.frame, 10))
  rect(b, sx, gy - 12, sw, 12, ink(T.frame, 4))
  for (let x = sx + 5; x < sx + vw + 4; x += 22) {
    rect(b, x, gy - 10, 18, 7, ink(T.frame, 3))
    rect(b, x, gy - 10, 18, 1, ink(T.frame, 8))
  }
  // Глубина: задняя стена, свет сверху.
  for (let y = 0; y < winH; y++)
    for (let x = 0; x < vw; x++) {
      const k = Math.abs(x / vw - 0.5) * 2
      put(b, vx + x, winY + y, ink(T.wall, 11.5 - (y / winH) * 5 - k * k * 2.6 + (x % 12 === 0 ? -1 : 0)))
    }
  rect(b, vx, winY, vw, 1, ink(T.frame, 2))

  /* Полки: клетка — по числу предметов, чтобы год встал на полки целиком. */
  const n = Math.max(1, d.count)
  const shelfH = winH - 34
  let cell = [22, 26]
  for (const c of [[22, 26], [18, 22], [15, 19], [13, 16], [12, 14], [11, 13], [10, 12], [9, 12], [8, 12]]) {
    cell = c
    if (Math.floor((vw - 6) / c[0]) * Math.floor((shelfH - 2) / c[1]) >= n) break
  }
  const most = Math.floor((shelfH - 2) / cell[1])
  // Предметов мало — ставим просторно, в две-три полки, а не в один ряд.
  const rows = Math.min(Math.max(Math.ceil(n / Math.floor((vw - 6) / cell[0])), Math.min(3, Math.round(n / 4)), 1), most)
  const cols = Math.min(Math.floor((vw - 6) / cell[0]), Math.ceil(n / rows))
  const shown = Math.min(n, cols * rows)
  const s = thing(d.thing)
  const rowH = Math.min(26, Math.max(cell[1], Math.floor(shelfH / Math.max(rows, tight ? 3 : 4))))
  const shelfY = (r: number) => winY + shelfH - 2 - (rows - 1 - r) * rowH
  const spots: [number, number][] = []
  for (let r = 0; r < rows; r++) {
    const y = shelfY(r)
    const inRow = Math.min(cols, shown - r * cols)
    rect(b, vx + 2, y, vw - 4, 2, ink(M.wood, 11))
    rect(b, vx + 2, y + 2, vw - 4, 1, ink(M.wood, 5))
    for (let x = vx + 2; x < vx + vw - 2; x++) if (hash(x, r) < 0.5) put(b, x, y + 3, ink(T.wall, 5))
    for (const x of [vx + 6, vx + vw - 8]) rect(b, x, y + 3, 2, 4, ink(M.wood, 4))
    const step = (vw - 6) / Math.max(inRow, cols)
    for (let i = 0; i < inRow; i++) spots.push([Math.round(vx + 3 + (cols - inRow) * step * 0.5 + (i + 0.5) * step - s.w / 2), y - s.h])
  }
  yield

  /* Прилавок внутри: касса, кофемашина, банки. */
  const cy = winY + winH - 22
  rect(b, vx, cy + 5, vw, 17, ink(M.wood, 5))
  for (let x = vx; x < vx + vw; x += 7) rect(b, x, cy + 5, 1, 17, ink(M.wood, 3))
  rect(b, vx, cy + 3, vw, 2, ink(M.wood, 12))
  rect(b, vx, cy + 5, vw, 1, ink(M.wood, 2))
  const mx = vx + vw - 40
  rect(b, mx, cy - 13, 26, 16, ink(T.tile, 9))
  rect(b, mx, cy - 13, 26, 3, ink(T.tile, 13))
  rect(b, mx + 3, cy - 7, 20, 8, ink(T.tile, 3))
  rect(b, mx + 5, cy - 7, 3, 3, ink(T.tile, 11))
  rect(b, mx + 16, cy - 7, 3, 3, ink(T.tile, 11))
  put(b, mx + 22, cy - 11, ink(Q.red, 12))
  put(b, mx + 20, cy - 11, ink(Q.grn, 12))
  rect(b, vx + 12, cy - 8, 17, 11, ink(Q.brn, 6))
  rect(b, vx + 14, cy - 13, 11, 6, ink(Q.brn, 9))
  rect(b, vx + 15, cy - 12, 9, 3, ink(Q.grn, 13))
  for (let i = 0; i < 4; i++) {
    const x = vx + 40 + i * 12
    if (x > mx - 12) break
    rect(b, x, cy - 7, 8, 10, ink([Q.red, Q.yel, Q.blu, Q.grn][i], 8))
    rect(b, x, cy - 7, 2, 10, ink([Q.red, Q.yel, Q.blu, Q.grn][i], 13))
    rect(b, x, cy - 9, 8, 2, ink(M.wood, 11))
  }

  /* Дверь. */
  const dx = sx + sw - doorW - 5
  rect(b, dx - 2, winY - 2, doorW + 4, gy - winY + 2, ink(T.frame, 3))
  rect(b, dx, winY, doorW, gy - winY - 2, ink(T.frame, 8))
  rect(b, dx, winY, 1, gy - winY - 2, ink(T.frame, 12))
  grad(b, dx + 5, winY + 6, doorW - 10, winH - 52, T.wall, 11, 7)
  rect(b, dx + 5, winY + winH - 38, doorW - 10, 30, ink(T.frame, 5))
  rect(b, dx + 5, winY + winH - 38, doorW - 10, 1, ink(T.frame, 11))
  rect(b, dx + 3, winY + winH - 46, 2, 9, ink(Q.yel, 11))
  rect(b, dx + 9, winY + 16, doorW - 18, 9, ink(M.white, 12))
  rect(b, dx + 11, winY + 19, doorW - 22, 1, ink(Q.red, 7))
  rect(b, dx + 11, winY + 21, doorW - 26, 1, ink(Q.red, 7))
  line(b, dx + 9, winY + 16, dx + doorW / 2, winY + 8, ink(M.dark, 6))
  line(b, dx + doorW - 10, winY + 16, dx + doorW / 2, winY + 8, ink(M.dark, 6))
  yield

  /* Маркиза: полосы сходятся к стене, по краю — фестоны. */
  const awn = layer(W, H)
  for (let y = 0; y < 22; y++) {
    const ex = Math.round(y * 0.42)
    for (let x = sx - 2 - ex; x < sx + sw + 2 + ex; x++) {
      const k = (x - (sx - 2 - ex)) / (sw + 4 + ex * 2)
      const st = Math.floor(k * 17)
      if (y > 17) {
        const f = (k * 17) % 1
        if (Math.abs(f - 0.5) > [0.5, 0.45, 0.34, 0.2][y - 18]) continue
      }
      put(awn, x, awnY - 6 + y, ink(st % 2 ? M.white : T.awn, 11 - y * 0.32 - (y > 17 ? 3 : 0) + (y === 0 ? 2 : 0)))
    }
  }

  /* Тротуар и мокрая дорога: дальше её красит отражение. */
  const curb = gy + (tight ? 16 : 24)
  for (let y = gy; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dd = y - gy
      if (y < curb) put(base, x, y, ink(T.road, 7 - dd * 0.12 + (noise(x * 0.2, y * 0.7) - 0.5) * 2 - ((x + dd * 2) % 26 === 0 || dd === 9 ? 2 : 0)))
      else if (y < curb + 4) put(base, x, y, ink(T.road, y === curb ? 11 : 4))
      else put(base, x, y, ink(T.road, 3))
    }

  const fore = layer(W, H)
  const lampX = W - 13
  const lamp = lampPost(fore, lampX, curb + 1, curb + 1 - (awnY - 24), -12)
  // Ящики с цветами и урна у входа.
  for (const x of [sx + 1, dx - 17]) {
    rect(fore, x, gy + 2, 14, 7, ink(M.wood, 7))
    rect(fore, x, gy + 2, 14, 1, ink(M.wood, 11))
    for (let i = 0; i < 26; i++) {
      const px = x + Math.floor(hash(i, x) * 14)
      const py = gy + 1 - Math.floor(hash(i, x + 5) * 7)
      put(fore, px, py, ink(i % 5 === 0 ? Q.red : Q.grn, i % 5 === 0 ? 11 : 4 + hash(i, 3) * 6))
    }
  }
  yield

  const cat = trim(bigCat())
  const house = trim(b)
  const top = trim(awn)
  const front = trim(fore)
  const catX = Math.round(vx + vw * 0.34 - 22)
  const catY = gy + (tight ? 8 : 16) - 50
  const mats = [
    ...common({ sky: SKY, snow: WET, flake: ['#3f5f86', '#7fa6c4', '#d8f0ff'] }),
    { ramp: ['#0a0a1e', '#141129', '#211834', '#33203e', '#4a2c48', '#663c52', '#87515c', '#a86c68'] },
    { ramp: ['#54211f', '#85352a', '#b85433', '#e07b3e', '#f7a24c', '#ffc566', '#ffe19a'], glow: true },
    { ramp: ['#04121a', '#082029', '#0e323a', '#17494c', '#26675f', '#418a77', '#74b597'] },
    { ramp: ['#08241f', '#0f3b30', '#175743', '#22785a', '#36a076', '#67cb9a'] },
    { ramp: WET, take: 1.1 },
    { ramp: ['#0d3a4a', '#15788c', '#2fd3e6', '#a4fff6', '#f4ffff'], glow: true },
    { ramp: ['#070d20', '#0b1429', '#101d35', '#172943', '#213651', '#2f4660'], take: 0.6 },
    { ramp: ['#7a3420', '#b8562a', '#e88436', '#ffb24a', '#ffd574', '#fff0b4'], glow: true },
    { ramp: ['#0a1228', '#14203c', '#223453', '#38506f', '#5c7a94'] },
    { ramp: ['#3c3a4c', '#676677', '#97969f', '#c5c2c0', '#efe6d8'], take: 0.4 },
  ]
  for (const [i, ramp] of THING_RAMPS) mats[i] = { ramp }
  for (let i = 0; i < mats.length; i++) mats[i] ??= { ramp: ['#000000'] }
  // Вывеска: тот же предмет, вчетверо крупнее — трубкой по контуру.
  const Z = tight ? 3 : 4
  const sign = layer(s.w * Z + 2, s.h * Z + 2)
  for (let pass = 0; pass < 2; pass++) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const on = (a: number, c: number) => a >= 0 && c >= 0 && a < s.w && c < s.h && s.d[c * s.w + a] !== 0
    if (!on(x, y)) continue
    const X = x * Z + 1
    const Y = y * Z + 1
    // Внутри трубок — тусклое стекло, на границе красок рисунка — вторая линия.
    const col = (a: number, c: number) => (on(a, c) ? s.d[c * s.w + a] >> 8 : 0)
    if (!pass) {
      for (let q = 0; q < Z; q++) for (let p = 0; p < Z; p++) if ((X + p + Y + q) & 1) put(sign, X + p, Y + q, ink(T.neon, 1))
      continue
    }
    if (on(x + 1, y) && col(x + 1, y) !== col(x, y)) rect(sign, X + Z, Y, 1, Z + 1, ink(T.neon, 7))
    if (on(x, y + 1) && col(x, y + 1) !== col(x, y)) rect(sign, X, Y + Z, Z + 1, 1, ink(T.neon, 7))
    if (!on(x - 1, y)) rect(sign, X, Y, 1, Z + 1, ink(T.neon, 12))
    if (!on(x + 1, y)) rect(sign, X + Z, Y, 1, Z + 1, ink(T.neon, 12))
    if (!on(x, y - 1)) rect(sign, X, Y, Z + 1, 1, ink(T.neon, 12))
    if (!on(x, y + 1)) rect(sign, X, Y + Z, Z + 1, 1, ink(T.neon, 12))
  }
  const sgn = trim(sign)
  const signX = Math.round(W / 2 - (s.w * Z) / 2)
  const signY = awnY - 12 - s.h * Z
  const pend = [0.2, 0.5, 0.8].map((k) => Math.round(vx + vw * k))
  const shelfGlow = [0.25, 0.5, 0.75].map((k) => Math.round(vx + vw * k))
  const r = seeded(4)
  const leaves = Array.from({ length: 9 }, () => [r(), r(), r()])

  return {
    full: 4.2,
    frame(g, t) {
      if (g.mats !== mats) {
        g.paints(mats, { a: '#ffb052', b: '#2fe0ea' })
      }
      g.base(base)
      g.draw(house)
      // Предметы встают на полки один за другим.
      const k = smooth(0.4, 3.6, t) * shown
      for (let i = 0; i < shown && i < k; i++) {
        const [x, y] = spots[i]
        const a = (k - i) / Math.max(1, shown / 26)
        g.draw(s, x, y - (a < 1 ? Math.round((1 - a) * 5) : a < 2 ? Math.round(Math.sin((a - 1) * Math.PI) * 1.2) : 0))
        if (a < 1.2) g.lamp('a', x + 5, y + 5, 9, 0.7)
      }
      // Пар над машиной.
      smoke(g, mx + 6, cy - 14, t * 1.7, T.tile, 12, 2, 6, 15)
      for (const x of pend) {
        const sway = Math.round(Math.sin(t * 0.9 + x) * 0.6)
        for (let y = 0; y < 7; y++) g.dot(x, winY + y, ink(M.dark, 5))
        for (let q = 0; q < 4; q++) for (let i = -1 - q; i <= 1 + q; i++) g.dot(x + i + sway, winY + 7 + q, ink(T.awn, 8 - i))
        for (let i = -2; i <= 2; i++) g.dot(x + i + sway, winY + 11, ink(M.glow, 15))
        g.lamp('a', x + sway, winY + 12, 34, 0.55)
      }
      // Блик на стекле.
      for (const [o, w] of [[0.12, 7], [0.2, 3], [0.7, 10]]) for (let y = 0; y < winH; y++) for (let i = 0; i < w; i++) {
        const x = Math.round(vx + vw * o + (winH - y) * 0.34) + i
        if (x < vx + vw && ((x + y) & 1) === 0) {
          const p = (winY + y) * W + x
          const v = g.px[p]
          g.px[p] = (v & 0xff00) | Math.min(255, (v & 255) + 26)
        }
      }
      g.draw(top)

      const on = t < 0.9 ? hash(Math.floor(t * 16), 3) > 0.5 : hash(Math.floor(t * 8), 5) > 0.03
      if (on) {
        g.draw(sgn, signX, signY)
        g.lamp('b', W / 2, signY + (s.h * Z) / 2, 58, 0.72)
        g.lamp('b', W / 2, signY + (s.h * Z) / 2, 24, 0.5)
      }
      // Свет витрины ложится на тротуар и маркизу снизу.
      for (const x of shelfGlow) g.lamp('a', x, gy + 6, 52, 0.62, 0.34)
      g.lamp('a', dx + doorW / 2, gy + 5, 30, 0.5, 0.4)
      for (const x of shelfGlow) g.lamp('a', x, awnY + 16, 30, 0.35, 0.4)

      /* Кот: светлый край — от витрины. */
      bigTail(g, catX + 31, catY + 49, t, 1)
      g.draw(cat, catX, catY)
      g.lamp('a', catX + 21, catY - 6, 26, 0.34)
      g.lamp('b', catX + 21, catY - 14, 30, 0.2)

      g.mirror(curb + 4, t, { dim: 3, wave: 1.7, depth: H - curb - 4 })
      // Лужи тише, асфальт рябит от капель.
      for (let i = 0; i < 26; i++) {
        const a = (t * 1.5 + hash(i, 1)) % 1
        const c = Math.floor(t * 1.5 + hash(i, 1))
        const x = hash(i, c) * W
        const y = gy + 5 + hash(i + 50, c) * (H - gy - 8)
        const q = Math.round(a * 4)
        if (a < 0.8) {
          g.dot(x - q, y, ink(M.flake, 12 - a * 9))
          g.dot(x + q, y, ink(M.flake, 12 - a * 9))
          if (a < 0.25) g.dot(x, y - 2, ink(M.flake, 14))
        }
      }
      g.draw(front)
      g.lamp('a', lamp[0], lamp[1], 34, 0.8)
      g.lamp('a', lampX - 8, curb + 6, 40, 0.5, 0.28)

      // Дождь косой, ближний — длиннее.
      for (let i = 0; i < W * 0.5; i++) {
        const z = hash(i, 8)
        const v = 240 + z * 190
        const y = ((hash(i, 2) * (H + 30) + t * v) % (H + 30)) - 15
        const x = ((((hash(i, 5) * (W + 60) - y * 0.16 - t * 9) % (W + 60)) + W + 60) % (W + 60)) - 30
        const len = 2 + Math.round(z * 4)
        for (let q = 0; q < len; q++) g.dot(x - q * 0.16, y + q, ink(M.flake, 3 + z * 6))
      }
      for (const [a, c, e] of leaves) {
        const y = ((a * H + t * (17 + c * 15)) % (H + 20)) - 10
        const x = (((c * W + Math.sin(t * 1.3 + e * 9) * 16 - t * 9) % (W + 20)) + W + 20) % (W + 20) - 10
        const f = Math.floor(t * 5 + e * 4) % 2
        g.dot(x, y, ink(Q.yel, 8))
        g.dot(x + 1, y + (f ? 1 : 0), ink(Q.red, 9))
        g.dot(x + 2, y, ink(Q.yel, 5))
      }
      g.resolve()
    },
  }
}
