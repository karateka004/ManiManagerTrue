/** Ракета Кошеля — одна на все сцены: корпус-тело вращения, перья, сопло, окно с котом. */
import * as fa from './flightArt'
import type { Rgb, Stage, Tex } from './gl'
import { clamp, type Load } from './world'

export type ShipTex = 'skin' | 'fin' | 'bell' | 'cat' | 'joy' | 'shut' | 'afar'
/** `l` — длина ракеты на экране в самом крупном виде. */
export const shipArt = (l: number, name: string, empty = false): Load<ShipTex> => [
  ['skin', 512, 512, fa.skin(name), { dpr: 2, wrap: true, mip: true }],
  ['fin', l * 0.2, l * 0.3, fa.fin, { mip: true, dpr: 3 }],
  ['bell', l * 0.15, l * 0.096, fa.bell, { mip: true, dpr: 3 }],
  ['cat', l * 0.19, l * 0.19, fa.pilot(empty ? 'none' : 'open'), { mip: true, dpr: 4 }],
  ['joy', l * 0.19, l * 0.19, fa.pilot('joy'), { mip: true, dpr: 4 }],
  ['shut', l * 0.19, l * 0.19, fa.pilot('shut'), { mip: true, dpr: 4 }],
  ['afar', 24, 24, fa.pilot('afar'), { mip: true, dpr: 4 }],
]

export interface Craft {
  turn: number
  r?: number
  /** Рисовать ли первую ступень и верх. */
  low: boolean
  up: boolean
  heat: number
  rim: Rgb
  /** Свет вокруг: ночью ракета синее и темнее. */
  tint?: Rgb
  eyes: 'cat' | 'joy' | 'shut'
}

/** (x, y) — низ корпуса, l — полная длина. */
export function rocket(g: Stage, T: Record<ShipTex, Tex>, x: number, y: number, l: number, o: Craft) {
  const r = o.r ?? 0
  const t: Rgb = o.tint ?? [1, 1, 1]
  const [cos, sin] = [Math.cos(r), Math.sin(r)]
  const at = (v: number, dx = 0): [number, number] => {
    const dy = (v - 1) * l
    return [x + dx * cos - dy * sin, y + dx * sin + dy * cos]
  }
  /** Четыре пера вокруг корпуса; ближние — поверх него. */
  const fins = (near: boolean) => {
    for (let i = 0; i < 4; i++) {
      const a = o.turn + Math.PI / 4 + (i * Math.PI) / 2
      const [s, c] = [Math.sin(a), Math.cos(a)]
      if (c > 0 !== near) continue
      const lit = clamp(0.72 + (s < 0 ? 0.28 : -0.12) + (near ? 0.05 : -0.24), 0.4, 1)
      const [px, py] = at(0.765, 0.092 * l * s)
      g.sprite(T.fin, px, py, 0.19 * l * s, l * 0.29, { px: 0, py: 0, r, tint: [lit * t[0], lit * (near ? 0.97 : 0.86) * t[1], lit * t[2]] })
    }
  }
  if (o.low) {
    fins(false)
    g.sprite(T.bell, ...at(0.985), l * 0.155, l * 0.1, { py: 0, r, tint: t })
  } else g.sprite(T.bell, ...at(0.66), l * 0.13, l * 0.075, { py: 0, r, tint: t })
  g.hull(T.skin, x, y, l, { roll: o.turn, cut: [o.up ? 0 : 0.664, o.low ? 1 : 0.672], fire: o.heat, rim: o.rim, tint: t, r, py: 1 })
  // Окно едет вместе с обшивкой и у края сжимается; издалека кот — два огонька глаз.
  const c = Math.cos(o.turn)
  if (o.up && c > 0.05) g.sprite(l < 170 ? T.afar : T[o.eyes], ...at(0.345, Math.sin(-o.turn) * 0.112 * l), l * 0.182 * c, l * 0.182, { r, tint: t, a: clamp(c * 6) })
  if (o.low) fins(true)
}
