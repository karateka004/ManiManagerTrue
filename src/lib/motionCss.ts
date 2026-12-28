import { spring, type Move, type MoveId } from './motion'

/**
 * Таблица движения (lib/motion) → CSS: переменные `--mo-*` и, если есть перелёт,
 * ключевые кадры. Для сборки (scripts/motion-css.mjs → styles/motion-tokens.css) и для
 * «Мастерской движения», которая подменяет их на ходу. В стартовый код не импортировать.
 */

/** То, что ведёт CSS. `keys` — имя анимации и её кадр при доле пути p; без них — переход (transition). */
const px = (v: number) => `${+v.toFixed(3)}px`
const fade = (p: number) => +Math.min(1, Math.max(0, p)).toFixed(4)
const slide = (axis: 'x' | 'y', sign: number) => (p: number, d: number) => {
  const v = px(sign * d * (1 - p))
  return `opacity:${fade(p)};transform:translate3d(${axis === 'x' ? `${v},0` : `0,${v}`},0)`
}
const CSS_MOVES: Partial<Record<MoveId, [string, (p: number, d: number) => string][]>> = {
  tab: [['tab-in-r', slide('x', 1)], ['tab-in-l', slide('x', -1)]],
  deep: [['tab-in-deep', slide('x', 1)]],
  back: [['tab-in-back', slide('x', -1)]],
  rise: [['rise-in', slide('y', 1)]],
  toast: [['toast-in', slide('y', 1)]],
  odo: [],
  capsule: [],
  fold: [],
  pill: [],
}

/** Перелёт возможен у того, что ведут ключевые кадры; ушедшей шторке и листанию проскакивать некуда. */
export const canBounce = (id: MoveId) =>
  id !== 'sheetOut' && id !== 'swipe' && (!CSS_MOVES[id] || CSS_MOVES[id]!.length > 0)

const bezier = ([x1, y1, x2, y2]: readonly number[]) => (u: number) => {
  let a = 0
  let b = 1
  for (let i = 0; i < 22; i++) {
    const t = (a + b) / 2
    if (3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3 < u) a = t
    else b = t
  }
  return 3 * (1 - a) ** 2 * a * y1 + 3 * (1 - a) * a * a * y2 + a ** 3
}

/** Ближайшая cubic-bezier с y в пределах 0…1 — такую WebKit отдаёт композитору. */
export function fitEase(m: Move): readonly [number, number, number, number] {
  if (m.ease) return m.ease
  const at = spring({ ...m, b: 0 })
  const u = [0.05, 0.1, 0.18, 0.28, 0.4, 0.55, 0.7, 0.85]
  const want = u.map(at)
  const miss = (c: number[]) => {
    const f = bezier(c)
    return u.reduce((e, x, i) => e + (f(x) - want[i]) ** 2, 0)
  }
  let best = [0.2, 0.8, 0.3, 1]
  let err = miss(best)
  for (let step = 0.24; step > 0.004; step /= 2) {
    for (let moved = true; moved; ) {
      moved = false
      for (let i = 0; i < 4; i++)
        for (const d of [step, -step]) {
          const c = [...best]
          c[i] = Math.min(1, Math.max(0, c[i] + d))
          const e = miss(c)
          if (e < err - 1e-9) {
            best = c
            err = e
            moved = true
          }
        }
    }
  }
  return best.map((v) => +v.toFixed(3)) as unknown as readonly [number, number, number, number]
}

/** Задержка между соседями в каскаде строк и в барабанах цифр, мс. */
const STAGGER: Partial<Record<MoveId, number>> = { rise: 24, odo: 25 }

export function motionCss(table: Record<MoveId, Move>, rate = 1): string {
  const vars: string[] = []
  const keys: string[] = []
  for (const id of Object.keys(CSS_MOVES) as MoveId[]) {
    const m = table[id]
    const frames = CSS_MOVES[id]!
    const bounce = (m.b ?? 0) > 0 && frames.length > 0
    vars.push(`--mo-${id}: ${Math.round(m.ms / rate)}ms;`)
    vars.push(`--mo-${id}-e: ${bounce ? 'linear' : `cubic-bezier(${fitEase(m).join(', ')})`};`)
    if (m.d !== undefined && id !== 'capsule') vars.push(`--mo-${id}-d: ${m.d}px;`)
    if (STAGGER[id]) vars.push(`--mo-${id}-step: ${STAGGER[id]! / rate}ms;`)
    if (!bounce) continue
    // Перелёт — готовыми кадрами с прямыми отрезками: их WebKit ведёт композитором.
    const at = spring(m)
    const n = Math.max(12, Math.ceil(m.ms / 14))
    for (const [name, css] of frames) {
      const rows = Array.from({ length: n + 1 }, (_, i) => `${+((100 * i) / n).toFixed(2)}%{${css(at(i / n), m.d ?? 0)}}`)
      keys.push(`@keyframes ${name}{${rows.join('')}}`)
    }
  }
  return `:root {\n  ${vars.join('\n  ')}\n}\n${keys.length ? keys.join('\n') + '\n' : ''}`
}
