/**
 * Дом-календарь: двенадцать столбцов — месяцы, этажи — числа. День с записью —
 * горящее окно. В первой сцене год зажигается окно за окном, в последней над тем
 * же домом салют, а «2026» на крыше сменяется следующим годом.
 */
import { clamp, cloud, hash, haze, hexOf, ink, layer, lerp, lightMap, line, noise, out, put, rect, rgb, seeded, smooth, sprite, stamp, trim, type Build, type Layer, type Ramp, type Stage } from './core'
import { M, bareTree, blink, catBack, catSit, catTail, common, drift, lampPost, signDigits, skyline, smoke, snowfall, stars, twinkle } from './kit'

export interface TowerData {
  year: number
  /** Дни с записью: номер = месяц × 31 + число − 1. */
  lit: ReadonlySet<number>
}

const DUSK: Ramp = ['#120c38', '#1a1148', '#251658', '#331c69', '#452377', '#5a2b82', '#743588', '#91418a', '#ae4f86', '#c9617d', '#de7772', '#ec906a', '#f6ab6b', '#fcc678', '#ffdb8e']
/** Синий час: без него закат сразу сереет. */
const BLUE: Ramp = ['#070926', '#0b0d33', '#101341', '#181a50', '#23215f', '#32296e', '#45307c', '#5b3787', '#733e90', '#8b4795', '#a35296', '#b96194', '#cb7494', '#d98b98', '#e6a5a4']
const NIGHT: Ramp = ['#03041a', '#050722', '#080a2c', '#0b0f38', '#101545', '#161b52', '#1e225f', '#282a6c', '#343378', '#433c82', '#55478b', '#6a5291', '#835e94', '#9f6c94', '#bb7d92']
const blend = (a: Ramp, b: Ramp, k: number) => a.map((c, i) => {
  const x = rgb(c)
  const y = rgb(b[i])
  return hexOf([lerp(x[0], y[0], k), lerp(x[1], y[1], k), lerp(x[2], y[2], k)])
})

const WALL_D: Ramp = ['#22143c', '#33204f', '#4a2f63', '#664374', '#855a80', '#a67589', '#c79490', '#e2b59b']
const WALL_N: Ramp = ['#0b0b24', '#121333', '#1b1d44', '#272955', '#353766', '#474877', '#5d5b88', '#777199']
const SNOW_D: Ramp = ['#2b1f55', '#463375', '#6a4f98', '#9572b4', '#c19ac8', '#e6c0d2', '#fbdfd9', '#fff3e4']
const SNOW_N: Ramp = ['#10153a', '#1b2352', '#2b376d', '#425289', '#6175a6', '#8a9dc4', '#bccbe2', '#eef4ff']

/** Сумерки в три шага: закат, синий час, ночь. */
const dim = (d: Ramp, b: Ramp, n: Ramp, k: number) => (k < 0.5 ? blend(d, b, k * 2) : blend(b, n, k * 2 - 1))
const T = { wall: M.own, far: M.own + 1, mid: M.own + 2, glass: M.own + 3, warm: M.own + 4, tv: M.own + 5, neon: M.own + 6, red: M.own + 7, plant: M.own + 8, road: M.own + 9, curtain: M.own + 10, tram: M.own + 11, bulb: M.own + 12, fw1: M.own + 13, fw2: M.own + 14, fw3: M.own + 15, fw4: M.own + 16 }

/** Окно 7 × 6, 6 × 5 или 6 × 4: жильцы у всех разные. */
function interiors(w: number, h: number): Layer[] {
  const K: Record<string, number> = {
    a: ink(T.warm, 15), b: ink(T.warm, 12), c: ink(T.warm, 9), d: ink(T.warm, 6), e: ink(T.warm, 3),
    r: ink(T.curtain, 10), R: ink(T.curtain, 6), k: ink(M.dark, 3), g: ink(T.plant, 9), G: ink(T.plant, 5),
    t: ink(T.tv, 14), u: ink(T.tv, 9), v: ink(T.tv, 5), w: ink(M.white, 14), o: ink(M.cat, 9),
  }
  const full = [
    ['bbabbbc', 'babbbbc', 'abbbbbc', 'bbbbbcc', 'bbbccdd', 'ccccddd'],
    ['rbaabbr', 'rbabbbr', 'rbbbbbr', 'Rbbbbbr', 'Rbbbccr', 'Rcccccr'],
    ['eeeeeee', 'ddddddd', 'eeeeeee', 'bbabbbb', 'bbbbbbc', 'ccccccc'],
    ['bbbbbbb', 'bbkkbbb', 'bbkkbbb', 'bkkkkbc', 'bkkkkbc', 'ckkkkcc'],
    ['bbbabbb', 'bbabbbb', 'bbbgbbc', 'bgbgGbc', 'bbgGgcc', 'ccrrrcc'],
    ['ddadddd', 'daaaddd', 'ddadddd', 'dddddee', 'dddeeee', 'eeeeeee'],
    ['bbabbbb', 'babbbbb', 'bbbbbbb', 'bbkbkbb', 'bbkkkbc', 'cckkkkc'],
    ['bbbgbbb', 'bbgGgbb', 'bbgogbb', 'bgGgtgb', 'bgogGgc', 'cccRccc'],
    ['uttuuvv', 'uttuuvv', 'uttuuvv', 'tttuuvv', 'uuuuvvv', 'vvvvvvv'],
    ['Rrbabrr', 'Rrbbbrr', 'Rrabbrr', 'Rrbbbrr', 'Rrbbcrr', 'RRcccRr'],
    ['bbbbbbb', 'bbwbbbb', 'bbkbbkb', 'bkkkbkb', 'bkkkkkb', 'ckkkkkk'],
    ['dcccccd', 'cbbbbcd', 'cbaabcd', 'cbbbbcd', 'ccccccd', 'ddddddd'],
  ]
  // Дом поменьше — окно ужимается на столбец и строку: рисунок тот же.
  return full.map((rows) => {
    const y = h === 6 ? [0, 1, 2, 3, 4, 5] : h === 5 ? [0, 1, 3, 4, 5] : [0, 2, 4, 5]
    return sprite(y.map((i) => (w === 7 ? rows[i] : rows[i].slice(0, 6))), K)
  })
}

export function* tower(W: number, H: number, data: TowerData, finale = false, free = 0): Build {
  const r = seeded(20260 + data.year)
  const tight = H < 430
  const roomy = W >= 270 && H >= 540
  const cw = roomy ? 13 : W >= 246 ? 11 : 10
  // Этаж ниже, если дом с вывеской иначе упрётся в подпись.
  const foot = tight ? 24 : 32
  const room = H - foot - free - 36
  const fh = Math.max(7, Math.min(roomy ? 9 : tight ? 7 : 8, Math.floor(room / 31)))
  const ww = roomy ? 7 : 6
  const gy = H - foot - (finale ? clamp(room - 31 * fh, 0, tight ? 6 : 22) : 0)
  const bw = cw * 12 + 4
  const side = W >= 246 ? 17 : 13
  const x0 = Math.round((W - bw - side) / 2)
  const top = gy - 31 * fh - 7
  const wins = interiors(ww, fh - 3)

  /* Небо: переход и ленты облаков у горизонта. */
  const base = layer(W, H)
  const hz = gy - 34
  for (let y = 0; y < H; y++) {
    if (y % 30 === 29) yield
    const k = clamp(y / hz)
    for (let x = 0; x < W; x++) {
      let tone = k ** 1.35 * 15
      if (k > 0.24) {
        const [b, side] = cloud(x, y, 0.49)
        tone += (b * 1.5 + side * 2) * clamp((k - 0.24) * 2.6)
      }
      base.d[y * W + x] = ink(M.sky, clamp(tone, 0, 15.4))
    }
  }
  stars(base, Math.round(W * 0.5), hz * 0.62)
  yield

  skyline(base, { y: gy + 1, min: 44, max: 96, width: [9, 20], mat: T.far, tone: 8, win: T.warm, lit: 0.12, seed: 8 })
  const { chimneys } = skyline(base, { y: gy + 1, min: 26, max: 62, width: [18, 30], mat: T.mid, tone: 7, win: T.warm, lit: 0.34, snow: M.snow, seed: 21, big: true })
  yield

  /* Улица. */
  for (let y = gy; y < H; y++) {
    const d = y - gy
    for (let x = 0; x < W; x++) {
      const road = d >= 9 && d < 19
      const n = (noise(x * 0.09, y * 0.5) - 0.5) * 3
      base.d[y * W + x] = road ? ink(T.road, 5 + n + (d === 12 || d === 16 ? 4 : 0)) : ink(M.snow, 9 + n - (d === 8 ? 4 : 0) - (d === 19 ? -4 : 0))
    }
  }

  /* Дом. */
  const b = layer(W, H)
  const wall = (x: number, y: number, tone: number) => put(b, x, y, ink(T.wall, tone))
  for (let y = top; y < gy; y++) {
    const fy = (y - top - 4) % fh
    for (let x = 0; x < bw; x++) {
      const cx = (x - 2) % cw
      const col = Math.floor((x - 2) / cw)
      const fl = Math.floor((y - top - 4) / fh)
      let tone = 9.5 + (hash(col, fl) - 0.5) * 1.6 - (x / bw) * 1.5
      if (fy === 0) tone -= 1.6
      if (cx === 0) tone -= 1.6
      if (noise(x * 0.5, y * 0.05 + col) > 0.74) tone -= 1
      // Пилястры между кварталами — год читается четвертями.
      if ((x - 2) % (cw * 3) === 0 || (x - 2) % (cw * 3) === cw * 3 - 1) tone += 2.6
      if (y >= gy - 3) tone -= 2
      wall(x0 + x, y, tone)
    }
    for (let x = 0; x < side; x++) wall(x0 + bw + x, y, 3.4 - x * 0.06 + (fy === 0 ? -1 : 0) + (x === 0 ? 1.4 : 0) + (hash(x >> 2, Math.floor((y - top) / fh)) - 0.5))
  }
  // Боковая стена: лесенка балконов и окна подъезда.
  for (let f = 0; f < 31; f++) {
    const y = gy - 3 - (f + 1) * fh
    const on = hash(f, 77) < 0.3
    rect(b, x0 + bw + 5, y + 2, 3, fh - 4, on ? ink(T.warm, 7) : ink(T.glass, 3))
    if (side > 13) rect(b, x0 + bw + 11, y + 2, 2, fh - 4, ink(T.glass, hash(f, 5) < 0.2 ? 9 : 2))
  }
  yield
  const at = (m: number, d: number): [number, number] => [x0 + 2 + m * cw + (cw > 10 ? 3 : 2), gy - 4 - (d + 1) * fh + 2]
  const wh = wins[0].h
  for (let m = 0; m < 12; m++) {
    const n = new Date(data.year, m + 1, 0).getDate()
    for (let d = 0; d < 31; d++) {
      const [x, y] = at(m, d)
      if (d >= n) {
        // Числа нет — глухая панель с кондиционером.
        rect(b, x + 1, y + 1, 5, 3, ink(T.wall, 12))
        rect(b, x + 1, y + 2, 5, 1, ink(T.wall, 5))
        put(b, x + 4, y + 1, ink(T.wall, 3))
        rect(b, x + 1, y, 5, 1, ink(M.snow, 12))
        continue
      }
      rect(b, x - 1, y - 1, ww + 2, wh + 1, ink(T.wall, 5))
      for (let j = 0; j < wh; j++)
        for (let i = 0; i < ww; i++) put(b, x + i, y + j, ink(T.glass, 3 + (i + j < 3 ? 5 : 0) + (i - j === 4 ? 3 : 0) + (hash(m, d) - 0.5) * 3))
      if (hash(m * 3, d) < 0.25) rect(b, x, y, 2, wh, ink(T.glass, 7))
      rect(b, x - 1, y + wh, ww + 2, 1, ink(M.snow, 11 + hash(m, d * 7) * 3))
      if (hash(d, m) < 0.35) put(b, x + ((hash(d, m + 9) * 6) | 0), y + wh + 1, ink(M.snow, 9))
    }
  }
  // Крыша: карниз, снег, будка лифта, антенны, ферма под цифры.
  rect(b, x0 - 1, top - 2, bw + side + 2, 3, ink(T.wall, 7))
  rect(b, x0 - 1, top + 1, bw + side + 2, 1, ink(T.wall, 3))
  for (let x = -1; x <= bw + side; x++) {
    const n = 1 + Math.round(noise(x * 0.22, 4) * 2)
    for (let k = 0; k < n; k++) put(b, x0 + x, top - 2 - k, ink(M.snow, x > bw ? 7 : 12 + (k === n - 1 ? 2 : 0)))
    if (hash(x, 3) < 0.13) for (let k = 0; k < 1 + hash(x, 9) * 3; k++) put(b, x0 + x, top + 1 + k, ink(M.snow, 13 - k * 2))
  }
  const hut = x0 + bw - 22
  rect(b, hut, top - 14, 20, 12, ink(T.wall, 8))
  rect(b, hut + 16, top - 14, 8, 12, ink(T.wall, 3))
  rect(b, hut + 5, top - 10, 5, 8, ink(T.wall, 4))
  rect(b, hut + 6, top - 9, 3, 3, ink(T.warm, 9))
  rect(b, hut - 1, top - 16, 26, 2, ink(M.snow, 13))
  rect(b, hut + 1, top - 17, 20, 1, ink(M.snow, 15))
  line(b, hut + 19, top - 36, hut + 19, top - 17, ink(M.dark, 8))
  for (const [dy, w] of [[-33, 3], [-30, 4], [-27, 5]]) rect(b, hut + 19 - w, top + dy, w * 2 + 1, 1, ink(M.dark, 9))
  const signX = x0 + 27
  const signY = top - 27
  const now = signDigits(String(data.year), 4, ink(T.neon, 13), ink(T.red, 9), ink(T.red, 3))
  const next = signDigits(String(data.year + 1), 4, ink(T.neon, 13), ink(T.red, 9), ink(T.red, 3))
  const dead = signDigits(String(data.year), 4, ink(T.red, 6), ink(T.red, 9), ink(T.red, 3))
  for (let i = 0; i <= now.w; i += 9) {
    line(b, signX + i, signY + 20, signX + i, top - 3, ink(M.dark, 10))
    if (i + 9 <= now.w) line(b, signX + i, top - 3, signX + i + 9, signY + 21, ink(M.dark, 7))
  }
  rect(b, signX - 1, signY + 20, now.w + 2, 1, ink(M.dark, 11))
  yield

  /* Подъезд, крыльцо, козырёк. */
  const door = x0 + (bw >> 1) - 8
  rect(b, door - 2, gy - 9, 20, 9, ink(T.wall, 4))
  rect(b, door, gy - 8, 7, 8, ink(T.warm, 11))
  rect(b, door + 9, gy - 8, 7, 8, ink(T.warm, 11))
  rect(b, door + 3, gy - 8, 1, 8, ink(T.warm, 4))
  rect(b, door + 12, gy - 8, 1, 8, ink(T.warm, 4))
  rect(b, door - 5, gy - 12, 26, 2, ink(T.wall, 11))
  for (let i = 0; i < 28; i++) rect(b, door - 6 + i, gy - 13 - Math.round(noise(i * 0.3, 2) * 1.4), 1, 2, ink(M.snow, 14))

  /* Ближний план: деревья с гирляндой, фонари, машины, сугроб. */
  const fore = layer(W, H)
  const tips = [
    ...bareTree(fore, Math.round(x0 * 0.42), gy + 5, tight ? 40 : 56, 5),
    ...bareTree(fore, W - Math.round((W - x0 - bw - side) * 0.36), gy + 4, tight ? 44 : 62, 14),
  ]
  for (const [x, y] of tips) if (r() < 0.5) put(fore, x, y - 1, ink(M.snow, 13))
  const lamps = [lampPost(fore, Math.max(6, x0 - 12), gy + 9, 30, 4), lampPost(fore, Math.min(W - 9, x0 + bw + side + 9), gy + 9, 30, -4)]
  const car = sprite(
    ['.....wwwwwwwww......', '....wWWWWWWWWWw.....', '...hggghggggghcw....', '..hggggcggggggchww..', 'ccchhhhchhhhhhcccccc', 'cyccccccccccccccccrc', 'CCkkkCCCCCCCCCkkkCCC', '..kmk.........kmk...', '...k...........k....'],
    { w: ink(M.snow, 14), W: ink(M.snow, 11), g: ink(T.glass, 7), h: ink(T.red, 11), c: ink(T.red, 8), C: ink(T.red, 4), k: ink(M.dark, 1), m: ink(M.dark, 11), y: ink(M.glow, 13), r: ink(T.neon, 9) },
  )
  stamp(fore, car, x0 + 8, gy - 1)
  const bank = layer(W, H)
  drift(bank, H - (finale ? 14 : 9), 4, M.snow, 12, 11, 5)
  yield

  /* Трамвай: проходит, пока зажигаются окна. */
  const TW = 66
  const tram = layer(TW, 22)
  rect(tram, 1, 4, TW - 2, 14, ink(T.tram, 8))
  rect(tram, 1, 12, TW - 2, 5, ink(M.white, 11))
  rect(tram, 1, 16, TW - 2, 2, ink(T.tram, 4))
  rect(tram, 0, 6, 1, 10, ink(T.tram, 6))
  rect(tram, TW - 1, 6, 1, 10, ink(T.tram, 11))
  for (let i = 0; i < 6; i++) {
    const dr = i === 1 || i === 4
    rect(tram, 4 + i * 10, dr ? 6 : 6, 8, dr ? 11 : 6, ink(T.warm, 12))
    if (dr) rect(tram, 8 + i * 10, 6, 1, 11, ink(T.tram, 5))
    else if (i !== 3) {
      rect(tram, 6 + i * 10, 8, 3, 4, ink(M.dark, 4))
      put(tram, 7 + i * 10, 7, ink(M.dark, 4))
    }
  }
  rect(tram, 2, 2, TW - 4, 2, ink(T.tram, 5))
  rect(tram, 1, 1, TW - 2, 2, ink(M.snow, 13))
  line(tram, 30, 0, 34, 1, ink(M.dark, 8))
  for (const x of [8, 14, 48, 54]) rect(tram, x, 18, 4, 3, ink(M.dark, 3))
  rect(tram, 3, 20, TW - 6, 1, ink(M.dark, 1))
  yield

  /* Порядок окон: год идёт столбцами, снизу вверх. */
  const days = [...data.lit].sort((p, q) => p - q)
  const kind = days.map((k) => {
    const v = hash(k, 91)
    return Math.floor(v * wins.length)
  })
  // Весь год уже горит — одной картинкой и одной картой света: кадр не перебирает триста окон.
  const lit = layer(W, H)
  days.forEach((k, i) => stamp(lit, wins[kind[i]], ...at(Math.floor(k / 31), k % 31)))
  const litAll = trim(lit)
  const glowAll = lightMap(W, H, days.map((k, i) => {
    const [x, y] = at(Math.floor(k / 31), k % 31)
    return [x + 3, y + 2, 7, kind[i] === 8 ? 0.14 : 0.3] as const
  }))
  yield
  const house = trim(b)
  const near = trim(fore)
  const heap = trim(bank)
  const catX = x0 + 6
  const catY = top - 19

  const mats = [
    ...common({ sky: DUSK, snow: SNOW_D }),
    { ramp: WALL_D, take: 0.9 },
    { ramp: haze(WALL_D, '#a4527f', 0.55), take: 0.4 },
    { ramp: haze(WALL_D, '#5a3174', 0.25), take: 0.7 },
    { ramp: ['#0c0b26', '#17163c', '#262657', '#3d3c78', '#6a619d', '#a28bbd'], take: 0.4 },
    { ramp: ['#5b1f2a', '#8f3425', '#c95a22', '#f08a2c', '#ffb443', '#ffd569', '#fff0a8'], glow: true },
    { ramp: ['#14204e', '#22418c', '#3b76cf', '#79b9f2', '#d3f1ff'], glow: true },
    { ramp: ['#7a1230', '#c21d43', '#ff3f5c', '#ff8a84', '#ffe0cf', '#fff8ea'], glow: true },
    { ramp: ['#2a0a22', '#4d1029', '#7d1a31', '#b32c3a', '#dc4a45', '#f77f5f'] },
    { ramp: ['#0f2a2b', '#1c4a3a', '#33704a', '#62a05c'], glow: true },
    { ramp: ['#120e2a', '#1d1740', '#2c2456', '#41356d', '#5d4c86', '#8a72a6'] },
    { ramp: ['#5c1c2c', '#8f2f34', '#c44f3c', '#e8824d'], glow: true },
    { ramp: ['#26101f', '#551a2b', '#8f2733', '#c93a3a', '#ea6249'] },
    { ramp: ['#ff5a5a', '#ffc94a', '#5fe39a', '#6cc4ff'], glow: true },
    { ramp: ['#4a1038', '#a02050', '#ff4d6d', '#ff9d8a', '#fff0dc'], glow: true },
    { ramp: ['#143a4a', '#1f7f80', '#46dcb0', '#a8ffd6', '#f4fff4'], glow: true },
    { ramp: ['#4a2a10', '#a8621a', '#ffb52e', '#ffe07a', '#fffbe0'], glow: true },
    { ramp: ['#241a5a', '#4a3ac0', '#8a7bff', '#c4bcff', '#f6f2ff'], glow: true },
  ]
  const shots = finale ? fireworks(W, top) : []
  let hour = -1

  return {
    full: finale ? 6 : 4.4,
    frame(g, t) {
      if (g.mats !== mats) {
        g.paints(mats, { a: '#ffa648', b: '#ff4468' })
        hour = -1
      }
      // Вечер становится ночью, пока зажигаются окна.
      const p = finale ? 1 : smooth(0.4, 4.2, t)
      const q = Math.round(p * 20) / 20
      if (q !== hour) {
        hour = q
        const sky = dim(DUSK, BLUE, NIGHT, q)
        const wallR = blend(WALL_D, WALL_N, q)
        g.paint(M.sky, sky)
        g.paint(M.snow, blend(SNOW_D, SNOW_N, q))
        g.paint(T.wall, wallR)
        g.paint(T.far, haze(wallR, sky[10], 0.55))
        g.paint(T.mid, haze(wallR, sky[7], 0.25))
      }
      g.base(base)
      twinkle(g, t, 40, hz * 0.6)
      if (finale) for (const s of shots) burst(g, s, t)
      else plane(g, t, W, hz)
      chimneys.forEach(([x, y], i) => (x < x0 - 6 || x > x0 + bw + side + 6) && smoke(g, x, y, t + i * 2.3, T.mid, 10))
      g.draw(house)

      /* Вывеска: в финале старый год гаснет, новый загорается. */
      const swap = 2.2
      const buzz = finale ? (t < swap ? (t > swap - 0.7 ? +(Math.sin(t * 60) > 0) : 1) : t < swap + 0.25 ? 0 : t < swap + 0.6 ? +(Math.sin(t * 47) > -0.2) : 1) : t < 0.5 ? +(hash(Math.floor(t * 18), 1) > 0.55) : hash(Math.floor(t * 9), 2) > 0.985 ? 0 : 1
      const num = finale && t >= swap ? next : now
      g.draw(buzz ? num : dead, signX, signY)
      if (buzz) {
        g.lamp('b', signX + num.w / 2, signY + 10, 46, 0.62, 0.7)
        g.lamp('b', signX + num.w / 2, top - 1, 30, 0.5, 0.4)
      }
      if (Math.sin(t * 3) > 0) {
        g.dot(hut + 19, top - 37, ink(T.neon, 10))
        g.lamp('b', hut + 19, top - 37, 5, 0.7)
      }

      /* Окна года. */
      const n = finale ? days.length : Math.round(clamp(smooth(0.5, 3.9, t) * 1.001) * days.length)
      const done = n === days.length
      if (done) {
        g.draw(litAll)
        g.shine('a', glowAll)
      }
      for (let i = 0; i < n; i++) {
        const m = Math.floor(days[i] / 31)
        const [x, y] = at(m, days[i] % 31)
        let v = kind[i]
        // Телевизор мигает, кто-то проходит мимо окна.
        if (v === 3 && hash(Math.floor(t * 0.4 + i), i) < 0.4) v = 0
        if (done && v === kind[i] && v !== 8) continue
        const s = wins[v]
        const fresh = i > n - 9 && !done
        for (let j = 0; j < wh; j++) for (let k = 0; k < ww; k++) g.px[(y + j) * W + x + k] = fresh ? ink(T.warm, 15) : v === 8 ? s.d[j * ww + k] - (hash(Math.floor(t * 7), i) < 0.5 ? 48 : 0) : s.d[j * ww + k]
        if (!done) g.lamp('a', x + 3, y + 2, 7, fresh ? 0.8 : v === 8 ? 0.14 : 0.3)
      }
      const share = n / 366
      g.lamp('a', x0 + bw / 2, gy + 4, 74, 0.22 + share * 0.5, 0.2)

      /* Кот на карнизе. */
      if (finale) {
        g.draw(catBack, catX, catY + 1)
        catTail(g, catX + 12, catY + 16, t, 1, 10)
      } else {
        catTail(g, catX + 5, catY + 16, t, -1, 10)
        g.draw(catSit, catX, catY)
        if (blink(t)) {
          g.dot(catX + 11, catY + 4, ink(M.cat, 6))
          g.dot(catX + 14, catY + 4, ink(M.cat, 6))
        }
      }

      if (!finale) {
        const tx = Math.round(-TW - 10 + (t - 1) * 46)
        if (tx < W + 10 && tx > -TW - 10) {
          g.draw(tram, tx, gy - 3)
          g.lamp('a', tx + TW / 2, gy + 14, 44, 0.55, 0.22)
          g.lamp('a', tx + TW + 8, gy + 13, 22, 0.8, 0.35)
        }
      }
      g.draw(near)
      for (const [x, y] of lamps) {
        g.lamp('a', x, y, 26, 0.75)
        g.lamp('a', x, gy + 9, 30, 0.8, 0.3)
      }
      // Гирлянда на деревьях бежит четырьмя цветами.
      tips.forEach(([x, y], i) => {
        const c = (i + Math.floor(t * 1.6)) % 4
        if (hash(i, 4) < 0.62) g.dot(x, y, ink(T.bulb, c * 4 + 1))
      })
      g.draw(heap)
      snowfall(g, t + 20, Math.round(W * 0.62), { wind: -7, big: 0.09 })
      if (finale) for (const s of shots) flash(g, s, t)
      g.resolve()
    },
  }
}

/** Самолёт: две точки и мигалка — небо не пустует. */
function plane(g: Stage, t: number, W: number, hz: number) {
  const x = W + 20 - t * 17
  const y = hz * 0.3 + t * 1.6
  g.dot(x, y, ink(M.star, 15))
  if (t % 0.9 < 0.16) {
    g.dot(x + 2, y, ink(T.neon, 10))
    g.lamp('b', x + 2, y, 4, 0.6)
  }
}

/* ---------- Салют ---------- */

interface Shot {
  x: number
  y: number
  at: number
  mat: number
  n: number
  r: number
  kind: number
  seed: number
}
function fireworks(W: number, top: number): Shot[] {
  const r = seeded(77)
  const list: Shot[] = []
  const mats = [T.fw1, T.fw3, T.fw2, T.fw4]
  for (let i = 0; i < 26; i++) {
    const wide = i % 3
    list.push({
      x: wide === 0 ? W * (0.1 + r() * 0.2) : wide === 1 ? W * (0.7 + r() * 0.22) : W * (0.32 + r() * 0.36),
      y: Math.max(26, top * (0.22 + r() * 0.5)) + (wide === 2 ? -10 : 40 * r()),
      at: 2.35 + i * 0.46 + r() * 0.2,
      mat: mats[i % 4],
      n: 34 + Math.floor(r() * 22),
      r: 24 + r() * 24,
      kind: i % 4,
      seed: i * 31,
    })
  }
  return list
}
/** Залп по кругу: первый — в свой час, дальше повторяются каждые 12 с. */
const age = (s: Shot, t: number) => (t < s.at - 0.7 ? -9 : ((t - s.at + 0.7) % 12) - 0.7)
function burst(g: Stage, s: Shot, t: number) {
  const a = age(s, t)
  if (a < -0.7 || a > 2.1) return
  if (a < 0) {
    // Ракета: искра и тающий хвост.
    const k = 1 + a / 0.7
    const y = s.y + (1 - out(0, 1, k)) * 90
    for (let i = 0; i < 7; i++) if (hash(i, Math.floor(t * 20)) > i * 0.11) g.dot(s.x + Math.sin(y * 0.2) * 0.8, y + i * 2, ink(s.mat, 13 - i * 1.6))
    return
  }
  const k = 1 - (1 - Math.min(1, a / 1.5)) ** 3
  const fade = clamp(1.25 - a / 1.7)
  for (let i = 0; i < s.n; i++) {
    const an = (i / s.n) * Math.PI * 2 + hash(i, s.seed) * 0.12
    const sp = s.kind === 1 ? (i % 2 ? 1 : 0.55) : s.kind === 2 ? 0.96 + hash(i, s.seed + 1) * 0.08 : 0.45 + hash(i, s.seed + 1) * 0.6
    for (let q = 0; q < (s.kind === 3 ? 7 : 4); q++) {
      const kk = Math.max(0, k - q * 0.05)
      if (fade < 0.45 && hash(i * 9 + q, Math.floor(t * 14)) > fade * 1.9) continue
      const x = s.x + Math.cos(an) * s.r * sp * kk
      const y = s.y + Math.sin(an) * s.r * sp * kk + a * a * (s.kind === 3 ? 13 : 7)
      g.dot(x, y, ink(s.mat, 15.5 * fade - q * 2.6 + (q === 0 ? 1 : 0)))
    }
  }
}
/** Вспышка ложится на снег, стены и облака. */
function flash(g: Stage, s: Shot, t: number) {
  const a = age(s, t)
  if (a < 0 || a > 0.9) return
  const p = (1 - a / 0.9) ** 2
  g.lamp(s.mat === T.fw3 || s.mat === T.fw2 ? 'a' : 'b', s.x, s.y, 58, p * 0.55)
}
