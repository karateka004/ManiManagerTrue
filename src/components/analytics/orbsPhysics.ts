/**
 * Шары «Куда ушло»: физика и материал. Чистый модуль — ни React, ни DOM, поэтому
 * проверяется в Node.
 *
 * Координаты: x — от левого края поля, y — от пола, вверх отрицательные (центр
 * лежащего шара — −r). Высоту поля выбирает сама куча, и пол — единственное, что
 * при этом стоит на месте.
 *
 * Решатель — «малые шаги»: шаг делится на четыре подшага, в каждом сначала сдвиг,
 * потом разведение наложений, скорость — по факту сдвига. Кучи на нём не дрожат, а
 * стоит он меньше импульсного с десятком итераций. Трение — только чтобы качение
 * гасло: шары скатываются и занимают ширину сами. Случайности нет нигде —
 * одинаковые данные ложатся одинаково.
 */

export interface Ball {
  id: string
  /** Радиус сейчас: растёт и уменьшается при смене периода. */
  r: number
  /** К какому радиусу идёт; 0 — исчезает. */
  to: number
  x: number
  y: number
  vx: number
  vy: number
  /** Секунда, когда шар отпускают падать (до неё его нет в мире). После расчёта — когда отпустили на деле. */
  at: number
  /** Уже в мире. */
  in?: boolean
  /** Как быстро меняет размер, px/с. */
  grow?: number
}

/** Запись движения: кадры по 1/60 с, на шар — x, y, r. */
export interface Take {
  n: number
  frames: number
  data: Float32Array
}

export const FPS = 60
export const SUB = 4
export const H = 1 / FPS / SUB
/** Тяжесть, px/с². Поле — 300 px: шар с потолка летит ~0,45 с. */
export const GRAVITY = 2600
/** Быстрее не падаем: иначе удар о пол читается рывком. */
const VMAX = 1500
/** Отскок — только у заметного удара, мелкие гасим: куча не «звенит». */
const BOUNCE = 0.3
const BOUNCE_FROM = 130
/** Слабый уклон к середине: два шара встают рядом по центру, а не где упали. Куче хватает едва заметного. */
const bowl = (n: number) => (n < 4 ? 14 - n * 3 : 1.5)
/** Трение качения: доля скорости вдоль касания, что гаснет за подшаг. */
const RUB = 0.012
/** Просвет между шарами, px: край матового шара не сливается с соседом. */
export const GAP = 0.8
/** Дольше укладка не идёт. */
export const MAX_SECONDS = 2.8
/** С этой секунды мир вязнет: последние миллиметры доползают быстро. */
const THICK_FROM = 1.2
/** Потолок опускается с такой скоростью, px/с. */
const LID = 260
/** Радиус растёт к новому за столько секунд. */
const GROW = 0.36

export interface World {
  balls: Ball[]
  w: number
  /** Тяжесть по осям экрана — от наклона телефона. */
  gx: number
  gy: number
  /** Шар в руке: летит к точке пальца, остальные от него расступаются. */
  held: { id: string; x: number; y: number } | null
  /** Потолок (y, отрицательный); null — открыто: шары падают сверху. */
  top: number | null
  /** Куда потолок опускается: в руке шары поднимаются выше поля, потом их мягко возвращает. */
  lid?: number
  t: number
}

/**
 * Кадр мира: `subs` подшагов по 1/240 с (кадр в 1/60 с — четыре, экран 120 Гц — два).
 * Возвращает самую большую скорость, px/с.
 */
export function step(world: World, thick = 0, subs = SUB): number {
  const { balls, w } = world
  const n = balls.length
  let vmax = 0
  for (let i = 0; i < n; i++) {
    FX[i] = balls[i].x
    FY[i] = balls[i].y
  }
  const lean = bowl(n)
  const rub = Math.min(0.5, RUB + thick)
  const damp = 1 - 0.35 * H
  for (let s = 0; s < subs; s++) {
    world.t += H
    const t = world.t
    if (world.top !== null && world.lid !== undefined) world.top = Math.min(world.lid, world.top + LID * H)
    for (let i = 0; i < n; i++) {
      // Место занято — подождёт: два шара в одной точке разлетелись бы взрывом.
      const b = balls[i]
      if (b.at > t || b.in) continue
      if (balls.some((o) => o !== b && o.in && (o.x - b.x) ** 2 + (o.y - b.y) ** 2 < (o.r + b.r + GAP) ** 2)) b.at = t + H
      else b.in = true
    }
    for (let i = 0; i < n; i++) {
      const b = balls[i]
      if (!b.in) continue
      if (b.r !== b.to) {
        const k = H * (b.grow ?? 200)
        b.r = b.r < b.to ? Math.min(b.to, b.r + k) : Math.max(b.to, b.r - k)
      }
      if (world.held?.id === b.id) {
        // Рука: скорость — к пальцу, с пределом; в давке набирает её постепенно.
        const kx = (world.held.x - b.x) * 24
        const ky = (world.held.y - b.y) * 24
        const v = Math.hypot(kx, ky)
        const f = v > VMAX ? VMAX / v : 1
        b.vx += (kx * f - b.vx) * 0.22
        b.vy += (ky * f - b.vy) * 0.22
      } else {
        b.vx = (b.vx + (world.gx - (b.x - w / 2) * lean) * H) * damp
        b.vy = Math.min(VMAX, (b.vy + world.gy * H) * damp)
      }
      PX[i] = b.x
      PY[i] = b.y
      VX[i] = b.vx
      VY[i] = b.vy
      b.x += b.vx * H
      b.y += b.vy * H
    }
    HITS.length = 0
    for (let it = 0; it < 3; it++) solve(world, it === 0)
    // В давке последнее слово за соседями: шар в руке отступает, а не вминается в них.
    if (world.held) for (let it = 0; it < 6; it++) solve(world, false, it < 3 ? 5 : 1)
    for (let i = 0; i < n; i++) {
      const b = balls[i]
      if (!b.in) continue
      b.vx = Math.max(-VMAX, Math.min(VMAX, (b.x - PX[i]) / H))
      b.vy = Math.max(-VMAX, Math.min(VMAX, (b.y - PY[i]) / H))
    }
    // Отскок: скорость сближения до подшага возвращаем долей BOUNCE.
    for (const h of HITS) {
      const a = balls[h.i]
      const b = h.j < 0 ? null : balls[h.j]
      // Трение качения: вдоль касания скорость понемногу гаснет.
      const ma = weight(world, a)
      const mb = b ? weight(world, b) : 0
      const slip = ((a.vx - (b?.vx ?? 0)) * -h.ny + (a.vy - (b?.vy ?? 0)) * h.nx) * rub
      const q = slip / (ma + mb || 1)
      a.vx += q * ma * h.ny
      a.vy -= q * ma * h.nx
      if (b) {
        b.vx -= q * mb * h.ny
        b.vy += q * mb * h.nx
      }
      const before = h.j < 0 ? VX[h.i] * h.nx + VY[h.i] * h.ny : (VX[h.i] - VX[h.j]) * h.nx + (VY[h.i] - VY[h.j]) * h.ny
      if (before < BOUNCE_FROM) continue
      if (!b) {
        const now = a.vx * h.nx + a.vy * h.ny
        const j = now + before * BOUNCE
        a.vx -= j * h.nx
        a.vy -= j * h.ny
      } else {
        const now = (a.vx - b.vx) * h.nx + (a.vy - b.vy) * h.ny
        const j = now + before * BOUNCE
        const k = j / (ma + mb || 1)
        a.vx -= k * ma * h.nx
        a.vy -= k * ma * h.ny
        b.vx += k * mb * h.nx
        b.vy += k * mb * h.ny
      }
    }
  }
  // Скорость — по сдвигу за кадр: дрожь подшагов глазу не видна.
  for (let i = 0; i < n; i++) {
    const b = balls[i]
    if (!b.in || b.r !== b.to) return VMAX
    vmax = Math.max(vmax, Math.abs(b.x - FX[i]), Math.abs(b.y - FY[i]))
  }
  return (vmax * FPS * SUB) / subs
}

/** Места и скорости до подшага — в общих массивах: шаг ничего не создаёт. */
const PX = new Float64Array(64)
const PY = new Float64Array(64)
const VX = new Float64Array(64)
const VY = new Float64Array(64)
const FX = new Float64Array(64)
const FY = new Float64Array(64)
const HITS: { i: number; j: number; nx: number; ny: number }[] = []

/** Обратная масса; `hand` — во сколько раз тяжелее шар в руке. */
const weight = (world: World, b: Ball, hand = 5) => 1 / (Math.max(60, b.r * b.r) * (world.held?.id === b.id ? hand : 1))

function solve(world: World, note: boolean, hand = 5) {
  const { balls, w, top } = world
  const n = balls.length
  for (let i = 0; i < n; i++) {
    const a = balls[i]
    if (!a.in) continue
    for (let j = i + 1; j < n; j++) {
      const b = balls[j]
      if (!b.in) continue
      const min = a.r + b.r + GAP
      const dx = b.x - a.x
      const dy = b.y - a.y
      if (dx > min || dx < -min || dy > min || dy < -min) continue
      const d2 = dx * dx + dy * dy
      if (d2 >= min * min) continue
      const d = Math.sqrt(d2) || 0.01
      const nx = d2 ? dx / d : 0
      const ny = d2 ? dy / d : 1
      const ma = weight(world, a, hand)
      const mb = weight(world, b, hand)
      const k = (min - d) / (ma + mb || 1)
      a.x -= nx * k * ma
      a.y -= ny * k * ma
      b.x += nx * k * mb
      b.y += ny * k * mb
      if (note) HITS.push({ i, j, nx, ny })
    }
  }
  for (let i = 0; i < n; i++) {
    const a = balls[i]
    if (!a.in) continue
    if (a.x < a.r) {
      a.x = a.r
      if (note) HITS.push({ i, j: -1, nx: -1, ny: 0 })
    } else if (a.x > w - a.r) {
      a.x = w - a.r
      if (note) HITS.push({ i, j: -1, nx: 1, ny: 0 })
    }
    if (a.y > -a.r) {
      a.y = -a.r
      if (note) HITS.push({ i, j: -1, nx: 0, ny: 1 })
    } else if (top !== null && a.y < top + a.r) {
      a.y = top + a.r
      if (note) HITS.push({ i, j: -1, nx: 0, ny: -1 })
    }
  }
}

const clone = (balls: readonly Ball[]): Ball[] => balls.map((b) => ({ ...b }))

/** Остановить мир: размеры — конечные, остаточные наложения разведены, скоростей нет. */
export function calmDown(world: World) {
  for (const b of world.balls) b.r = b.to
  for (let k = 0; k < 90; k++) solve(world, false)
  for (const b of world.balls) {
    b.vx = b.vy = 0
    b.in = true
  }
}

/**
 * Проиграть мир до покоя. В конце — разведение остаточных наложений без движения:
 * последний кадр и есть уложенная куча.
 */
export function settle(from: readonly Ball[], w: number, gx = 0, gy = GRAVITY, top: number | null = null, record = true, lid?: number): { balls: Ball[]; take: Take; seconds: number } {
  const world: World = { balls: clone(from), w, gx, gy, held: null, top, lid, t: 0 }
  const n = from.length
  const max = Math.round(MAX_SECONDS * FPS)
  const data = new Float32Array(record ? (max + 1) * n * 3 : 0)
  const write = (f: number) => {
    if (!record) return
    for (let i = 0; i < n; i++) {
      const b = world.balls[i]
      const o = (f * n + i) * 3
      data[o] = b.x
      data[o + 1] = b.y
      data[o + 2] = b.r
    }
  }
  write(0)
  let calm = 0
  let f = 0
  while (f < max) {
    const late = Math.max(0, world.t - THICK_FROM)
    const v = step(world, late * late * 0.3)
    f++
    write(f)
    calm = v < 7 && (lid === undefined || world.top === lid) ? calm + 1 : 0
    if (calm >= 6) break
  }
  calmDown(world)
  write(f)
  return { balls: world.balls, take: { n, frames: f + 1, data }, seconds: f / FPS }
}

/* ---------- Размеры ---------- */

export interface Sized {
  id: string
  r: number
}

/** Меньше — палец не попадёт, значок не прочитать. */
export const MIN_R = 19

/** Поле до расчёта кучи: столько места она займёт примерно. */
export const guessHeight = (list: readonly Sized[], w: number) => {
  const area = list.reduce((s, x) => s + x.r * x.r * Math.PI, 0)
  return Math.max(2 * Math.max(0, ...list.map((x) => x.r)), list.length > 3 ? area / (w * 0.66) : 0)
}

/** Сколько места отдаём куче: одинокому шару — его рост, десяти — почти квадрат экрана. */
const pileHeight = (n: number) => (n <= 1 ? 190 : n === 2 ? 200 : n === 3 ? 236 : n === 4 ? 256 : 286)
/** Доля поля, занятая шарами: круги разного размера ложатся на 60–72 %. */
const FILL = 0.62

/**
 * Радиусы: площадь — по сумме. Самый большой — не шире трети поля (иначе одна
 * категория на 90 % закрыла бы всё), самый маленький — не мельче MIN_R.
 */
export function sizes(items: readonly { id: string; amount: number }[], w: number): Sized[] {
  const total = items.reduce((s, x) => s + x.amount, 0) || 1
  const big = Math.max(...items.map((x) => x.amount), 1e-9)
  const area = w * pileHeight(items.length) * FILL
  const cap = Math.min(w * (items.length < 3 ? 0.27 : 0.31), 112)
  let k = Math.sqrt(area / Math.PI / total)
  k = Math.min(k, cap / Math.sqrt(big))
  // Мелкие подтянуты до MIN_R и занимают больше своего — остальных ужимаем.
  for (let it = 0; it < 4; it++) {
    const sum = items.reduce((s, x) => s + Math.max(MIN_R, k * Math.sqrt(x.amount)) ** 2 * Math.PI, 0)
    if (sum <= area) break
    k *= Math.sqrt(area / sum)
  }
  return items.map((x) => ({ id: x.id, r: Math.max(MIN_R, k * Math.sqrt(x.amount)) }))
}

/* ---------- Выбор кучи ---------- */

/** Верх кучи: сколько от пола до самого высокого края, px. */
export const heightOf = (balls: readonly Ball[]) => balls.reduce((m, b) => Math.max(m, b.r - b.y), 0)

/**
 * Насколько куча хороша, меньше — лучше: ровный верх без провала у края, середина
 * масс — по центру, большие внизу.
 */
export function ugly(balls: readonly Ball[], w: number): number {
  const N = 16
  let sum = 0
  let left = 0
  let right = 0
  const line: number[] = []
  // Занятая ширина: два шара по центру — не «провал у краёв».
  const x0 = Math.min(...balls.map((b) => b.x - b.r))
  const x1 = Math.max(...balls.map((b) => b.x + b.r))
  for (let i = 0; i < N; i++) {
    const x = x0 + ((i + 0.5) / N) * (x1 - x0)
    let top = 0
    for (const b of balls) {
      const d = Math.abs(x - b.x)
      if (d < b.r) top = Math.max(top, -b.y + Math.sqrt(b.r * b.r - d * d))
    }
    line.push(top)
    sum += top
    if (i < N / 2) left += top
    else right += top
  }
  const mean = sum / N
  let dev = 0
  for (let i = 0; i < N; i++) {
    // Край чуть ниже середины — это холм, а не провал.
    const want = mean * (1.1 - 0.35 * Math.abs((i + 0.5) / N - 0.5) * 2)
    dev += Math.abs(line[i] - want)
  }
  let m = 0
  let mx = 0
  let up = 0
  for (const b of balls) {
    const a = b.r * b.r
    m += a
    mx += a * b.x
    up += a * -b.y
  }
  const h = heightOf(balls)
  return dev / N / h + (Math.abs(left - right) / N / h) * 1.4 + (Math.abs(mx / m - w / 2) / w) * 3 + (up / m / h) * 0.8 + ((x0 + (w - x1)) / w) * 0.5
}

/** Своя «случайность»: от номера, а не от часов. */
function dice(seed: number) {
  let s = (seed * 48271 + 11) % 2147483647
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const TRIES = 9

export interface Pile {
  balls: Ball[]
  take: Take
  seconds: number
  /** Высота кучи, px. */
  height: number
}

/**
 * Первое падение: пробуем несколько порядков и мест броска, играем каждый до покоя
 * и берём самую красивую кучу. Всё — до первого кадра.
 */
export function drop(list: readonly Sized[], w: number): Pile {
  const start = (seed: number): Ball[] => {
    const rnd = dice(seed + 1)
    const order = [...list].sort((a, b) => b.r - a.r || (a.id < b.id ? -1 : 1))
    // Соседей по величине иногда меняем местами: крупные всё равно внизу.
    if (seed > 1) for (let i = 1; i < order.length; i++) if (rnd() < 0.35) [order[i - 1], order[i]] = [order[i], order[i - 1]]
    const side = seed % 2 ? 1 : -1
    const roof = -pileHeight(list.length)
    const out: Ball[] = []
    order.forEach((o, i) => {
      // Крупные — по сторонам от середины, дальше — куда выпало.
      const spread = i === 0 ? 0.24 + rnd() * 0.12 : i === 1 ? 0.2 + rnd() * 0.16 : rnd() * 0.42
      const s = i % 2 ? -side : side
      const x = Math.min(w - o.r, Math.max(o.r, w * (0.5 + s * (list.length === 1 ? 0 : spread))))
      const at = i * (i < 3 ? 0.11 : 0.075) + (i ? 0.02 * rnd() : 0)
      out.push({ id: o.id, r: o.r, to: o.r, x, y: roof - o.r - 24, vx: s * -60 * rnd(), vy: 260, at })
    })
    return out
  }
  let best: Ball[] | null = null
  let score = Infinity
  const tries = list.length < 3 ? 2 : TRIES
  for (let k = 0; k < tries; k++) {
    const from = start(k)
    const end = settle(from, w, 0, GRAVITY, null, false).balls
    const s = ugly(end, w)
    if (s < score) {
      score = s
      best = from
    }
  }
  return pile(settle(best ?? [], w))
}

const pile = (s: { balls: Ball[]; take: Take; seconds: number }): Pile => ({ ...s, height: heightOf(s.balls) })

/**
 * Другой период: кто остался — меняет размер, где лежит, новые падают сверху,
 * исчезнувшие сжимаются до нуля. Лёгкий подскок у каждой попытки свой — берём
 * ту, что улеглась красивее.
 */
export function change(now: readonly Ball[], list: readonly Sized[], w: number): Pile {
  const next = new Map(list.map((x) => [x.id, x.r]))
  const have = new Set(now.map((b) => b.id))
  const roof = -Math.max(heightOf(now), pileHeight(list.length))
  let best: Pile | null = null
  let score = Infinity
  for (let k = 0; k < 6; k++) {
    const rnd = dice(k + 31)
    const from: Ball[] = now.map((b) => {
      const to = next.get(b.id) ?? 0
      const hop = to ? 70 + rnd() * 170 : 0
      return { ...b, to, grow: Math.max(30, Math.abs(to - b.r) / GROW), vx: b.vx + (rnd() - 0.5) * 260, vy: b.vy - hop, at: 0, in: true }
    })
    let i = 0
    for (const x of list) {
      if (have.has(x.id)) continue
      const x0 = Math.min(w - x.r, Math.max(x.r, w * (0.12 + 0.76 * rnd())))
      from.push({ id: x.id, r: x.r, to: x.r, x: x0, y: roof - x.r - 24, vx: 0, vy: 260, at: 0.14 + i++ * 0.09 })
    }
    const s = pile(settle(from, w))
    const u = ugly(s.balls.filter((b) => b.r > 0), w)
    if (u < score) {
      score = u
      best = s
    }
  }
  return best!
}

/** Насколько шары вошли друг в друга, px. */
function overlap(balls: readonly Ball[]) {
  let m = 0
  for (let i = 0; i < balls.length; i++)
    for (let j = i + 1; j < balls.length; j++) m = Math.max(m, balls[i].r + balls[j].r - Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y))
  return m
}

/**
 * Шар отпустили: куча возвращается в поле высотой `h`. Как легли бы сами — первая
 * попытка; заклинило под потолком — встряхиваем и пробуем ещё. Совсем не вышло —
 * все плавно едут на места `home`, где лежали до касания.
 */
export function release(world: World, h: number, home: readonly Ball[]): Pile {
  const { balls, w, gx, gy, top } = world
  for (let k = 0; k < 10; k++) {
    const rnd = dice(k + 71)
    const from = k ? balls.map((b) => ({ ...b, vx: b.vx + (rnd() - 0.5) * 240 * k, vy: b.vy - rnd() * 130 * k })) : balls
    const s = settle(from, w, gx, gy, top, true, -h)
    if (overlap(s.balls) < 0.6) return pile(s)
  }
  const frames = 28
  const n = balls.length
  const data = new Float32Array(frames * n * 3)
  const end = balls.map((b) => ({ ...(home.find((q) => q.id === b.id) ?? b) }))
  for (let f = 0; f < frames; f++) {
    const k = 1 - (1 - f / (frames - 1)) ** 3
    balls.forEach((b, i) => data.set([b.x + (end[i].x - b.x) * k, b.y + (end[i].y - b.y) * k, end[i].r], (f * n + i) * 3))
  }
  return pile({ balls: end, take: { n, frames, data }, seconds: frames / FPS })
}

/** Где был шар i в момент t (секунды) — подхватить пальцем посреди падения. */
export function at(take: Take, i: number, t: number): { x: number; y: number; r: number; vx: number; vy: number } {
  const f = Math.min(take.frames - 1, Math.max(0, t * FPS))
  const a = Math.floor(f)
  const b = Math.min(take.frames - 1, a + 1)
  const k = f - a
  const oa = (a * take.n + i) * 3
  const ob = (b * take.n + i) * 3
  const d = take.data
  const mix = (o: number) => d[oa + o] + (d[ob + o] - d[oa + o]) * k
  return { x: mix(0), y: mix(1), r: mix(2), vx: (d[ob] - d[oa]) * FPS, vy: (d[ob + 1] - d[oa + 1]) * FPS }
}

/**
 * Какие кадры нужны анимации шара i: остальные прямая между соседними повторяет с
 * точностью до `eps` px. Из ~130 кадров остаётся 20–40.
 */
export function keep(take: Take, i: number, eps = 0.35): number[] {
  const { data: d, n, frames } = take
  const out = [0]
  let a = 0
  while (a < frames - 1) {
    let b = a + 1
    // Дальше 24 кадров не прыгаем: поиск остаётся дешёвым.
    for (let c = a + 2; c < Math.min(frames, a + 24); c++) {
      const oa = (a * n + i) * 3
      const oc = (c * n + i) * 3
      let ok = true
      for (let m = a + 1; ok && m < c; m++) {
        const om = (m * n + i) * 3
        const k = (m - a) / (c - a)
        for (let q = 0; q < 3; q++) if (Math.abs(d[oa + q] + (d[oc + q] - d[oa + q]) * k - d[om + q]) > eps) ok = false
      }
      if (!ok) break
      b = c
    }
    out.push(b)
    a = b
  }
  return out
}

/* ---------- Материал ---------- */

type Lch = [l: number, c: number, h: number]

const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

const GRAY: [number, number, number] = [168, 168, 168]
const rgbOf = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim())
  if (!m) return GRAY
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Цвет — в OKLCH: в нём тень того же цвета получается насыщенной, а не серой. */
function lch([r8, g8, b8]: [number, number, number]): Lch {
  const r = toLin(r8 / 255)
  const g = toLin(g8 / 255)
  const b = toLin(b8 / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]
}

/** Обратно в линейные r, g, b (могут чуть выйти за 0…1 — режет вызывающий). */
function unlch([L, C, h]: Lch): [number, number, number] {
  const A = C * Math.cos(h)
  const B = C * Math.sin(h)
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** Повернуть оттенок к цели коротким путём, не дальше чем на `by` радиан. */
function turn(h: number, to: number, by: number) {
  const d = Math.atan2(Math.sin(to - h), Math.cos(to - h))
  return h + Math.sign(d) * Math.min(Math.abs(d), by)
}

export interface Paint {
  /** Ход цвета от глубокой тени к свету: ступени по r, g, b (0…255). */
  ramp: Float32Array
  /** Подпись на шаре: белая или тёмная того же оттенка. */
  ink: string
  /** Тень, которую шар бросает на соседа и на пол, r g b. */
  shade: string
}

/** Ступень, на которой лежит сам цвет категории: столько света приходит в середину шара. */
const BASE = 0.62
/** С белой подписью тело темнее не бывает светлее этого: контраст от 3 : 1. */
const WHITE_L = 0.65

const css = (c: Lch) => `rgb(${inside(c).map((v) => Math.round(255 * toGamma(Math.min(1, Math.max(0, v))))).join(' ')})`

/** Ступеней в ходе цвета; между ними — прямая. */
const STEPS = 64

/** Цвет, которого нет на экране, — гасим насыщенность до ближайшего, что есть: срезанный канал уводил зелёный в синий. */
function inside(c: Lch): [number, number, number] {
  let rgb = unlch(c)
  if (Math.min(...rgb) >= 0 && Math.max(...rgb) <= 1) return rgb
  let lo = 0
  let hi = c[1]
  for (let k = 0; k < 12; k++) {
    const mid = (lo + hi) / 2
    rgb = unlch([c[0], mid, c[2]])
    if (Math.min(...rgb) >= 0 && Math.max(...rgb) <= 1) lo = mid
    else hi = mid
  }
  return unlch([c[0], lo, c[2]])
}

/** Краски шара по цвету категории. Серое остаётся серым: у него нет оттенка. */
export function paintOf(hex: string): Paint {
  const [l0, C, h] = lch(rgbOf(hex))
  const dark = l0 > 0.755
  const L = dark ? l0 : Math.min(l0, WHITE_L)
  // Под белой подписью свет сдержаннее: она начинается у самого блика.
  const lit = dark ? 0.66 : 0.6
  const stops: [number, Lch][] = [
    [0, [L * 0.53, C * 0.92, turn(h, 5.06, 0.28)]],
    [0.32, [L * 0.81, C * 1.1, turn(h, 5.06, 0.1)]],
    [BASE, [L, C * 1.04, h]],
    [0.84, [L + (1 - L) * lit * 0.55, C * 0.88, turn(h, 1.66, 0.09)]],
    [1, [L + (1 - L) * lit, C * 0.56, turn(h, 1.66, 0.14)]],
  ]
  // Ход — кривой без изломов: на большом шаре излом виден полосой.
  const at = (t: number): Lch => {
    let s = 0
    while (s < stops.length - 2 && t > stops[s + 1][0]) s++
    const [t0, a] = stops[s]
    const [t1, b] = stops[s + 1]
    const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])) * k]
  }
  const ramp = new Float32Array((STEPS + 1) * 3)
  for (let i = 0; i <= STEPS; i++) {
    const c: Lch = [0, 0, 0]
    for (let q = -3; q <= 3; q++) {
      const v = at(i / STEPS + q * 0.035)
      for (let z = 0; z < 3; z++) c[z] += v[z] / 7
    }
    const rgb = inside(c)
    for (let q = 0; q < 3; q++) ramp[i * 3 + q] = 255 * toGamma(Math.min(1, Math.max(0, rgb[q])))
  }
  return {
    ramp,
    ink: dark ? css([0.27, Math.min(0.09, C * 0.8), turn(h, 5.06, 0.25)]) : '#fff',
    shade: css([L * 0.42, C * 0.85, turn(h, 5.06, 0.3)]).slice(4, -1),
  }
}

/** Сторона картинки шара, px: свет мягкий, на большом шаре её растягивают без потерь. */
export const TEXEL = 160

let light: { tone: Float32Array; gloss: Float32Array } | null = null

/**
 * Свет на шаре — один на всех, считается один раз. Матовая поверхность: ключевой
 * свет слева сверху с мягким переходом в тень, небо сверху, отсвет от пола снизу,
 * широкий атласный блик без края и тонкий светлый ободок.
 */
function lights() {
  if (light) return light
  const n = TEXEL
  const tone = new Float32Array(n * n)
  const gloss = new Float32Array(n * n)
  const K = unit(-0.46, -0.7, 0.6)
  const F = unit(0.3, 0.93, 0.2)
  const S = unit(K[0], K[1], K[2] + 1)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const nx = ((x + 0.5) / n) * 2 - 1
      const ny = ((y + 0.5) / n) * 2 - 1
      const q = nx * nx + ny * ny
      // За краем — цвет кромки: сглаживание обрезки не ловит пустоту.
      const s = q > 1 ? 1 / Math.sqrt(q) : 1
      const X = nx * s
      const Y = ny * s
      const Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y))
      const key = Math.max(0, (X * K[0] + Y * K[1] + Z * K[2] + 0.42) / 1.42)
      const sky = 0.5 - 0.5 * Y
      const edge = (1 - Z) ** 3
      const floor = Math.max(0, X * F[0] + Y * F[1] + Z * F[2]) ** 2.4
      const spec = Math.max(0, X * S[0] + Y * S[1] + Z * S[2])
      const i = y * n + x
      tone[i] = 0.1 + 0.57 * key ** 1.2 + 0.14 * sky + 0.34 * floor * (0.25 + 0.75 * edge) + 0.13 * spec ** 11
      gloss[i] = 0.1 * spec ** 30 + edge ** 2.6 * (0.16 + 0.4 * sky * sky)
    }
  return (light = { tone, gloss })
}

const unit = (x: number, y: number, z: number) => {
  const d = Math.hypot(x, y, z)
  return [x / d, y / d, z / d]
}

/** Нарисовать шар в пиксели TEXEL × TEXEL (rgba). Край круга режет вызывающий. */
export function paint(out: Uint8ClampedArray, p: Paint) {
  const { tone, gloss } = lights()
  const { ramp } = p
  let seed = 7
  for (let i = 0; i < tone.length; i++) {
    // Зерно в полступени: на широких переходах не видно полос.
    seed = (seed * 16807) % 2147483647
    const grain = seed / 2147483647 - 0.5
    const t = Math.min(STEPS - 0.001, Math.max(0, tone[i] * STEPS))
    const a = t | 0
    const k = t - a
    const g = gloss[i]
    const o = i * 4
    for (let q = 0; q < 3; q++) {
      const v = ramp[a * 3 + q] + (ramp[a * 3 + 3 + q] - ramp[a * 3 + q]) * k
      out[o + q] = v + (255 - v) * g + grain
    }
    out[o + 3] = 255
  }
}
