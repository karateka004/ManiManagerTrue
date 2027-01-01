/* «Городок» — начало пути: черепичные крыши, часовая башня, гирлянда огоньков между домами, кот на коньке, площадь с фонарями.
   Непрозрачный: верх — ровно цвет ближнего слоя «Тропы». a — вторая фаза окон, фонарей и гирлянды. b — дым из труб (едет вбок). */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 176
export function scene(k) {
  const { layer, rect, line, put, at, sprite, ell, pine, noise, hash, clamp, smooth, seeded, M, common, catSit } = k
  const { K, per, hill, wisp } = tools(k)
  const T = { far: 12, wall: 13, side: 14, roof: 15, warm: 16, dark: 17, smoke: 18, stone: 19, leaf: 20, wallB: 21, roofB: 22 }
  const F = TOP.town
  const mats = [
    ...common({ sky: [F, F, F, F, '#4a3072', '#54387a', '#634381', '#774f88', '#8f5f8c'], snow: ['#8f5f8c'], wood: ['#1c1030', '#321c42', '#543052', '#835060', '#b27a68', '#dca97e'], pine: ['#160d2c', '#1f1339', '#2c1c4a', '#3d295e', '#553c74'] }),
    { ramp: ['#3a245f', '#45306b', '#543c78', '#674c85', '#806092', '#9c7a9f'], take: 0.6 },
    { ramp: ['#4a3060', '#6c4876', '#8f658a', '#b2869c', '#d3aaac', '#eecfbe', '#fff0d8'] },
    { ramp: ['#32204e', '#452d60', '#5b3e72', '#755484', '#937094'] },
    { ramp: ['#4a1c3c', '#6e2a46', '#983e4e', '#c05a56', '#e07e62', '#f8ae7a'] },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#120a24', '#180e2e', '#21143a', '#2e1e4a', '#40305e', '#5a4878'] },
    { ramp: ['#54387a', '#674884', '#7f5c90', '#a07c9e', '#c8a4b0'], take: 0.5 },
    { ramp: ['#241838', '#35264c', '#4b3a62', '#67557a', '#8b7894', '#b6a4ae'] },
    { ramp: ['#1c3040', '#28484a', '#3c6a58', '#5c9068', '#94b87c'] },
    { ramp: ['#3c3462', '#56507e', '#74729a', '#989ab6', '#bfc4d2', '#e4e4e0'] },
    { ramp: ['#26204c', '#363060', '#4b4678', '#686692', '#8c8cae', '#b8b8cc'] },
  ]
  const lights = { a: '#ffa04c', b: '#ff8aa8' }
  const back = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(back, x, y, K(M.sky, y < 8 ? 1 : clamp(4 + smooth(8, 62, y) * 9 + (noise(x * 0.02, y * 0.09) - 0.5) * 2, 1, 15)))
  const hills = hill(T.far, per((x) => 40 + Math.sin(x * 0.024 + 2) * 5 + (noise(x * 0.05, 51) - 0.5) * 7 - [0, 1, 2.2, 1][x & 3]), { t0: 3.5, fall: 0.02, rim: 3, sd: 11 })
  const wins = [] // [слой окна: x, y, w, h, фаза]
  /* Дом торцом к нам: фасад со щипцом, правый скат; b — синий (в тени). */
  const house = (l, x, y, w, dep, base, { b = false, seed = 1, big = false, half = false } = {}) => {
    const wall = b ? T.wallB : T.wall, roof = b ? T.roofB : T.roof, ph = Math.round(w * 0.62), ax = x + w / 2
    for (let yy = y - ph; yy < base; yy++) for (let xx = x; xx < x + w; xx++) { const q = y - yy; if (q > 0 && Math.abs(xx + 0.5 - ax) > (w / 2) * (1 - q / ph)) continue; put(l, xx, yy, K(wall, clamp(10.5 - ((xx - x) / w) * 2.4 - (yy - y) * 0.035 + (hash(xx >> 1, yy) < 0.06 ? -2 : 0), 1, 15))) }
    for (let yy = y; yy < base; yy++) for (let xx = x + w; xx < x + w + dep; xx++) put(l, xx, yy, K(T.side, clamp(8 - ((xx - x - w) / dep) * 3 - (yy - y) * 0.03, 1, 15)))
    // Фахверк.
    if (half) { for (let q = 0; q < ph; q += 1) for (const s of [-1, 1]) { const xx = Math.round(ax + s * (w / 2 - 1.5) * (1 - q / ph) - 0.5); put(l, xx, y - q, K(M.wood, 6)) } rect(l, x, y, w, 1, K(M.wood, 7)); for (let yy = y + 12; yy < base; yy += 13) rect(l, x, yy, w, 1, K(M.wood, 7)); for (const xx of [x, x + w - 1, Math.round(ax) - 1]) for (let yy = y; yy < base; yy++) put(l, xx, yy, K(M.wood, xx === x ? 9 : 6)) }
    // Скат: черепица рядами.
    for (let q = -2; q <= ph; q++) { const x0 = ax + (w / 2) * (1 - q / ph); for (let xx = Math.round(x0); xx < x0 + dep + 1; xx++) put(l, xx, y - q, K(roof, clamp(8.4 - ((xx - x0) / dep) * 2.5 + (q / ph) * 2.4 + ((q + 20) % 3 === 0 ? -2.2 : 0) + ((xx + ((q + 20) / 3 | 0) * 2) % 4 === 0 ? 1.2 : 0), 1, 15))) }
    for (let q = -3; q <= ph; q++) for (const s of [-1, 1]) { const xx = Math.round(ax - 0.5 + s * (w / 2 + 0.5) * (1 - q / ph)); put(l, xx, y - q, K(roof, s < 0 ? 13 : 9)); put(l, xx, y - q - 1, K(roof, s < 0 ? 15 : 11)) }
    rect(l, Math.round(ax), y - ph - 1, dep, 1, K(roof, 14))
    const r = seeded(seed), ww = big ? 5 : 3, wh = big ? 7 : 5
    const win = (xx, yy, W1 = ww, H1 = wh, side = false) => { const on = r(); rect(l, xx - 1, yy - 1, W1 + 2, H1 + 2, K(side ? T.side : M.wood, side ? 4 : 8)); rect(l, xx, yy, W1, H1, K(T.dark, 5)); if (on < 0.72) wins.push([l, xx, yy, W1, H1, on < 0.36 ? 2 : on < 0.54 ? 0 : 1]); rect(l, xx - 1, yy + H1 + 1, W1 + 2, 1, K(side ? T.side : wall, side ? 10 : 14)); if (!side && big && r() < 0.6) for (let i = -1; i <= W1; i++) { put(l, xx + i, yy + H1, K(T.leaf, 8 + (i & 1) * 4)); if (r() < 0.5) put(l, xx + i, yy + H1 - 1, K(T.roof, 13)) } }
    win(Math.round(ax - ww / 2), Math.round(y - ph * 0.42), ww, wh - 1)
    for (let yy = y + 5; yy < base - wh; yy += big ? 13 : 9) { for (let xx = x + 3; xx <= x + w - ww - 2; xx += big ? 9 : 7) win(xx, yy); for (let xx = x + w + 3; xx < x + w + dep - 3; xx += big ? 9 : 7) win(xx, yy + 1, 2, wh, true) }
  }
  const chimney = (l, x, y, h) => { rect(l, x, y - h, 4, h, K(T.stone, 9)); rect(l, x + 3, y - h, 1, h, K(T.stone, 4)); for (let q = 2; q < h; q += 3) rect(l, x, y - q, 3, 1, K(T.stone, 7)); rect(l, x - 1, y - h - 1, 6, 1, K(T.stone, 12)) }
  /* Дальний ряд, с часовой башней. */
  const A = layer(W, H)
  for (const [x, y, w, d, s] of [[2, 58, 17, 20, 3], [44, 50, 19, 20, 4], [88, 60, 16, 22, 5], [130, 52, 18, 22, 6], [176, 58, 18, 24, 7], [222, 50, 18, 20, 8], [X + 36, 57, 18, 22, 9], [X + 80, 50, 18, 20, 10], [X + 122, 59, 17, 22, 11], [X + 168, 53, 17, 18, 31], [X + 226, 54, 18, 22, 13]]) { chimney(A, x + w + 6, y - 5, 10); house(A, x, y, w, d, 110, { b: true, seed: s }) }
  const TX = X + 205, TY = 36
  for (let y = TY; y < 110; y++) for (let x = TX; x < TX + 15; x++) put(A, x, y, K(T.stone, clamp(12 - (x - TX) * 0.55 - ((y - TY) % 5 === 4 ? 1.8 : 0) + ((x + ((y / 5) | 0) * 3) % 7 === 0 ? -1.4 : 0), 1, 15)))
  rect(A, TX - 2, TY - 1, 19, 2, K(T.stone, 13)); rect(A, TX - 1, TY + 18, 17, 1, K(T.stone, 13))
  for (let q = 0; q < 21; q++) { const w = 8.6 * (1 - q / 21) ** 0.85; for (let x = Math.round(TX + 7.5 - w); x < TX + 7.5 + w; x++) put(A, x, TY - 2 - q, K(T.roof, clamp(11 - ((x - TX - 7.5) / (w + 0.1)) * 4 - (q % 3 === 2 ? 2 : 0), 1, 15))) }
  rect(A, TX + 7, TY - 29, 1, 7, K(M.wood, 11)); rect(A, TX + 8, TY - 28, 4, 2, K(T.roof, 13))
  const clock = (g, on) => { const l = layer(W, H); ell(l, TX + 7.5, TY + 9, 5.6, 5.6, (x, y, dx, dy) => K(dx * dx + dy * dy > 0.74 ? M.wood : T.warm, dx * dx + dy * dy > 0.74 ? 7 : 13)); line(l, TX + 7, TY + 9, TX + 7, TY + 5, K(M.dark, 1)); line(l, TX + 7, TY + 9, on ? TX + 9 : TX + 10, on ? TY + 11 : TY + 9, K(M.dark, 1)); g.draw(l) }
  /* Средний ряд: первый дом — под дорогой (конёк в x = 23, y = 28 экрана). */
  const B = layer(W, H)
  const mids = [[-14, 82, 24, 26, 41], [34, 74, 26, 30, 42], [92, 86, 24, 26, 43], [140, 76, 26, 28, 44], [196, 84, 24, 26, 45], [X + 10, 45, 27, 30, 46], [X + 70, 80, 25, 28, 47], [X + 124, 72, 27, 26, 48], [X + 178, 84, 25, 26, 49], [X + 232, 73, 27, 30, 50]]
  for (const [x, y, w, d, s] of mids) { chimney(B, x + w + 10, y - 8, 13); house(B, x, y, w, d, 150, { seed: s, big: true, half: s % 2 === 0 }) }
  /* Площадь и ближний ряд крыш — тёмные. */
  const C = layer(W, H)
  for (let y = 136; y < H; y++) for (let x = 0; x < W; x++) put(C, x, y, K(T.dark, clamp(6 - (y - 136) * 0.17 + ((x + (y & 3) * 5) % 11 === 0 ? 1.5 : 0) - (y % 4 === 0 ? 1.2 : 0), 1, 9)))
  const lamps = [[X + 62, 142], [X + 116, 146], [X + 172, 142], [X + 228, 146], [X - 40, 143], [X - 110, 146], [X - 180, 143], [X - 240, 146]]
  for (const [x, y] of lamps) { rect(C, x, y - 20, 1, 20, K(T.dark, 13)); rect(C, x + 1, y - 20, 1, 20, K(T.dark, 7)); rect(C, x - 1, y - 2, 4, 2, K(T.dark, 9)); rect(C, x - 2, y - 26, 6, 1, K(T.dark, 12)); rect(C, x - 1, y - 27, 4, 1, K(T.dark, 9)) }
  for (const [x, y, h, s] of [[X + 104, 142, 24, 3], [X + 216, 143, 20, 4], [X - 70, 142, 24, 5], [X - 150, 143, 21, 6], [X - 212, 142, 23, 7]]) pine(C, x, y, h, s, M.pine, T.far, 0.3)
  const D = layer(W, H)
  const fronts = [[-20, 166], [70, 160], [150, 168], [X - 34, 161], [X + 46, 167], [X + 128, 160], [X + 206, 166]]
  for (const [x, y] of fronts) { const w = 56, ph = 24; for (let q = -2; q < ph; q++) { const a = x + w / 2 - (w / 2 + 2) * (1 - q / ph), b = x + w / 2 + (w / 2 + 2) * (1 - q / ph) + 26 * (q / ph) + 4; for (let xx = Math.round(a); xx < b; xx++) { const right = xx > x + w / 2 + (q / ph) * 13; put(D, xx, y - q, K(T.dark, clamp((right ? 3.2 : 5.4) - (((q + 9) % 4) === 0 ? 1.6 : 0) + ((xx + (((q + 9) / 4) | 0) * 3) % 6 === 0 ? 1.2 : 0), 0.5, 15))) } put(D, a, y - q, K(T.dark, 11)); put(D, a, y - q - 1, K(T.dark, 13)) } rect(D, x - 3, y + 2, 90, H, K(T.dark, 1)); rect(D, x + w / 2, y - ph, 28, 1, K(T.dark, 13)) }
  for (let y = H - 9; y < H; y++) for (let x = 0; x < W; x++) if (at(D, x, y) || y > H - 5) put(D, x, y, K(T.dark, 1))
  /* Гирлянда между домами. */
  const strings = [[X + 50, 84, X + 84, 78], [X + 98, 90, X + 138, 82], [X + 152, 92, X + 190, 88], [X - 60, 90, X - 20, 86], [X - 160, 88, X - 118, 92]]
  const garland = (g, on) => { for (const [x0, y0, x1, y1] of strings) for (let i = 0; i <= x1 - x0; i++) { const q = i / (x1 - x0), y = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 9; g.dot(x0 + i, y, K(T.dark, 8)); if (i % 5 === 2) { const lit = ((i / 5) | 0) % 2 === on; g.dot(x0 + i, y + 1, K(T.warm, lit ? 14 : 8)); g.dot(x0 + i, y + 2, K(T.warm, lit ? 11 : 5)); if (lit) g.lamp('a', x0 + i, y + 2, 6, 0.55) } } }
  const people = sprite(['.hh..', '.ff..', 'rrrr.', 'rRRr.', 'rRRrf', 'rrrr.', '.pp..', '.p.p.'], { h: K(M.wood, 5), f: K(M.cat, 12), r: K(T.roof, 6), R: K(T.roof, 10), p: K(T.dark, 9) })
  const pal = sprite(['.HH..', '.ff..', 'ssss.', 'sSSs.', 'sSSs.', '.pp..', '.pp..'], { H: K(M.cat, 7), f: K(M.cat, 13), s: K(M.scarf, 5), S: K(M.scarf, 9), p: K(T.dark, 9) })
  const paint = (g, on) => {
    g.paints(mats, lights); g.base(back); g.draw(hills); g.draw(A); clock(g, on); g.lamp('a', TX + 7, TY + 9, on ? 15 : 12, on ? 0.7 : 0.5)
    const glass = (L) => { for (const [l, x, y, w, h, p] of wins) { if (l !== L || (p !== 2 && p !== on)) continue; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.dot(x + i, y + j, K(T.warm, 12.6 - j * 0.7 + (i === 0 ? 1.5 : 0))); if (w > 3) { for (let j = 0; j < h; j++) g.dot(x + (w >> 1), y + j, K(M.wood, 7)); for (let i = 0; i < w; i++) g.dot(x + i, y + (h >> 1), K(M.wood, 7)) } g.lamp('a', x + w / 2, y + h / 2, w > 3 ? 9 : 6, 0.42) } }
    glass(A)
    for (let x = 0; x < W; x += 1) for (let y = 92; y < 112; y++) if (((x + y * 2) & 3) / 4 < (y - 92) / 26) { const v = g.px[y * W + x]; if (v) g.dot(x, y, K(T.side, 3)) }
    g.draw(B); glass(B)
    garland(g, on)
    g.draw(C); for (const [x, y] of lamps) { for (let j = 0; j < 5; j++) for (let i = -1; i < 3; i++) g.dot(x + i, y - 25 + j, K(T.warm, on ? 14 : 12.5)); g.lamp('a', x, y - 22, on ? 17 : 14, on ? 0.9 : 0.7); g.lamp('a', x, y, on ? 24 : 20, on ? 0.85 : 0.65, 0.35) }
    g.draw(people, X + 130, 137); g.draw(pal, X + 137, 138); g.draw(people, X - 92, 138, true)
    g.draw(D)
    g.draw(catSit, X + 158, 119)
  }
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, lights); for (const [x, y] of [[X + 53, 22], [X + 110, 57], [X + 163, 49], [X + 215, 61], [74, 51], [180, 53]]) for (let j = 0; j < 20; j++) { const q = j / 20, cx = x + q * q * 11 + Math.sin(j * 0.55 + x) * (0.5 + q), w = 0.7 + q * 2.6; for (let i = Math.floor(cx - w); i <= cx + w; i++) if (hash(i, j + x) > q * 0.85) g.dot(i, y - j, K(T.smoke, 13 - q * 6)) } } },
  }
}
