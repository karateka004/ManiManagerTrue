/* Свет из открытой коробки, 150 × 84: ровный веер лучей в обе стороны и искры. Лежит за коробкой и крышкой;
   низ веера (75, 64) — середина раскрытого верха. */
import { T, strip } from './_kit.mjs'
export const W = 150, H = 84
export function scene(env) {
  const { ink, clamp } = env
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], RAD = Math.PI / 180
  return strip(env, W, [(g, k) => {
    for (let y = 0; y < 68; y++) for (let x = 0; x < W / 2; x++) {
      const dx = 75 - (x + 0.5), dy = 64 - y, d = Math.hypot(dx, dy), a = Math.atan2(dx, dy) / RAD
      if (a > 91) continue
      // Лучи через 20°, длинный — короткий; край ровный, сеткой тает только конец.
      const n = Math.round(a / 20), off = Math.abs(a - n * 20), long = n % 2 === 0 ? 58 : 70, half = (n % 2 === 0 ? 4.2 : 5.6) + 30 / (d + 6)
      const core = clamp(1 - d / 34), ray = off < half ? clamp((1 - d / long) * 3.2) : 0
      const e = Math.max(ray, core * 1.8)
      if (e > (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16) { const v = ink(T.inner, clamp(5.4 + clamp(1 - d / long) * 10.6, 1, 15)); g.dot(x, y, v); g.dot(W - 1 - x, y, v) }
    }
    for (const [x, y, b] of [[18, 30, 1], [34, 12, 0], [8, 52, 0], [44, 24, 0], [27, 44, 1]]) { k.spark(g, x, y, !!b); k.spark(g, W - 1 - x, y + (b ? 3 : -2), !!b) }
  }])
}
