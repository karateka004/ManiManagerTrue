/* Солнце: раскалённый шар с зерном и протуберанцами, лучи двумя кругами. a — второй круг лучей (проявляется вместо первого). */
export const W = 104
export const H = 104
export function scene({ layer, ink: K, put, ell, noise, fbm, hash, clamp, smooth, common }) {
  const T = { sun: 12, ray: 13, halo: 14 }
  const mats = [
    ...common({ sky: ['#000000'], snow: ['#ffffff'] }),
    { ramp: ['#c8501e', '#e06c24', '#f2892c', '#fda63c', '#ffc255', '#ffdb78', '#fff0ac', '#fffbe0'], glow: true },
    { ramp: ['#a84a24', '#cf6a28', '#ee8f34', '#ffb850', '#ffe08a'], glow: true },
    { ramp: ['#7c4028', '#8f4c2a', '#a65c2e'], glow: true },
  ]
  const C = 52, R = 27
  const draw = (on) => {
    const l = layer(W, H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - C, y + 0.5 - C) - R; if (d > 0 && d < 9 && (d < 4.5 || ((x + y) & 1))) put(l, x, y, K(T.halo, d < 4.5 ? 12 : 4)) }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) / (Math.PI * 2)) * 16 + 16 + (on ? 0.5 : 0)) % 1, i = Math.floor((Math.atan2(dy, dx) / (Math.PI * 2)) * 16 + 16 + (on ? 0.5 : 0)) % 16
      const len = i % 2 ? 20 : 13, q = (d - R - 3.5) / len
      if (q < 0 || q > 1) continue
      const w = (1 - q) * 0.3
      if (Math.abs(a - 0.5) < w) put(l, x, y, K(T.ray, clamp(14 - q * 9 - (a > 0.5 ? 3.4 : 0), 1, 15)))
    }
    ell(l, C, C, R, R, (x, y, dx, dy) => {
      const q = dx * dx + dy * dy, n = fbm(x * 0.13 + 4, y * 0.13 + 2, 3), g = noise(x * 0.5, y * 0.5)
      return K(T.sun, clamp(12.4 - dx * 2.2 - dy * 2.6 + (n - 0.5) * 9 - smooth(0.6, 1, q) * 3.4 + (g - 0.5) * 2, 0.5, 15))
    })
    for (const [x, y, rx, ry] of [[44, 58, 3.2, 1.8], [49, 61, 1.5, 1], [62, 46, 2.2, 1.3], [58, 66, 1.6, 0.9]]) ell(l, x, y, rx, ry, (px, py, dx, dy) => K(T.sun, dx * dx + dy * dy > 0.5 ? 5 : 1.5))
    // Протуберанцы: дуги у края.
    for (const [a, r] of [[-2.4, 5], [0.5, 6], [2.2, 4]]) { const px = C + Math.cos(a) * (R + 1), py = C + Math.sin(a) * (R + 1); for (let t = 0; t < 40; t++) { const b = (t / 40) * Math.PI * 2, x = px + Math.cos(b) * r, y = py + Math.sin(b) * r * 0.8; if (Math.hypot(x - C, y - C) > R - 0.5) put(l, x, y, K(T.sun, 10 + hash(t, r) * 4)) } }
    return l
  }
  return { base: (g) => { g.paints(mats, { a: '#fff', b: '#fff' }); g.draw(draw(0)) }, a: { kind: 'free', draw: (g) => { g.paints(mats, { a: '#fff', b: '#fff' }); g.draw(draw(1)) } } }
}
