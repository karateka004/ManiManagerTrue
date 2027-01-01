/* Фон главного подарка в карточке, 180 × 96: ночное сияние за коробкой, снег под ней. */
import { T, rays, strip } from './_kit.mjs'
export const W = 180, H = 96
export function scene(env) {
  const { ink, noise, clamp, layer, pine } = env
  return strip(env, 180, [(g, k) => {
    rays(env, g, T.blue, 21, 90, 56, 84, 200)
    const l = layer(180, 96)
    for (const [x, h, s] of [[8, 34, 3], [25, 24, 6], [39, 17, 2], [172, 36, 5], [154, 25, 9], [141, 16, 4]]) pine(l, x, 86, h, s, T.grn, T.snow, 0.7)
    for (let i = 0; i < l.d.length; i++) { const v = l.d[i]; if (v) l.d[i] = (v & 0xff00) | Math.round((v & 255) * 0.55) }
    for (let x = 0; x < 180; x++) { const y0 = Math.round(82 + Math.sin(x * 0.05 + 1) * 2 + (noise(x * 0.1, 5) - 0.5) * 2); for (let y = y0; y < 96; y++) l.d[y * 180 + x] = ink(T.snow, clamp(9.6 - Math.abs(x - 90) * 0.045 - (y - y0) * 0.2 + (y === y0 ? 3 : 0) + (noise(x * 0.08, y * 0.4) - 0.5) * 4, 1, 15)) }
    g.draw(l); g.lamp('a', 90, 84, 44, 0.5, 0.4); k.flakes(g, 71, 40)
  }])
}
