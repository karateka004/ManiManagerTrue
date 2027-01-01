/* «Вершина»: заснеженный массив с флагом, приют с огнём на седловине, связка альпинистов с фонарями, канатка.
   a — вторая фаза огней и флага. b — вагончик канатки и облака у пояса горы (едут вбок). */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 124
export function scene(k) {
  const { layer, rect, line, put, at, sprite, pine, noise, hash, clamp, smooth, M, common, mount, stamp } = k
  const { K, per, near, nearRamp, ridge, wisp } = tools(k)
  const T = { far: 12, mid: 13, rock: 14, ice: 15, near: 16, warm: 17, cloud: 18, hut: 19, flag: 20, tree: 21 }
  const mats = [
    ...common({ sky: ['#17365f'], snow: ['#9fb6da'], wood: ['#1a1838', '#2f2850', '#4d3e68', '#77607e', '#a88c96', '#d8bcae'] }),
    { ramp: ['#45639c', '#5573a8', '#6a85b4', '#8399c0', '#a3adcc', '#c9c4da'], take: 0.5 },
    { ramp: ['#2c4a80', '#39598f', '#4a6a9d', '#617fac', '#8299bd', '#adb9d2'], take: 0.6 },
    { ramp: ['#17244c', '#1f315e', '#2a4072', '#3a5388', '#516b9d', '#7087b1', '#98a8c8'] },
    { ramp: ['#34508c', '#4a69a4', '#6a88bd', '#93acd4', '#bfcfe8', '#e6edf8', '#ffffff'] },
    { ramp: nearRamp(TOP.trail, '#4c347a', '#6b5296', '#a08ab8') },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#5a78ad', '#7590bf', '#98acd0', '#bfcbe3', '#e6e6f2'], take: 0.5 },
    { ramp: ['#2c1c3c', '#4a2c46', '#744350', '#a5665c', '#d39670', '#f4c996'] },
    { ramp: ['#5a1030', '#9a1e3c', '#dc3c48', '#ff6c5e', '#ffab90'] },
    { ramp: ['#1d1648', '#261c54', '#332762', '#453674', '#5e4d8c', '#8474ac'] },
  ]
  const lights = { a: '#ff9a4c', b: '#ff9ab0' }
  const PX = X + 214, B = 98
  const far = ridge([[24, 34, 1.3, 3], [78, 44, 1.2, 9], [136, 33, 1.4, 14], [196, 46, 1.2, 21], [252, 36, 1.3, 27], [302, 40, 1.3, 31], [356, 33, 1.4, 37], [400, 42, 1.2, 40], [500, 46, 1.2, 49]], T.far, 88, { depth: 0.55, mist: 6 })
  const mid = ridge([[50, 34, 1.4, 61], [112, 42, 1.3, 64], [176, 30, 1.5, 67], [230, 40, 1.3, 71], [288, 36, 1.4, 75], [342, 44, 1.2, 79], [396, 36, 1.4, 83]], T.mid, 96, { depth: 0.62, mist: 5 })
  // Главный массив: вершина, плечо слева, пик справа.
  const big = layer(W, H)
  stamp(big, mount(54, 46, 23, 20, T.rock, T.ice), X + 256 - 46, B - 54)
  stamp(big, mount(86, 62, 8, 40, T.rock, T.ice), PX - 62, B - 86)
  stamp(big, mount(50, 42, 33, 17, T.rock, T.ice), X + 168 - 42, B - 50)
  stamp(big, mount(30, 34, 52, 9, T.rock, T.ice), X + 128 - 34, B - 30)
  for (let y = 76; y < H; y++) for (let x = 0; x < W; x++) { const v = at(big, x, y); if (v) put(big, x, y, K(v >> 8, clamp((v & 255) / 16 + smooth(78, 100, y) * 3.4, 0, 15))) }
  const peakY = B - 86
  /* Приют на плече */
  const hut = layer(W, H)
  const HX = X + 160, HB = B - 43
  for (let x = HX - 4; x < HX + 20; x++) { const q = Math.round(HB + 1 + ((x - HX - 8) / 12) ** 2 * 3); for (let y = q; y < q + 4; y++) put(hut, x, y, K(T.ice, y === q ? 14 : 9 - (y - q) * 2)) }
  rect(hut, HX, HB - 7, 15, 9, K(T.hut, 9)); rect(hut, HX + 10, HB - 7, 5, 9, K(T.hut, 4)); for (let y = HB - 6; y < HB + 2; y += 2) rect(hut, HX, y, 10, 1, K(T.hut, 7))
  for (let j = 0; j < 7; j++) { rect(hut, HX - 2 + j, HB - 8 - j, 13 - j, 1, K(j > 1 ? T.ice : T.hut, j > 1 ? 13 - (j & 1) * 1.5 : 4)); rect(hut, HX + 11, HB - 8 - j, 7 - j, 1, K(j > 1 ? T.ice : T.hut, 5)) }
  rect(hut, HX + 2, HB - 5, 3, 3, K(T.warm, 12)); put(hut, HX + 2, HB - 5, K(T.warm, 15)); rect(hut, HX + 6, HB - 4, 3, 6, K(M.wood, 3)); rect(hut, HX + 11, HB - 4, 2, 2, K(T.warm, 9)); rect(hut, HX + 4, HB - 18, 2, 5, K(T.hut, 5))
  /* Связка: люди с фонарями на гребне и следы */
  const face = (x) => { let y = 0; while (y < H && !at(big, x, y)) y++; return y + 1 }
  const climb = [-27, -19, -11].map((d) => [PX + d, face(PX + d)])
  /* Канатка: опора справа, трос */
  const wire = layer(W, H)
  line(wire, X + 118, 84, X + 262, 50, K(T.near, 1))
  rect(wire, X + 250, 52, 2, 30, K(M.wood, 4)); rect(wire, X + 247, 51, 8, 1, K(M.wood, 9)); line(wire, X + 247, 82, X + 250, 60, K(M.wood, 3)); line(wire, X + 255, 82, X + 251, 60, K(M.wood, 3))
  const nearTop = per((x) => 109 + Math.sin(x * 0.024 + 0.6) * 3 + (noise(x * 0.06, 19) - 0.5) * 4)
  const edge = near(T.near, nearTop, 0.2)
  const wood = layer(W, H)
  for (let i = 0, x = 4; x < W - 6; i++) { const h = 9 + hash(i, 5) * 15, c = x; const dense = hash(i, 9); pine(wood, c, Math.round(nearTop(c)) + 3, Math.round(h * (c > X + 44 && c < X + 130 ? 0.62 : 1)), i + 3, T.tree, T.cloud, 0.35); x += 6 + dense * 13 }
  const flag = (on) => sprite(on ? ['RRr......', 'RRRRrr.rR', 'rRRRRRRRR', 'rrRRRrrR.', 'r..rr....'] : ['RRrr..rR.', 'RRRRRrRRR', 'rRRRRRRRr', 'r.rRRr.r.', '...r.....'], { r: K(T.flag, 6), R: K(T.flag, 10) })
  const paint = (g, on) => {
    g.paints(mats, lights)
    g.draw(far); g.draw(mid); g.draw(big); g.lamp('b', PX - 18, 30, 46, 0.4)
    for (let j = 0; j < 14; j++) { const q = j / 14, cx = HX + 5 + q * q * 7 + Math.sin(j * 0.6 + on * 2) * (0.4 + q); for (let x = Math.floor(cx - q * 1.7); x <= cx + q * 1.7; x++) if (hash(x, j + on * 9) > q * 0.8) g.dot(x, HB - 19 - j, K(T.cloud, 13 - q * 4)) }
    g.draw(hut); g.lamp('a', HX + 4, HB - 2, on ? 15 : 12, on ? 0.95 : 0.7)
    for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { const [a, b] = [climb[i], climb[i + 1]]; if (j % 3 < 2) g.dot(a[0] + (b[0] - a[0]) * j / 8, a[1] + (b[1] - a[1]) * j / 8 - 1, K(T.rock, 1)) }
    climb.forEach(([x, y], i) => { const c = [T.flag, M.scarf, M.cat][i]; g.dot(x, y - 5, K(M.wood, 14)); g.dot(x + 1, y - 5, K(c, 8)); g.dot(x, y - 6, K(c, 8)); g.dot(x + 1, y - 6, K(c, 10)); for (let q = 0; q < 3; q++) { g.dot(x, y - 4 + q, K(c, 7)); g.dot(x + 1, y - 4 + q, K(c, 11)) } g.dot(x - 1, y - 3, K(M.wood, 6)); g.dot(x - 1, y - 2, K(M.wood, 4)); g.dot(x, y - 1, K(T.rock, 0)); g.dot(x + 2, y, K(T.rock, 0)); g.lamp('a', x + 3, y - 3, on ? 8 : 6, on ? 0.9 : 0.6); g.dot(x + 3, y - 4, K(T.warm, on ? 15 : 12)) })
    for (let y = peakY - 11; y < peakY + 3; y++) g.dot(PX - 1, y, K(M.dark, 2))
    g.draw(flag(on), PX, peakY - 11)
    g.draw(wire); g.draw(wood); g.draw(edge)
  }
  const car = sprite(['....k....', '....k....', '..kkkkk..', '.RRRRRRR.', 'RwwRwwRwr', 'RwwRwwRwr', 'RRRRRRRRr', 'rRRRRRRrr', '.rrrrrrr.'], { k: K(M.dark, 2), R: K(T.flag, 9), r: K(T.flag, 5), w: K(T.warm, 12) })
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, lights); for (const [x, y, l, h, s] of [[X + 206, 86, 30, 5, 3], [X + 248, 78, 20, 4, 8], [X + 140, 80, 24, 4, 12], [X - 50, 84, 32, 5, 17], [X - 150, 80, 28, 4, 22]]) wisp(g, x, y, l, h, s, T.cloud, 9); g.draw(car, X + 181, 69) } },
  }
}
