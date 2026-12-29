/**
 * Созвездие: ночь у озера. Прежний знак — Солнце — садится за горы, у костра сидит кот с
 * телескопом. Падающая звезда одним росчерком чертит «Кошель», созвездие стягивается в
 * сапфировую звезду — новый знак.
 */
import { NECK, PURSE, type Painter } from './art'
import { CORAL, dot, face, grey, heaven, line, rng, shape } from './flightArt'
import { hex, mixPal, pal, type Rgb, type Tex } from './gl'
import { crags, gem, glint, halo, mound, oval, strip, thread } from './landArt'
import { clamp, lerp, load, out3, ss, TAU, warm, type Plan, type World } from './world'

type C = CanvasRenderingContext2D

/** Росчерк звезды: начало и конец; вспышка, из которой растёт знак; число. */
const PEN: [number, number] = [2050, 3500]
const FLASH = 4330
const TOUCH = 4900

const FROM = pal('#2a1420', '#4a2430', '#64372a', '#7f4a1d')
const DUSK = pal('#2c1c54', '#7a3a6c', '#dc6c55', '#ffc268')
const NIGHT = pal('#060a22', '#0e1748', '#1c3a86', '#5486d2')
const REST = pal('#0d1540', '#15215f', '#1c3480', '#23479a')
const LAND = { dusk: pal('#29123a', '#6b2f5c', '#cc6a60', '#ffd694'), night: pal('#050818', '#101c48', '#2b4b92', '#a4c6f6') }
const LAKE = { dusk: pal('#3a1c50', '#9a4a6c', '#ee8a5c', '#ffd896'), night: pal('#060b26', '#122358', '#2b56a4', '#7fb0ee') }
const SUN = pal('#C4452E', '#F07A34', '#FFC45E', '#FFE9B0')
const FIRE = pal('#e2452f', '#ff8a2e', '#ffc94d', '#fff3cf')
const SKY = hex('#8FBDFF')

/* ---------- Берег ---------- */

/** Ель ярусами: левая половина на свету, правая в тени. Поле 100×200, ствол — до y = 200. */
function pine(c: C, r: () => number, x: number, y: number, s: number, hi: number, lo: number) {
  c.save()
  c.translate(x, y)
  c.scale(s / 200, s / 200)
  shape(c, grey(lo * 0.6), 'M-4 -26H4V4H-4z')
  const n = 8
  for (let i = n - 1; i >= 0; i--) {
    const top = -200 + i * 19
    const low = top + 40 + i * 2.4
    const w = 9 + i * 5.4
    const half = (d: number, tone: number) => {
      c.fillStyle = grey(tone)
      c.beginPath()
      c.moveTo(0, top)
      const m = 3 + Math.floor(i / 2)
      for (let j = 0; j <= m; j++) {
        const k = 1 - j / m
        c.lineTo(d * w * (k + (j ? 0.1 : 0)) * (0.92 + r() * 0.16), low - k * 9 + r() * 4)
        if (j < m) c.lineTo(d * w * (k - 0.55 / m), low - k * 9 - 7)
      }
      c.lineTo(0, low - 2)
      c.fill()
    }
    half(1, lo * (0.8 + 0.3 * (1 - i / n)))
    half(-1, hi * (0.78 + 0.3 * (1 - i / n)))
  }
  c.restore()
}
const fir =
  (seed: number): Painter =>
  (c, w, h) =>
    pine(c, rng(seed), w / 2, h, h * 0.985, 0.5, 0.2)
/** Дальний лес: гребёнка мелких елей. */
const wood: Painter = (c, w, h) => {
  const r = rng(19)
  for (let j = 0; j < 3; j++)
    for (let x = -10; x < w + 10; x += 7 + r() * 9) {
      const bump = 0.5 + 0.5 * Math.sin((x / w) * 9 + j * 2)
      pine(c, r, x, h * (0.94 + j * 0.03), h * (0.34 + 0.4 * bump + r() * 0.2) * (1 - j * 0.14), 0.34 - j * 0.07, 0.17 - j * 0.04)
    }
  c.fillStyle = grey(0.1)
  c.fillRect(0, h * 0.93, w, h)
}
/** Гладь: светлее у дальнего берега, полосы ряби. */
const lake: Painter = (c, w, h) => {
  const r = rng(23)
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, grey(0.86))
  g.addColorStop(0.3, grey(0.52))
  g.addColorStop(1, grey(0.16))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 120; i++) {
    const y = Math.pow(r(), 1.3) * h
    const k = y / h
    oval(c, r() * w, y, (10 + r() * 46) * (0.4 + k), 0.6 + k * 1.5, grey(r() > 0.5 ? 0.92 - k * 0.5 : 0.36 - k * 0.24))
  }
}
/** Берег: травяной гребень, галька у воды, вытоптанная поляна. */
const shore: Painter = (c, w, h) => {
  const r = rng(41)
  const y = (x: number) => h * (0.17 + 0.07 * Math.cos((x / w) * 6.6) + 0.025 * Math.sin((x / w) * 17))
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, grey(0.5))
  g.addColorStop(0.35, grey(0.32))
  g.addColorStop(1, grey(0.08))
  for (let i = 0; i < 70; i++) {
    const x = r() * w
    oval(c, x, y(x) - r() * 5, 2 + r() * 7, 1.4 + r() * 2.6, grey(0.3 + r() * 0.5))
  }
  c.fillStyle = g
  c.beginPath()
  c.moveTo(0, h)
  for (let x = 0; x <= w + 5; x += 5) c.lineTo(x, y(x))
  c.lineTo(w, h)
  c.fill()
  for (let i = 0; i < 26; i++) {
    const v = 0.3 + r() * 0.66
    mound(c, r() * w, h * v, 30 + r() * 70, 5 + r() * 9, 0.52 - v * 0.34, 0.3 - v * 0.24)
  }
  c.lineCap = 'round'
  for (let i = 0; i < 520; i++) {
    const x = r() * w
    const v = Math.pow(r(), 1.7)
    const by = lerp(y(x), h, v) + 2
    const s = 4 + v * 9 + r() * 5
    c.strokeStyle = grey((r() > 0.45 ? 0.6 : 0.2) * (1 - v * 0.6))
    c.lineWidth = 1 + v * 0.8
    c.beginPath()
    c.moveTo(x, by)
    c.quadraticCurveTo(x + (r() - 0.5) * 3, by - s * 0.6, x + (r() - 0.5) * s, by - s)
    c.stroke()
  }
}

/* ---------- Привал ---------- */

/** Палатка: внутри горит лампа. Поле 200×130. */
const tent: Painter = (c, w) => {
  c.scale(w / 200, w / 200)
  c.lineCap = 'round'
  line(c, '#6B4A86', 1.6, 'M76 8L2 122M166 20L199 126')
  shape(c, '#8E2A33', 'M76 7L166 20L194 121L128 127z')
  shape(c, CORAL, 'M76 7L100 10.500L150 125.200L128 127zM122 13.700L144 16.800L183 122.200L166 123.700z')
  shape(c, '#F6E7DC', 'M76 7L128 127H22z')
  shape(c, '#CDB4C4', 'M76 7L128 127H112z')
  shape(c, '#7A4704', 'M76 34L104 127H46z')
  shape(c, '#F5B64C', 'M76 42L100 127H51z')
  shape(c, '#FFE3A6', 'M76 62L90 127H62z')
  shape(c, '#FFF1DD', 'M76 34L46 127H36L74 31z')
  shape(c, '#E3CFD0', 'M76 34L104 127H112L78 31z')
  dot(c, 76, 84, 5.500, '#fff')
  line(c, '#7A4704', 1.6, 'M76 42V78')
  line(c, '#FFD98A', 2, 'M76 7L166 20')
  shape(c, '#F5B64C', 'M74 9V-1L88 3L76 7z')
}
/** Поленья шалашом и камни вокруг. Поле 100×44. */
const logs: Painter = (c, w) => {
  c.scale(w / 100, w / 100)
  for (const [x, y, s] of [[10, 36, 8], [26, 40, 9], [46, 41, 9], [68, 41, 10], [88, 36, 8]] as const) {
    oval(c, x, y, s, s * 0.6, '#3A2352')
    oval(c, x - s * 0.1, y - s * 0.16, s * 0.82, s * 0.4, '#8C6BB0')
  }
  c.lineCap = 'round'
  line(c, '#4A2412', 9, 'M22 34L70 20')
  line(c, '#8A4A22', 5, 'M22 32.500L70 18.500')
  line(c, '#5A2C14', 9, 'M80 34L32 18')
  line(c, '#A85A2A', 5, 'M80 32.500L32 16.500')
  dot(c, 32, 18, 4.500, '#E9A860')
  dot(c, 32, 18, 2.4, '#A85A2A')
  dot(c, 70, 20, 4.500, '#E9A860')
  dot(c, 70, 20, 2.4, '#A85A2A')
}
/** Кот под пледом на бревне: смотрит вверх, свет костра справа. Поле 120×130. */
const sitter: Painter = (c, w) => {
  c.scale(w / 120, w / 120)
  c.lineCap = 'round'
  // Бревно.
  shape(c, '#4A2412', 'M8 108H112Q118 108 118 117T112 127H8Q2 126 2 117T8 108z')
  shape(c, '#8A4A22', 'M8 108H112Q117 108 118 113H2Q3 108 8 108z')
  oval(c, 112, 117.5, 6, 9.5, '#E9A860')
  oval(c, 112, 117.5, 3.4, 5.6, '#A85A2A')
  // Хвост свисает с бревна.
  line(c, '#2A1D45', 9, 'M36 106C18 104 12 114 18 124')
  line(c, '#4A3672', 3, 'M33 103C18 102 10 112 15 122')
  // Плед.
  shape(c, CORAL, 'M60 58C82 58 92 78 96 110H24C28 78 38 58 60 58z')
  c.save()
  c.clip(new Path2D('M60 58C82 58 92 78 96 110H24C28 78 38 58 60 58z'))
  for (const y of [74, 90, 104]) line(c, '#FFD9B8', 2.6, `M14 ${y + 6}Q60 ${y - 8} 106 ${y + 6}`)
  for (const x of [34, 48, 72, 86]) line(c, '#B8353A', 3.4, `M${60 + (x - 60) * 0.4} 56L${x} 112`)
  shape(c, '#8E2A33', 'M24 110C28 78 38 58 60 58C44 66 38 84 37 110z')
  shape(c, '#FF9A6A', 'M96 110C92 78 82 58 62 58C80 66 88 84 90 110z')
  c.restore()
  // Грудка и лапы с кружкой.
  shape(c, '#2A1D45', 'M50 72Q60 66 70 72L74 110H46z')
  shape(c, '#F6E7DC', 'M55 74Q60 71 65 74L64 92H56z')
  shape(c, '#F5B64C', 'M52 88H69V103Q69 107 65 107H56Q52 107 52 103z')
  shape(c, '#B87A25', 'M64 88H69V103Q69 107 65 107H62z')
  line(c, '#2A1D45', 7, 'M47 98Q50 102 55 100M75 98Q72 102 67 100')
  // Голова чуть запрокинута.
  c.save()
  c.translate(60, 40)
  c.rotate(0.12)
  c.scale(1.08, 1.08)
  c.translate(-50, -46)
  face(c, 'up')
  line(c, '#E88A5A', 2, 'M73.500 33C78 40 78.500 54 73 62')
  c.restore()
  // Шарф.
  shape(c, '#5C96F2', 'M36 62Q60 76 84 62L85 71Q60 85 35 71z')
  shape(c, '#8FBDFF', 'M36 62Q60 76 84 62L84.500 65Q60 79 35.500 65z')
  shape(c, '#3568CE', 'M42 72L54 76L50 100L39 97z')
  shape(c, '#5C96F2', 'M42 72L47 74L43 98L39 97z')
}
/** Телескоп на треноге. Поле 120×140. */
const scope: Painter = (c, w) => {
  c.scale(w / 120, w / 120)
  c.lineCap = 'round'
  line(c, '#5A2C14', 5, 'M56 70L92 134')
  line(c, '#8A4A22', 5, 'M56 70L56 138')
  line(c, '#B87A25', 5.500, 'M56 70L20 136')
  line(c, '#F5B64C', 1.6, 'M54 70L18.500 135')
  dot(c, 56, 68, 8, '#3A2352')
  dot(c, 54.500, 66.500, 5, '#8C6BB0')
  c.translate(56, 62)
  c.rotate(-0.86)
  shape(c, '#CDB4C4', 'M-40 -9H34V9H-40z')
  shape(c, '#FFF1DD', 'M-40 -9H34V1H-40z')
  shape(c, '#B8353A', 'M30 -12H58V12H30z')
  shape(c, CORAL, 'M30 -12H58V2H30z')
  shape(c, '#F5B64C', 'M26 -13H32V13H26zM55 -13.500H60V13.500H55zM-42 -10H-37V10H-42z')
  shape(c, '#3A2352', 'M-54 -5H-42V5H-54z')
  shape(c, '#8C6BB0', 'M-54 -5H-42V-1H-54z')
  shape(c, '#6B4A86', 'M-22 -15H10V-11H-22z')
}

/* ---------- Созвездие ---------- */

/** Кошель как в старом звёздном атласе: тонкая гравюра, поле 200×200. */
const etching: Painter = (c, w) => {
  c.scale(w / 200, w / 200)
  c.lineJoin = c.lineCap = 'round'
  const body = 'M86 58C62 70 46 92 43 124C41 150 56 171 74 172H126C144 171 159 150 157 124C154 92 138 70 114 58z'
  const neck = 'M86 58C80 46 72 36 66 22C78 27 86 24 90 32C94 38 106 38 110 32C114 24 122 27 134 22C128 36 120 46 114 58z'
  c.fillStyle = 'rgba(143,189,255,.2)'
  c.fill(new Path2D(body))
  c.fillStyle = 'rgba(143,189,255,.3)'
  c.fill(new Path2D(neck))
  c.save()
  c.clip(new Path2D(body))
  // Штриховка тени справа.
  for (let i = 0; i < 26; i++) line(c, 'rgba(190,218,255,.34)', 0.8, `M${112 + i * 3} ${62 + i * 2}Q${132 + i * 1.4} ${120 + i} ${96 + i * 3.4} 176`)
  c.restore()
  line(c, 'rgba(200,224,255,.75)', 1.2, body)
  line(c, 'rgba(200,224,255,.75)', 1.2, neck)
  line(c, 'rgba(200,224,255,.6)', 1, 'M92 34L94 56M100 38V57M108 34L106 56M80 64C72 80 66 96 64 116M120 64C128 80 134 96 136 112')
  line(c, 'rgba(255,226,166,.9)', 2.4, 'M84 58Q100 65 116 58M112 60C124 62 128 72 120 78M116 61C130 60 136 68 134 76')
  // Монета.
  line(c, 'rgba(255,226,166,.95)', 1.6, 'M76 124a24 24 0 1 0 48 0a24 24 0 1 0-48 0zM80 124a20 20 0 1 0 40 0a20 20 0 1 0-40 0z')
  line(c, 'rgba(255,226,166,.95)', 3.2, 'M94 114v20M107 114l-13 11.500 14 8.500')
}
/** Созвездие целиком — для отражения в воде. */
const mirror: Painter = (c, w, h) => {
  c.save()
  etching(c, w, h)
  c.restore()
  c.scale(w / 200, w / 200)
  c.strokeStyle = 'rgba(180,212,255,.95)'
  c.lineWidth = 2
  c.stroke(new Path2D('M' + PURSE.map((p) => p.join(' ')).join('L') + 'z'))
  for (const [x, y] of PURSE) dot(c, x, y, 4, '#fff')
}
export async function build({ g, W, H, from, to, breath, turn }: Plan): Promise<World> {
  const wide = Math.max(W, 390)
  const u = Math.min(wide / 390, H / 800)
  const hz = H * 0.665
  const T = {} as Record<'stars' | 'far' | 'mid' | 'wood' | 'lake' | 'shore' | 'fir' | 'fir2' | 'tent' | 'logs' | 'cat' | 'scope' | 'etch' | 'mirror' | 'gem' | 'glint' | 'halo' | 'dot' | 'strip' | 'thread', Tex>
  const K = Math.min(W * 0.9, H * 0.46) / 200
  await load(g, T, breath, [
    ['stars', W, H, heaven],
    ['far', wide * 1.2, H * 0.16, crags({ seed: 4, high: [H * 0.05, H * 0.142], wide: [120, 230], hi: 0.72, lo: 0.3, snow: 0.34 })],
    ['mid', wide * 1.2, H * 0.09, crags({ seed: 27, high: [H * 0.025, H * 0.072], wide: [110, 240], hi: 0.46, lo: 0.2 })],
    ['wood', wide * 1.1, H * 0.05, wood],
    ['lake', wide * 1.1, H * 0.22, lake],
    ['shore', wide * 1.12, H * 0.3, shore],
    ['fir', 170 * u, 340 * u, fir(3)],
    ['fir2', 130 * u, 260 * u, fir(11)],
    ['tent', 150 * u, 97.5 * u, tent, { dpr: 3 }],
    ['logs', 66 * u, 30 * u, logs, { dpr: 3 }],
    ['cat', 96 * u, 104 * u, sitter, { dpr: 3 }],
    ['scope', 88 * u, 102 * u, scope, { dpr: 3 }],
    ['etch', 200 * K, 200 * K, etching],
    ['mirror', 200 * K, 200 * K, mirror, { dpr: 1 }],
    ['gem', to.k * 48, to.k * 48, gem, { mip: true }],
    ['glint', 160, 160, glint, { mip: true }],
    ['halo', 300, 300, halo],
    ['dot', 64, 64, (c, w) => dot(c, w / 2, w / 2, w / 2 - 1, '#fff'), { dpr: 2, mip: true }],
    ['strip', 200, 6, strip],
    ['thread', 40, 8, thread],
  ])
  warm(g, T, () => {
    g.sun(1, 1, 1, SUN, { fire: 1, ray: 0, skin: 1, a: 0.01 })
    g.flame(1, 1, 2, 2, FIRE, 0.5, 0, 0.01)
  })

  const P = PURSE.map(([x, y]): [number, number] => [to.x + (x - 100) * K, to.y + (y - 98) * K])
  /** Один росчерк по всем нитям, не отрывая пера. */
  const order = [3, 2, 1, 0, NECK[0], 3, 4, 5, 6, 7, 8, 9, 10]
  const legs = order.slice(1).map((b, i) => ({ a: P[order[i]], b: P[b], len: Math.hypot(P[b][0] - P[order[i]][0], P[b][1] - P[order[i]][1]) }))
  const total = legs.reduce((s, l) => s + l.len, 0)
  const drawn = (t: number) => {
    const k = clamp((t - PEN[0]) / (PEN[1] - PEN[0]))
    return total * lerp(k, k * k * (3 - 2 * k), 0.55)
  }
  /** Когда перо пришло в звезду. */
  const lit: number[] = P.map(() => Infinity)
  {
    let s = 0
    lit[order[0]] = PEN[0]
    let t = PEN[0]
    legs.forEach((l, i) => {
      s += l.len
      while (t < PEN[1] && drawn(t) < s - 0.01) t += 4
      lit[order[i + 1]] = Math.min(lit[order[i + 1]], t)
    })
  }
  const pen = (t: number): [number, number] => {
    if (t < PEN[0]) {
      // Прилетает из-за правого верхнего края.
      const k = clamp((t - PEN[0] + 460) / 460)
      const [x, y] = P[order[0]]
      return [lerp(W * 1.12, x, k), lerp(-H * 0.02, y, k) + Math.sin(k * Math.PI) * -H * 0.03]
    }
    let s = drawn(t)
    for (const l of legs) {
      if (s <= l.len) return [lerp(l.a[0], l.b[0], s / l.len), lerp(l.a[1], l.b[1], s / l.len)]
      s -= l.len
    }
    return P[order[order.length - 1]]
  }

  const r = rng(9)
  const sparks = Array.from({ length: 16 }, () => ({ at: r(), x: r() - 0.5, v: 0.6 + r() * 0.7, s: 1.6 + r() * 2 }))
  const flies = Array.from({ length: 9 }, () => ({ x: r(), y: r(), p: r() * 9 }))
  const rays = Array.from({ length: 22 }, (_, i) => ({ a: ((i + (r() - 0.5) * 0.7) / 22) * TAU, v: 0.7 + r() * 1.1, s: 0.5 + r() * 0.8 }))
  const twinkle = Array.from({ length: 12 }, () => ({ a: r() * TAU, d: 1.5 + r() * 1.9, at: r() * 0.4, s: 8 + r() * 14 }))
  const glitter = Array.from({ length: 22 }, (_, i) => ({ y: Math.pow(i / 22, 1.25), w: 0.5 + r() * 0.8, p: r() * 9 }))

  let held = 0
  const frame = (t: number) => {
    g.begin(t)
    if (t < 240) held = turn('.rs-prev')
    const night = ss(t, 900, 1900)
    const pan = Math.pow(ss(t, 3780, TOUCH), 1.5) * H * 0.7
    const sink = (1 - out3((t - 230) / 950)) * H * 0.4 + pan
    const done = ss(t, 3900, TOUCH + 200)
    const water = hz + sink

    // Солнце садится.
    const low = ss(t, 160, 1560)
    const Rs = lerp(from.k * 16, 60 * u, low)
    const [sx, sy] = [lerp(from.x, to.x + W * 0.13, low), lerp(from.y, hz + Rs * 1.5, Math.pow(low, 1.25))]
    const up = 1 - ss(t, 1000, 1560)

    g.glow = [0, 0, 1, 0]
    g.sky(mixPal(mixPal(mixPal(FROM, DUSK, ss(t, 120, 700)), NIGHT, night), REST, done), [0, lerp(0.34, 0.5, done), lerp(0.56, 0.78, done), lerp(0.7, 1.04, done)], [sx, lerp(sy, hz, 0.5), W * 0.8, 0.5 * up * ss(t, 200, 700)], hex('#ffb65c'))
    g.sprite(T.stars, 0, -H * 0.02 + pan * 0.06, W, H * 1.03, { px: 0, py: 0, a: Math.max(0.12, night) * lerp(1, 0.5, done) })
    // Мерцают крупные.
    for (const f of twinkle) g.sprite(T.glint, (f.a / TAU) * W, f.d * H * 0.16 - H * 0.2 + pan * 0.06, f.s * 0.8, undefined, { a: night * (1 - done) * Math.pow(0.5 + 0.5 * Math.sin(t * 0.003 + f.at * 20), 3) })

    if (t < 1700) g.sun(sx, sy, Rs, mixPal(pal('#B5602A', '#EE9427', '#FFD56E', '#FFF1C4'), SUN, low), { fire: 0.34 * ss(t, 250, 700), ray: 1 - ss(t, 220, 620), skin: ss(t, 240, 700) * 0.8, turn: -held })

    if (water < H * 1.4) {
      const land = mixPal(LAND.dusk, LAND.night, night)
      const flick = 1 + 0.09 * Math.sin(t * 0.021) + 0.06 * Math.sin(t * 0.037)
      const camp: [number, number] = [to.x + wide * 0.04, H * 0.905 + sink * 1.25]
      const cold = mixPal([[0.86, 0.6, 0.62]], [[0.5, 0.6, 0.9]], night)[0]
      const mx = to.x + (t - 2400) * 0.0016
      g.glowC = hex('#ffc27a')
      g.glow = [sx, water, W * 0.42, 0.55 * up]
      g.sprite(T.far, mx, water + 2, undefined, undefined, { py: 1, pal: land, lift: 0.06 })
      g.sprite(T.mid, to.x - wide * 0.04, water + 3, undefined, undefined, { py: 1, pal: land, lift: -0.04 })
      g.sprite(T.wood, to.x, water + 4, undefined, undefined, { py: 1, pal: land, lift: -0.05 })

      // Озеро: гладь, горы вверх ногами, дорожка Солнца, потом — созвездие.
      g.sprite(T.lake, to.x, water - 1, undefined, undefined, { py: 0, pal: mixPal(LAKE.dusk, LAKE.night, night) })
      g.sprite(T.far, mx, water + 1, wide * 1.2, -H * 0.11, { py: 1, pal: land, lift: -0.08, wave: 0.006, a: 0.62 })
      g.sprite(T.wood, to.x, water + 1, wide * 1.1, -H * 0.04, { py: 1, pal: land, lift: -0.08, wave: 0.006, a: 0.85 })
      g.glow = [0, 0, 1, 0]
      const shine = ss(t, 400, 900) * (1 - ss(t, 1250, 1750))
      if (shine > 0)
        for (const q of glitter) {
          const w = Rs * q.w * (0.7 + 0.5 * Math.sin(t * 0.006 + q.p)) * (1.1 - q.y * 0.4)
          g.sprite(T.dot, sx + Math.sin(t * 0.004 + q.p * 3) * 5, water + 5 + q.y * H * 0.15, w, 2.6 + q.y * 2.4, { tint: hex('#ffe0a0'), a: shine * 0.9 })
        }
      const shown = ss(t, 3250, 3700) * (1 - ss(t, 3900, 4200))
      if (shown > 0) g.sprite(T.mirror, to.x, water + H * 0.012, 200 * K, -200 * K * 0.34, { py: 0.86, wave: 0.016, a: shown * 0.6 })

      // Берег. Свет костра ложится зерном, как огонь ракеты на облака.
      g.glowC = hex('#ff9a4a')
      g.glow = [camp[0], camp[1] - 14 * u, 118 * u * flick, 0.95 * lerp(0.35, 1, night)]
      const edge = H * 0.795 + sink * 1.25
      g.sprite(T.fir2, to.x + wide * 0.5, edge + H * 0.055, -130 * u, 260 * u, { py: 1, pal: land, lift: -0.12 })
      g.sprite(T.fir2, to.x - wide * 0.335, edge + H * 0.04, 112 * u, 224 * u, { py: 1, pal: land, lift: -0.13 })
      g.sprite(T.shore, to.x, edge, undefined, undefined, { py: 0, pal: land, lift: -0.06 })
      g.sprite(T.fir, to.x - wide * 0.49, edge + H * 0.12, undefined, undefined, { py: 1, pal: land, lift: -0.16 })

      const warmth = lerp(0.3, 0.62, night) * flick
      const by = (k: number): Rgb => [cold[0] + warmth * k * 0.55, cold[1] + warmth * k * 0.22, cold[2] - 0.05 * k]
      g.glow = [0, 0, 1, 0]
      g.sprite(T.tent, camp[0] + 112 * u, camp[1] - 6 * u, undefined, undefined, { py: 1, tint: by(0.9) })
      // Отсвет лампы изнутри палатки.
      g.sprite(T.dot, camp[0] + 94 * u, camp[1] - 40 * u, 74 * u, undefined, { tint: hex('#ffc25e'), a: 0.13 * night * flick })
      g.sprite(T.scope, camp[0] - 142 * u, camp[1] + 16 * u, undefined, undefined, { py: 1, tint: by(0.45) })
      const nod = Math.sin(t * 0.0024) * 0.012
      g.sprite(T.cat, camp[0] - 72 * u, camp[1] + 22 * u, undefined, undefined, { py: 1, r: nod, tint: by(1.05) })
      g.sprite(T.logs, camp[0], camp[1] + 12 * u, undefined, undefined, { py: 1, tint: by(1.3) })
      g.flame(camp[0], camp[1] + 2 * u, 40 * u * flick, 66 * u, FIRE, 0.86 * flick, Math.PI)
      for (const q of sparks) {
        const c = (t * 0.00042 * q.v + q.at) % 1
        g.sprite(T.dot, camp[0] + q.x * 22 * u + Math.sin(c * 9 + q.at * 20) * 9 * u, camp[1] - 34 * u - c * 120 * u, q.s * (1 - c * 0.6), undefined, { tint: hex('#ffb35c'), a: (1 - c) * clamp(c * 6) })
      }
      for (const f of flies) {
        const a = Math.pow(0.5 + 0.5 * Math.sin(t * 0.0026 + f.p), 2) * night
        g.sprite(T.dot, f.x * W + Math.sin(t * 0.0009 + f.p) * 16, water + H * (0.05 + f.y * 0.1) + Math.cos(t * 0.0012 + f.p * 2) * 8, 3.4, undefined, { tint: hex('#ffe08a'), a })
      }
    }

    // Случайные метеоры на фоне.
    for (const [m0, x, y] of [[1220, 0.42, 0.05], [3680, 0.12, 0.08]] as const) {
      const k = (t - m0) / 520
      if (k > 0 && k < 1) g.sprite(T.strip, W * (x + k * 0.34), H * (y + k * 0.1), W * 0.2 * Math.sin(k * Math.PI), 2.4, { px: 1, r: 0.56, a: Math.sin(k * Math.PI) * 0.8 * Math.max(0.3, night) })
    }

    // Созвездие: нити, звёзды, гравюра. В конце всё закручивается в точку.
    const q = ss(t, 3850, FLASH)
    const pull = 1 - Math.pow(q, 1.6)
    const swirl = q * q * 1.5
    const put = ([x, y]: readonly [number, number]): [number, number] => {
      const [dx, dy] = [(x - to.x) * pull, (y - to.y) * pull]
      return [to.x + dx * Math.cos(swirl) - dy * Math.sin(swirl), to.y + dx * Math.sin(swirl) + dy * Math.cos(swirl)]
    }
    if (t > PEN[0] && t < FLASH + 40) {
      const etch = ss(t, 3280, 3680) * (1 - ss(t, 3900, 4200))
      if (etch > 0) g.sprite(T.etch, to.x, to.y + 2 * K * pull, 200 * K * pull * (0.97 + 0.03 * etch), undefined, { r: swirl, a: etch })
      let s = drawn(t)
      const pulse = 1 + 0.6 * Math.max(0, Math.sin(clamp((t - 3520) / 340) * Math.PI))
      for (const l of legs) {
        if (s <= 0) break
        const k = Math.min(1, s / l.len)
        const [ax, ay] = put(l.a)
        const [bx, by] = put([lerp(l.a[0], l.b[0], k), lerp(l.a[1], l.b[1], k)])
        const [len, an] = [Math.hypot(bx - ax, by - ay), Math.atan2(by - ay, bx - ax)]
        g.sprite(T.thread, ax, ay, len, 9 * pulse, { px: 0, r: an, tint: SKY, a: 0.16 })
        g.sprite(T.thread, ax, ay, len, 2.4 * pulse, { px: 0, r: an, tint: hex('#b9d6ff'), a: 0.95 })
        s -= l.len
      }
      P.forEach((p, i) => {
        const age = t - lit[i]
        if (age < 0) return
        const [x, y] = put(p)
        const pop = 1 + 1.5 * (1 - out3(age / 420))
        const big = (i % 3 ? 26 : 38) * Math.min(1, K / 1.6) * pop * pulse * (0.94 + 0.08 * Math.sin(t * 0.006 + i * 2)) * lerp(0.6, 1, pull)
        g.sprite(T.dot, x, y, big * 0.62, undefined, { tint: SKY, a: 0.26 })
        g.sprite(T.glint, x, y, big * 1.5, undefined, { r: age * 0.0002 })
        g.sprite(T.dot, x, y, big * 0.3, undefined)
      })
    }
    // Падающая звезда — перо.
    if (t > PEN[0] - 460 && t < PEN[1] + 300) {
      const out = 1 - ss(t, PEN[1], PEN[1] + 300)
      for (let i = 80; i > 0; i--) {
        const b = t - i * 3
        if (b < PEN[0] - 460) continue
        const [x, y] = pen(b)
        const k = 1 - i / 80
        g.sprite(T.dot, x, y, 11 * k + 1.5, undefined, { tint: mixPal([SKY], [[1, 0.95, 0.8]], k)[0], a: k * 0.5 * out })
      }
      const [x, y] = pen(t)
      g.sprite(T.glint, x, y, 62 * Math.min(1, K / 1.6) * (1 + 0.14 * Math.sin(t * 0.05)), undefined, { r: t * 0.003, tint: hex('#fff3cf'), a: 1 - ss(t, PEN[1] - 60, PEN[1] + 120) })
      g.sprite(T.dot, x, y, 13, undefined, { a: out })
    }

    // Вспышка — и растёт звезда-знак.
    const f = t - FLASH
    if (f > -90 && f < 620) {
      const k = out3((f + 90) / 190) * (1 - ss(f, 120, 620))
      g.sprite(T.glint, to.x, to.y, W * 1.15 * k, undefined, { r: 0.1 + f * 0.0004, tint: hex('#dcebff') })
      g.sprite(T.glint, to.x, to.y, W * 0.6 * k, undefined, { r: 0.1 + Math.PI / 4, tint: SKY })
      const s = f / 620
      if (s > 0) g.sprite(T.halo, to.x, to.y, to.k * 48 * (0.4 + out3(s) * 2.6), undefined, { tint: SKY, a: 0.6 * (1 - s) })
    }
    if (f > -20 && t < TOUCH) {
      const k = clamp((f + 20) / 330)
      const s = k < 0.7 ? 1.16 * out3(k / 0.7) : lerp(1.16, 1, ss(k, 0.7, 1))
      // Середина звезды у знака — 25,5 из 48.
      g.sprite(T.gem, to.x, to.y + 1.5 * to.k, to.k * 48 * s, undefined, { py: 25.5 / 48, r: lerp(-2.4, turn('.rs-face'), out3(k)) })
    }

    // Число ударило: из звезды брызжут метеоры.
    const s0 = (t - TOUCH - 150) / 1000
    if (s0 > 0 && s0 < 1) {
      g.sprite(T.halo, to.x, to.y, to.k * 48 * (0.8 + out3(s0 / 0.9) * 3), undefined, { tint: SKY, a: 0.6 * (1 - clamp(s0 / 0.9)) })
      for (const m of rays) {
        const k = out3(s0 / 0.85)
        const d = to.k * 48 * (0.42 + m.v * k)
        g.sprite(T.strip, to.x + Math.cos(m.a) * d, to.y + Math.sin(m.a) * d, to.k * 48 * 0.62 * m.s * (1 - k * 0.8), 5 * m.s, { px: 1, r: m.a, tint: m.s > 0.9 ? [1, 1, 1] : SKY, a: 1 - ss(k, 0.72, 1) })
      }
      for (const w of twinkle) {
        const k = clamp((s0 - w.at) / 0.5)
        if (k > 0) g.sprite(T.glint, to.x + Math.cos(w.a) * to.k * 17 * w.d, to.y + Math.sin(w.a) * to.k * 17 * w.d, w.s * 2 * Math.sin(k * Math.PI), undefined, { r: k })
      }
    }
  }
  return { touch: TOUCH, frame, taps: [[PEN[0], 'light'], [2500, 'soft'], [3000, 'soft'], [PEN[1], 'light'], [FLASH, 'medium']] }
}
