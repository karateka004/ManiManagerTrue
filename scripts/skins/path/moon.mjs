/* «Луна»: море облаков под луной, над ним — воздушный шар с котом, вдали шпили гор, стая птиц.
   a — горелка шара и блики на гребнях. b — шар (плывёт). */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 112
export function scene(k) {
  const { layer, rect, line, put, at, sprite, ell, noise, hash, clamp, smooth, M, common } = k
  const { K, nearRamp, ridge, clouds, wisp } = tools(k)
  const T = { rock: 12, c1: 13, c2: 14, near: 15, warm: 16, red: 17, cream: 18, c0: 19 }
  const mats = [
    ...common({ sky: ['#0d2d37'], snow: ['#9fd6dc'], wood: ['#1c1a2c', '#3a2c3c', '#64473f', '#94684a', '#c8965e', '#eec88a'] }),
    { ramp: ['#1b5463', '#22626f', '#2c727d', '#3d858c', '#5a9d9f', '#82b8b4'], take: 0.5 },
    { ramp: ['#1f6473', '#28727f', '#35838d', '#48979c', '#66afae', '#90c9c2', '#c2e4d8'], take: 0.6 },
    { ramp: ['#1a4c6e', '#215a7c', '#2c6b8a', '#3c8099', '#5699a8', '#7eb6bb', '#b4d9d2'], take: 0.6 },
    { ramp: nearRamp(TOP.summit, '#255078', '#417598', '#86b4c4') },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#4a1430', '#861e3c', '#c83a46', '#f06a58', '#ffa884'] },
    { ramp: ['#5a4a60', '#927a80', '#cdb4a4', '#f4e0c6', '#fff8e8'] },
    { ramp: ['#1a5060', '#1f5a69', '#266774', '#307680', '#438a90'], take: 0.5 },
  ]
  const lights = { a: '#ffae52', b: '#c8fff0' }
  const peaks = ridge([[40, 30, 1, 5], [70, 20, 1.2, 8], [150, 26, 1.1, 12], [300, 24, 1.1, 21], [322, 16, 1.2, 25], [382, 27, 1, 31], [470, 32, 0.95, 37], [496, 20, 1.1, 39]], T.rock, 74, { depth: 0.7, mist: 3 })
  const g0 = clouds(T.c0, 64, { t: 11, sd: 4, amp: 12, puff: 10, tiers: 2 })
  const g1 = clouds(T.c1, 74, { t: 11, sd: 9, amp: 12, puff: 11 })
  const g2 = clouds(T.c2, 86, { t: 10.5, sd: 14, amp: 7, puff: 9 })
  const g3 = clouds(T.near, 97, { t: 11.5, sd: 21, amp: 5, puff: 7, tiers: 2, solid: true })
  const CX = X + 172, CY = 29
  const balloon = (on) => {
    const l = layer(W, H)
    ell(l, CX, CY, 17, 18, (x, y, dx, dy) => { const seg = Math.floor((Math.asin(clamp(dx / Math.sqrt(1 - dy * dy * 0.98), -1, 1)) / Math.PI + 0.5) * 7), m = seg % 2 ? T.cream : T.red; return K(m, clamp(10.5 - dx * 4.5 - dy * 3.4 + (on ? smooth(0, 1, dy) * 3 : 0) - (dx * dx + dy * dy > 0.86 ? 2 : 0), 1, 15)) })
    for (let j = 0; j < 9; j++) { const w = 9.5 - j * 0.75; for (let x = Math.round(CX - w); x <= CX + w; x++) { const seg = Math.floor(((x - CX) / w * 0.5 + 0.5) * 5); put(l, x, CY + 15 + j, K(seg % 2 ? T.cream : T.red, clamp(7 - ((x - CX) / w) * 3.4 + (on ? 4 : 1), 1, 15))) } }
    for (const d of [-4, 4]) line(l, CX + d, CY + 24, CX + d * 0.9, CY + 31, K(M.dark, 4))
    rect(l, CX - 1, CY + 25, 3, 2, K(T.warm, on ? 15 : 11)); put(l, CX, CY + 24, K(T.warm, on ? 15 : 8)); if (on) put(l, CX, CY + 23, K(T.warm, 11))
    rect(l, CX - 5, CY + 32, 11, 6, K(M.wood, 9)); for (let x = CX - 5; x < CX + 6; x++) for (let y = 0; y < 6; y++) put(l, x, CY + 32 + y, K(M.wood, 11 - ((x + y) & 1) * 3 - (x - CX) * 0.45)); rect(l, CX - 6, CY + 31, 13, 1, K(M.wood, 14)); rect(l, CX - 4, CY + 38, 9, 1, K(M.wood, 2))
    const cat = sprite(['O....O', 'OO..OO', 'OOOOOO', 'OkOOkO', 'OwwwwO', 'sSSSSs'], { O: K(M.cat, 10), k: K(M.dark, 0.5), w: K(M.white, 13), s: K(M.scarf, 6), S: K(M.scarf, 10) })
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const v = cat.d[j * 6 + i]; if (v) put(l, CX - 1 + i, CY + 26 + j - 1, v) }
    for (const [x, c] of [[CX - 7, T.red], [CX + 7, T.cream]]) { rect(l, x, CY + 32, 1, 1, K(M.wood, 5)); rect(l, x - 1, CY + 33, 2, 4, K(c, 7)) }
    return l
  }
  const birds = [[X + 222, 52], [X + 229, 49], [X + 236, 53], [X + 214, 56]]
  const paint = (g, on) => {
    g.paints(mats, lights)
    g.draw(peaks); g.draw(g0); g.draw(g1); g.lamp('b', X + 210, 74, 70, on ? 0.4 : 0.25)
    for (const [x, y] of birds) { g.dot(x, y, K(T.near, 15)); g.dot(x - 1, y - 1, K(T.near, 15)); g.dot(x + 1, y - 1, K(T.near, 15)); g.dot(x - 2, y - (on ? 0 : 1), K(T.near, 13)); g.dot(x + 2, y - (on ? 0 : 1), K(T.near, 13)) }
    g.draw(g2); g.lamp('b', X + 200, 88, 60, on ? 0.35 : 0.2); g.draw(g3)
  }
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, lights); g.draw(balloon(0)) } },
  }
}
