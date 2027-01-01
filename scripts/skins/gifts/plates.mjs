/* Таблички титулов 48 × 48 на прозрачном: металл как у плашек Магазина (styles/pg-plaque.css), вместо имени — гравировка.
   Порядок кадров — PLATES в calendar/GiftArt.tsx. */
import { T, strip } from './_kit.mjs'
export const W = 288, H = 48
export function scene(env) {
  const { layer, ink: I, put, clamp, noise } = env
  const plate = (face, base, trim, mark, gem) => (g, k) => {
    const l = layer(48, 48), X0 = 3, X1 = 45, Y0 = 13, Y1 = 36
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const cx = Math.min(x - X0, X1 - 1 - x), cy = Math.min(y - Y0, Y1 - 1 - y); if (cx + cy < 3) continue
      const e = Math.min(cx, cy, cx + cy - 3), hi = x - X0 < X1 - 1 - x ? (y - Y0 < Y1 - 1 - y ? 1 : 0) : y - Y0 < Y1 - 1 - y ? 0.4 : -1
      const sheen = (x + y * 1.4) % 44 < 9 ? 2.2 : 0
      put(l, x, y, e === 0 ? I(trim, 10 + hi * 4) : e === 1 ? I(trim, 7.4 - hi * 3) : e === 3 && trim !== face ? I(trim, 9) : I(face, clamp(base - (y - Y0) * 0.16 + sheen + (noise(x * 0.5, y) - 0.5) * 1.6 - (e === 2 ? 1.8 : 0), 0.5, 15)))
    }
    for (const [x, y, w] of [[13, 19, 22], [10, 23, 28], [15, 27, 18]]) for (let i = 0; i < w; i++) { put(l, x + i, y, I(...mark[0])); put(l, x + i, y + 1, I(...mark[1])) }
    for (const x of [8, 39]) for (const y of [18, 30]) { put(l, x, y, I(trim, 14)); put(l, x, y + 1, I(trim, 3)) }
    k.back(g, l, 0, 0, 0, I(T.dark, 1)); g.draw(l)
    if (gem) for (const y of [12, 36]) { const b = layer(48, 48); k.ball(b, 24, y, 3, 2.6, gem, 10, 6, 0); k.back(g, b, 0, 0, 6); g.draw(b) }
    k.spark(g, 8, 13, !!gem)
  }
  return strip(env, 48, [
    plate(T.iron, 10, T.iron, [[T.iron, 2], [T.iron, 14]]), plate(T.fur, 9.6, T.fur, [[T.fur, 2], [T.fur, 14]]),
    plate(T.moon, 9, T.iron, [[T.iron, 3], [T.white, 15]], T.blue), plate(T.gold, 10, T.gold, [[T.gold, 1.6], [T.gold, 15]]),
    plate(T.plum, 4, T.gold, [[T.gold, 12], [T.plum, 1]], T.ruby), plate(T.blue, 5.4, T.gold, [[T.gold, 12.6], [T.blue, 1]], T.ice),
  ])
}
