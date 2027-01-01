/* Атласная лента поперёк шкатулки: плитка 32 × 12, повторяется вбок. */
import { T, strip } from './_kit.mjs'
export const W = 32, H = 12
export const scene = (env) => strip(env, 32, [(g) => {
  for (let y = 0; y < 12; y++) for (let x = 0; x < 32; x++) {
    const sheen = Math.sin(((x + y * 0.8) / 32) * Math.PI * 2) * 1.5
    g.dot(x, y, y === 11 ? env.ink(T.dark, 1) : env.ink(T.gold, y === 0 ? 13 : y === 10 ? 3.4 : y === 1 || y === 9 ? ((x & 1) ? 10 : 5.6) : 10.2 - Math.abs(y - 3.4) * 0.62 + sheen))
  }
}])
