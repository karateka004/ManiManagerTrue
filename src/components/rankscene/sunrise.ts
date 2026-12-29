/**
 * Солнце: рассвет на Луне. Прежний знак — Луна — вырастает под ноги; над горизонтом Земля
 * закрывает Солнце, ночная сторона горит городами. Земля сдвигается — первый луч, свет
 * накрывает равнину, и Солнце поднимается на место знака.
 */
import type { Painter } from './art'
import { CORAL, dot, face, heaven, moon, rng, shape } from './flightArt'
import { hex, mixPal, pal, type Rgb, type Tex } from './gl'
import { astronaut, berm, crags, glint, halo, plain, sleeve, strip, visor } from './landArt'
import { rocket, shipArt, type ShipTex } from './ship'
import { clamp, lerp, load, out3, ss, TAU, warm, type Plan, type World } from './world'

/** Первый луч из-за Земли и число на Солнце. */
const DAWN = 2560
const TOUCH = 5000

const FROM = pal('#081c26', '#0d2d37', '#144350', '#1b5966')
const DARK = pal('#04050d', '#0a0d20', '#151a38', '#2b3156')
const DAY = pal('#2a1420', '#4a2430', '#8a4630', '#e08a3c')
const REST = pal('#2a1420', '#3a1c28', '#5a3029', '#7f4a1d')
const SOIL = { night: pal('#070a18', '#18233f', '#3b4f74', '#9db4d0'), day: pal('#2c1330', '#8a3f4a', '#e28f58', '#fff0c0') }
const FIRE = pal('#B5602A', '#EE9427', '#FFD56E', '#FFF1C4')
const LIGHT = hex('#ffd28a')
const white: Rgb = [1, 1, 1]

/* ---------- Земля ---------- */

/** Материки, градусы: долгота от −180, широта от экватора вверх. */
const LAND: number[][] = [
  [-17, 15, -13, 28, -6, 35, 10, 37, 20, 32, 32, 31, 37, 22, 43, 12, 51, 11, 42, -2, 40, -15, 33, -27, 26, -34, 18, -34, 12, -17, 9, -1, 9, 4, -4, 5, -12, 8],
  [-9, 37, -9, 43, -1, 44, -4, 48, 3, 51, 8, 54, 10, 58, 6, 62, 15, 69, 28, 71, 42, 67, 60, 68, 80, 73, 105, 77, 140, 73, 178, 68, 170, 60, 160, 60, 156, 52, 142, 58, 135, 54, 140, 48, 128, 40, 126, 35, 121, 39, 122, 30, 110, 20, 108, 12, 104, 2, 98, 10, 92, 22, 80, 15, 77, 8, 72, 20, 62, 25, 56, 27, 59, 22, 52, 16, 43, 13, 36, 28, 36, 36, 27, 37, 23, 37, 19, 41, 13, 45, 17, 40, 12, 38, 8, 44, 3, 43, 0, 38],
  [-5, 50, -5, 58, 0, 54, 1, 51],
  [46, -13, 50, -16, 47, -25, 44, -21],
  [96, 5, 106, -6, 118, -9, 119, 4, 108, 2],
  [131, 31, 141, 36, 142, 44, 137, 37],
  [114, -22, 122, -17, 131, -11, 137, -16, 142, -11, 153, -27, 149, -38, 138, -35, 129, -32, 115, -35],
  [-168, 66, -150, 71, -120, 70, -95, 72, -80, 73, -65, 62, -56, 52, -66, 44, -75, 36, -81, 26, -84, 30, -97, 26, -97, 18, -88, 16, -83, 9, -95, 15, -106, 22, -114, 30, -124, 41, -124, 48, -135, 58, -152, 59, -165, 55],
  [-79, 8, -62, 10, -50, 0, -35, -7, -39, -17, -48, -27, -58, -38, -66, -46, -68, -55, -74, -50, -71, -30, -76, -14, -81, -5],
  [-55, 60, -45, 60, -22, 70, -20, 80, -60, 82, -68, 76],
]
/** Ночная Земля: океан, материки, огни городов, облака. */
const earth: Painter = (c, w, h) => {
  const r = rng(6)
  c.scale(w / 360, h / 180)
  c.fillStyle = '#0c1c3e'
  c.fillRect(0, 0, 360, 180)
  const paths = LAND.map((a) => {
    const p: [number, number][] = []
    for (let i = 0; i < a.length; i += 2) p.push([a[i] + 180, 90 - a[i + 1]])
    const d = new Path2D()
    const mid = (i: number): [number, number] => [(p[i % p.length][0] + p[(i + 1) % p.length][0]) / 2, (p[i % p.length][1] + p[(i + 1) % p.length][1]) / 2]
    d.moveTo(...mid(0))
    for (let i = 1; i <= p.length; i++) d.quadraticCurveTo(...p[i % p.length], ...mid(i))
    return d
  })
  c.lineWidth = 3.2
  c.strokeStyle = '#143058'
  c.lineJoin = 'round'
  for (const d of paths) c.stroke(d)
  c.fillStyle = '#23505a'
  for (const d of paths) c.fill(d)
  c.save()
  const all = new Path2D()
  for (const d of paths) all.addPath(d)
  c.clip(all)
  for (let i = 0; i < 60; i++) {
    c.fillStyle = i % 3 ? '#1c4350' : '#33665f'
    c.beginPath()
    c.ellipse(r() * 360, 20 + r() * 130, 4 + r() * 14, 2 + r() * 5, r(), 0, TAU)
    c.fill()
  }
  // Города: россыпи вокруг больших.
  for (let i = 0; i < 150; i++) {
    const [x, y] = [r() * 360, 28 + r() * 96]
    for (let j = 0; j < 7; j++) dot(c, x + (r() - 0.5) * 9, y + (r() - 0.5) * 7, 0.28 + r() * 0.62, j % 3 ? '#FFC45E' : '#FFF0C2')
  }
  c.restore()
  c.globalAlpha = 0.34
  c.fillStyle = '#6f8fc4'
  for (let i = 0; i < 26; i++) {
    const [x, y] = [r() * 360, 15 + r() * 150]
    for (let j = 0; j < 4; j++) {
      c.beginPath()
      c.ellipse(x + (r() - 0.5) * 26, y + (r() - 0.5) * 6, 6 + r() * 15, 1.2 + r() * 2.2, (r() - 0.5) * 0.5, 0, TAU)
      c.fill()
    }
  }
  c.globalAlpha = 1
}
/** Корона: длинные перья света, тают наружу. */
const crown: Painter = (c, w) => {
  const m = w / 2
  const r = rng(31)
  const g = c.createRadialGradient(m, m, m * 0.3, m, m, m)
  g.addColorStop(0, 'rgba(255,241,213,.85)')
  g.addColorStop(0.35, 'rgba(255,200,130,.36)')
  g.addColorStop(1, 'rgba(255,170,110,0)')
  c.fillStyle = g
  for (let i = 0; i < 34; i++) {
    const a = ((i + r() * 0.7) / 34) * TAU
    const len = m * (0.5 + Math.pow(r(), 1.7) * 0.5)
    const d = 0.05 + r() * 0.07
    c.beginPath()
    c.moveTo(m + Math.cos(a - d) * m * 0.28, m + Math.sin(a - d) * m * 0.28)
    c.lineTo(m + Math.cos(a) * len, m + Math.sin(a) * len)
    c.lineTo(m + Math.cos(a + d) * m * 0.28, m + Math.sin(a + d) * m * 0.28)
    c.fill()
  }
}
/** Флаг на перекладине. Поле 100×170, древко снизу слева. */
const flag: Painter = (c, w) => {
  c.scale(w / 100, w / 100)
  shape(c, '#CDB4C4', 'M9 4H14V170H9z')
  shape(c, '#F6E7DC', 'M9 4H11.200V170H9z')
  shape(c, '#CDB4C4', 'M9 6H92V9H9z')
  dot(c, 11.500, 4, 4, '#F5B64C')
  shape(c, CORAL, 'M14 9H90C86 20 94 30 90 41S86 58 90 66H14z')
  shape(c, '#B8353A', 'M34 9H42C38 22 46 36 41 48S37 60 41 66H31C35 54 30 44 34 34S36 18 34 9zM66 9H72C68 22 76 36 71 48S67 60 71 66H63C67 54 62 44 66 34S68 18 66 9z')
  shape(c, '#FF8A66', 'M14 9H20C17 24 23 40 18 66H14z')
  dot(c, 52, 37, 16, '#B87A25')
  dot(c, 52, 37, 14.600, '#FFD27A')
  dot(c, 52, 37, 11, '#F5B64C')
  c.strokeStyle = '#7A4704'
  c.lineWidth = 3.4
  c.lineCap = c.lineJoin = 'round'
  c.stroke(new Path2D('M48 30v14M56 30l-8 7.600 9 6.400'))
}
/** Посадочные опоры второй ступени. Поле 200×90, верх — низ корпуса. */
const legs: Painter = (c, w) => {
  c.scale(w / 200, w / 200)
  c.lineCap = 'round'
  const leg = (s: number, lit: string, dark: string) => {
    const x = (v: number) => 100 + v * s
    c.strokeStyle = dark
    c.lineWidth = 4
    c.stroke(new Path2D(`M${x(24)} 34L${x(66)} 58M${x(40)} 4L${x(66)} 58`))
    c.strokeStyle = lit
    c.lineWidth = 7
    c.stroke(new Path2D(`M${x(38)} 2L${x(82)} 80`))
    shape(c, dark, `M${x(66)} 90Q${x(66)} 80 ${x(82)} 80T${x(98)} 90z`)
    shape(c, lit, `M${x(66)} 86Q${x(70)} 80 ${x(82)} 80T${x(96)} 86z`)
  }
  leg(1, '#B87A25', '#7C4A1C')
  leg(-1, '#F5B64C', '#B87A25')
  c.strokeStyle = '#7C4A1C'
  c.lineWidth = 8
  c.stroke(new Path2D('M100 26V78'))
  shape(c, '#B87A25', 'M80 90Q80 79 100 79T120 90z')
}
/** Силуэт ракеты — для тени на грунте. */
const wedge: Painter = (c, w, h) => shape(c, '#fff', `M${w * 0.5} 0C${w * 0.86} ${h * 0.2} ${w * 0.8} ${h * 0.5} ${w * 0.78} ${h * 0.86}L${w} ${h}H0L${w * 0.22} ${h * 0.86}C${w * 0.2} ${h * 0.5} ${w * 0.14} ${h * 0.2} ${w * 0.5} 0z`)

export async function build({ g, W, H, name, from, to, breath, turn }: Plan): Promise<World> {
  const wide = Math.max(W, 390)
  const u = Math.min(wide / 390, H / 800)
  const hz = H * 0.7
  const Re = Math.min(W * 0.21, H * 0.13)
  const Rs = to.k * 16
  const Lr = 330 * u
  const T = {} as Record<ShipTex | 'moon' | 'stars' | 'earth' | 'crown' | 'far' | 'mid' | 'plain' | 'near' | 'suit' | 'arm' | 'visor' | 'flag' | 'legs' | 'wedge' | 'glint' | 'halo' | 'dot' | 'strip', Tex>
  await load(g, T, breath, [
    ['stars', W, H, heaven],
    ['moon', 300, 300, moon, { dpr: 3, mip: true }],
    ['earth', 720, 360, earth, { dpr: 1.6, wrap: true, mip: true }],
    ['crown', Re * 5.4, Re * 5.4, crown, { dpr: 1.4 }],
    ['far', wide * 1.2, H * 0.1, crags({ seed: 5, high: [H * 0.02, H * 0.066], wide: [60, 150], hi: 0.62, lo: 0.2 })],
    ['mid', wide * 1.2, H * 0.07, crags({ seed: 12, high: [H * 0.012, H * 0.04], wide: [70, 190], hi: 0.74, lo: 0.24 })],
    ['plain', wide * 1.2, H * 0.34, plain(8)],
    ['near', wide * 1.14, H * 0.2, berm(3)],
    ...shipArt(Lr, name, true),
    ['legs', 92 * u, 41.4 * u, legs, { dpr: 3 }],
    ['wedge', 60 * u, 200 * u, wedge, { dpr: 1 }],
    ['suit', 84 * u, 126 * u, astronaut((c) => face(c, 'up')), { dpr: 3 }],
    ['arm', 20 * u, 47 * u, sleeve, { dpr: 3 }],
    ['visor', 54 * u, 54 * u, visor, { dpr: 3 }],
    ['flag', 86 * u, 146 * u, flag, { dpr: 3 }],
    ['glint', 160, 160, glint],
    ['halo', 300, 300, halo],
    ['dot', 256, 256, (c, w) => dot(c, w / 2, w / 2, w / 2 - 1, '#fff'), { dpr: 1.5, mip: true }],
    ['strip', 200, 6, strip],
  ])
  warm(g, T, () => {
    g.globe(T.earth, 1, 1, 1, { roll: 0, sun: white, shade: white, rim: white, a: 0.01 })
    g.sun(1, 1, 1, FIRE, { fire: 1, ray: 0, skin: 1, a: 0.01 })
    g.hull(T.skin, 1, 1, 2, { roll: 0, cut: [0, 1], fire: 0, rim: white, py: 1, a: 0.01 })
  })

  const r = rng(14)
  const embers = Array.from({ length: 60 }, (_, i) => ({ a: ((i + r()) / 60) * TAU, v: 0.5 + Math.pow(r(), 1.6) * 2.4, s: 1.6 + r() * 4, wait: r() * 0.12 }))
  const motes = Array.from({ length: 26 }, () => ({ x: r(), y: r(), v: 0.4 + r(), s: 1.4 + r() * 2.6 }))

  const R0 = from.k * 22
  let held = 0
  const frame = (t: number) => {
    g.begin(t)
    if (t < 240) held = turn('.rs-prev')
    /** Свет на равнине и подъём камеры к Солнцу. */
    const day = ss(t, DAWN + 40, DAWN + 1100)
    const pan = Math.pow(ss(t, 3900, TOUCH + 200), 1.4) * H * 0.62
    const sink = (1 - out3((t - 820) / 760)) * H * 0.42 + pan
    const dark = ss(t, 250, 1300)
    const done = ss(t, 3900, TOUCH + 300)

    // Земля и Солнце за ней.
    const drop = (1 - out3((t - 300) / 1200)) * H * 0.5
    const slide = Math.pow(clamp((t - 2230) / 2300), 2.2) * wide * 1.05
    const [ex, ey] = [to.x + slide * 0.86, to.y - drop + slide * 0.5]
    const Rn = lerp(Re * 0.95, Rs * 1.5, ss(t, DAWN, 3700)) * lerp(1, Rs / (Rs * 1.5), ss(t, 3900, TOUCH - 250))
    const [sx, sy] = [to.x, to.y - drop]

    g.glowC = LIGHT
    g.glow = [sx, sy, Re * 3, 0]
    g.sky(mixPal(mixPal(mixPal(FROM, DARK, dark), DAY, day), REST, done), [0, 0.36 + 0.1 * done, 0.6 + 0.18 * done, 0.74 + 0.3 * done], [sx, lerp(sy, hz, 0.35), W * 0.95, 0.42 * day * (1 - done * 0.75)], hex('#ffb35c'))
    g.sprite(T.stars, 0, -H * 0.03 + pan * 0.05, W, H * 1.04, { px: 0, py: 0, a: ss(t, 200, 1000) * lerp(1, 0.32, day) })

    // Свет расходится кругами.
    for (let i = 0; i < 4; i++) {
      const k = out3((t - DAWN - i * 110) / 900)
      if (k > 0) g.sprite(T.dot, sx, sy, 2 * Rn * lerp(1, 1.7 + i * 1.15, k), undefined, { tint: hex(['#ffcf7a', '#ff9f55', '#d8623f', '#9c3b3c'][i]), a: 0.17 * k * (1 - 0.72 * done) })
      const s = (t - DAWN - 60 - i * 150) / 900
      if (i < 3 && s > 0 && s < 1) g.sprite(T.halo, sx, sy, Rn * (1.2 + out3(s) * 8), undefined, { tint: LIGHT, a: 0.5 * (1 - s) })
    }
    // Корона во время затмения.
    const total = ss(t, 1250, 2300)
    if (total > 0 && t < 4300) {
      const a = total * (1 - ss(t, 3000, 4000))
      g.sprite(T.crown, sx, sy, Re * 5.2 * (0.9 + 0.1 * total + 0.02 * Math.sin(t * 0.004)), undefined, { r: t * 0.00006, a })
      g.sprite(T.crown, sx, sy, Re * 4, undefined, { r: 1.4 - t * 0.0001, a: a * 0.8 })
    }
    // Число ударило — из-под знака вырываются языки; сам диск уже рисует знак.
    const s0 = (t - TOUCH - 150) / 1000
    if (s0 > 0 && s0 < 1.1) g.sun(to.x, to.y, Rs * (1 + 0.62 * out3(s0 / 0.28) - 0.75 * ss(s0, 0.3, 1.1)), FIRE, { fire: 1.05 * (1 - ss(s0, 0.35, 1)), ray: 0, skin: 1, a: 1 - ss(s0, 0.75, 1.05) })
    if (t > 1150 && t < TOUCH) g.sun(sx, sy, Rn, FIRE, { fire: lerp(0.62, 1, ss(t, DAWN, 3300)) * (1 - 0.3 * done), ray: ss(t, 4250, 4800), skin: 1 - ss(t, 4400, 4900), turn: -turn('.rs-face'), a: ss(t, 1150, 1500) })

    // Земля.
    if (t < 4500 && t > 250) {
      const near: Rgb = mixPal([hex('#ff8a4a')], [hex('#ffe2a6')], day)[0]
      // Воздух над краем: рыжее кольцо затмения.
      g.sprite(T.dot, ex, ey, Re * 2 * 1.075, undefined, { tint: hex('#c4452e'), a: total })
      g.sprite(T.dot, ex, ey, Re * 2 * 1.04, undefined, { tint: hex('#ff9a55'), a: total })
      g.globe(T.earth, ex, ey, Re, { roll: -1.2 + t * 0.00011, tilt: 0.36, sun: [-0.62, -0.52, lerp(-0.95, 0.1, ss(t, 2700, 4200))], shade: [0.86, 0.86, 0.95], rim: near, edge: 0.5 + 0.5 * total })
    }

    // Первый луч: искра на самом краю Земли.
    const fx = ex - Re * 0.865
    const fy = ey - Re * 0.5
    const pop = out3((t - DAWN) / 150) * (1 - ss(t, DAWN + 420, DAWN + 1000))
    if (pop > 0) {
      const w = Re * 3.6 * pop * (1 + 0.05 * Math.sin(t * 0.03))
      g.sprite(T.glint, fx, fy, w, undefined, { r: 0.2, tint: hex('#fff3d0') })
      g.sprite(T.glint, fx, fy, w * 0.55, undefined, { r: 0.2 + Math.PI / 4, tint: hex('#ffd27a') })
      g.sprite(T.dot, fx, fy, Re * 0.42 * pop, undefined, { tint: hex('#ffe9b0') })
      g.sprite(T.dot, fx, fy, Re * 0.28 * pop)
    }

    // Луна растёт под ноги.
    if (t < 1700) {
      const k = Math.pow(ss(t, 120, 1500), 1.7)
      const R = lerp(R0, wide * 2.3, k)
      const top = lerp(from.y - R0, hz + H * 0.012, ss(t, 120, 1250))
      const l = mixPal([white], [[0.2, 0.29, 0.46]], ss(t, 380, 1150))[0]
      g.sprite(T.moon, lerp(from.x, to.x, k), top + R, R * 2 * 1.015, undefined, { tint: l, r: held - 0.35 * k })
    }

    // Равнина.
    const y0 = hz + sink
    if (t > 780 && y0 < H * 1.35) {
      const p = mixPal(SOIL.night, SOIL.day, day)
      g.glow = [sx, y0 + H * 0.02, W * lerp(0.5, 0.85, day), 0.78 * day]
      const mid = to.x + (t - 2600) * 0.0012
      g.sprite(T.far, mid, y0 + 3, undefined, undefined, { py: 1, pal: p, lift: 0.04 })
      g.sprite(T.mid, to.x + wide * 0.03, y0 + H * 0.016, -wide * 1.2, H * 0.07, { py: 1, pal: p, lift: -0.02 })
      g.sprite(T.plain, to.x, y0 + H * 0.012, undefined, undefined, { py: 0, pal: p })
      g.glow = [sx, y0, W * 0.6, 0.16 * day]

      const tint = mixPal([[0.38, 0.47, 0.74]], [[1, 0.9, 0.78]], day)[0]
      const rim = mixPal([hex('#7fa0d8')], [hex('#fff0bd')], day)[0]
      // Тени тянутся от Солнца к зрителю и укорачиваются.
      const long = lerp(2, 1.05, ss(t, DAWN, 4200))
      const shade = (tex: Tex, x: number, y: number, w: number, h: number) => g.sprite(tex, x, y, w, -h * long, { py: 1, tint: [0.12, 0.03, 0.12], r: -Math.atan((x - sx) / (H * 0.42)) * 0.8, a: 0.62 * day })

      const [rx, ry] = [to.x + wide * 0.29, y0 + H * 0.105]
      const [cx, cy] = [to.x - wide * 0.23, y0 + H * 0.17]
      const [px, py] = [to.x - wide * 0.41, y0 + H * 0.075]
      const glow = g.glow
      g.glow = [0, 0, 1, 0]
      shade(T.wedge, rx, ry, 74 * u, 230 * u)
      shade(T.flag, px, py, 78 * u, 133 * u)
      shade(T.suit, cx, cy, 84 * u, 126 * u)
      g.glow = glow

      g.sprite(T.flag, px, py, 78 * u, undefined, { px: 0.115, py: 1, tint, r: Math.sin(t * 0.006) * 0.012 * (1 - ss(t, 1500, 2600)) })
      // Ракета на опорах: видна вторая ступень.
      const foot = ry - 34 * u
      g.sprite(T.legs, rx, foot - 4 * u, undefined, undefined, { py: 0, tint })
      rocket(g, T, rx, foot + Lr * 0.33, Lr, { turn: -0.5, low: false, up: true, heat: 0, rim, tint, eyes: 'cat' })

      // Кот: смотрит вверх, опускает светофильтр, поднимает лапу.
      const hop = Math.max(0, Math.sin(clamp((t - 3080) / 520) * Math.PI)) * 15 * u + Math.max(0, Math.sin(clamp((t - 3640) / 420) * Math.PI)) * 8 * u
      const k = 84 * u / 100
      const lift = out3((t - 3000) / 380) * 2.5 + (t > 3380 ? Math.sin((t - 3380) * 0.012) * 0.22 : 0)
      const [hx, hy] = [cx, cy - hop - 126 * u]
      g.sprite(T.arm, hx + 24 * k, hy + 80 * k, undefined, undefined, { py: 0.14, r: -0.14 - lift * 0.92, tint: mixPal([tint], [[0.8, 0.7, 0.7]], 0.4)[0] })
      g.sprite(T.suit, cx, cy - hop, undefined, undefined, { py: 1, tint })
      g.sprite(T.arm, hx - 21 * k, hy + 80 * k, undefined, undefined, { py: 0.14, r: 0.16 + lift, tint })
      const down = ss(t, DAWN + 110, DAWN + 380)
      if (down > 0) g.sprite(T.visor, hx, hy + (41 - 33) * k, 66 * k, 66 * k * down, { py: 0, tint: mixPal([tint], [white], down)[0] })

      g.glow = [sx, y0 + H * 0.1, W * 0.5, 0.35 * day]
      g.sprite(T.near, to.x, H * 0.865 + sink * 1.5, undefined, undefined, { py: 0, pal: p, lift: -0.1 })
    }

    // Пылинки в лучах.
    if (day > 0 && done < 1)
      for (const m of motes) {
        const y = ((m.y + t * 0.00003 * m.v) % 1) * H
        g.sprite(T.dot, m.x * W + Math.sin(t * 0.001 * m.v + m.y * 9) * 14, H - y + pan * 0.4, m.s, undefined, { tint: hex('#ffe3a8'), a: day * (1 - done) * 0.75 })
      }

    // Круг света и угли.
    if (s0 > 0 && s0 < 1.1) {
      for (const d of [0, 0.13]) if (s0 > d) g.sprite(T.halo, to.x, to.y, Rs * (2.4 + out3((s0 - d) / 0.95) * 8), undefined, { tint: LIGHT, a: 0.7 * (1 - clamp((s0 - d) / 0.95)) })
      for (const e of embers) {
        const k = out3((s0 - e.wait) / 0.85)
        const a = e.a + k * 0.35
        const d = Rs * (1.1 + e.v * k)
        if (k > 0) g.sprite(T.dot, to.x + Math.cos(a) * d, to.y + Math.sin(a) * d, e.s * (1 - k * 0.7), undefined, { tint: hex(e.s > 3 ? '#ffd27a' : '#ff9a45'), a: 1 - ss(k, 0.75, 1) })
      }
    }
  }
  return { touch: TOUCH, frame, taps: [[1200, 'soft'], [DAWN, 'medium'], [3300, 'light']] }
}
