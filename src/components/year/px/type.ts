/**
 * Буквы из тех же точек, что и рисунок: глиф шрифта приложения кладём на мелкий холст
 * и оставляем только закрашенные точки. Так годится любой язык и любая валюта.
 * Верхняя кромка светлее, снизу — толщина в три точки.
 */
import { clamp, layer, type Layer, type Stage } from './core'

export const FACE = 62
export const SIDE = 63
const FONT = '"Manrope Variable", Manrope, system-ui, sans-serif'

interface Glyph {
  face: Layer | null
  side: Layer | null
  adv: number
}
const cache = new Map<string, Glyph>()
let pen: CanvasRenderingContext2D | null = null

export async function warmLetters(text: string) {
  try {
    await Promise.race([document.fonts.load(`800 40px ${FONT}`, text), new Promise((r) => setTimeout(r, 1200))])
  } catch {
    /* системный шрифт — тоже буквы */
  }
}

function glyph(ch: string, size: number): Glyph {
  const key = size + ch
  let v = cache.get(key)
  if (v) return v
  if (!pen) {
    const c = document.createElement('canvas')
    c.width = c.height = 160
    pen = c.getContext('2d', { willReadFrequently: true })!
  }
  const s = Math.ceil(size * 1.5)
  const p = pen
  p.clearRect(0, 0, 160, 160)
  p.font = `800 ${size}px ${FONT}`
  p.fillStyle = '#fff'
  p.textBaseline = 'alphabetic'
  const adv = Math.round(p.measureText(ch).width - size * 0.035)
  if (!ch.trim()) v = { face: null, side: null, adv: Math.round(size * 0.24) }
  else {
    const w = Math.min(160, Math.ceil(adv + size * 0.3))
    p.fillText(ch, 4, Math.round(size * 0.92))
    const d = p.getImageData(0, 0, w, Math.min(160, s)).data
    const h = Math.min(160, s)
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 118
    const face = layer(w, h)
    const deep = size > 26 ? 3 : 2
    const side = layer(w + 1, h + deep)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue
      const k = clamp((y - size * 0.18) / (size * 0.76))
      let tone = 13.4 - k * 9.5
      if (!on(x, y - 1)) tone = 15
      else if (!on(x, y + 1)) tone -= 2.5
      face.d[y * w + x] = (FACE << 8) | Math.round(clamp(tone, 0, 15) * 16)
      for (let q = 1; q <= deep; q++) side.d[(y + q) * (w + 1) + x] = (SIDE << 8) | (q === deep ? 0 : 160)
    }
    v = { face, side, adv }
  }
  cache.set(key, v)
  return v
}
/** Цифры — одной ширины: набегающее число не дрожит. */
const DIGIT = /\d/
const step = (ch: string, size: number) => (DIGIT.test(ch) ? Math.max(glyph('0', size).adv, glyph('8', size).adv) : glyph(ch, size).adv)

/** Нарисовать букву заранее, в простое. true — такая уже есть. */
export function warmGlyph(ch: string, size: number): boolean {
  if (cache.has(size + ch)) return true
  glyph(ch, size)
  return false
}

export const widthOf = (text: string, size: number) => [...text].reduce((a, ch) => a + step(ch, size), 0)
/** Высота строки и отступ базовой линии. */
export const lineOf = (size: number) => Math.round(size * 1.08)

/** Наибольший размер не выше `max`, при котором строка входит в `room`. */
export function fitSize(text: string, room: number, max: number, min: number): number {
  let s = Math.round(max)
  while (s > min && widthOf(text, s) > room) s--
  return s
}

/** Строка: буквы по очереди падают на место с лёгким отскоком. t < 0 — ещё рано. */
export function write(g: Stage, text: string, x: number, y: number, size: number, t: number) {
  const chars = [...text]
  // Сначала толщина всех букв, потом лица: тень соседа не ложится на букву.
  for (const pass of [0, 1]) {
    let at = x
    chars.forEach((ch, i) => {
      const v = glyph(ch, size)
      const l = pass ? v.face : v.side
      const a = (t - i * 0.035) / 0.34
      if (l && a > 0) {
        const dy = a >= 1.5 ? 0 : a < 1 ? -(1 - a * a) * size * 0.7 : -Math.sin((a - 1) * 2 * Math.PI) * 1.6
        const pad = DIGIT.test(ch) ? (step(ch, size) - v.adv) >> 1 : 0
        g.draw(l, at - 4 + pad, y + Math.round(dy))
      }
      at += step(ch, size)
    })
  }
}
