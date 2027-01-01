/* «Солнце»: золотое море облаков, по нему плывёт летучая ладья с парусом, кот у руля; острова с деревьями.
   a — второе положение бликов и огней острова. b — ладья (плывёт). c — как base, но ближний слой цвета солнца: праздник уровня и карточка титула. */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 112
export function scene(k) {
  const { layer, rect, line, put, at, sprite, noise, hash, clamp, lerp, smooth, M, common } = k
  const { K, nearRamp, clouds } = tools(k)
  const T = { c1: 12, c2: 13, near: 14, warm: 15, sail: 16, hull: 17, rock: 18, grass: 19, leaf: 20, c0: 21 }
  const set = (near) => [
    ...common({ sky: ['#4a2430'], snow: ['#ffe2a8'], wood: ['#2c1220', '#4c2028', '#7c3a30', '#b2643c', '#e09a50', '#ffd084'] }),
    { ramp: ['#8a4a30', '#9f5832', '#b86a36', '#d1823e', '#e89e4e', '#f9bf6c', '#ffe2a0'], take: 0.5 },
    { ramp: ['#743c30', '#8a4a34', '#a45c38', '#c0743e', '#da924a', '#f2b464', '#ffdc98'], take: 0.5 },
    { ramp: near },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#8a3a3c', '#c05c4a', '#ec8e5e', '#ffc488', '#ffe8bc', '#fffaea'] },
    { ramp: ['#2a1024', '#48182c', '#762a30', '#a84836', '#d87844', '#f8b066'] },
    { ramp: ['#3a1a2c', '#552838', '#783e40', '#a05c48', '#c88256'] },
    { ramp: ['#4c3a2c', '#6c5430', '#947434', '#c29c42', '#ecc860'] },
    { ramp: ['#5a2030', '#8e2e36', '#c8503a', '#f0843e', '#ffbe5c'] },
    { ramp: ['#7c432f', '#8d4e30', '#a15e33', '#b9733a', '#d18e48'], take: 0.5 },
  ]
  const lights = { a: '#ffcf5c', b: '#ff8a5a' }
  const g0 = clouds(T.c0, 63, { t: 11, sd: 31, amp: 13, puff: 11, tiers: 2 })
  const g1 = clouds(T.c1, 75, { t: 11, sd: 36, amp: 12, puff: 11 })
  const g2 = clouds(T.c2, 86, { t: 10.5, sd: 42, amp: 7, puff: 9 })
  const g3 = clouds(T.near, 97, { t: 11.5, sd: 47, amp: 5, puff: 7, tiers: 2, solid: true })
  /* Парящий остров с клёном и домиком-беседкой */
  const isle = (cx, cy, r, tree) => {
    const l = layer(W, H)
    for (let x = -r; x <= r; x++) {
      const u = x / r, d = (1 - u * u) ** 0.7 * r * (0.75 + noise(x * 0.5, cx) * 0.7)
      for (let y = 0; y < d; y++) put(l, cx + x, cy + y, K(T.rock, clamp(11 - u * 4 - (y / r) * 7 + (noise(x * 0.5, y * 0.35) - 0.5) * 5, 0.5, 15)))
      const h = 1 + Math.round(noise(x * 0.4, 3) * 1.6 * (1 - u * u))
      for (let y = 0; y < h + 1; y++) put(l, cx + x, cy - h + y + 1, K(T.grass, clamp(13 - y * 3 - u * 3, 1, 15)))
    }
    if (tree) {
      line(l, cx - r * 0.35, cy - 1, cx - r * 0.3, cy - tree, K(M.wood, 5)); line(l, cx - r * 0.35 + 1, cy - 1, cx - r * 0.3 + 1, cy - tree, K(M.wood, 2))
      for (let y = -tree; y < tree; y++) for (let x = -tree; x < tree; x++) { const q = Math.hypot(x * 0.95, y * 1.25) / tree + (noise((cx + x) * 0.5, y * 0.5) - 0.5) * 0.5; if (q < 0.8) put(l, cx - r * 0.3 + x, cy - tree * 1.35 + y, K(T.leaf, clamp(8.5 - (x + y * 1.5) * 0.55 * (9 / tree) + (noise(x * 0.9 + cx, y * 0.9) - 0.5) * 7, 1, 15))) }
    }
    return l
  }
  const i1 = isle(X + 232, 62, 17, 11), i2 = isle(X + 130, 63, 7, 0), i3 = isle(X - 90, 58, 13, 9)
  // Беседка на большом острове.
  const BX = X + 237
  for (const x of [0, 6]) rect(i1, BX + x, 53, 1, 8, K(T.sail, 11)); rect(i1, BX - 1, 60, 9, 1, K(T.sail, 8))
  for (let j = 0; j < 4; j++) rect(i1, BX - 2 + j, 52 - j, 11 - j * 2, 1, K(T.leaf, 9 - (j & 1) * 2)); put(i1, BX + 3, 48, K(T.warm, 14))
  const ship = () => {
    const l = layer(W, H), cx = X + 182, cy = 68
    for (let y = 0; y < 10; y++) { const a = -19 + y * y * 0.13 + y * 0.7, b = 17 - y * y * 0.1 - y * 0.35; for (let x = Math.round(a); x <= b; x++) { const lift = Math.round((x / 19) ** 2 * 5 + (x > 12 ? (x - 12) * 0.8 : 0) + (x < -14 ? (-14 - x) * 0.7 : 0)); put(l, cx + x, cy + y - lift, K(T.hull, clamp(12 - y * 1.1 - (y % 3 === 2 ? 2 : 0) + (x < 0 ? 1.2 : -1) + (y === 0 ? 3 : 0), 1, 15))) } }
    for (let x = -13; x < 12; x += 5) { put(l, cx + x, cy + 2 - Math.round((x / 19) ** 2 * 5), K(T.warm, 11)) }
    rect(l, cx, cy - 37, 2, 37, K(M.wood, 6)); for (let y = cy - 37; y < cy; y++) put(l, cx, y, K(M.wood, 11))
    for (let y = 0; y < 25; y++) { const w = 7 + Math.sin((y / 25) * Math.PI) * 8 + y * 0.18, sh = Math.sin((y / 25) * Math.PI) * 5; for (let x = Math.round(-w * 0.72 + sh); x <= w * 0.95 + sh; x++) { const u = (x - sh) / w; put(l, cx + 1 + x, cy - 34 + y, K(T.sail, clamp(12.5 - u * 4.6 - (y % 8 === 7 ? 2.4 : 0) - y * 0.06 + (noise(x * 0.3, y * 0.2) - 0.5) * 2, 1, 15))) } }
    const sun = sprite(['..r.r..', '.rrrrr.', 'rrRRRrr', '.rRRRr.', 'rrRRRrr', '.rrrrr.', '..r.r..'], { r: K(T.leaf, 7), R: K(T.warm, 12) }); for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const v = sun.d[j * 7 + i]; if (v) put(l, cx + 3 + i, cy - 26 + j, v) }
    rect(l, cx - 8, cy - 35, 20, 1, K(M.wood, 10)); rect(l, cx - 8, cy - 9, 21, 1, K(M.wood, 8))
    line(l, cx, cy - 36, cx + 21, cy - 11, K(M.wood, 7)); line(l, cx, cy - 36, cx - 19, cy - 8, K(M.wood, 7))
    const pen = sprite(['RRr...', 'RRRRrr', 'rRRr..'], { r: K(T.leaf, 6), R: K(T.leaf, 10) }); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const v = pen.d[j * 6 + i]; if (v) put(l, cx + 2 + i, cy - 40 + j, v) }; rect(l, cx, cy - 40, 1, 4, K(M.wood, 11))
    const cat = sprite(['.O...O.', '.OO.OO.', '.OOOOO.', '.OkOkO.', '.OwwwO.', '.sSSSs.', 'oOwwwOo', 'oOwwOOo', 'oOOOOOo'], { O: K(M.cat, 10), o: K(M.cat, 6), k: K(M.dark, 0.5), w: K(M.white, 13), s: K(M.scarf, 6), S: K(M.scarf, 10) }); for (let j = 0; j < 9; j++) for (let i = 0; i < 7; i++) { const v = cat.d[j * 7 + i]; if (v) put(l, cx - 16 + i, cy - 11 + j, v) }
    rect(l, cx - 21, cy - 9, 2, 3, K(T.warm, 13)); put(l, cx - 20, cy - 10, K(M.dark, 2))
    return l
  }
  const paint = (near) => (g, on) => {
    g.paints(set(near), lights)
    g.draw(g0); g.draw(i2); g.draw(i3); g.draw(g1); g.lamp('a', X + 214, 76, 70, on ? 0.45 : 0.25)
    g.draw(i1); g.lamp('a', BX + 3, 56, on ? 12 : 9, on ? 0.8 : 0.5); g.dot(BX + 3, 57, K(T.warm, 14)); g.dot(BX + 3, 58, K(T.warm, 11))
    for (const [x, y] of [[X + 150, 46], [X + 157, 43], [X + 164, 47]]) { const q = on ? 0 : 1; g.dot(x, y, K(T.hull, 1)); g.dot(x - 1, y - 1, K(T.hull, 1)); g.dot(x + 1, y - 1, K(T.hull, 1)); g.dot(x - 2, y - q, K(T.hull, 1)); g.dot(x + 2, y - q, K(T.hull, 1)) }
    g.draw(g2); g.lamp('a', X + 200, 90, 60, on ? 0.4 : 0.2); g.draw(g3)
  }
  const main = paint(nearRamp(TOP.moon, '#1c4650', '#4c7a78', '#c2b98c')), own = paint(nearRamp('#45202a', '#643430', '#a05c38', '#f0b060'))
  return {
    base: (g) => main(g, 0),
    a: { kind: 'diff', draw: (g) => main(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(set(nearRamp(TOP.moon, '#1c4650', '#4c7a78', '#c2b98c')), lights); g.draw(ship()) } },
    c: { kind: 'free', draw: (g) => own(g, 0) },
  }
}
