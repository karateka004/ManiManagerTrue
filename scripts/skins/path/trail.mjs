/* «Тропа»: вечерние холмы, дорога от городка к мельнице, домик с огнём, путник с котом.
   a — вторая фаза огней и крыльев мельницы. b — облака полосами, едут вбок. */
import { W, X, TOP, tools, catWalk } from './_kit.mjs'
export { W }
export const H = 104
export function scene(k) {
  const { layer, rect, line, put, sprite, pine, noise, hash, clamp, lerp, smooth, M, common } = k
  const { K, per, near, nearRamp, hill, ridge, wisp } = tools(k)
  const T = { far: 12, mid: 13, hill: 14, near: 15, road: 16, house: 17, roof: 18, warm: 19, cloud: 20, field: 21, cloth: 22, sail: 23 }
  const mats = [
    ...common({ sky: ['#39245f'], snow: ['#39245f'], wood: ['#1d1030', '#341d44', '#573354', '#845060', '#b47a6c', '#dca982'], pine: ['#1a0e36', '#241344', '#311b55', '#432766', '#5c3979', '#7c528c'] }),
    { ramp: ['#6a4180', '#7b4b87', '#8f588d', '#a86a92', '#c48397', '#e0a49d'], take: 0.5 },
    { ramp: ['#4c2d6c', '#5a3576', '#6b4080', '#7f4e89', '#985f90', '#b87997'], take: 0.6 },
    { ramp: ['#2f1a50', '#3a215c', '#482a69', '#593576', '#6e4482', '#87578c', '#a87295'] },
    { ramp: nearRamp(TOP.town, '#54367a', '#74508f', '#a87799') },
    { ramp: ['#5f3c6c', '#85587d', '#ab798c', '#cf9f9c', '#eec6ae', '#ffe6c4'] },
    { ramp: ['#3b2250', '#5b3863', '#835674', '#ae7f86', '#d8ae9c', '#f6dab8'] },
    { ramp: ['#4a1a3c', '#7a2c48', '#ad4650', '#d96c5a', '#f59c72'] },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#6d4282', '#875186', '#a7658a', '#cb828f', '#eda79a'], take: 0.4 },
    { ramp: ['#4d2a5e', '#6c3a62', '#935063', '#bd7064', '#e39a6c', '#ffcb86'] },
    { ramp: ['#14204a', '#1f3a6a', '#2f5f8c', '#4f8fae', '#8cc4cc'] },
    { ramp: ['#7c5578', '#aa8090', '#d8b2a8', '#f7dcc4', '#fff4e0'] },
  ]
  const lights = { a: '#ff9a4c', b: '#ff8aa8' }
  const far = ridge([[30, 20, 2, 3], [96, 26, 1.8, 9], [170, 19, 2.1, 14], [236, 24, 1.9, 21], [290, 17, 2.2, 31], [352, 25, 1.8, 37], [420, 20, 2, 43], [482, 28, 1.7, 49]], T.far, 62, { depth: 0.6, mist: 5 })
  const mtop = per((x) => 60 + Math.sin(x * 0.03 + 1) * 5 + (noise(x * 0.05, 12) - 0.5) * 8)
  const mid = hill(T.mid, (x) => mtop(x) - [0, 1.2, 2.6, 1.2][(x + ((noise(x * 0.11, 4) * 4) | 0)) & 3] * 0.9, { t0: 6, fall: 0.1, rim: 4 })
  // Холм с мельницей: горб у x = 205 телефона.
  const top = per((x) => 76 + Math.sin(x * 0.022) * 4 + (noise(x * 0.04, 5) - 0.5) * 6 - smooth(X + 128, X + 200, x) * smooth(X + 262, X + 215, x) * 19)
  const slope = hill(T.hill, top, { t0: 7.5, fall: 0.13, rim: 5, sd: 4 })
  // Полосы поля на склоне.
  for (let x = X + 148; x < X + 190; x++) for (let y = Math.round(top(x)) + 3; y < top(x) + 13; y++) if ((y + ((x * 0.3) | 0)) % 3 && hash(x, y) > 0.12) put(slope, x, y, K(T.field, 2.5 + ((y + ((x * 0.3) | 0)) % 3) * 2.2 + noise(x * 0.3, y) * 2.5))

  /* Дорога: из нижнего края к порогу мельницы. */
  const P = [[X + 128, 106, 10], [X + 150, 98, 8], [X + 178, 92, 6.4], [X + 196, 86, 5], [X + 186, 80.5, 3.8], [X + 190, 75, 2.9], [X + 204, 70.5, 2.2], [X + 212, 66, 1.7], [X + 209, 61, 1.3]]
  const road = layer(W, H)
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]
    for (let j = 0; j < 70; j++) {
      const t = j / 70, [cx, cy, w] = [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))
      for (let x = Math.round(cx - w); x <= cx + w; x++) { const u = (x - cx) / w; put(road, x, Math.round(cy), K(T.road, clamp(11 - (1 - t) * 0 - Math.max(0, u) * 4.5 - (Math.abs(u) > 0.84 ? 3 : 0) + (noise(x * 0.5, cy * 1.2) - 0.5) * 4 - smooth(88, 104, cy) * 4, 1, 15))) }
    }
  }
  const nearTop = per((x) => 92 + Math.sin(x * 0.027 + 2) * 2.6 + (noise(x * 0.07, 9) - 0.5) * 3)
  const edge = near(T.near, nearTop, 0.35)

  /* Мельница */
  const MX = X + 211, MB = 60
  const mill = layer(W, H)
  for (let y = 0; y < 23; y++) { const w = 3.6 + y * 0.17; for (let x = Math.round(MX - w); x <= MX + w; x++) { const u = (x - MX) / w; put(mill, x, MB - 22 + y, K(T.house, clamp(11.5 - (u + 1) * 3.6 - (y % 4 === 3 ? 1.4 : 0) + hash(x, y) * 1.4, 1, 15))) } }
  for (let j = 0; j < 6; j++) for (let x = Math.round(MX - 5 + j * 0.9); x <= MX + 5 - j * 0.9; x++) put(mill, x, MB - 23 - j, K(T.roof, clamp(10 - (x - MX) * 0.9 - (j & 1) * 1.6, 1, 15)))
  rect(mill, MX - 2, MB - 14, 3, 4, K(T.warm, 12)); put(mill, MX - 2, MB - 14, K(T.warm, 15)); rect(mill, MX - 1, MB - 5, 4, 6, K(M.wood, 5)); rect(mill, MX - 1, MB - 5, 1, 6, K(M.wood, 11))
  const blades = (on) => {
    const l = layer(W, H), cx = MX - 1, cy = MB - 22
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2 + (on ? 0.95 : 0.35), c = Math.cos(a), s = Math.sin(a)
      for (let r = 2; r < 15; r += 0.5) { put(l, cx + c * r, cy + s * r, K(M.wood, 11)); if (r > 4) for (let w = 1; w < 4.2; w += 0.5) put(l, cx + c * r - s * w, cy + s * r + c * w, K(T.sail, clamp(((r * 2) | 0) % 5 === 0 ? 5 : 13 - w * 1.2, 1, 15))) }
    }
    rect(l, cx - 1, cy - 1, 2, 2, K(M.wood, 14))
    return l
  }
  /* Домик у подножия, забор, стог, указатель */
  const home = layer(W, H)
  const HX = X + 232, HB = 78
  rect(home, HX, HB - 9, 17, 10, K(T.house, 9)); rect(home, HX + 11, HB - 9, 6, 10, K(T.house, 4.6))
  for (let y = HB - 7; y < HB; y += 3) rect(home, HX, y, 11, 1, K(T.house, 7.5))
  for (let j = 0; j < 8; j++) { rect(home, HX - 2 + j, HB - 10 - j, 13 - j, 1, K(T.roof, 9 - (j & 1) * 2)); rect(home, HX + 11, HB - 10 - j, 8 - j, 1, K(T.roof, 4)) }
  rect(home, HX + 3, HB - 21, 3, 7, K(T.house, 7)); rect(home, HX + 2, HB - 22, 5, 1, K(T.house, 11))
  rect(home, HX + 2, HB - 7, 4, 4, K(T.warm, 12)); put(home, HX + 2, HB - 7, K(T.warm, 15)); rect(home, HX + 7, HB - 6, 3, 7, K(M.wood, 4)); rect(home, HX + 13, HB - 6, 2, 3, K(T.warm, 9))
  for (let x = X + 216; x < X + 260; x += 4) { rect(home, x, 84 + ((x >> 3) & 1), 1, 5, K(M.wood, 10)); rect(home, x, 85 + ((x >> 3) & 1), 4, 1, K(M.wood, 8)) }
  const hay = (x, y, r) => { for (let j = 0; j < r * 1.5; j++) { const w = r * Math.sqrt(1 - (1 - j / (r * 1.5)) ** 2); for (let i = Math.round(-w); i <= w; i++) put(home, x + i, y - r * 1.5 + j, K(T.field, clamp(12 - (i / w) * 3.5 - j * 0.3 + (hash(x + i, j) - 0.5) * 3, 1, 15))) } }
  hay(X + 222, 90, 5); hay(X + 212, 92, 4)
  rect(home, X + 140, 82, 1, 11, K(M.wood, 10)); rect(home, X + 136, 83, 8, 3, K(M.wood, 13)); put(home, X + 144, 84, K(M.wood, 13)); rect(home, X + 137, 87, 6, 2, K(M.wood, 9))
  /* Ели — по краям, не под словами. */
  const firs = layer(W, H)
  for (const [x, y, h, s] of [[X + 2, 90, 17, 2], [X + 11, 94, 24, 3], [X + 245, 92, 21, 5], [X + 255, 96, 30, 6], [X + 124, 93, 11, 8], [X + 116, 95, 15, 9], [X - 24, 92, 20, 10], [X - 60, 94, 26, 11], [X - 74, 92, 16, 12], [X - 130, 93, 22, 13], [X - 190, 94, 27, 14], [X - 205, 92, 17, 15]]) pine(firs, x, y, h, s, M.pine, T.mid, 0.25)
  const man = sprite(['..hhh..', '.hHHHh.', '..fFk..', '.bsss..', 'bBrRRRf', 'bBrRr.k', 'bBrRr.k', '..ppp.k', '..p.P.k', '.pP.Pk.'], { h: K(M.wood, 7), H: K(M.wood, 12), f: K(M.cat, 9), F: K(M.cat, 13), k: K(M.dark, 1), b: K(M.wood, 5), B: K(M.wood, 10), s: K(M.scarf, 10), r: K(T.cloth, 6), R: K(T.cloth, 11), p: K(T.road, 2), P: K(T.road, 5) })
  const cat = catWalk(k)
  const smoke = (g, t) => { for (let j = 0; j < 17; j++) { const q = j / 17, cx = HX + 4 + q * q * 8 + Math.sin(j * 0.6 + t * 2.4) * (0.5 + q), w = 0.6 + q * 1.9; for (let x = Math.floor(cx - w); x <= cx + w; x++) if (hash(x, j + t * 9) > q * 0.85) g.dot(x, HB - 24 - j, K(T.cloud, 13 - q * 5)) } }
  const paint = (g, on) => {
    g.paints(mats, lights)
    g.draw(far); g.draw(mid); g.lamp('b', X + 215, 58, 60, 0.35)
    g.draw(slope); g.draw(road)
    smoke(g, on)
    g.draw(mill); g.lamp('a', MX, MB - 11, on ? 11 : 8, on ? 0.7 : 0.5); g.draw(blades(on))
    g.draw(home); g.lamp('a', HX + 4, HB - 3, on ? 15 : 12, on ? 0.95 : 0.7)
    g.draw(man, X + 176, 78); g.draw(cat, X + 158, 83)
    g.lamp('a', X + 184, 84, on ? 13 : 10, on ? 0.85 : 0.6); g.dot(X + 183, 82, K(T.warm, 13)); g.dot(X + 183, 83, K(T.warm, on ? 15 : 11))
    g.draw(firs); g.draw(edge)
  }
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, lights); for (const [x, y, l, h, s] of [[X + 196, 16, 26, 4, 3], [X + 228, 27, 17, 3, 9], [X + 150, 33, 20, 3, 14], [X - 60, 22, 30, 4, 21], [X - 150, 34, 24, 3, 27]]) wisp(g, x, y, l, h, s, T.cloud, 9) } },
  }
}
