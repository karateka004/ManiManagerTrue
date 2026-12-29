/**
 * Галактика: ракета уходит дальше звёзд. Прежний знак — звезда — остаётся искрой вдали; туманности,
 * пояс камней, и навстречу поднимается планета с золотым кольцом. Камера отъезжает, планета
 * встаёт знаком, а от удара числа расходится волной её кольцо.
 */
import { spiral, type Painter } from './art'
import { dot, heaven, rng, wisp } from './flightArt'
import { hex, mixPal, pal, type Rgb, type Tex } from './gl'
import { billow, gas, gem, glint, halo, hoop, rock, strip } from './landArt'
import { rocket, shipArt, type ShipTex } from './ship'
import { clamp, lerp, load, out3, ss, TAU, travel, warm, type Plan, type World } from './world'

/** Ракета сворачивает к планете, выходит на виток; число. */
const TURN = 2650
const JOIN = 3450
const TOUCH = 5100

const FROM = pal('#0d1540', '#15215f', '#1c3480', '#23479a')
const DEEP = pal('#070618', '#150e3c', '#3a1f74', '#7a3f9c')
const REST = pal('#0b0a1a', '#1a1440', '#281f5e', '#33297a')
const ROSE = pal('#160d3a', '#4a2580', '#a24fae', '#ffb3c6')
const TEAL = pal('#0c1138', '#1f3f86', '#3a8fb4', '#b6f0e4')
const STONE = pal('#120c30', '#43326e', '#9a7cae', '#ffe2bd')
const DUST = pal('#7C4A1C', '#D9973C', '#F6C869', '#FFF3D3')
const ION = pal('#2f7f9e', '#5fc3cf', '#b8f0ea', '#ffffff')
const GOLD = hex('#ffd98f')

/** Галактика вдали — та же спираль, плашмя. */
const whirl: Painter = (c, w, h) => {
  c.translate(w / 2, h / 2)
  c.rotate(-0.42)
  c.scale(1, 0.4)
  c.translate(-w / 2, -w / 2)
  spiral(c, w, w)
}

/** Скорость камеры, экранов в секунду. */
const SPEED: [number, number][] = [[150, 0], [700, 1.5], [1500, 3], [2300, 2.6], [3000, 0.9], [4200, 0.12], [TOUCH, 0.04]]
/** Туманности: рисунок, цвет, x, ширина (доли), близость, когда проходят середину. */
const NEBULAE: [0 | 1, 'rose' | 'teal', number, number, number, number][] = [
  [0, 'rose', 0.06, 1.0, 0.24, 1150], [1, 'teal', 0.98, 0.9, 0.3, 1350], [1, 'rose', 0.9, 1.1, 0.42, 1900], [0, 'teal', -0.02, 1.0, 0.5, 2050], [0, 'rose', 0.24, 0.8, 0.36, 2500],
]

export async function build({ g, W, H, name, from, to, breath, turn }: Plan): Promise<World> {
  const wide = Math.max(W, 390)
  const u = Math.min(wide / 390, H / 800)
  const L = 400 * u
  /** Туманности и галактика: на лежачем экране — по высоте. */
  const far0 = Math.min(wide, H * 0.62)
  /** Планета-знак: радиус 16,5 из 48. */
  const R1 = to.k * 16.5
  const Rb = Math.min(wide * 0.56, H * 0.3)
  const kb = Rb / 16.5
  const T = {} as Record<ShipTex | 'stars' | 'whirl' | 'n0' | 'n1' | 'rk0' | 'rk1' | 'rk2' | 'gas' | 'far' | 'near' | 'gem' | 'glint' | 'halo' | 'dot' | 'strip' | 'puff', Tex>
  await load(g, T, breath, [
    ['stars', W, H, heaven],
    ['whirl', far0 * 0.92, far0 * 0.6, whirl, { dpr: 1.6 }],
    ['n0', 330, 250, billow(5)],
    ['n1', 330, 250, billow(13)],
    ['rk0', 90, 90, rock(2), { mip: true }],
    ['rk1', 90, 90, rock(7), { mip: true }],
    ['rk2', 90, 90, rock(12), { mip: true }],
    ['gas', 768, 384, gas, { dpr: 1.5, wrap: true, mip: true }],
    ['far', kb * 48, kb * 10, hoop(false), { mip: true }],
    ['near', kb * 48, kb * 10, hoop(true), { mip: true }],
    ...shipArt(L, name),
    ['gem', from.k * 48, from.k * 48, gem, { mip: true }],
    ['glint', 160, 160, glint, { mip: true }],
    ['halo', 300, 300, halo],
    ['dot', 64, 64, (c, w) => dot(c, w / 2, w / 2, w / 2 - 1, '#fff'), { dpr: 2, mip: true }],
    ['strip', 200, 6, strip],
    ['puff', 150, 150, wisp(3)],
  ])
  const white: Rgb = [1, 1, 1]
  warm(g, T, () => {
    g.globe(T.gas, 1, 1, 1, { roll: 0, sun: white, shade: white, rim: white, a: 0.01 })
    g.hull(T.skin, 1, 1, 2, { roll: 0, cut: [0, 1], fire: 0, rim: white, py: 1, a: 0.01 })
    g.flame(1, 1, 2, 2, ION, 0.5, 0, 0.01)
  })
  const rk = [T.rk0, T.rk1, T.rk2]

  const r = rng(6)
  const streaks = Array.from({ length: 46 }, () => ({ x: r(), y: r(), v: 0.5 + r() * 1.3, s: 1.2 + r() * 1.8 }))
  /** Пояс камней: x, близость, когда проходит середину, размер, вращение, рисунок. */
  const belt = Array.from({ length: 34 }, (_, i) => {
    const near = i % 5 === 0 ? 1.25 + r() * 0.5 : 0.45 + r() * 0.5
    const side = r() > 0.5 ? 1 : -1
    // Крупные ближние камни — по бокам, ракета проходит между ними.
    return { x: near > 1 ? 0.5 + side * (0.4 + r() * 0.16) : r() * 1.1 - 0.05, near, when: 1500 + r() * 1500, s: near > 1 ? 74 + r() * 70 : 12 + r() * 34, a: r() * 6, v: (r() - 0.5) * 2.4, n: i % 3 }
  }).sort((a, b) => a.near - b.near)
  const ringRocks = Array.from({ length: 96 }, (_, i) => ({ a: ((i + r()) / 96) * TAU, d: 0.9 + Math.pow(r(), 1.4) * 0.42, s: 0.35 + Math.pow(r(), 2) * 1.15, v: (r() - 0.5) * 3, n: i % 3, w: 0.7 + r() * 1.6 }))

  const far = (t: number) => travel(SPEED, t)
  /** Планета: середина и радиус. */
  const planet = (t: number): [number, number, number] => {
    const k = ss(t, 2950, 3950)
    const R = lerp(Rb, R1, k) * (1 + 0.05 * Math.sin(ss(t, 3900, 4700) * Math.PI))
    const y = lerp(-Rb * 1.7, H * 0.235, out3((t - 1850) / 1150))
    return [lerp(W * 0.66, to.x, k), lerp(y, to.y, k), R]
  }
  /** Виток ракеты — круто наклонён к кольцу. */
  const TILT = -1.02
  const IN = 1.25
  const angle = (t: number) => IN - ((TAU + IN) * (t - JOIN)) / (TOUCH - 60 - JOIN)
  const loopAt = (t: number, a: number): [number, number] => {
    const [px, py, R] = planet(t)
    const [ex, ey] = [Math.cos(a) * R * 1.95, Math.sin(a) * R * 0.7]
    return [px + ex * Math.cos(TILT) - ey * Math.sin(TILT), py + ex * Math.sin(TILT) + ey * Math.cos(TILT)]
  }
  /** Середина ракеты до поворота. */
  const cruise = (t: number): [number, number] => [to.x - W * 0.05 + W * 0.09 * Math.sin((t - 400) * 0.0019), lerp(H * 1.3, H * 0.63, out3((t - 250) / 1300)) - H * 0.03 * ss(t, 1500, TURN)]
  const slope = (f: (t: number) => [number, number], t: number): [number, number] => {
    const [a, b] = [f(t - 6), f(t + 6)]
    return [(b[0] - a[0]) / 12, (b[1] - a[1]) / 12]
  }
  /** Последний виток переходит в прямую: дальше — по касательной, разгоняясь. */
  const EXIT = TOUCH - 120
  const [pe, ve] = [loopAt(EXIT, angle(EXIT)), slope((t) => loopAt(t, angle(t)), EXIT - 6)]
  const span = JOIN - TURN
  const [p0, v0] = [cruise(TURN), slope(cruise, TURN - 6)]
  const [p1, v1] = [loopAt(JOIN, IN), slope((t) => loopAt(t, angle(t)), JOIN + 6)]
  /** Где ракета, её полная длина, перед планетой ли. */
  const craft = (t: number): [x: number, y: number, l: number, depth: number] => {
    if (t < TURN) return [...cruise(t), L, 1]
    if (t < JOIN) {
      // Кривая Эрмита: на обоих концах скорость та же, что у соседних участков.
      const k = (t - TURN) / span
      const [k2, k3] = [k * k, k * k * k]
      const q = (i: 0 | 1) => (2 * k3 - 3 * k2 + 1) * p0[i] + (k3 - 2 * k2 + k) * v0[i] * span + (3 * k2 - 2 * k3) * p1[i] + (k3 - k2) * v1[i] * span
      return [q(0), q(1), lerp(L, planet(JOIN)[2] * 1.18, ss(k, 0, 1)), 1]
    }
    const a = angle(t)
    if (t > EXIT) {
      const d = (t - EXIT) * (1 + (t - EXIT) / 620)
      return [pe[0] + ve[0] * d, pe[1] + ve[1] * d, R1 * (1 - 0.3 * ss(t, EXIT, EXIT + 900)), 1]
    }
    const [x, y] = loopAt(t, a)
    return [x, y, planet(t)[2] * (1 + 0.18 * Math.sin(a)), Math.sin(a) || -1]
  }

  let held = 0
  const frame = (t: number) => {
    g.begin(t)
    if (t < 240) held = turn('.rs-prev')
    const cam = far(t) * H
    const fast = clamp((far(t + 20) - far(t - 20)) / 0.12)
    const deep = ss(t, 200, 1300)
    const done = ss(t, 3900, TOUCH + 200)
    const [px, py, R] = planet(t)
    const seen = ss(t, 1900, 2900)

    g.glow = [0, 0, 1, 0]
    g.sky(mixPal(mixPal(FROM, DEEP, deep), REST, done), [0, 0.42, lerp(0.78, 0.8, done), 1.12], [px, py, Math.max(R * 2.6, W * 0.5), 0.3 * seen * (1 - done * 0.7)], hex('#c58ae0'))
    for (const [k, a] of [[0.05, 0.75], [0.11, 0.5]] as const) {
      const y = (cam * k) % H
      g.sprite(T.stars, k > 0.1 ? W : 0, y, k > 0.1 ? -W : W, H, { px: 0, py: 0, a: a * lerp(1, 0.6, done) })
      g.sprite(T.stars, k > 0.1 ? W : 0, y - H, k > 0.1 ? -W : W, H, { px: 0, py: 0, a: a * lerp(1, 0.6, done) })
    }

    // Прежняя звезда уходит вдаль и остаётся искрой.
    if (t < 1500) {
      const k = Math.pow(ss(t, 220, 1150), 0.8)
      const s = lerp(1, 0.02, k)
      const [x, y] = [lerp(from.x, W * 0.72, k * k), lerp(from.y, H * 0.12, k) + cam * 0.05]
      if (s > 0.06) g.sprite(T.gem, x, y + 1.5 * from.k * s, from.k * 48 * s, undefined, { py: 25.5 / 48, r: held + k * 4 })
      const f = ss(t, 850, 1100) * (1 - ss(t, 1250, 1500) * 0.7)
      g.sprite(T.glint, x, y, 90 * f, undefined, { r: 0.2, tint: hex('#cfe2ff') })
    }

    // Галактика на дальнем плане.
    const w = ss(t, 700, 1500)
    if (w > 0) g.sprite(T.whirl, W * 0.2, H * 0.1 + cam * 0.034, undefined, undefined, { r: t * 0.00003, a: w * lerp(0.95, 0.4, done) })

    // Туманности.
    for (const [n, ink, x, size, near, when] of NEBULAE) {
      const y = H * 0.45 + (far(t) - far(when)) * H * near
      if (y < -H * 0.5 || y > H * 1.5) continue
      const a = ss(t, 350, 900) * (1 - 0.6 * done)
      g.sprite(n ? T.n1 : T.n0, x * W, y, size * far0 * (x > 0.5 ? -1 : 1), size * far0 * 0.76, { pal: ink === 'rose' ? ROSE : TEAL, lift: (near - 0.4) * -0.4, a })
      for (let i = 0; i < 3; i++) g.sprite(T.glint, x * W + (i - 1) * size * far0 * 0.17, y + Math.sin(i * 5 + when) * size * far0 * 0.16, 20 + i * 7, undefined, { a: a * (0.5 + 0.5 * Math.sin(t * 0.005 + i * 2 + when)) })
    }
    // Штрихи скорости.
    if (fast > 0.05)
      for (const s of streaks) {
        const y = ((s.y * H * 1.4 + cam * s.v) % (H * 1.4)) - H * 0.2
        g.sprite(T.strip, s.x * W, y, 130 * fast * s.v, s.s, { px: 1, r: Math.PI / 2, tint: hex('#d9ccff'), a: 0.6 * fast })
      }

    const stones = (front: boolean) => {
      for (const s of belt) {
        if (s.near > 1 !== front) continue
        const y = H * 0.45 + (far(t) - far(s.when)) * H * s.near
        if (y < -160 || y > H + 160) continue
        const size = s.s * u * (s.near > 1 ? 1 : 0.6 + s.near * 0.6)
        g.sprite(rk[s.n], s.x * W, y, size, undefined, { r: s.a + t * 0.001 * s.v, pal: STONE, lift: s.near > 1 ? -0.12 : 0.02 })
      }
    }
    stones(false)

    // Планета с кольцом.
    const k = R / 16.5
    const lean = (-18 * Math.PI) / 180
    /** Кольцо разлетается от удара числа. */
    const s0 = (t - TOUCH - 150) / 1000
    const blast = out3(s0 / 0.95)
    const gone = 1 - ss(s0, 0.55, 0.95)
    const crowd = ss(t, 1900, 2400) * (s0 > 0 ? gone : 1)
    const rocks = (near: boolean) => {
      if (crowd <= 0) return
      for (const q of ringRocks) {
        const a = q.a + t * 0.00042 * (1.3 - q.d * 0.4)
        if (Math.sin(a) > 0 !== near) continue
        const d = (22.4 * q.d + blast * 26 * q.w) * k
        const [ex, ey] = [Math.cos(a) * d, Math.sin(a) * d * 0.3214]
        const size = q.s * k * (1 + 0.35 * Math.sin(a)) * lerp(1.25, 1, ss(R, R1, Rb)) * (1 + blast * 0.6)
        g.sprite(rk[q.n], px + ex * Math.cos(lean) - ey * Math.sin(lean), py + 0.5 * k + ex * Math.sin(lean) + ey * Math.cos(lean), size, undefined, { r: q.a * 3 + t * 0.001 * q.v, pal: DUST, lift: near ? 0.08 : -0.24, a: crowd })
      }
    }
    const hoops = (near: boolean) => g.sprite(near ? T.near : T.far, px, py + 0.5 * k, 48 * k, 10 * k, { py: near ? 0 : 1, r: lean })
    const world = () => {
      if (t < 1850) return
      if (t < TOUCH) hoops(false)
      rocks(false)
      if (t < TOUCH) g.globe(T.gas, px, py, R, { roll: 1.1 + t * 0.00034, tilt: -lean, sun: [-0.66, -0.42, 0.52], shade: [0.6, 0.5, 0.78], rim: hex('#e3d4ff'), edge: 0.75, band: 0.9 })
      if (t < TOUCH) hoops(true)
      rocks(true)
    }

    // Ракета.
    const [x, y, l, depth] = craft(t)
    const [bx, by] = craft(t - 20)
    const flight = Math.atan2(y - by, x - bx) + Math.PI / 2
    // До поворота камера летит вместе с ракетой: наклон — от бокового сноса.
    const lazy = Math.atan(slope(cruise, t)[0] * 0.9)
    const aim = flight > Math.PI ? flight - TAU : flight
    const dir = t < TURN ? lazy : lerp(lazy, aim, ss(t, TURN, TURN + 420))
    const flick = 1 + 0.08 * Math.sin(t * 0.047) + 0.06 * Math.sin(t * 0.083)
    const ship = () => {
      if (t > TOUCH + 900) return
      const half = l * 0.336
      const [cx, cy] = [x - Math.sin(dir) * half * 2, y + Math.cos(dir) * half * 2]
      const n = l * 0.285
      const rim = mixPal([hex('#9fd8ff')], [GOLD], seen)[0]
      g.flame(cx + Math.sin(dir) * n, cy - Math.cos(dir) * n, l * 0.14, l * 0.52 * (0.9 + 0.14 * flick), ION, 0.98, dir)
      rocket(g, T, cx, cy, l, { turn: Math.sin(t * 0.0011) * 0.5, r: dir, low: false, up: true, heat: 0, rim, tint: [0.96, 0.92, 1], eyes: t > 1900 && t < 3300 ? 'joy' : t % 2300 < 130 ? 'shut' : 'cat' })
    }
    const tail = (near: boolean) => {
      if (t < TURN + 200) return
      for (let i = 110; i > 0; i--) {
        const b = t - 40 - i * 5
        if (b < TURN + 160) continue
        const [tx, ty, tl, td] = craft(b)
        if (td > 0 !== near) continue
        const q = 1 - i / 110
        g.sprite(T.dot, tx, ty, tl * 0.09 * (0.12 + q * 0.88), undefined, { tint: [0.5 + 0.45 * q, 0.85 + 0.12 * q, 0.94], a: q * 0.55 })
      }
    }
    tail(false)
    if (depth <= 0) {
      ship()
      world()
      tail(true)
    } else {
      world()
      tail(true)
      ship()
    }
    stones(true)

    // Волна по плоскости кольца.
    if (s0 > 0 && s0 < 1.05) {
      for (const d of [0, 0.12]) {
        const q = out3((s0 - d) / 0.9)
        if (q > 0) g.sprite(T.halo, to.x, to.y + 0.5 * k, to.k * 48 * (1 + q * 2.4), to.k * 48 * 0.3214 * (1 + q * 2.4), { r: lean, tint: GOLD, a: 0.85 * (1 - q) })
      }
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU + 0.1
        const q = out3((s0 - (i % 4) * 0.03) / 0.8)
        const d = to.k * (24 + q * 30 * (0.7 + (i % 5) * 0.12))
        const [ex, ey] = [Math.cos(a) * d, Math.sin(a) * d * 0.3214]
        g.sprite(T.puff, to.x + ex * Math.cos(lean) - ey * Math.sin(lean), to.y + ex * Math.sin(lean) + ey * Math.cos(lean), to.k * (5 + (i % 3) * 2) * (1 - q * 0.7), undefined, { pal: DUST, lift: -0.05, r: a + q, a: 1 - ss(q, 0.8, 1) })
      }
    }
  }
  return { touch: TOUCH, frame, taps: [[260, 'light'], [1500, 'soft'], [2100, 'soft'], [TURN, 'light'], [JOIN, 'soft']] }
}
