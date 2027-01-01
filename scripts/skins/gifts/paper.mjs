/* Бумага шкатулки, кадры 30 × 30: шесть крышек (сливочная, ёлочная, алая, синяя, золото дня, иней) и пять мятых подложек
   (обычная, редкая, эпическая, легендарная, ледяная). Порядок — .bx-lid и .bx-tissue/.gg-* в styles/advent.css. */
import { T, strip } from './_kit.mjs'
export const W = 330, H = 30
export function scene(env) {
  const { ink: I, noise, clamp, hash } = env
  const S = 30
  const MOTIF = {
    star: ['..1..', '.111.', '11111', '.111.', '.1.1.'], tree: ['..1..', '.111.', '..1..', '.111.', '11111'],
    cross: ['.....', '..1..', '.111.', '..1..', '.....'], flake: ['1.1.1', '.111.', '11.11', '.111.', '1.1.1'],
  }
  const lid = (m, base, motif, dt) => (g) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let t = base - (x + y - 29) * 0.05 + (noise(x * 0.2, y * 0.2 + m) - 0.5) * 1.1
      if (motif) { const row = Math.floor(y / 8), a = (x + (row & 1) * 5 + 1) % 10, b = y % 8 - 1; if (MOTIF[motif][b]?.[a - 2] === '1') t += dt }
      if (motif === null) { const d = (x - y + 60) % 30; if (d > 3 && d < 9) t += 1.8; if (d === 11) t += 1.8 }
      if (y < 2 || x < 1) t += 2.4; if (y > 26) t -= 3; if (x > 27) t -= 2; if (y === 29) t -= 2
      // Вырез под палец.
      const q = Math.hypot(x + 0.5 - 15, (y + 0.5 - 30) * 1.1)
      if (q < 4) t = q < 3 ? 0.4 : 2; else if (q < 5 && y < 29) t += 2.4
      g.dot(x, y, I(m, clamp(t, 0.2, 15)))
    }
  }
  const frost = (g) => {
    lid(T.pFrost, 8.6, 'flake', 2.4)(g)
    // Иней по углам.
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = Math.min(Math.hypot(x, y), Math.hypot(29 - x, y) + 3, Math.hypot(x, 29 - y) + 5, Math.hypot(29 - x, 29 - y) + 3); if (c < 8 + hash(x, y) * 5 - noise(x * 0.4, y * 0.4) * 5) g.dot(x, y, I(T.pFrost, 14.4 - c * 0.22)) }
  }
  // Мятая бумага: грани со своим наклоном, светлые заломы между ними.
  const tissue = (m, base, seed) => (g) => {
    const P = Array.from({ length: 6 }, (_, i) => [(i % 2) * 16 + 7 + (hash(i, seed) - 0.5) * 14, Math.floor(i / 2) * 11 + 4 + (hash(i, seed + 1) - 0.5) * 8, hash(i, seed + 2), hash(i, seed + 3) * 6.28])
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = P.map((p) => Math.hypot(p[0] - x, p[1] - y) + 0).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), p = P[d[0][1]], gap = d[1][0] - d[0][0]
      let t = base + (p[2] - 0.5) * 2 + ((x - p[0]) * Math.cos(p[3]) + (y - p[1]) * Math.sin(p[3])) * 0.24
      if (gap < 1) t += 1.5
      const e = Math.min(x, y, 29 - x, 29 - y); if (e < 2) t -= (2 - e) * 1.7
      g.dot(x, y, I(m, clamp(t, 0.5, 15)))
    }
  }
  return strip(env, S, [lid(T.paper, 11.4, 'star', -2.6), lid(T.pTeal, 5.6, 'tree', 3.6), lid(T.pRed, 7, 'cross', 3.6), lid(T.pBlue, 5.6, 'flake', 3.6), lid(T.pGold, 8.6, null, 0), frost,
    tissue(T.paper, 11.6, 3), tissue(T.tRare, 9.6, 13), tissue(T.tEpic, 9.4, 23), tissue(T.tLegend, 9.6, 33), tissue(T.tIce, 9.6, 43)])
}
