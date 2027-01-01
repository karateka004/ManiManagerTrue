/* «Галактика»: равнина далёкой луны — купол с садом, ракета на площадке, кратеры с кристаллами, кот-космонавт с флагом.
   a — вторая фаза огней, маяка и кристаллов. b — вездеход с фарами (едет вбок). */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 110
export function scene(k) {
  const { layer, rect, line, put, at, sprite, ell, noise, hash, clamp, smooth, M, common } = k
  const { K, per, near, nearRamp, hill, ridge } = tools(k)
  const T = { far: 12, mid: 13, soil: 14, near: 15, hull: 16, red: 17, warm: 18, glass: 19, leaf: 20, gem: 21, suit: 22, gold: 23 }
  const mats = [
    ...common({ sky: ['#0b0a1a'], snow: ['#cdbcf0'] }),
    { ramp: ['#3a2b74', '#483684', '#584494', '#6b56a4', '#846eb6', '#a68fcb'], take: 0.5 },
    { ramp: ['#2c2062', '#372970', '#453580', '#574592', '#6e5ba6', '#8f7bbf'], take: 0.6 },
    { ramp: ['#1c1446', '#251a54', '#312464', '#413176', '#56448b', '#7160a4', '#9a87c2', '#c9b6df'] },
    { ramp: nearRamp(TOP.stars, '#233479', '#3c529c', '#8096d2') },
    { ramp: ['#1c1a44', '#383660', '#62608a', '#9492b2', '#c8c6da', '#eeecf6', '#ffffff'] },
    { ramp: ['#4a1030', '#8c1e3e', '#d23a48', '#ff6e5c', '#ffb092'] },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#1e3f74', '#2f6490', '#4f93ae', '#8accd0', '#d6f6ec'], glow: true },
    { ramp: ['#0f3a40', '#1a5c4c', '#2f8a58', '#62b866', '#b2e48a'] },
    { ramp: ['#4a1c7c', '#8434b0', '#c45ad8', '#f29af0', '#ffe2ff'], glow: true },
    { ramp: ['#3c3a68', '#77749c', '#b9b5cc', '#f0eaf2', '#ffffff'] },
    { ramp: ['#704030', '#b87438', '#f0b450', '#ffe49a'] },
  ]
  const lights = { a: '#ffae52', b: '#c88cff' }
  const far = ridge([[30, 26, 1.2, 5], [84, 36, 1, 9], [140, 24, 1.3, 13], [200, 34, 1, 17], [256, 24, 1.2, 23], [306, 34, 1, 27], [352, 22, 1.3, 29], [398, 30, 1.1, 33], [486, 34, 1, 39]], T.far, 70, { depth: 0.66, mist: 3 })
  const mid = hill(T.mid, per((x) => 68 + Math.sin(x * 0.03 + 4) * 4 + (noise(x * 0.06, 31) - 0.5) * 9), { t0: 7, fall: 0.13, rim: 5, sd: 5 })
  const top = per((x) => 80 + Math.sin(x * 0.02 + 1) * 2.5 + (noise(x * 0.05, 35) - 0.5) * 4 - smooth(X + 130, X + 170, x) * 5)
  const soil = hill(T.soil, top, { t0: 8.5, fall: 0.18, rim: 5, sd: 8, grain: 3.4 })
  const crater = (cx, cy, r) => { for (let y = -r * 0.45 - 1; y <= r * 0.45 + 1; y++) for (let x = -r - 1; x <= r + 1; x++) { const q = Math.hypot(x / r, y / (r * 0.42)); if (q < 1) put(soil, cx + x, cy + y, K(T.soil, clamp(4 + (x / r) * 4 + (y / r) * 6, 0.5, 13))); else if (q < 1.25 && at(soil, cx + x, cy + y)) put(soil, cx + x, cy + y, K(T.soil, y < 0 ? 13 : x < 0 ? 9.5 : 12)) } }
  for (const [x, y, r] of [[X + 138, 90, 8], [X + 118, 86, 4], [X + 236, 93, 7], [X + 60, 90, 9], [X + 30, 86, 4], [X + 92, 94, 5], [X - 40, 90, 8], [X - 84, 87, 5], [X - 130, 92, 9], [X - 190, 88, 6], [X - 224, 94, 7]]) crater(x, y, r)
  /* Купол с садом */
  const base = layer(W, H)
  const DX = X + 178, DB = 80
  const garden = (on) => {
    const l = layer(W, H)
    ell(l, DX, DB, 21, 21, (x, y, dx, dy) => { if (dy > 0) return 0; const rim = dx * dx + dy * dy > 0.88; return rim ? K(T.hull, clamp(11 - dx * 4, 2, 15)) : K(T.glass, clamp(2.4 - dx * 2 - dy * 1.5 + (on ? 2 : 0) + (dx < -0.2 && dy < -0.35 && dx * dx + dy * dy > 0.5 ? 6 : 0), 0.5, 15)) })
    for (const [x, h, r] of [[-9, 11, 5.5], [3, 14, 6.5], [12, 8, 4.5]]) { rect(l, DX + x, DB - h + 3, 1, h - 3, K(M.wood, 7)); ell(l, DX + x + 0.5, DB - h, r, r * 0.8, (px, py, dx, dy) => K(T.leaf, clamp(9.5 - dx * 4 - dy * 4 + (hash(px, py) - 0.5) * 5 + (on ? 1.5 : 0), 1, 15))) }
    for (let x = -17; x < 18; x += 3) put(l, DX + x, DB - 2, K(x % 2 ? T.red : T.gold, 10))
    for (const q of [-0.5, 0, 0.5]) for (let y = 1; y < 20; y++) { const w = Math.sqrt(1 - ((y) / 21) ** 2) * 21 * q; if (q || y > 0) put(l, DX + w, DB - y, K(T.hull, 7)) }
    rect(l, DX - 22, DB - 1, 45, 3, K(T.hull, 9)); rect(l, DX - 22, DB - 1, 45, 1, K(T.hull, 13)); for (let x = -19; x < 21; x += 5) put(l, DX + x, DB + 1, K(T.warm, on ? 14 : 10))
    rect(l, DX + 17, DB - 8, 9, 10, K(T.hull, 9)); rect(l, DX + 17, DB - 9, 9, 1, K(T.hull, 14)); rect(l, DX + 19, DB - 6, 4, 8, K(M.dark, 3)); rect(l, DX + 20, DB - 5, 2, 3, K(T.warm, on ? 14 : 10))
    return l
  }
  /* Ракета: над правым краем, не под планетой (планета выше). */
  const RX = X + 234, RB = 78
  const rocket = layer(W, H)
  for (let y = 0; y < 42; y++) { const w = y < 16 ? Math.sqrt(y / 16) * 6.4 : 6.4 - Math.max(0, y - 30) * 0.14; for (let x = Math.round(-w); x <= w; x++) { const u = x / 6.5; put(rocket, RX + x, RB - 48 + y, K(y < 11 || (y > 32 && y < 36) ? T.red : T.hull, clamp(11.8 - (u + 0.35) * 5.4 - (y % 9 === 8 ? 1.6 : 0), 1, 15))) } }
  for (const s of [-1, 1]) for (let j = 0; j < 15; j++) { const w = j * 0.55; for (let x = 0; x < w; x++) put(rocket, RX + s * (6 + x), RB - 17 + j, K(T.red, clamp((s < 0 ? 11 : 6) - x * 0.5, 1, 15))) }
  rect(rocket, RX - 4, RB - 6, 9, 3, K(T.hull, 4)); for (const x of [-10, 10]) rect(rocket, RX + x, RB - 3, 2, 4, K(T.hull, 6))
  ell(rocket, RX + 0.5, RB - 31, 3.4, 3.4, K(T.gold, 11)); ell(rocket, RX + 0.5, RB - 31, 2.3, 2.3, K(T.glass, 12)); ell(rocket, RX + 0.5, RB - 21, 1.9, 1.9, K(T.glass, 9))
  rect(rocket, RX, RB - 52, 1, 5, K(T.hull, 11))
  const pad = layer(W, H); for (let j = 0; j < 4; j++) rect(pad, RX - 15 - j, RB + j, 31 + j * 2, 1, K(T.hull, j ? 5 : 11)); for (let x = -12; x < 14; x += 6) rect(pad, RX + x, RB + 2, 2, 1, K(T.gold, 11))
  /* Кристаллы */
  const gems = (on) => { const l = layer(W, H); for (const [x, y, h] of [[X + 141, 89, 11], [X + 146, 91, 7], [X + 136, 91, 6], [X + 250, 96, 9], [X + 255, 97, 6], [X + 8, 88, 9], [X + 13, 89, 6], [X - 60, 90, 10], [X - 55, 91, 6], [X - 170, 90, 8]]) for (let j = 0; j < h; j++) { const w = Math.min(2.2, j * 0.7 + 0.4); for (let q = Math.round(-w); q <= w; q++) put(l, x + q + (h - j) * 0.16, y - h + j, K(T.gem, clamp((q < 0 ? 11 : 6.5) + (j < 2 ? 3 : 0) + (on ? 3 : 0), 1, 15))) } return l }
  const astro = sprite(['..O...O..', '.wwwwwww.', 'wwGGGGGww', 'wGkOOkOGw', 'wGOwwwOGw', 'wwGGGGGww', '.wwwwwww.', '..wWrWw..', '.wwWWWww.', '.w.wWw.w.', '...w.w...', '..ww.ww..'], { O: K(M.cat, 10), w: K(T.suit, 12), W: K(T.suit, 9), G: K(T.glass, 5), k: K(M.dark, 0.5), r: K(T.red, 10) })
  const nearTop = per((x) => 97 + Math.sin(x * 0.026 + 5) * 2.4 + (noise(x * 0.08, 41) - 0.5) * 3.4)
  const edge = near(T.near, nearTop)
  const paint = (g, on) => {
    g.paints(mats, lights)
    g.draw(far); g.lamp('b', X + 214, 44, 60, 0.3); g.draw(mid); g.draw(soil)
    g.draw(garden(on)); g.lamp('a', DX + 21, DB + 4, on ? 16 : 12, on ? 0.9 : 0.6, 0.6)
    g.draw(pad); g.draw(rocket); g.lamp('a', RX, RB + 2, on ? 22 : 17, on ? 0.9 : 0.6, 0.5); g.dot(RX, RB - 53, K(on ? T.warm : T.red, on ? 14 : 8)); if (on) g.lamp('a', RX, RB - 52, 7, 0.9)
    g.draw(gems(on)); for (const [x, y] of [[X + 141, 86], [X + 252, 93], [X + 10, 86], [X - 58, 87], [X - 170, 87]]) g.lamp('b', x, y, on ? 17 : 13, on ? 1 : 0.7, 0.7)
    for (let y = 73; y < 93; y++) g.dot(X + 213, y, K(T.hull, 12)); g.draw(sprite(['RRRRRRR', 'RRyyyRR', 'RRyyyRR', 'rRRRRRr'], { R: K(T.scarfy ?? M.scarf, 9), r: K(M.scarf, 5), y: K(T.gold, 11) }), X + 214, 73)
    g.draw(astro, X + 203, 82)
    g.draw(edge)
  }
  const rover = sprite(['.....g......', '.....k......', '..WWWWWW....', '.WGGWGGGW...', 'wWGGWGGGWWw.', 'wwwwwwwwwwwy', 'rrrrrrrrrrry', '.kk..kk..kk.', 'kwwkkwwkkwwk', '.kk..kk..kk.'], { W: K(T.hull, 13), w: K(T.hull, 8), G: K(T.glass, 9), k: K(M.dark, 2), r: K(T.red, 8), g: K(T.warm, 13), y: K(T.warm, 14) })
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, lights); g.draw(rover, X + 88, 77) } },
  }
}
