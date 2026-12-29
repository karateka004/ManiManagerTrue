/** Общее для сцен рангов: плавные доли, загрузка рисунков, спутник вокруг тела. */
import type { Painter } from './art'
import { pal, type Rgb, type Stage, type Tex } from './gl'

export const TAU = Math.PI * 2
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Доля пути от a до b, концы плавные. */
export const ss = (t: number, a: number, b: number) => {
  const k = clamp((t - a) / (b - a))
  return k * k * (3 - 2 * k)
}
export const out3 = (k: number) => 1 - Math.pow(1 - clamp(k), 3)

/** Скорость по точкам (мс, экранов в секунду) → пройденное к моменту t. */
export function travel(speed: [number, number][], t: number): number {
  let h = 0
  for (let i = 1; i < speed.length; i++) {
    const [a, u] = speed[i - 1]
    const [b, v] = speed[i]
    if (t <= a) break
    const e = Math.min(t, b)
    h += ((e - a) / 1000) * (u + (lerp(u, v, (e - a) / (b - a)) - u) / 2)
  }
  return h
}

export type Load<K extends string> = [K, number, number, Painter, { dpr?: number; wrap?: boolean; mip?: boolean }?][]
/** Рисунки по одному: между ними браузер успевает показать кадр. */
export async function load<K extends string>(g: Stage, T: Record<K, Tex>, breath: () => Promise<void>, list: Load<K>) {
  for (const [k, w, h, p, o] of list) {
    T[k] = g.tex(w, h, p, o)
    await breath()
  }
}
/**
 * Первый показ рисунка и шейдера видеокарта готовит сама — и встаёт на сотню миллисекунд. Показываем
 * всё загруженное заранее, точкой в углу: следующий кадр её закрасит.
 */
export function warm(g: Stage, T: Record<string, Tex>, more?: () => void) {
  g.begin(0)
  const p = pal('#000000', '#000000', '#000000', '#000000')
  for (const t of Object.values(T)) {
    g.sprite(t, 1, 1, 2, 2, { a: 0.01 })
    g.sprite(t, 1, 1, 2, 2, { a: 0.01, pal: p })
  }
  more?.()
}

/** Где стоит знак: k — пикселей в единице его сетки (48). */
export interface Spot {
  x: number
  y: number
  k: number
}
export interface Plan {
  g: Stage
  W: number
  H: number
  name: string
  /** Прежний знак в начале и новый в крупном виде. */
  from: Spot
  to: Spot
  breath: () => Promise<void>
  /** На сколько сейчас повёрнут знак его тихим движением (радианы): рисунок в холсте встаёт точно под него. */
  turn: (sign: '.rs-prev' | '.rs-face') => number
}
export interface World {
  /** Мс, когда в знак бьёт число. */
  touch: number
  /** Лёгкая вибрация по ходу. */
  taps: [number, 'light' | 'medium' | 'soft' | 'rigid'][]
  frame: (t: number) => void
}

export const tintOf = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k]
