/**
 * Полёт на Луну: всё, что рисуется в холст (gl.ts), — функция времени. Перемотали,
 * поставили на паузу или свернули приложение — кадр тот же, что был бы и без этого.
 * Высоты и скорости — в долях экрана, размеры ракеты — в долях её длины `L`.
 */
import * as art from './art'
import * as fa from './flightArt'
import { hex, mixPal, pal, type Look, type Rgb, type Stage, type Tex } from './gl'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Доля пути от a до b, концы плавные. */
const ss = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const out3 = (k: number) => 1 - Math.pow(1 - clamp(k), 3)

/** Отрыв от стола, разделение ступеней, число на Луне. */
export const LIFT = 950
const SPLIT = 3720
/** Вторая ступень вышла на орбиту, Луна встала на место. */
const JOIN = 4820
export const TOUCH = 6050

/** Скорость камеры, экранов в секунду: её интеграл — высота. */
const SPEED: [number, number][] = [[LIFT, 0], [1500, 0.5], [2200, 1.9], [2800, 3], [3400, 2.5], [4200, 0.9], [5200, 0.2], [TOUCH, 0]]
function height(t: number): number {
  let h = 0
  for (let i = 1; i < SPEED.length; i++) {
    const [a, u] = SPEED[i - 1]
    const [b, v] = SPEED[i]
    if (t <= a) break
    const e = Math.min(t, b)
    h += ((e - a) / 1000) * (u + (lerp(u, v, (e - a) / (b - a)) - u) / 2)
  }
  return h
}

const DUSK = pal('#1d1445', '#4a2f78', '#a05f86', '#f0a878')
const NIGHT = pal('#061620', '#0b2734', '#17505f', '#4f98a0')
const CLOUD = { high: pal('#241f5c', '#54539a', '#9a92c8', '#e6d6ee'), dusk: pal('#3d2a6a', '#8a5a94', '#e39a94', '#ffe0bc'), night: pal('#0b2a38', '#1f5868', '#559aa5', '#b4dcdc'), lit: pal('#0e3342', '#2d7180', '#86c2c8', '#f0faf6') }
const SMOKE = pal('#5b3f78', '#a5819f', '#e6c9c0', '#fff6ea')
const FIRE = pal('#e2452f', '#ff8a2e', '#ffc94d', '#fff3cf')
const ION = pal('#2f7f9e', '#5fc3cf', '#b8f0ea', '#ffffff')
const MOONDUST = pal('#6f8494', '#a5b3c0', '#dce4ea', '#ffffff')
const WARM = hex('#ffb066')

/** Облака на пути: рисунок, x, ширина (доли экрана), близость, когда проходит середину, перед ракетой ли. */
const CLOUDS: [number, number, number, number, number, boolean][] = [
  [0, 0.86, 0.5, 0.45, 1950, false], [1, 0.08, 0.62, 0.55, 2080, false], [2, 0.98, 0.7, 0.8, 2210, false], [0, 0.02, 0.8, 1.05, 2300, true],
  [1, 0.7, 0.55, 0.6, 2420, false], [2, 0.2, 0.66, 0.75, 2480, false], [0, 1.02, 0.95, 1.2, 2560, true], [1, -0.04, 1.0, 1.35, 2680, true], [2, 0.55, 0.8, 0.7, 2720, false],
]

export interface Flight {
  /** Нос ракеты и место на корпусе, куда садится прежний знак. */
  nose: number
  badge: number
  /** Догрузить небо, облака и Луну, пока читают приглашение. */
  rest: () => Promise<void>
  /** ask — мс приглашения, t — мс полёта (до старта — null), hold — палец на экране 0…1. */
  frame: (ask: number, t: number | null, hold: number) => void
}

export async function buildFlight(g: Stage, W: number, H: number, name: string, moonR: number, clear: number, breath: () => Promise<void>): Promise<Flight> {
  const cx = W / 2
  const deck = H * (H < 480 ? 0.93 : 0.83)
  // Нос — ниже приглашения: на низком экране и с крупным шрифтом ракета меньше.
  const L = Math.min(H * (H < 480 ? 0.42 : 0.4), (deck - 38 - clear - 12) / 1.075)
  const base = deck - 38 - L * 0.075
  const wide = Math.max(W, 390)
  const [mx, my] = [cx, H * 0.38]

  const T = {} as Record<'far' | 'mid' | 'pad' | 'tower' | 'arm' | 'skin' | 'fin' | 'bell' | 'cat' | 'joy' | 'shut' | 'puff' | 'puff2' | 'c0' | 'c1' | 'c2' | 'bank' | 'r0' | 'r1' | 'r2' | 'stars' | 'moon' | 'lamp' | 'dot' | 'beam', Tex>
  const load = async (...list: [keyof typeof T, number, number, art.Painter, { dpr?: number; wrap?: boolean; mip?: boolean }?][]) => {
    for (const [k, w, h, p, o] of list) {
      T[k] = g.tex(w, h, p, o)
      await breath()
    }
  }
  await load(
    ['far', W * 1.08, H * 0.46, art.roofs({ seed: 4, top: 62, jitter: 24, width: [17, 25], tones: ['#B87792', '#A26A8E', '#95608A', '#95608A'], lit: 0.22, win: 3.2 })],
    ['mid', W * 1.14, H * 0.42, art.roofs({ seed: 11, top: 74, jitter: 26, width: [34, 45], tones: ['#8A5C92', '#5F4078', '#7C3A58', '#D07068'], lit: 0.42, win: 6.5 })],
    ['pad', wide * 1.14, H - deck + 60 + H * 0.12, fa.pad],
    ['tower', L * 0.27, L * 1.19, fa.tower],
    ['arm', L * 0.2, L * 0.057, fa.arm, { dpr: 3 }],
    ['skin', 512, 512, fa.skin(name), { dpr: 2, wrap: true, mip: true }],
    ['fin', L * 0.2, L * 0.3, fa.fin, { mip: true, dpr: 3 }],
    ['bell', L * 0.15, L * 0.096, fa.bell, { mip: true, dpr: 3 }],
    ['cat', L * 0.19, L * 0.19, fa.pilot('open'), { mip: true, dpr: 4 }],
    ['joy', L * 0.19, L * 0.19, fa.pilot('joy'), { mip: true, dpr: 4 }],
    ['shut', L * 0.19, L * 0.19, fa.pilot('shut'), { mip: true, dpr: 4 }],
    ['puff', 150, 150, fa.wisp(3)],
    ['puff2', 150, 150, fa.wisp(8)],
    ['c0', 300, 170, fa.cumulus(1)],
    ['stars', W, H, fa.heaven],
    ['lamp', 40, 40, fa.lamp],
    ['dot', 24, 24, fa.disc],
    ['beam', W * 0.34, H * 0.8, fa.beam, { dpr: 1 }],
    ['moon', moonR * 2, moonR * 2, fa.moon, { dpr: 3, mip: true }],
  )
  /**
   * Первый показ рисунка и шейдера видеокарта готовит сама — и встаёт на сотню миллисекунд. Показываем
   * всё загруженное заранее, точкой в углу: следующий кадр её закрасит.
   */
  const warm = () => {
    g.begin(0)
    for (const t of Object.values(T)) {
      g.sprite(t, 1, 1, 2, 2, { a: 0.01 })
      g.sprite(t, 1, 1, 2, 2, { a: 0.01, pal: SMOKE })
    }
    g.flame(1, 1, 2, 2, FIRE, 0.5, 0, 0.01)
  }
  warm()
  const rest = async () => {
    await load(
      ['c1', 330, 180, fa.cumulus(4)],
      ['c2', 280, 190, fa.cumulus(7)],
      ['bank', wide * 1.1, H * 1.5, fa.bank, { dpr: 1.3 }],
      ['r0', wide * 1.1, 200, fa.ridge(3, 26)],
      ['r1', wide * 1.1, 240, fa.ridge(9, 44)],
      ['r2', wide * 1.15, H * 0.5, fa.ridge(14, 74), { dpr: 1.5 }],
    )
    warm()
  }

  // Клубы у стола: вырываются разом и потом расползаются.
  const r = fa.rng(5)
  const ground = Array.from({ length: 40 }, (_, i) => {
    const side = i % 2 ? 1 : -1
    return { at: 150 + Math.pow(r(), 1.4) * 900, dx: side * (0.05 + Math.pow(r(), 0.8) * 0.62) * wide, up: Math.pow(r(), 1.6) * H * 0.13, s: (0.2 + r() * 0.26) * wide, spin: (r() - 0.5) * 1.6, front: r() > 0.42, two: r() > 0.5 }
  })
  const trail = Array.from({ length: 120 }, (_, i) => ({ at: LIFT + 40 + i * 22, dx: (r() - 0.5) * 2, s: 0.7 + r() * 0.8, spin: (r() - 0.5) * 3, two: r() > 0.5 }))
  const burst = Array.from({ length: 26 }, (_, i) => ({ a: -Math.PI * (0.04 + (0.92 * (i + r() * 0.8)) / 26), v: 0.55 + r() * 0.6, s: 0.09 + r() * 0.13, spin: (r() - 0.5) * 3, two: r() > 0.5, wait: r() * 0.16 }))
  /** Лунная пыль от удара числа. */
  const dust = Array.from({ length: 34 }, (_, i) => ({ a: ((i + r() * 0.8) / 34) * Math.PI * 2, v: 0.35 + r() * 0.9, s: 0.05 + r() * 0.12, spin: (r() - 0.5) * 4, two: r() > 0.5 }))

  /** Низ корпуса на экране и длина ракеты до разделения. */
  const len = (t: number) => L * (1 - 0.14 * ss(t, 1500, 3400))
  const foot = (t: number) => base - H * (0.012 * Math.pow(ss(t, LIFT, 1500), 2) + 0.12 * ss(t, 1150, 2900))
  const roll = (t: number) => Math.PI * 2 * ss(t, 1250, 3150) + 0.5 * ss(t, 3300, 4600)
  const fire = (t: number) => (t < 180 ? 0 : t < LIFT ? 0.34 + 0.2 * out3((t - 180) / 260) : 0.54 + 0.46 * ss(t, LIFT, 1500)) * (1 - ss(t, SPLIT - 130, SPLIT - 40))
  const ion = (t: number) => ss(t, SPLIT + 150, SPLIT + 420)

  /** Луна спускается навстречу: середина и радиус. */
  const moonAt = (t: number): [y: number, R: number] => {
    const R = moonR * lerp(1.24, 1, ss(t, 3900, JOIN))
    return [lerp(-R * 1.5, my, ss(t, SPLIT - 60, JOIN)), R]
  }
  /** Орбита: наклонный эллипс, `a` убывает — по экрану против часовой. */
  const TILT = -0.34
  const ring = (a: number): [number, number] => {
    const [ex, ey] = [Math.cos(a) * moonR * 1.62, Math.sin(a) * moonR * 0.62]
    return [mx + ex * Math.cos(TILT) - ey * Math.sin(TILT), my + ex * Math.sin(TILT) + ey * Math.cos(TILT)]
  }
  /** Вторая ступень после разделения: дугой на орбиту, виток вокруг Луны и прочь. Точка — середина ступени. */
  const l0 = len(SPLIT)
  const from = [cx, foot(SPLIT) - l0 * 0.66]
  const [jx, jy] = ring(0)
  const [kx, ky] = ring(-0.02)
  const kd = Math.hypot(kx - jx, ky - jy)
  const lead = [jx - ((kx - jx) / kd) * H * 0.075, jy - ((ky - jy) / kd) * H * 0.075]
  const orbit = (t: number): [x: number, y: number, len: number, depth: number] => {
    if (t < JOIN) {
      // Кривая Безье: старт — вверх, финиш — по касательной к орбите.
      const u = Math.pow(clamp((t - SPLIT - 160) / (JOIN - SPLIT - 160)), 1.5)
      const v = 1 - u
      const q = (p0: number, p1: number, p2: number, p3: number) => v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3
      return [q(from[0], from[0], lead[0], jx), q(from[1], from[1] - H * 0.13, lead[1], jy), lerp(l0, L * 0.21, ss(t, SPLIT + 160, JOIN - 60)), 1]
    }
    const a = (-Math.PI * 1.5 * (t - JOIN)) / (TOUCH - 150 - JOIN)
    const away = ss(t, TOUCH + 40, TOUCH + 760)
    const [ox, oy] = ring(a)
    return [ox + away * W * 0.5, oy - away * H * 0.34, L * (0.21 + 0.04 * Math.sin(a)) * (1 - away * 0.45), Math.sin(a) || -1]
  }

  /** Перья: четыре вокруг корпуса; ближние — поверх него. */
  const fins = (x: number, y: number, l: number, turn: number, r0: number, near: boolean) => {
    for (let i = 0; i < 4; i++) {
      const a = turn + Math.PI / 4 + (i * Math.PI) / 2
      const [s, c] = [Math.sin(a), Math.cos(a)]
      if (c > 0 !== near) continue
      const root = 0.092 * l * s
      const w = 0.19 * l * s
      const lit = clamp(0.72 + (s < 0 ? 0.28 : -0.12) + (near ? 0.05 : -0.24), 0.4, 1)
      const [dx, dy] = [root, -0.235 * l]
      const px = x + dx * Math.cos(r0) - dy * Math.sin(r0)
      const py = y + dx * Math.sin(r0) + dy * Math.cos(r0)
      g.sprite(T.fin, px, py, w, l * 0.29, { px: 0, py: 0, r: r0, tint: [lit, lit * (near ? 0.97 : 0.86), lit] })
    }
  }

  /** Ракета целиком или одна ступень; (x, y) — низ корпуса, `up` — рисовать ли верх. */
  const rocket = (x: number, y: number, l: number, o: { turn: number; r?: number; low: boolean; up: boolean; heat: number; rim: Rgb; eyes: Tex; cut?: number }) => {
    const r0 = o.r ?? 0
    const at = (v: number, dx = 0): [number, number] => {
      const dy = (v - 1) * l
      return [x + dx * Math.cos(r0) - dy * Math.sin(r0), y + dx * Math.sin(r0) + dy * Math.cos(r0)]
    }
    if (o.low) {
      fins(x, y, l, o.turn, r0, false)
      const [bx, by] = at(0.985)
      g.sprite(T.bell, bx, by, l * 0.155, l * 0.1, { py: 0, r: r0 })
    } else {
      const [bx, by] = at(0.66)
      g.sprite(T.bell, bx, by, l * 0.13, l * 0.075, { py: 0, r: r0 })
    }
    g.hull(T.skin, x, y, l, { roll: o.turn, cut: [o.up ? 0 : 0.664, o.low ? 1 : 0.672], fire: o.heat, rim: o.rim, r: r0, py: 1 })
    if (o.up) {
      // Окно едет вместе с обшивкой и у края сжимается.
      const c = Math.cos(o.turn)
      if (c > 0.05) {
        const [wx, wy] = at(0.345, Math.sin(-o.turn) * 0.112 * l)
        g.sprite(o.eyes, wx, wy, l * 0.182 * c, l * 0.182, { r: r0, a: clamp(c * 6) })
      }
    }
    if (o.low) fins(x, y, l, o.turn, r0, true)
  }

  const frame: Flight['frame'] = (ask, flight, hold) => {
    const t = flight ?? 0
    const clock = ask + t
    g.begin(clock)
    const cam = height(t) * H
    const high = t > 2950
    const f = fire(t)
    const flick = 1 + 0.08 * Math.sin(clock * 0.047) + 0.06 * Math.sin(clock * 0.083)
    const shake = (f > 0 ? 2.6 * (1 - ss(t, 1500, 2900)) * Math.min(1, t / 400) : 0) + hold * 1.1
    const sx = Math.sin(clock * 0.071) * shake
    const sy = Math.cos(clock * 0.093) * shake * 0.6
    const l = len(t)
    const fy = foot(t) + sy
    const nozzle = fy + l * 0.075
    const x = cx + sx
    g.glowC = WARM
    g.glow = [x, nozzle + l * 0.12, l * (0.42 + 0.2 * f), f * 0.95 * flick]

    // Небо.
    if (!high) {
      const k = clamp((height(t) / 2.6) * 0.8)
      g.sky(DUSK, [-0.02 + k * 0.2, 0.3 + k * 0.5, 0.62 + k * 0.85, 0.86 + k * 1.2], [x, nozzle, l * 0.95, f * 0.34 * flick], WARM)
      g.sprite(T.stars, 0, cam * 0.1, W, H, { px: 0, py: 0, a: 0.34 + k * 0.4 })
      // Цель видна с самого начала.
      g.sprite(T.moon, W * 0.17, H * 0.115 + cam * 0.06, moonR * 0.42, undefined, { r: -0.3, tint: [1, 0.95, 0.9] })
    } else {
      const dawn = 1 - ss(t, 3300, 5200)
      g.sky(NIGHT, [0.05, 0.42, 0.72, 1.12], [cx, H * 0.86, W * 0.9, 0.2 * dawn], hex('#e8a07c'))
      g.sprite(T.stars, 0, -H * 0.06 + (cam - height(2950) * H) * 0.03, W, H * 1.02, { px: 0, py: 0, a: ss(t, 2950, 3500) })
    }

    if (!high) {
      // Дальние облака плывут и до старта.
      const drift = clock * 0.004
      g.sprite(T.c0, W * 0.16 + drift, H * 0.36 + cam * 0.2, W * 0.42, undefined, { pal: CLOUD.dusk, a: 0.55 })
      g.sprite(T.c0, W * 0.93 + drift * 0.7, H * 0.29 + cam * 0.24, -W * 0.34, W * 0.19, { pal: CLOUD.dusk, a: 0.42 })
      // Прожекторы из-за города.
      for (const [bx, a0, sp] of [[0.1, 0.34, 0.00031], [0.94, -0.42, 0.00026]] as const) g.sprite(T.beam, W * bx, deck - H * 0.1 + cam * 0.5, undefined, undefined, { py: 1, r: a0 + Math.sin(clock * sp + bx * 9) * 0.16, a: 0.75 * (1 - ss(t, 1300, 2000)) })
      g.sprite(T.far, cx, deck - H * 0.27 + cam * 0.42, undefined, undefined, { py: 0 })
      g.sprite(T.mid, cx - W * 0.02, deck - H * 0.185 + cam * 0.66, undefined, undefined, { py: 0 })
      const py = deck - 52 + cam
      const tx = cx + L * 0.335
      const lamp = (Math.sin(clock * 0.0045) + 1) / 2
      g.sprite(T.pad, cx, py, undefined, undefined, { py: 0 })
      const ty = deck - 14 + cam
      g.sprite(T.tower, tx, ty, undefined, undefined, { py: 1 })
      g.sprite(T.lamp, tx + L * 0.005, ty - L * 1.17, 34, 34, { a: 0.2 + lamp * 0.8 })
      // Рукава отходят перед самым стартом.
      const back = ss(t, 240, 820)
      for (const [v, k] of [[0.29, 1], [0.6, 0.86]] as const) g.sprite(T.arm, tx - L * 0.045, base - L * (1 - v) + cam, L * 0.19, L * 0.054, { px: 1, r: back * 1.15 * k, a: 1 })
    }

    const smoke = (front: boolean) => {
      for (const p of ground) {
        const age = t - p.at
        if (p.front !== front || age <= 0) continue
        const k = 1 - Math.exp(-age / 420)
        const y = deck + 6 - p.up * k - age * 0.006 + cam
        g.sprite(p.two ? T.puff2 : T.puff, cx + p.dx * k + Math.sign(p.dx) * age * 0.012, y, p.s * (0.16 + 0.84 * k), undefined, { r: p.spin * k, pal: SMOKE, lift: -0.1 + (front ? 0.04 : -0.06), a: clamp(age / 60) })
      }
    }
    const vents = (n: number, power: number) => {
      // Парение у стола, пока ракета ждёт.
      for (let i = 0; i < n; i++) {
        const c = (ask * 0.00042 + i / n) % 1
        const s = i % 2 ? 1 : -1
        g.sprite(T.puff, cx + s * L * (0.09 + c * 0.24), base + L * 0.03 - c * c * L * 0.06, L * (0.05 + c * 0.13) * power, undefined, { pal: SMOKE, r: c * 2 * s, a: (1 - c) * clamp(c * 8) * 0.8 })
      }
    }

    const cloud = (front: boolean) => {
      if (t < 1500 || t > 3300) return
      for (const [i, px, w, near, when, fr] of CLOUDS) {
        if (fr !== front) continue
        const y = H * 0.42 + (height(t) - height(when)) * H * near
        g.sprite([T.c0, T.c1, T.c2][i], px * W, y, w * wide * (px > 0.5 ? 1 : -1), w * wide * 0.56, { pal: mixPal(CLOUD.dusk, CLOUD.high, ss(t, 1950, 2600)), lift: (near - 0.8) * -0.16, a: 1 })
      }
    }

    if (high) {
      const d = (height(t) - height(3250)) * H
      const lit = ss(t, 4300, 5700)
      const p = mixPal(CLOUD.night, CLOUD.lit, lit)
      const keep = g.glow
      // Свет Луны ложится на гряды.
      if (t > SPLIT) {
        g.glow = [mx, H * 0.74, W * 0.75, 0.42 * lit]
        g.glowC = hex('#dff5f0')
      }
      g.sprite(T.r0, cx + clock * 0.0015, H * 0.6 + d * 0.02, undefined, undefined, { py: 0, pal: p, lift: 0.1 })
      g.sprite(T.r1, cx - clock * 0.002, H * 0.665 + d * 0.045, undefined, undefined, { py: 0, pal: p, lift: 0 })
      g.sprite(T.r2, cx, H * 0.75 + d * 0.085, undefined, undefined, { py: 0, pal: p, lift: -0.12 })
      g.glow = keep
      g.glowC = WARM
    }

    cloud(false)
    smoke(false)
    if (!flight) vents(6, 1 + hold * 0.9)

    // След: клубы остаются там, где их выпустили.
    if (t > LIFT && t < SPLIT + 900)
      for (const p of trail) {
        const age = t - p.at
        if (age <= 0 || age > 1500 || p.at > SPLIT - 120) continue
        // У стола клубы ложатся на крышу, не ниже.
        const y = Math.min(foot(p.at) + len(p.at) * 0.3, p.at < 1700 ? deck + 4 + height(p.at) * H : 1e4) + (height(t) - height(p.at)) * H
        if (y > H * 1.2) continue
        const k = out3(age / 700)
        g.sprite(p.two ? T.puff2 : T.puff, cx + p.dx * L * (0.03 + 0.14 * k), y, L * p.s * (0.16 + 0.34 * k) * (1 - ss(age, 900, 1500)), undefined, { pal: high ? mixPal(SMOKE, CLOUD.lit, 0.5) : SMOKE, r: p.spin * k, lift: -0.08 })
      }

    const rim = high ? hex('#9fe0e4') : hex('#ffb38a')
    const wink = ask % 3400 < 130
    const eyes = t > LIFT || hold > 0.5 || (ask > 900 && ask < 1900) ? T.joy : wink ? T.shut : T.cat

    if (t < SPLIT) {
      if (f > 0) {
        // У стола пламя бьёт в настил, а не сквозь него.
        const room = Math.max(l * 0.17, deck + 12 + cam - nozzle) / (l * 0.72)
        g.flame(x, nozzle + l * 0.012, l * 0.21 * (0.9 + 0.12 * flick), l * 0.72, FIRE, Math.min(f, lerp(room, 1, ss(t, 1500, 1800))) * (0.94 + 0.08 * flick))
      }
      rocket(x, fy, l, { turn: roll(t), low: true, up: true, heat: f, rim, eyes })
    } else {
      // Первая ступень отстаёт и кувыркается вниз.
      const s = (t - SPLIT) / 1000
      if (s < 1.5) rocket(cx - W * 0.16 * s, foot(SPLIT) + H * (0.05 * s + 0.62 * s * s), len(SPLIT), { turn: roll(t), r: -0.75 * s * s - 0.12 * s, low: true, up: false, heat: 0, rim, eyes })
      for (let i = 0; i < 10 && s < 0.7; i++) {
        const a = (i / 10) * Math.PI * 2
        const k = out3(s / 0.7)
        g.sprite(T.puff2, cx + Math.cos(a) * L * 0.3 * k, foot(SPLIT) - len(SPLIT) * 0.32 + Math.sin(a) * L * 0.07 * k + s * H * 0.12, L * 0.12 * (1 - k * 0.6), undefined, { pal: CLOUD.lit, a: 1 - k })
      }

      const [cy, R] = moonAt(t)
      const drawMoon = () => {
        if (t < TOUCH + 20) g.sprite(T.moon, mx, cy, R * 2 * 0.987, undefined, { r: lerp(-0.5, 0, ss(t, 3900, 5600)) })
      }
      const [ox, oy, ol, depth] = orbit(t)
      const [px, py] = orbit(t - 24)
      const dir = Math.atan2(oy - py, ox - px) + Math.PI / 2
      const turn = lerp(0, dir > Math.PI ? dir - Math.PI * 2 : dir, ss(t, SPLIT + 200, SPLIT + 420))
      const tail = (near: boolean) => {
        for (let i = 70; i > 0; i--) {
          const b = t - 34 - i * 8
          if (b < SPLIT + 420) continue
          const [bx, by, bl, bd] = orbit(b)
          if (bd > 0 !== near) continue
          const k = 1 - i / 70
          g.sprite(T.dot, bx, by, bl * 0.1 * (0.15 + k * 0.85), undefined, { tint: [0.55 + 0.4 * k, 0.88 + 0.1 * k, 0.9 + 0.08 * k], a: k * 0.9 })
        }
      }
      const ship = () => {
        // Низ второй ступени — точка (ox, oy) сдвинута вдоль оси.
        const b = ol * 0.5
        const [bx, by] = [ox - Math.sin(turn) * b, oy + Math.cos(turn) * b]
        const n = ol * 0.285
        g.flame(bx + Math.sin(turn) * n, by - Math.cos(turn) * n, ol * 0.13, ol * 0.44 * (0.92 + 0.1 * flick), ION, ion(t), turn)
        rocket(bx, by, ol, { turn: roll(t), r: turn, low: false, up: true, heat: 0, rim, eyes: T.joy })
      }
      if (depth <= 0) {
        tail(false)
        ship()
        drawMoon()
        tail(true)
      } else {
        tail(false)
        drawMoon()
        tail(true)
        ship()
      }
    }

    smoke(true)
    cloud(true)
    // Толща облаков: ракета внутри, огонь просвечивает.
    if (t > 2400 && t < 3700) {
      const y = H * 0.45 + (height(t) - height(2950)) * H
      g.glow[3] *= 0.62
      g.sprite(T.bank, cx, y, undefined, undefined, { pal: mixPal(CLOUD.high, CLOUD.night, ss(t, 2760, 3120)) })
      const s0 = (t - 3090) / 1000
      if (s0 > 0 && s0 < 1.1)
        for (const p of burst) {
          const s = s0 - p.wait
          if (s <= 0) continue
          const k = out3(s / 0.6)
          g.sprite(p.two ? T.puff2 : T.puff, cx + Math.cos(p.a) * W * 0.6 * p.v * k, H * 0.52 + Math.sin(p.a) * H * 0.19 * p.v * k + s * s * H * 1.7, wide * p.s * (1.1 - 0.6 * k), undefined, { pal: CLOUD.lit, r: p.spin * k, a: 1 - ss(s, 0.55, 0.9) })
        }
    }
    // Число ударило в Луну: пыль кольцом.
    const s = (t - TOUCH - 150) / 1000
    if (s > 0 && s < 0.95)
      for (const p of dust) {
        const k = out3(s / 0.8)
        const d = moonR * (0.92 + p.v * k)
        g.sprite(p.two ? T.puff2 : T.puff, mx + Math.cos(p.a) * d, my + Math.sin(p.a) * d, moonR * p.s * 2.4 * (1 - k * 0.72), undefined, { pal: MOONDUST, r: p.spin * k, a: 1 - ss(s, 0.5, 0.95) })
      }
  }

  return { nose: base - L, badge: base - L * 0.655, rest, frame }
}

export type { Look }
