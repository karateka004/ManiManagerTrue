/* Золотой бант на шкатулке, 52 × 26, и отдельно лента — ribbon.mjs. */
import { T, strip } from './_kit.mjs'
export const W = 52, H = 26
export function scene(env) {
  const { ink: I, layer, put, ell, at } = env
  return strip(env, 52, [(g, k0) => {
    const w = layer(52, 26), cx = 26
    // Хвосты с вырезом.
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) for (let j = 0; j < 6; j++) { if (i > 9 && Math.abs(j - 2.5) < (i - 9) * 0.9) continue; put(w, cx + s * (3 + i) - (s < 0 ? 1 : 0), 15 + Math.round(i * 0.42) + j, I(T.gold, (s < 0 ? 9.6 : 6.6) - j * 0.9 + (j === 0 ? 2 : 0) + Math.sin(i * 0.8) * 1.2)) }
    k0.loop(w, cx - 2, 12, -1, 23, 10, 10.4); k0.loop(w, cx + 2, 12, 1, 23, 10, 8.6)
    const k = layer(52, 26)
    ell(k, cx, 12, 5, 5.6, (x, y, dx, dy) => I(T.gold, 11.6 - dx * 3 - dy * 3.6 + (Math.abs(dx + 0.1) < 0.12 && dy > -0.3 ? -2 : 0)))
    g.draw(w)
    for (let y = 0; y < 26; y++) for (let x = 0; x < 52; x++) { const i = y * 52 + x; if (!at(k, x, y) && g.px[i] && (at(k, x - 1, y) || at(k, x + 1, y) || at(k, x, y - 1) || at(k, x - 2, y))) g.px[i] = (g.px[i] & 0xff00) | Math.max(1, (g.px[i] & 255) - 70) }
    g.draw(k)
  }])
}
