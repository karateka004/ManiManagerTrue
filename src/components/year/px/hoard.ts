/**
 * Что осталось от доходов — клад в пещере. Высота кучи — доля, которую удалось
 * сохранить; на вершине спит кот, как дракон на золоте.
 */
import { clamp, ell, fbm, hash, ink, layer, line, noise, out, poly, put, rect, seeded, sprite, stamp, trim, type Build, type Layer, type Ramp, type Stage } from './core'
import { M, common } from './kit'

export interface HoardData {
  /** Осталось от доходов, 0…1. */
  share: number
}

const ROCK: Ramp = ['#06061a', '#0b0a26', '#131034', '#1e1844', '#2d2355', '#403166', '#574477', '#725c88']
const GOLD: Ramp = ['#4a1a1c', '#7a3018', '#ab5316', '#d9801c', '#f6ab2c', '#ffcf52', '#ffe88c', '#fffbd8']
const T = { rock: M.own, gold: M.own + 1, gem: M.own + 2, ruby: M.own + 3, beam: M.own + 4, iron: M.own + 5, jade: M.own + 6, near: M.own + 7 }

export function* hoard(W: number, H: number, d: HoardData, free = 0): Build {
  const tight = H < 430
  const floor = H - (tight ? 26 : 44)
  const base = layer(W, H)
  const ox = Math.round(W * 0.6)
  const oy = Math.max(Math.round(H * (tight ? 0.3 : 0.335)), free + (tight ? 24 : 38))
  // Задняя стена: слоистый камень, к пролому светлее.
  for (let y = 0; y < H; y++) {
    if (y % 30 === 29) yield
    for (let x = 0; x < W; x++) {
      const c = fbm(x * 0.022 + 4, y * 0.03, 4)
      const seam = noise(x * 0.05 + c * 4, y * 0.13)
      const k = 1 - clamp(Math.hypot((x - ox) * 0.9, y - oy) / (H * 0.42))
      let tone = 2.5 + k * 5.5 + (c - 0.5) * 9
      const face = fbm(x * 0.022 + 4.07, y * 0.03 + 0.06, 4) - c
      tone += clamp(face * 46, -2, 2)
      if (seam > 0.71) tone -= 2
      base.d[y * W + x] = ink(T.rock, clamp(Math.round(tone * 1.4) / 1.4, 0, 15))
    }
  }
  yield
  /* Пролом: в нём ночное небо, звёзды и заснеженный край. */
  const hole = (x: number, y: number) => {
    const a = Math.atan2(y - oy, x - ox)
    return Math.hypot((x - ox) / 1.25, y - oy) - (tight ? 20 : 31) * (1 + (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - 0.5) * 0.7)
  }
  for (let y = oy - 60; y < oy + 60; y++) for (let x = ox - 70; x < ox + 70; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    const v = hole(x, y)
    if (v < 0) put(base, x, y, ink(M.sky, clamp(8 + (y - oy) * 0.12, 2, 14)))
    else if (v < 3) put(base, x, y, ink(y > oy ? M.snow : T.rock, y > oy ? 13 : 1))
    else if (v < 8) put(base, x, y, ink(T.rock, 9 - v * 0.4 + (noise(x * 0.4, y * 0.4) - 0.5) * 3))
  }
  for (let i = 0; i < 16; i++) {
    const x = ox - 34 + hash(i, 2) * 68
    const y = oy - 26 + hash(i, 3) * 44
    if (hole(x, y) < -4) put(base, x, y, ink(M.star, 8 + hash(i, 5) * 7))
  }
  yield

  /* Сосульки и натёки сверху, сталагмиты снизу — ближний план. */
  const fore = layer(W, H)
  const r = seeded(15)
  const spike = (x: number, y: number, len: number, w: number, dir: 1 | -1, mat: number) => {
    for (let q = 0; q < len; q++) {
      const k = 1 - q / len
      const ww = w * k ** 0.8 + noise(q * 0.3, x) * 1.6 * k
      for (let i = -Math.round(ww); i <= ww; i++) put(fore, x + i, y + q * dir, ink(mat, clamp(5.5 - (i / (ww + 1)) * 3 + (noise(i * 0.6, q * 0.16 + x) - 0.5) * 3, 0, 15)))
    }
  }
  for (let x = 0; x < W; x++) {
    const e = Math.abs(x / W - 0.5) * 2
    const h = 5 + e ** 3 * (tight ? 26 : 46) + noise(x * 0.07, 2) * 9
    for (let y = 0; y < h; y++) put(fore, x, y, ink(T.near, clamp(4 + (h - y < 2 ? 3 : 0) + (noise(x * 0.16, y * 0.2) - 0.5) * 4, 0, 15)))
  }
  for (let i = 0; i < W / 15; i++) {
    const x = r() * W
    const e = Math.abs(x / W - 0.5) * 2
    spike(Math.round(x), 3, Math.round((10 + r() * 26) * (0.35 + e * e * 1.7)), 2 + r() * 4, 1, T.near)
  }
  for (const s of [0, 1]) for (let y = 0; y < H; y++) {
    // Рядом с заголовком стены расступаются.
    const w = (7 + noise(y * 0.03, s * 9 + 1) * 15 + noise(y * 0.16, s) * 5) * (0.42 + 0.58 * clamp((y - free) / 30)) + clamp((y - H * 0.72) / (H * 0.28)) * 9
    for (let x = 0; x < w; x++) put(fore, s ? W - 1 - x : x, y, ink(T.near, clamp(3.4 + (w - x < 2 ? 3 : 0) + (noise(x * 0.2 + s * 7, y * 0.11) - 0.5) * 4.4, 0, 15)))
  }
  const rockF = trim(fore)
  yield

  /* Куча монет. */
  const share = clamp(d.share)
  const ph = Math.round((tight ? 40 : 54) + (H * (tight ? 0.24 : 0.29)) * Math.min(1, share / 0.6) ** 0.8)
  const heap = layer(W, ph + 96)
  const cx0 = W * 0.47
  const edge = (x: number) => {
    const u = (x - cx0) / (W * 0.52)
    return 20 + ph - ph * Math.exp(-u * u * 3.1) * (1 - Math.abs(u) * 0.12) + (noise(x * 0.09, 4) - 0.5) * 7
  }
  for (let x = 0; x < W; x++) for (let y = Math.round(edge(x)); y < heap.h; y++) {
    const u = (x - cx0) / (W * 0.5)
    put(heap, x, y, ink(T.gold, clamp(6.4 - u * 2.6 - (y - edge(x)) * 0.018, 1, 15)))
  }
  yield
  // Монеты вразнобой: ребром, лицом и наклонно, каждая со своей тенью.
  const coins = [
    sprite(['.HhhL.', 'HhLLhd', 'LhLLhd', '.dddd.'], coinKey(T.gold)),
    sprite(['.HhL..', 'HhhLd.', '.LLdd.'], coinKey(T.gold)),
    sprite(['.Hh.', 'HhLd', 'HhLd', 'hhLd', '.dd.'], coinKey(T.gold)),
    sprite(['HhhLd', '.dddd'], coinKey(T.gold)),
    sprite(['.HHh.', 'HhLhL', 'HL.hd', 'hLhhd', '.Ldd.'], coinKey(T.gold)),
  ]
  const spots: [number, number][] = []
  for (let i = 0; i < W * (ph + 40) * 0.055; i++) spots.push([r() * W, r()])
  spots.sort((a, b) => a[1] - b[1])
  spots.forEach(([x, k], i) => {
    const e = edge(x)
    const y = e - 1 + k * (heap.h - e)
    const s = coins[Math.floor(hash(i, 6) * coins.length)]
    const u = (x - cx0) / (W * 0.5)
    const dt = -u * 2.4 - k * 2 + (hash(i, 9) - 0.5) * 2.6
    for (let q = 0; q < s.h; q++) for (let p = 0; p < s.w; p++) {
      const v = s.d[q * s.w + p]
      if (v) put(heap, x + p - 3, y + q - 1, (v & 0xff00) | clamp((v & 255) + dt * 16, 0, 255))
    }
  })
  yield
  /* Сокровища в куче. */
  const G = { r: ink(T.ruby, 8), R: ink(T.ruby, 13), q: ink(T.ruby, 4), b: ink(T.gem, 8), B: ink(T.gem, 13), c: ink(T.gem, 4), j: ink(T.jade, 8), J: ink(T.jade, 13), g: ink(T.gold, 8), H: ink(T.gold, 14), d: ink(T.gold, 3), w: ink(M.white, 13), i: ink(T.iron, 9), I: ink(T.iron, 13), k: ink(T.iron, 3), n: ink(M.wood, 7), N: ink(M.wood, 10), m: ink(M.wood, 3) }
  const crown = sprite(['.R....B....R.', '.H....H....H.', '.Hg..HHg..Hg.', '.HHg.HHg.HHg.', '.HHgHHHggHHg.', '.HHHHHHgggggd', '.HRHHBHgRggBd', '.HHHHHHgggggd', '..ddddddddd..'], G)
  const goblet = sprite(['HHHHHggggd', 'HwHHHgggdd', '.HHRHHgRd.', '.HHHHgggd.', '..HHHggd..', '...HHgd...', '....Hd....', '....Hd....', '..HHHggd..', '.HHHHgggd.'], G)
  const chest = sprite(
    ['....NNNNNNNNNNNNNNNN....', '..NNNNNiINNNNNNNiINNNn..', '.NNNNNNiINNNNNNNiINNNnn.', '.NnnnnniInnnnnnniInnnnn.', 'IIIIIIIIIIIIIIIIIIIIIIIi', 'mmmmmmmmmmmmmmmmmmmmmmmm', '.HgHHgHHRHgHHHgHBHgHHgd.', 'HHgHHHgHHgHHgHHHgHHgHHgd', 'iiiiiiiIiiiHHiiiiIiiiiik', 'NNNNNNNiINNHgNNNiINNNNnm', 'NnnnnnniInnHdnnniInnnnnm', 'NnnnnnniInnnnnnniInnnnnm', 'NnnnnnniInnnnnnniInnnnnm', 'mnnnnnniInnnnnnniInnnnmm', '.mmmmmmiImmmmmmmiImmmmm.'],
    G,
  )
  const gemR = sprite(['..RRr..', '.RRrrq.', 'RRrrrqq', '.Rrrqq.', '..rqq..', '...q...'], G)
  const gemB = sprite(['..BBb..', '.BBbbc.', 'BBbbbcc', '.Bbbcc.', '..bcc..', '...c...'], G)
  const gemJ = sprite(['.JJj.', 'JJjjj', 'Jjjjj', '.jjj.'], G)
  const set = (s: Layer, u: number, sink: number, flip = false) => {
    const x = Math.round(cx0 + u * W * 0.5 - s.w / 2)
    stamp(heap, s, x, Math.round(edge(x + s.w / 2)) + sink - s.h, flip)
  }
  set(chest, -0.52, 15)
  set(goblet, 0.43, 6)
  set(crown, 0.68, 12)
  for (const [s, u, k] of [[gemR, -0.28, 26], [gemB, 0.2, 34], [gemJ, 0.52, 34], [gemR, 0.33, 58], [gemB, -0.42, 52], [gemJ, -0.1, 62], [gemB, 0.72, 40]] as const) if (k < ph) set(s, u, k)
  // Нитка жемчуга.
  for (let i = 0; i < 13; i++) {
    const x = cx0 + W * 0.1 + i * 3
    const y = edge(x) + 14 + Math.sin(i * 0.5) * 7
    rect(heap, Math.round(x), Math.round(y), 2, 2, ink(M.white, 13))
    put(heap, x + 1, y + 1, ink(M.white, 7))
  }
  const pile = trim(heap)
  yield

  /* Спящий кот, 58 × 26: клубок, хвост закрывает нос. */
  const nap = (breath: number): Layer => {
    const l = layer(62, 34)
    const top = 7 - breath
    ell(l, 31, 21 - breath * 0.5, 26, 12.5 + breath * 0.5, (x, y, dx, dy) => {
      let tone = 9.5 - dy * 4.6 - dx * 0.8 + (hash(x, y) - 0.5) * 1.1
      const s = Math.sin((x - 31) * 0.42 + dy * 1.2)
      if (s > 0.55 && dy < 0.35 && Math.abs(dx) < 0.82) tone -= 3.4
      return ink(M.cat, tone)
    })
    // Голова на лапах, справа.
    ell(l, 47, 20, 10.5, 8.6, (x, y, dx, dy) => ink(M.cat, 11 - dy * 3 - dx * 1.4 + (hash(x, y) - 0.5)))
    for (const [x, s] of [[41, -1], [53, 1]] as const) {
      poly(l, [[x - 4, 16], [x + s * 2, 7], [x + 4, 15]], ink(M.cat, 9))
      put(l, x, 12, ink(M.cat, 5))
      put(l, x, 13, ink(M.cat, 5))
    }
    for (const x of [45, 47, 49]) line(l, x, 12, x, 15, ink(M.cat, 6))
    // Морда: закрытые глаза, нос.
    ell(l, 49, 24, 5.6, 3.8, ink(M.white, 12))
    for (const x of [42, 51]) {
      put(l, x, 20, ink(M.dark, 3))
      put(l, x + 1, 21, ink(M.dark, 3))
      put(l, x + 2, 21, ink(M.dark, 3))
      put(l, x + 3, 20, ink(M.dark, 3))
    }
    put(l, 48, 23, ink(T.ruby, 9))
    put(l, 49, 23, ink(T.ruby, 9))
    // Шарф.
    for (let y = 0; y < 9; y++) for (let x = 0; x < 5; x++) put(l, 35 + x - (y >> 2), 17 + y, ink(M.scarf, 10 - x - (y % 3 === 2 ? 3 : 0)))
    // Хвост вокруг.
    for (let i = 0; i < 40; i++) {
      const k = i / 40
      const x = 8 + k * 36
      const y = 25 + Math.sin(k * Math.PI) * 5
      ell(l, x, y, 3.2, 3, (_x, yy) => ink(k > 0.84 ? M.white : M.cat, (k > 0.84 ? 12 : 10) - (yy - y) * 1.4 - (k < 0.84 && i % 8 < 3 ? 3 : 0)))
    }
    void top
    return trim(l)
  }
  const sleep = [nap(0), nap(0.6), nap(1.3)]
  yield

  const torch = layer(9, 26)
  rect(torch, 3, 10, 3, 14, ink(M.wood, 7))
  rect(torch, 3, 10, 1, 14, ink(M.wood, 11))
  rect(torch, 1, 8, 7, 3, ink(T.iron, 9))
  rect(torch, 2, 11, 5, 1, ink(T.iron, 4))
  rect(torch, 0, 18, 9, 2, ink(T.iron, 6))
  const torches: [number, number][] = [[Math.round(W * 0.11), Math.round(H * (tight ? 0.46 : 0.5))], [Math.round(W * 0.89), Math.round(H * (tight ? 0.5 : 0.545))]]
  const mats = [
    ...common({ sky: ['#0a1440', '#112056', '#1b316c', '#2a4884', '#406499', '#5f86ae'], snow: ['#1b2858', '#30457c', '#5673a4', '#8fadc8', '#d0e2ea', '#ffffff'], flake: ['#5b74a8', '#a9c4e0', '#f4fbff'] }),
    { ramp: ROCK },
    { ramp: GOLD, take: 0.8 },
    { ramp: ['#0c2a5c', '#154c8c', '#2682c4', '#58c0ee', '#b6f0ff', '#ffffff'], take: 0.4 },
    { ramp: ['#4a0c2c', '#861236', '#cc2440', '#ff5a5c', '#ffa898', '#fff0e4'], take: 0.4 },
    { ramp: ['#3b5590'], take: 0 },
    { ramp: ['#15142c', '#2a2946', '#4a4a68', '#75778e', '#a9acb6', '#e0e0dc'] },
    { ramp: ['#08362e', '#0f5c46', '#1d9464', '#4ccc84', '#a4f4ae', '#f0ffe4'], take: 0.4 },
    { ramp: ['#040416', '#07071f', '#0c0b2a', '#141138', '#1f1a48', '#2f2759'], take: 0.8 },
  ]
  const topY = Math.round(edge(cx0))

  return {
    full: 4.4,
    frame(g, t) {
      if (g.mats !== mats) {
        g.paints(mats, { a: '#ff9a3c', b: '#9cc8ff' })
      }
      g.base(base)
      /* Луч из пролома — сеткой, в нём пыль. */
      const y1 = floor
      const by0 = oy + 8
      const px0 = cx0 - 4
      for (let y = by0; y < y1; y++) {
        const k = (y - by0) / (y1 - by0)
        const cx = ox + (px0 - ox) * k
        const w = (tight ? 15 : 22) + k * 34
        for (let x = Math.max(0, Math.round(cx - w)); x < Math.min(W, cx + w); x++) {
          if (g.px[y * W + x] >> 8 === M.sky) continue
          const e = Math.max(0, 1 - Math.abs((x - cx) / w) ** 3)
          const v = g.lb[y * W + x] + 128 * e * (1 - k * 0.3) * (0.86 + 0.14 * Math.sin(t * 0.8 + (x - cx) * 0.12))
          g.lb[y * W + x] = v > 255 ? 255 : v
        }
      }
      for (const [x, y] of torches) {
        const f = 0.8 + 0.12 * Math.sin(t * 9 + x) + 0.08 * Math.sin(t * 23 + x * 2)
        g.lamp('a', x, y, tight ? 60 : 84, 0.72 * f)
      }

      /* Куча растёт: золото сыплется из пролома. */
      const grow = out(0.2, 3.3, t)
      const up = Math.round((1 - grow) * ph * 0.94)
      const heapY = floor - 20 - ph + up
      g.draw(pile, 0, heapY)
      g.lamp('b', cx0, heapY + topY + 4, 40, 0.5)
      for (const [x, y] of torches) g.lamp('a', x, y + 40, tight ? 70 : 96, 0.3)
      if (t < 3.6)
        for (let i = 0; i < 110; i++) {
          const a = (t * 1.25 + hash(i, 1)) % 1
          const born = t - a / 1.25
          if (born > 2.9 || born < 0) continue
          const x = ox + (cx0 + (hash(i, 2) - 0.5) * W * 0.36 - ox) * a + (hash(i, 3) - 0.5) * 16
          const e0 = heapY + edge(clamp(x, 0, W - 1))
          const y = oy + (e0 - oy) * a * a
          const f = Math.floor(t * 14 + i) % 4
          rect2(g, x, y, f === 0 ? 1 : f === 2 ? 3 : 2, 3, ink(M.glow, 13), ink(T.gold, 8))
        }

      /* Кот дышит; монета срывается и катится вниз. */
      const br = Math.sin(t * 1.5)
      const s = sleep[br > 0.45 ? 2 : br > -0.35 ? 1 : 0]
      const cy = heapY + topY - 23
      g.draw(s, Math.round(cx0 - 31), cy)
      if (t > 1.4) for (let i = 0; i < 3; i++) {
        const a = (t * 0.32 + i / 3) % 1
        const x = cx0 + 22 + a * 13 + Math.sin(a * 9) * 2.4
        const y = cy + 6 - a * 34
        const w = a > 0.5 ? 4 : 3
        if (a > 0.06 && a < 0.92) for (let q = 0; q < w; q++) {
          g.dot(x + q, y, ink(M.white, 13))
          g.dot(x + w - 1 - q, y + q, ink(M.white, 13))
          g.dot(x + q, y + w - 1, ink(M.white, 13))
        }
      }
      for (let i = 0; i < 2; i++) {
        const a = ((t + i * 2.6) % 5.2) / 1.9
        if (a > 1 || t < 3.4) continue
        const dir = i ? 1 : -1
        const x = cx0 + dir * (26 + a * W * 0.32)
        const y = heapY + edge(clamp(x, 0, W - 1)) - 2 - Math.abs(Math.sin(a * 16)) * 4 * (1 - a)
        const f = Math.floor(a * 22) % 2
        rect2(g, x, y, f ? 3 : 2, 3, ink(T.gold, 14), ink(T.gold, 6))
      }

      /* Искры на золоте: четыре луча, по очереди. */
      for (let i = 0; i < 26; i++) {
        const c = Math.floor(t * 0.8 + hash(i, 31))
        const a = (t * 0.8 + hash(i, 31)) % 1
        if (a > 0.34) continue
        const x = Math.round(14 + hash(i, c + 7) * (W - 28))
        const y = Math.round(heapY + edge(x) + 3 + hash(i, c + 19) * ph * 0.72)
        const r1 = a < 0.09 || a > 0.25 ? 1 : 2
        g.dot(x, y, ink(M.glow, 15))
        for (let q = 1; q <= r1; q++) for (const [p, w] of [[q, 0], [-q, 0], [0, q], [0, -q]]) g.dot(x + p, y + w, ink(M.glow, 14 - q * 2))
      }
      g.draw(rockF)

      for (const [x, y] of torches) {
        g.draw(torch, x - 4, y - 8)
        // Пламя: языки по кадрам, двенадцать в секунду.
        const fr = Math.floor(t * 12)
        for (let q = 0; q < 15; q++) {
          const w = [3, 3.4, 3.6, 3.4, 3, 2.6, 2.4, 2, 1.7, 1.4, 1.1, 0.9, 0.7, 0.5, 0.4][q] * (0.8 + hash(fr, q + x) * 0.45)
          const cxx = x + Math.sin(fr * 0.9 + q * 0.6) * q * 0.14
          for (let i = -Math.ceil(w); i <= w; i++) if (Math.abs(i) <= w) g.dot(cxx + i, y - 1 - q, ink(M.glow, 15 - Math.abs(i) * 2.4 - q * 0.62))
        }
        for (let i = 0; i < 5; i++) {
          const a = (t * 0.7 + hash(i, x)) % 1
          g.dot(x + Math.sin(a * 8 + i) * 5, y - 14 - a * 34, ink(M.glow, 11 - a * 9))
        }
        g.lamp('a', x, y - 4, 20, 0.6)
      }
      for (let i = 0; i < 34; i++) {
        const k = (hash(i, 41) + t * 0.018 * (1 + hash(i, 42))) % 1
        const y = by0 + k * (floor - by0 - 20)
        const cx = ox + (px0 - ox) * k
        const x = cx + (hash(i, 43) - 0.5) * (30 + k * 60) + Math.sin(t * 0.5 + i) * 3
        if (Math.sin(t * 1.3 + i * 2) > -0.2 && y < heapY + topY + 10) g.dot(x, y, ink(M.flake, 7 + hash(i, 44) * 6))
      }
      g.resolve()
    },
  }
}
const coinKey = (m: number) => ({ H: ink(m, 14), h: ink(m, 11), L: ink(m, 8), d: ink(m, 3) })
function rect2(g: Stage, x: number, y: number, w: number, h: number, a: number, b: number) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.dot(x + i, y + j, i === w - 1 || j === h - 1 ? b : a)
}
