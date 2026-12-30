/**
 * Общие вещи сцен: кот, деревья, снег, дома вдали, цифры вывески. Каждая сцена
 * кладёт в палитру общие материалы (M.*) под одними номерами — рисунки едины,
 * а краски у каждой свои.
 */
import { clamp, ell, grad, hash, ink, layer, line, noise, poly, put, rect, seeded, sprite, type Layer, type Mat, type Ramp, type Stage } from './core'

/** Номера общих материалов. Свои у сцены — с M.own. */
export const M = {
  sky: 1,
  star: 2,
  snow: 3,
  cat: 4,
  white: 5,
  scarf: 6,
  dark: 7,
  flake: 8,
  glow: 9,
  wood: 10,
  pine: 11,
  own: 12,
} as const

export const CAT: Ramp = ['#3a1a2e', '#6b2a2c', '#a5452a', '#d96c2c', '#f49a3f', '#ffc46b', '#ffe3a3']
export const WHITE: Ramp = ['#4a4468', '#7c7699', '#b1aac4', '#ded5de', '#fff3e6', '#fffdf6']
export const SCARF: Ramp = ['#0d3b3f', '#12605a', '#1d8f74', '#34c08f', '#7de8b4']
export const DARK: Ramp = ['#07060f', '#0d0b1c', '#17132c', '#241d40', '#352b58', '#4c4075']

export const common = (o: { sky: Ramp; snow: Ramp; flake?: Ramp; glow?: Ramp; wood?: Ramp; pine?: Ramp; cat?: Ramp }): Mat[] => [
  { ramp: ['#000000'] },
  { ramp: o.sky, take: 0.55 },
  { ramp: ['#8f8ac8', '#c9c4f2', '#ffffff'], glow: true },
  { ramp: o.snow },
  { ramp: o.cat ?? CAT },
  { ramp: WHITE },
  { ramp: SCARF },
  { ramp: DARK, take: 0.7 },
  { ramp: o.flake ?? ['#8d86c9', '#cfcaf0', '#ffffff'], take: 1 },
  { ramp: o.glow ?? ['#a8431c', '#e07a22', '#ffab36', '#ffd061', '#ffeaa0', '#fffbe0'], glow: true },
  { ramp: o.wood ?? ['#170d1c', '#2b1826', '#472833', '#6b3f3d', '#94604a', '#c08a5e'] },
  { ramp: o.pine ?? ['#071320', '#0b2230', '#11363f', '#1b4f50', '#2f6e62', '#56977b'] },
]

/* ---------- Кот ---------- */

const C = {
  d: ink(M.cat, 3),
  D: ink(M.cat, 1),
  o: ink(M.cat, 8),
  O: ink(M.cat, 11),
  y: ink(M.cat, 14),
  w: ink(M.white, 13),
  W: ink(M.white, 9),
  k: ink(M.dark, 1),
  p: ink(M.cat, 5),
  s: ink(M.scarf, 9),
  S: ink(M.scarf, 5),
  t: ink(M.scarf, 13),
}

/** Сидит боком, смотрит вправо. Хвост — отдельно: он ходит. */
export const catSit = sprite(
  [
    '.........O....O...',
    '.........oO..oO...',
    '.........dpOoOpO..',
    '........doOOOOOO..',
    '........doOkOOkO..',
    '........doOOwwkw..',
    '.........doOwwww..',
    '........SssssssW..',
    '.......dSSsssstt..',
    '......doOoSsswW...',
    '.....doOOOosswW...',
    '.....doOoOOowwW...',
    '....ddoOOoOowwW...',
    '....ddoOOOoOwwW...',
    '....dddoOoOOwW....',
    '....ddddoOOOwWo...',
    '....dddddoOOwwWO..',
    '.....ddddddoowwwO.',
  ],
  C,
)
/** Сидит спиной: смотрит туда же, куда человек. */
export const catBack = sprite(
  [
    '..O........O..',
    '..oO......Oo..',
    '..ooOOOOOOoo..',
    '.dooOoOOoOood.',
    '.dooOoOOoOood.',
    '.ddoooooooodd.',
    '..ddoooooodd..',
    '..SssssssssS..',
    '..SSssttssSS..',
    '.ddoOoSSoOodd.',
    '.doOooSsooOod.',
    'ddoOoOoooOoodd',
    'ddooOoOoOooodd',
    'ddoOooOooOoodd',
    'ddooOoOoOooodd',
    'dddoooOooooddd',
    'dddooooooooddd',
    '.dddddooodddd.',
  ],
  C,
)
/** Голова в окне кабины или гондолы. */
export const catHead = sprite(
  [
    '.O......O.',
    '.oO....Oo.',
    '.opOOOOpo.',
    'doOOOOOOOo',
    'doOkOOkOOo',
    'doOOwkwOOo',
    '.doOwwwOo.',
    'SsssssssS.',
    '.Ssttsss..',
  ],
  C,
)

/** Хвост: дуга из точек, качается от времени. x, y — основание; dir — в какую сторону. */
export function catTail(g: Stage, x: number, y: number, t: number, dir = -1, len = 11) {
  let a = Math.PI * 0.5 + 0.9
  const sw = Math.sin(t * 1.7) * 0.5 + Math.sin(t * 0.6) * 0.35
  let px = x
  let py = y
  for (let i = 0; i < len; i++) {
    const k = i / len
    a = 0.2 + k * (1.5 + sw * 0.9)
    px += Math.cos(a) * dir
    py -= Math.sin(a)
    const tip = i > len - 3
    g.dot(px, py, ink(tip ? M.white : M.cat, tip ? 12 : 8 - (i & 1)))
    g.dot(px, py + 1, ink(tip ? M.white : M.cat, tip ? 7 : 3))
  }
}

/** Моргание: раз в несколько секунд глаза закрыты. */
export const blink = (t: number, phase = 0) => (t + phase) % 3.7 < 0.13

/* ---------- Снег ---------- */

/** Снегопад: место хлопья — функция времени, поэтому любой кадр повторим. */
export function snowfall(g: Stage, t: number, n: number, opt: { wind?: number; speed?: number; big?: number; seed?: number; tone?: number; y1?: number } = {}) {
  const { wind = -6, speed = 1, big = 0.1, seed = 0, tone = 15, y1 = g.h } = opt
  for (let i = 0; i < n; i++) {
    const a = hash(i, 11 + seed)
    const b = hash(i, 23 + seed)
    const z = hash(i, 37 + seed)
    const near = z > 1 - big
    const v = (near ? 46 : 14 + z * 20) * speed
    let x = a * (g.w + 20) + t * wind * (near ? 1.9 : 0.6 + z * 0.7) + Math.sin(t * (0.6 + b) + i) * (near ? 5 : 2.5)
    x = ((x % (g.w + 20)) + g.w + 20) % (g.w + 20) - 10
    const y = ((b * y1 + t * v) % (y1 + 8)) - 4
    const c = ink(M.flake, near ? tone : tone - 5 + z * 4)
    if (near) {
      g.dot(x, y, c)
      g.dot(x + 1, y, c)
      g.dot(x, y + 1, c)
      g.dot(x + 1, y + 1, ink(M.flake, tone - 5))
    } else g.dot(x, y, c)
  }
}

export function stars(l: Layer, n: number, y1: number, seed = 5) {
  const r = seeded(seed)
  for (let i = 0; i < n; i++) put(l, r() * l.w, r() ** 1.5 * y1, ink(M.star, r() < 0.2 ? 13 : r() * 10))
}
/** Мерцание: горстка звёзд вспыхивает по очереди. */
export function twinkle(g: Stage, t: number, n: number, y1: number, seed = 9, dy = 0) {
  for (let i = 0; i < n; i++) {
    const k = Math.sin(t * (0.8 + hash(i, seed) * 1.6) + i * 2.4)
    if (k < 0.55) continue
    const x = (hash(i, seed + 1) * g.w) | 0
    const y = ((hash(i, seed + 2) ** 1.4 * y1) | 0) + dy
    if (y < 0 || y >= g.h || g.px[y * g.w + x] >> 8 !== M.sky) continue
    g.dot(x, y, ink(M.star, 15))
    if (k > 0.93 && i % 3 === 0)
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, ink(M.star, 5))
  }
}

/* ---------- Деревья ---------- */

/** Голое дерево со снегом на ветках; tips — концы веток (сюда вешаем гирлянду). */
export function bareTree(l: Layer, x: number, y: number, size: number, seed: number, mat: number = M.wood): [number, number][] {
  const r = seeded(seed)
  const tips: [number, number][] = []
  const go = (x: number, y: number, a: number, len: number, w: number) => {
    const x1 = x + Math.cos(a) * len
    const y1 = y - Math.sin(a) * len
    for (let k = 0; k < w; k++) line(l, x + k, y, x1 + (k * 0.6) | 0, y1, ink(mat, k === 0 && w > 1 ? 8 : 4 + (k === w - 1 ? -2 : 1)))
    if (len < 3.2) {
      tips.push([x1 | 0, y1 | 0])
      return
    }
    const n = len > 8 ? 3 : 2
    for (let i = 0; i < n; i++) go(x1, y1, a + (r() - 0.5) * 1.5 + (i - (n - 1) / 2) * 0.55, len * (0.62 + r() * 0.2), Math.max(1, w - 1))
  }
  go(x, y, Math.PI / 2 + (r() - 0.5) * 0.16, size * 0.3, Math.max(2, Math.round(size / 14)))
  return tips
}

/** Ель: лапы ярусами, на каждой — снег сверху и тень снизу. */
export function pine(l: Layer, x: number, y: number, h: number, seed: number, mat: number = M.pine, snow: number = M.snow, load = 0.6) {
  const r = seeded(seed)
  const half = h * (0.24 + r() * 0.05)
  rect(l, x - 1, y - 3, 2, 4, ink(M.wood, 3))
  const tiers = Math.max(4, Math.round(h / 6.5))
  const step = (h - 3) / tiers
  for (let i = tiers - 1; i >= 0; i--) {
    const y1 = y - 2 - (tiers - 1 - i) * step
    const w = Math.max(1.6, half * ((i + 1) / tiers) ** 0.86)
    const top = y1 - step * 1.75
    for (let yy = Math.floor(top); yy <= y1; yy++) {
      const k = clampk((yy - top) / (y1 - top))
      const wl = w * k + noise(yy * 0.9, seed) * 1.6 * k
      const wr = w * k + noise(yy * 0.9, seed + 40) * 1.6 * k
      for (let xx = Math.round(x - wl); xx <= Math.round(x + wr); xx++) {
        const side = (xx - x) / (w + 0.01)
        const low = k > 0.78
        let tone = 7 - side * 3.4 - (low ? 3 : 0) + (noise(xx * 0.7, yy * 0.8 + seed) - 0.5) * 3
        if (low && (xx + yy) % 3 === 0) tone -= 2
        put(l, xx, yy, ink(mat, tone))
      }
      // Снег лежит на верхней кромке лапы, гуще со стороны света.
      if (k > 0.3) {
        const n = 1 + Math.round(load * 3 * k * (0.5 + r()))
        for (let q = 0; q < n; q++) {
          put(l, Math.round(x - wl) + q, yy - (q > 0 ? 1 : 0), ink(snow, 12 - q))
          if (r() < load) put(l, Math.round(x + wr) - q, yy - (q > 0 ? 1 : 0), ink(snow, 6))
        }
      }
    }
  }
  put(l, x, Math.floor(y - h), ink(snow, 13))
  put(l, x, Math.floor(y - h) + 1, ink(snow, 11))
}
const clampk = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

/* ---------- Дома вдали ---------- */

export interface Skyline {
  y: number
  min: number
  max: number
  width: [number, number]
  mat: number
  tone: number
  /** Материал окон и доля горящих. */
  win?: number
  lit?: number
  snow?: number
  seed: number
  /** Где пусто: за башней дома не видны. */
  skip?: [number, number]
  /** Крупнее окна — ближе дома. */
  big?: boolean
}
export function skyline(l: Layer, o: Skyline): { chimneys: [number, number][] } {
  const r = seeded(o.seed)
  const chimneys: [number, number][] = []
  let x = -4 - Math.floor(r() * 6)
  while (x < l.w) {
    const w = Math.round(o.width[0] + r() * (o.width[1] - o.width[0]))
    const h = Math.round(o.min + r() * (o.max - o.min))
    const y = o.y - h
    const side = o.big ? 4 : 2
    rect(l, x, y, w, h + 2, ink(o.mat, o.tone))
    rect(l, x + w - side, y, side, h + 2, ink(o.mat, o.tone - 3))
    grad(l, x, o.y - Math.min(18, h), w - side, Math.min(18, h) + 2, o.mat, o.tone, o.tone + 2)
    // Крыша: надстройка, труба, антенна.
    const kind = r()
    if (kind < 0.4) {
      const bw = 4 + Math.floor(r() * 5)
      const bx = x + 2 + Math.floor(r() * Math.max(1, w - bw - 4))
      rect(l, bx, y - 4, bw, 4, ink(o.mat, o.tone - 1))
      if (o.snow) rect(l, bx, y - 5, bw, 1, ink(o.snow, 11))
    } else if (kind < 0.7) {
      const cx = x + 3 + Math.floor(r() * (w - 6))
      rect(l, cx, y - 6, 2, 6, ink(o.mat, o.tone - 2))
      if (o.snow) rect(l, cx, y - 7, 2, 1, ink(o.snow, 11))
      chimneys.push([cx + 1, y - 7])
    } else if (kind < 0.85) line(l, x + (w >> 1), y - 9, x + (w >> 1), y, ink(o.mat, o.tone - 2))
    if (o.snow) for (let i = 0; i < w; i++) {
      put(l, x + i, y, ink(o.snow, i >= w - side ? 7 : 12))
      if (noise((x + i) * 0.4, o.seed) > 0.45) put(l, x + i, y + 1, ink(o.snow, i >= w - side ? 5 : 9))
    }
    if (o.win) {
      const sx = o.big ? 5 : 3
      const sy = o.big ? 7 : 4
      for (let wy = y + (o.big ? 5 : 3); wy < o.y - 3; wy += sy)
        for (let wx = x + 2; wx < x + w - side - 1; wx += sx) {
          const on = r() < (o.lit ?? 0.3)
          const v = on ? ink(o.win, 5 + r() * 9) : ink(o.mat, o.tone - 2)
          rect(l, wx, wy, o.big ? 3 : 1, o.big ? 4 : 2, v)
          if (o.big) {
            if (on) rect(l, wx + 1, wy, 1, 4, ink(o.win, 4))
            else put(l, wx, wy, ink(o.mat, o.tone + 3))
            if (o.snow) rect(l, wx, wy + 4, 3, 1, ink(o.snow, 8))
          }
        }
    }
    x += w + (r() < 0.25 ? 1 + Math.floor(r() * 5) : 0)
  }
  return { chimneys }
}

/** Дым из трубы: клубы растут и светлеют. */
export function smoke(g: Stage, x: number, y: number, t: number, mat: number, tone: number, wind = 5, n = 9, rise = 26) {
  for (let i = 0; i < n; i++) {
    const k = (t * 0.16 + i / n) % 1
    const r = 1 + k * 3.4
    const cx = x + k * k * wind * 4 + Math.sin(k * 7 + i) * 1.5
    const cy = y - k * rise
    for (let yy = -r; yy <= r; yy++)
      for (let xx = -r; xx <= r; xx++) {
        if (xx * xx + yy * yy > r * r) continue
        const px = Math.floor(cx + xx)
        const py = Math.floor(cy + yy)
        // Редеет сеткой, а не прозрачностью.
        if (hash(px, py) < k * 1.15) continue
        g.dot(px, py, ink(mat, tone + (yy < 0 ? 1.4 : 0) - (xx > 0 ? 0.8 : 0)))
      }
  }
}

/* ---------- Вывеска ---------- */

const DIGITS: Record<string, string[]> = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
}
/** Объёмные цифры на ферме: s — клетка цифры, гранями 1 точка. */
export function signDigits(text: string, s: number, face: number, edge: number, back: number): Layer {
  const cw = 3 * s + 3
  const l = layer(text.length * cw - 2 + 1, 5 * s + 2)
  ;[...text].forEach((ch, i) => {
    DIGITS[ch]?.forEach((row, y) => [...row].forEach((b, x) => {
      if (b === '1') {
        rect(l, i * cw + x * s + 1, y * s + 1, s, s, back)
      }
    }))
    DIGITS[ch]?.forEach((row, y) => [...row].forEach((b, x) => {
      if (b === '1') {
        rect(l, i * cw + x * s, y * s, s, s, edge)
      }
    }))
    DIGITS[ch]?.forEach((row, y) => [...row].forEach((b, x) => {
      if (b !== '1') return
      // Трубка неона — по середине клетки, тянется к соседям.
      const cx = i * cw + x * s
      const cy = y * s
      const m = s >= 4 ? 1 : 0
      const right = row[x + 1] === '1'
      const down = DIGITS[ch][y + 1]?.[x] === '1'
      rect(l, cx + m, cy + m, right ? s : s - m * 2, s - m * 2, face)
      if (down) rect(l, cx + m, cy + m, s - m * 2, s, face)
    }))
  })
  return l
}

/** Сугроб волной вдоль нижнего края: гребень светлый, ниже — надутые ветром полосы. */
export function drift(l: Layer, y: number, amp: number, mat: number, seed: number, t0 = 12, t1 = 5) {
  for (let x = 0; x < l.w; x++) {
    const top = y + (noise(x * 0.024 + seed, seed) - 0.5) * amp * 2 + (noise(x * 0.09 + seed, 7) - 0.5) * amp * 0.4
    const slope = noise((x + 6) * 0.024 + seed, seed) - noise(x * 0.024 + seed, seed)
    for (let yy = Math.max(0, Math.round(top)); yy < l.h; yy++) {
      const d = yy - top
      const wave = noise(x * 0.05 + yy * 0.12 + seed, (yy - y) * 0.42 + x * 0.02)
      let tone = t0 - Math.min(5, d * 0.42) - slope * 26
      if (wave > 0.6) tone -= 2
      else if (wave < 0.3) tone += 1
      if (d < 1) tone = t0 + 2.4
      put(l, x, yy, ink(mat, Math.max(t1, Math.min(15, Math.round(tone)))))
    }
    if (hash(x, seed) < 0.05) put(l, x, Math.round(top) + 2 + Math.floor(hash(x, seed + 1) * 6), ink(mat, 15))
  }
}

/** Фонарь: столб, плафон, снежная шапка. Возвращает место лампы. */
export function lampPost(l: Layer, x: number, y: number, h: number, arm = 0): [number, number] {
  rect(l, x, y - h, 1, h, ink(M.dark, 9))
  rect(l, x + 1, y - h, 1, h, ink(M.dark, 4))
  rect(l, x - 1, y - 5, 4, 5, ink(M.dark, 5))
  rect(l, x - 1, y - 5, 1, 5, ink(M.dark, 11))
  const hx = x + arm
  if (arm) rect(l, Math.min(x, hx), y - h, Math.abs(arm) + 1, 1, ink(M.dark, 9))
  const cy = y - h
  rect(l, hx - 2, cy - 1, 6, 1, ink(M.dark, 5))
  rect(l, hx - 1, cy, 4, 3, ink(M.glow, 14))
  rect(l, hx - 1, cy + 3, 4, 1, ink(M.glow, 9))
  rect(l, hx - 1, cy - 2, 4, 1, ink(M.snow, 14))
  put(l, hx, cy - 3, ink(M.snow, 13))
  put(l, hx + 1, cy - 3, ink(M.snow, 12))
  return [hx + 1, cy + 2]
}

export { ell, poly }

/* ---------- Кот крупно ---------- */

/** Кот со спины, 40 × 52: сидит и смотрит на свет. Хвост — отдельно. */
export function bigCat(): Layer {
  const l = layer(44, 54)
  const cx = 21.5
  const fur = (tone: number, x: number, y: number) => ink(M.cat, tone + (hash(x, y) - 0.5) * 1.3)
  const part = (px: number, py: number, rx: number, ry: number, base: number, stripes = 0) =>
    ell(l, px, py, rx, ry, (x, y, dx, dy) => {
      let tone = base - (dx * dx + dy * dy) * 3.2 - dx * 1.2
      // Полосы табби: дугой от хребта, к бокам гуще.
      if (stripes && Math.abs(dx) > 0.16 && Math.sin(y * stripes + Math.abs(dx) * 2.6) > 0.42) tone -= 3.2
      if (stripes && Math.abs(dx) < 0.09) tone -= 2
      return fur(tone, x, y)
    })
  part(cx, 42, 17, 11.5, 7.4, 0.95)
  part(cx, 33, 12.5, 16, 8, 0.95)
  part(cx, 12.5, 11.5, 9.6, 9)
  // Уши.
  for (const s of [-1, 1]) {
    poly(l, [[cx + s * 11, 9], [cx + s * 9.5, -1], [cx + s * 2.5, 5.5]], (x, y) => fur(8.4 - (s > 0 ? 1.4 : 0), x, y))
    line(l, cx + s * 9.2, 1, cx + s * 10.6, 8, ink(M.cat, 4))
  }
  for (const [x, y0, y1] of [[cx - 4, 4, 9], [cx, 3, 10], [cx + 4, 4, 9]]) line(l, x, y0, x, y1, ink(M.cat, 4.4))
  // Шарф с узлом и хвостиком.
  for (let y = 20; y < 26; y++) for (let x = Math.round(cx - 10.5 + (y > 24 ? 1 : 0)); x <= cx + 10.5 - (y > 24 ? 1 : 0); x++) put(l, x, y, ink(M.scarf, 9 - (y - 20) * 1.3 + ((x + y) % 5 === 0 ? 2 : 0)))
  for (let y = 25; y < 39; y++) for (let x = 0; x < 6; x++) put(l, cx + 3 + x + (y - 25) * 0.18, y, ink(M.scarf, (y % 4 === 1 ? 5 : 10) - x * 0.8 - (y > 36 && x % 2 ? 9 : 0)))
  rect(l, Math.round(cx + 2), 22, 7, 5, ink(M.scarf, 12))
  // Лапы сзади.
  for (const s of [-1, 1]) ell(l, cx + s * 10, 51, 6, 2.6, ink(M.cat, 10))
  return l
}
/** Хвост крупного кота: толстая дуга, живёт сама. */
export function bigTail(g: Stage, x: number, y: number, t: number, dir = 1) {
  const sw = Math.sin(t * 1.3) * 0.5 + Math.sin(t * 0.47) * 0.4
  let px = x
  let py = y
  for (let i = 0; i < 27; i++) {
    const k = i / 27
    const a = -0.35 + k * k * (2.3 + sw)
    px += Math.cos(a) * dir * 1.05
    py -= Math.sin(a) * 1.05
    const r = k < 0.1 ? 2 : k > 0.93 ? 1.6 : 2.4
    const tip = k > 0.8
    for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r + 0.4) g.dot(px + xx, py + yy, ink(tip ? M.white : M.cat, (tip ? 11 : 9) - yy * 1.3 - (!tip && i % 6 < 2 ? 3 : 0)))
  }
}

/* ---------- Горы ---------- */

/** Одна гора: гребни расходятся от вершины, левый склон на свету. */
export const mount = (h: number, half: number, sd: number, snowLine: number, rock: number, ice: number): Layer => {
  const w = Math.ceil(half * 2)
  const l = layer(w, h + 30)
  for (let y = 0; y < l.h; y++) {
    const k = Math.min(1.12, y / h)
    const jag = (noise(y * 0.13 + sd, 1) - 0.5) * 7 + (noise(y * 0.5 + sd, 4) - 0.5) * 3
    const jag2 = (noise(y * 0.13 + sd, 21) - 0.5) * 7 + (noise(y * 0.5 + sd, 24) - 0.5) * 3
    const wl = half * k ** 0.92 + jag * Math.min(1, y / 8)
    const wr = half * k ** 0.92 + jag2 * Math.min(1, y / 8)
    const rx = half + (noise(y * 0.055 + sd, 9) - 0.42) * half * 0.6 * k + (noise(y * 0.3, sd) - 0.5) * 4
    for (let x = Math.max(0, Math.round(half - wl)); x <= Math.min(w - 1, half + wr); x++) {
      const u = (x - half) / (half * k + 2)
      const lit = x < rx
      const g = noise(u * 5.5 + sd, y * 0.035 + sd) * 0.7 + noise(u * 15 + sd, y * 0.11) * 0.3
      const sub = noise(u * 5.5 + sd + 0.22, y * 0.035 + sd) * 0.7 + noise(u * 15 + sd + 0.5, y * 0.11) * 0.3
      const face = clamp((g - sub) * 9, -1, 1)
      const snow = y < snowLine + (g - 0.5) * h * 0.75 + (lit ? 7 : -5)
      let tone: number
      if (snow) tone = (lit ? 12 : 6) + face * (lit ? 2 : 1.8) - (Math.abs(x - rx) < 1.2 ? -1.5 : 0)
      else tone = (lit ? 9 : 4) + face * 2.4 + (noise(x * 0.5, y * 0.9) > 0.72 ? -1.2 : 0)
      if (!snow && y > snowLine && noise(u * 9 + sd, y * 0.2) > 0.68) put(l, x, y, ink(ice, lit ? 10 : 5))
      else put(l, x, y, ink(snow ? ice : rock, clamp(Math.round(tone), 0, 15)))
    }
  }
  return l
}
