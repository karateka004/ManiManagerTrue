/* Планета с кольцом над «Галактикой»: полосы и буря, тень кольца, спутник в кратерах. a — блики кольца и искры. */
export const W = 140
export const H = 96
export function scene({ layer, ink: K, put, ell, sprite, stamp, noise, fbm, hash, clamp, smooth, common }) {
  const T = { pl: 12, ring: 13, moon: 14, star: 15 }
  const mats = [
    ...common({ sky: ['#000000'], snow: ['#ffffff'] }),
    { ramp: ['#160c34', '#25154c', '#3a2268', '#543487', '#7049a4', '#8d62bd', '#aa80d2', '#c8a2e4', '#e6c8f4'], glow: true },
    { ramp: ['#3a2048', '#5e3450', '#8a5050', '#b87650', '#dda05a', '#f5c874', '#ffe8a8'], glow: true },
    { ramp: ['#3c2458', '#5e3a78', '#8a5c98', '#b688b6', '#dcb6d0', '#f6dce4'], glow: true },
    { ramp: ['#8d86c9', '#cfcaf0', '#ffffff'], glow: true },
  ]
  const PX = 76, PY = 50, PR = 33, TA = -0.3, SB = 0.26, CB = Math.sqrt(1 - SB * SB), R0 = 1.32, R1 = 1.95
  const L = [-0.62, -0.56, 0.55], ct = Math.cos(TA), st = Math.sin(TA)
  const Lu = L[0] * ct + L[1] * st, Lv = -L[0] * st + L[1] * ct, Lz = L[2]
  const tone = (q) => (q < R0 || q > R1 || (q > 1.7 && q < 1.76) ? 0 : 9 + Math.sin(q * 33) * 1.2 + Math.sin(q * 19 + 1) * 1.8 - (q < 1.45 ? 4 : 0))
  const draw = (on) => {
    const l = layer(W, H)
    const ring = (front) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5 - PX) / PR, dy = (y + 0.5 - PY) / PR, a = dx * ct + dy * st, b = (-dx * st + dy * ct) / SB
      if (b > 0 !== front) continue
      const q = Math.hypot(a, b), t = tone(q)
      if (t <= 0) continue
      const p = [a, b * SB, b * CB], d = p[0] * Lu + p[1] * Lv + p[2] * Lz, off = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - d * d))
      put(l, x, y, K(T.ring, Math.round(clamp(d < 0 && off < 1 ? 1.5 : t + (front ? 1.6 : -1.5) - smooth(0.4, 2, a) * 2.4 + (on && hash(x, y) > 0.86 ? 4 : 0), 0.6, 15))))
    } }
    ring(false)
    ell(l, PX, PY, PR, PR, (x, y, dx, dy) => {
      const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)), lat = -dx * st + dy * ct - z * SB * 0.9, lon = dx * ct + dy * st
      const w = (fbm(lon * 3.4 + 5, lat * 9 + 2, 3) - 0.5) * 0.17, band = Math.sin((lat + w) * 17) * 1.7 + Math.sin((lat + w) * 39 + 1) * 0.9 + Math.sin((lat + w) * 7 + 2) * 1.3
      const lit = dx * L[0] + dy * L[1] + z * L[2], ex = (lon + 0.28) / 0.18, ey = (lat - 0.2) / 0.08, eye = ex * ex + ey * ey
      let t = 1.6 + smooth(-0.2, 0.95, lit) * 12 + (band + (eye < 1 ? 2.6 : eye < 1.9 ? -2 : 0)) * smooth(-0.1, 0.5, lit)
      if (z < 0.2 && lit < 0) t += 1.6
      const pv = -dx * st + dy * ct, n = Lv * CB - Lz * SB, s = -(pv * CB - z * SB) / n
      if (s > 0 && tone(Math.hypot(lon + Lu * s, (pv + Lv * s) * SB + (z + Lz * s) * CB)) > 5) t -= 4
      return K(T.pl, clamp(Math.floor(t) + clamp((t - Math.floor(t) - 0.5) * 2.6 + 0.5, 0, 0.99), 0.4, 15))
    })
    ring(true)
    ell(l, 17, 16, 8, 8, (x, y, dx, dy) => K(T.moon, clamp(11.5 - dx * 4 - dy * 4 + (noise(x * 0.6, y * 0.6) - 0.5) * 4, 0.5, 15)))
    for (const [x, y, r] of [[14, 13, 1.8], [19, 19, 2.2], [20, 12, 1.2]]) ell(l, x, y, r, r, (px, py, dx, dy) => K(T.moon, dx + dy < 0 ? 4 : 13))
    for (const [x, y, q] of [[36, 8, 0], [124, 14, 1], [30, 84, 1], [118, 82, 0]]) { put(l, x, y, K(T.star, 15)); if (q === (on ? 1 : 0)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(l, x + a, y + b, K(T.star, 6)) }
    return l
  }
  const P = { a: '#fff', b: '#fff' }
  return { base: (g) => { g.paints(mats, P); g.draw(draw(0)) }, a: { kind: 'diff', draw: (g) => { g.paints(mats, P); g.draw(draw(1)) } } }
}
