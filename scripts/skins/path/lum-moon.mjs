/* Луна над «Луной»: моря, кратеры, край в тени; на верхушке — кот удит звезду. a — звезда на леске вспыхивает. */
export const W = 104
export const H = 104
export function scene({ layer, ink: K, put, ell, line, sprite, noise, fbm, hash, clamp, smooth, M, common }) {
  const T = { moon: 12, halo: 13, warm: 14 }
  const mats = [
    ...common({ sky: ['#000000'], snow: ['#ffffff'] }),
    { ramp: ['#4f6c80', '#6a8896', '#86a2aa', '#a4bcbe', '#c3d5d0', '#dfe9df', '#f5f6ea', '#ffffff'], glow: true },
    { ramp: ['#1c5260', '#225d6b', '#2a6a77'], glow: true },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
  ]
  const CX = 54, CY = 62, R = 36
  const l = layer(W, H)
  // Ореол сеткой.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - CX, y + 0.5 - CY) - R; if (d > 0 && d < 7 && (d < 3.4 || ((x + y) & 1))) put(l, x, y, K(T.halo, d < 3.4 ? 8 : 2)) }
  ell(l, CX, CY, R, R, (x, y, dx, dy) => {
    const sea = fbm(x * 0.055 + 3, y * 0.055 + 8, 3), q = dx * dx + dy * dy
    return K(T.moon, Math.round(clamp(12.6 - dx * 2.4 - dy * 1.2 - smooth(0.48, 0.58, sea) * 3.4 - smooth(0.62, 1, q) * smooth(-0.5, 0.8, dx + dy * 0.5) * 7 + (noise(x * 0.4, y * 0.4) - 0.5) * 1.6, 0.5, 15)))
  })
  for (const [x, y, r] of [[38, 50, 5.5], [62, 44, 3.6], [71, 62, 6.5], [46, 78, 7], [58, 88, 3], [30, 68, 3.4], [55, 62, 2.6], [76, 46, 2.6], [67, 80, 3.6], [43, 38, 2.4], [32, 58, 1.8], [58, 53, 1.6], [78, 73, 2.2]])
    ell(l, x, y, r, r * 0.92, (px, py, dx, dy) => { const q = dx * dx + dy * dy; return K(T.moon, q > 0.56 ? (dx + dy < -0.3 ? 5 : dx + dy > 0.4 ? 15 : 10) : 7.5 + (dx + dy) * 1.6) })
  const cat = sprite(['..O...O...', '..OO.OO...', '..OOOOO...', '..OkOkO...', '..OwwwO...', '..sSSSs...', '.oOwwwOOOw', '.oOwwOo...', 'ooOOOOOo..', 'o.OOo.OOw.'], { O: K(M.cat, 10), o: K(M.cat, 6), k: K(M.dark, 0.5), w: K(M.white, 13), s: K(M.scarf, 6), S: K(M.scarf, 10) })
  const rod = layer(W, H)
  line(rod, 40, 20, 20, 6, K(M.cat, 5)); for (let y = 7; y < 28; y++) put(rod, 20, y, K(T.moon, 9))
  const paint = (g, on) => {
    g.paints(mats, { a: '#ffcf7a', b: '#9cf0ff' })
    g.draw(l); g.draw(rod); g.draw(cat, 39, 15, true)
    const s = on ? ['..y..', '.yYy.', 'yYYYy', '.yYy.', '..y..'] : ['.....', '..y..', '.yYy.', '..y..', '.....']
    g.draw(sprite(s, { y: K(T.warm, 9), Y: K(T.warm, 15) }), 18, 27)
    if (on) for (const [x, y] of [[20, 24], [20, 34], [15, 29], [25, 29]]) g.dot(x, y, K(T.warm, 7))
  }
  return { base: (g) => paint(g, 0), a: { kind: 'diff', draw: (g) => paint(g, 1) } }
}
