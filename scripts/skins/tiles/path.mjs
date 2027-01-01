/* «Путь»: серпантин поднимается к перевалу под большой луной; путник с фонарём и кот, мостик через ручей, домик, флажок.
   a — вторая фаза огней и звёзд (проявляется и гаснет). b — облака, едут вбок туда-обратно. */
export function scene({ W, H, layer, ink, put, at, rect, line, poly, ell, sprite, stamp, hash, noise, fbm, seeded, clamp, lerp, smooth, M, common, mount, pine }) {
  const T = { far: 12, mid: 13, hill: 14, grass: 15, road: 16, wall: 17, moon: 18, cloud: 19, warm: 20, near: 21, edge: 22, house: 23, water: 24, cloth: 25, flag: 26, hillB: 27, halo: 28 }
  const SKY = ['#090720', '#0e0a2c', '#150e3a', '#1f134a', '#2c1a5c', '#40236e', '#5b2f7c', '#7d3d86', '#a44f8a', '#c9698c', '#e88c92', '#f9b5a0']
  const mats = [
    ...common({ sky: SKY, snow: SKY, wood: ['#110a1e', '#21132c', '#3c2338', '#5f3a45', '#8a5a54', '#ba8467', '#e2b488'], pine: ['#07061a', '#0c0a24', '#130f30', '#1c183e', '#2a254f', '#3f3966', '#5c5684'] }),
    { ramp: ['#33205c', '#452868', '#5b3476', '#764483', '#95588e', '#b57299', '#d496a6'], take: 0.4 },
    { ramp: ['#1a1240', '#24184e', '#31205c', '#432b6c', '#593a7d', '#744f8f', '#9570a4'], take: 0.5 },
    { ramp: ['#0c0922', '#130e2e', '#1c153c', '#281e4b', '#382b5d', '#4d3d72', '#685689', '#8b79a3'] },
    { ramp: ['#0f1030', '#17183e', '#22264e', '#323a62', '#4b577a', '#70809a'] },
    { ramp: ['#2c1f4c', '#433062', '#5f4779', '#80638f', '#a585a5', '#c9abb9', '#e9d2cd', '#fdf1e0'] },
    { ramp: ['#0d0920', '#181131', '#271c45', '#3a2b5a', '#524070', '#705c88'] },
    { ramp: ['#9a6f9e', '#c795aa', '#e8bdb4', '#f8dcc4', '#fff0da', '#fffbee'], glow: true },
    { ramp: ['#35215f', '#4b2e73', '#694186', '#8d5a97', '#b47ca6', '#d9a5b6', '#f4cfc8'], take: 0.6 },
    { ramp: ['#4a1a2c', '#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#05041a', '#0a0822', '#110d2d', '#1a153a', '#272049', '#39305d'] },
    { ramp: ['#241d4a', '#383060', '#544b7c', '#786f9b', '#a39bb9'] },
    { ramp: ['#1a1030', '#2e1c42', '#4a2f56', '#6c4a6b', '#947081', '#bf9d9c', '#e6ccbc'] },
    { ramp: ['#1d1a4e', '#2f3070', '#4c5496', '#7a86bd', '#b2bde0', '#eaf0fa'] },
    { ramp: ['#14204a', '#1f3a6a', '#2f5f8c', '#4f8fae', '#8cc4cc', '#d2efe4'] },
    { ramp: ['#4a1030', '#8a1e3c', '#cc3848', '#f2685a', '#ffa888'] },
    { ramp: ['#120d30', '#1a133e', '#251b4d', '#33265e', '#463671', '#5e4c87'] },
    { ramp: SKY, glow: true },
  ]
  const lights = { a: '#ff9a4c', b: '#f0b4d4' }
  const K = ink
  const MX = 229, MY = 21, MR = 16 // луна

  /* ---------- Небо ---------- */
  const sky = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - MX, y - MY), kx = smooth(10, 210, x)
    put(sky, x, y, K(M.sky, clamp(0.4 + clamp(y / 50) ** 1.5 * lerp(7, 11.5, kx) + clamp(1 - d / 52) ** 1.7 * 5.5 + (fbm(x * 0.018, y * 0.07, 3) - 0.5) * 3.2, 0, 14)))
  }
  const stars = []
  {
    const r = seeded(12)
    for (let i = 0; i < 95; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() ** 1.3 * 36), b = r()
      if (Math.hypot(x - MX, y - MY) < MR + 7) continue
      stars.push([x, y, x > 138 && x < 208 && y < 23 ? b * 5 : b > 0.8 ? 14 : b * 9])
    }
  }
  const moon = layer(W, H)
  ell(moon, MX, MY, MR, MR, (x, y, dx, dy) => {
    const q = dx * dx + dy * dy, sea = fbm(x * 0.11 + 7, y * 0.11 + 2, 2)
    return K(T.moon, Math.round(clamp(13.6 - dx * 1.6 - dy * 1 - smooth(0.5, 0.6, sea) * 3.6 - smooth(0.78, 1, q) * 3, 3, 15)))
  })
  for (const [x, y, r] of [[222, 13, 2.2], [236, 28, 2.6], [238, 15, 1.5], [224, 27, 1.6]]) ell(moon, x, y, r, r, (px, py, dx, dy) => K(T.moon, dx + dy < -0.5 ? 7 : dx + dy > 0.7 ? 15 : 10))

  /* ---------- Хребты и облака между ними ---------- */
  const ridge = (list, mat, y0, depth) => {
    const l = layer(W, H)
    for (const [x, h, w, sd] of list) stamp(l, mount(h, Math.round(h * w), sd, 0, mat, mat), Math.round(x - h * w), y0 - h)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = at(l, x, y); if (v) put(l, x, y, K(mat, clamp((v & 255) / 16 * depth + smooth(y0 - 20, y0 + 4, y) * 4, 0, 15))) }
    return l
  }
  const far = ridge([[18, 20, 1.3, 3], [52, 26, 1.2, 9], [88, 19, 1.5, 15], [122, 25, 1.2, 22], [158, 22, 1.3, 31], [186, 17, 1.4, 37], [262, 24, 1.1, 41]], T.far, 54, 0.62)
  const mid = ridge([[4, 24, 1.3, 51], [38, 17, 1.6, 57], [70, 24, 1.3, 61], [106, 17, 1.6, 67], [140, 21, 1.4, 73], [172, 15, 1.6, 79]], T.mid, 64, 0.66)
  // Облачное море: клубы ярусами, верх светлый.
  const sea = (l, y0, h, seed, k, x1 = W) => {
    for (let x = 0; x < x1; x++) {
      const top = y0 + 3.5 - noise(x * 0.055 + seed, seed) * 6 - Math.abs(Math.sin(x * 0.19 + seed + noise(x * 0.03, seed) * 5)) * 2.6
      for (let y = Math.round(top); y < y0 + h; y++) {
        const d = y - top, e = 1 - smooth(h * 0.35, h, y - y0)
        if (noise(x * 0.12, y * 0.5 + seed) * 0.35 + (((x + y) & 1) * 0.12) > e) continue
        put(l, x, y, K(T.cloud, clamp((d < 1 ? 11 : 8.5 - d * 0.75 + (noise(x * 0.14 + seed, y * 0.4) - 0.5) * 4) * k * lerp(0.62, 1, smooth(60, 215, x)), 0, 15)))
      }
    }
  }
  const sea1 = layer(W, H), sea2 = layer(W, H)
  sea(sea1, 47, 10, 3, 1); sea(sea2, 60, 13, 11, 0.8, 205)

  /* ---------- Гора с дорогой ---------- */
  // Профиль: седловина перевала ровно под луной, плечи по бокам.
  const top = (x) => 37.5 + smooth(226, 214, x) * -4.5 + smooth(214, 172, x) * 25 + smooth(172, 130, x) * 22 + smooth(232, 246, x) * -7 + smooth(246, 275, x) * -9 + (noise(x * 0.22, 5) - 0.5) * 3.4 + (noise(x * 0.07, 8) - 0.5) * 3
  const hill = layer(W, H)
  for (let x = 128; x < W; x++) {
    const a = Math.round(top(x)), sl = top(x + 2) - top(x - 2)
    for (let y = a; y < H; y++) {
      const d = y - a, n = noise(x * 0.11 + y * 0.16, y * 0.13) * 0.6 + noise(x * 0.3, y * 0.45) * 0.4, n2 = noise(x * 0.11 + y * 0.16 + 0.35, y * 0.13 + 0.1) * 0.6 + noise(x * 0.3 + 0.5, y * 0.45) * 0.4
      let t = 5.2 + (n - n2) * 16 + (n - 0.5) * 3 - sl * 0.7 + (d < 1 ? 5 : d < 2 ? 2.5 : 0) - smooth(40, 80, y) * 1.2
      put(hill, x, y, K(T.hill, clamp(t, 0.3, 14)))
    }
  }
  // Дорога: опорные точки [x, y, полуширина], от нас к перевалу.
  const P = [[150, 85, 6], [170, 79, 5.2], [200, 73.5, 4.4], [230, 70, 3.8], [250, 66, 3.2], [254.5, 61.5, 2.7], [243, 58.6, 2.3], [222, 57, 2], [207, 54.2, 1.7], [205.5, 51, 1.5], [215, 48.8, 1.3], [230, 47.6, 1.15], [238, 45.6, 1], [236, 43.4, 0.9], [229, 41.8, 0.8], [227, 40, 0.7], [229, 38, 0.6]]
  const road = []
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]
    for (let j = 0; j < 60; j++) { const t = j / 60; road.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))) }
  }
  const mask = new Float32Array(W * H).fill(9) // расстояние до оси в долях ширины
  for (const [cx, cy, w] of road) for (let y = Math.floor(cy - w - 1); y <= cy + w + 1; y++) for (let x = Math.floor(cx - w * 1.6 - 1); x <= cx + w * 1.6 + 1; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    const d = Math.hypot((x + 0.5 - cx) / (w * 1.6), (y + 0.5 - cy) / w)
    if (d < mask[y * W + x]) mask[y * W + x] = d
  }
  const way = layer(W, H)
  for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) {
    if (mask[y * W + x] > 1) continue
    const up = y && mask[(y - 1) * W + x] > 1, dn = y < H - 1 && mask[(y + 1) * W + x] > 1, far = smooth(80, 40, y)
    put(way, x, y, K(T.road, clamp((up ? 9.5 : 6.6) + far * 5.2 + (noise(x * 0.3, y * 1.1) - 0.5) * 3.4 - smooth(185, 150, x) * 3.4, 0, 15)))
    if (dn) { const k = y > 66 ? 3 : y > 52 ? 2 : 1; for (let q = 1; q <= k; q++) if (mask[(y + q) * W + x] > 1) put(way, x, y + q, K(T.wall, (q === 1 ? 5.5 : 2.5) - ((x + q * 2) % 4 === 0 ? 2 : 0))) } // подпорная стенка
  }

  /* ---------- Ручей и мостик ---------- */
  const brook = layer(W, H)
  const BX = 237
  for (let y = 61; y < H; y++) {
    const low = y > 68, c = BX + Math.sin(y * 0.6) * 0.7, w = low ? 5 + (y - 69) * 0.16 : 2.6 + (y - 61) * 0.2
    for (let x = Math.floor(c - w - 3); x <= c + w + 3; x++) {
      const d = Math.abs(x + 0.5 - c)
      if (d > w) { if (low) put(brook, x, y, K(T.wall, 2 + hash(x >> 1, y >> 1) * 4)) } // берега
      else if (low && y < 72) put(brook, x, y, K(M.dark, 1)) // тень под мостом
      else put(brook, x, y, K(T.water, [3, 9, 5, 12, 4, 8, 13, 4, 10, 6, 3, 11][((x - BX + 24) + (hash(x, y >> 2) > 0.7 ? 1 : 0)) % 12] - (d > w - 1 ? 3 : 0) + (y > 77 && hash(x, y) > 0.4 ? 4 : 0)))
    }
  }
  const bridge = layer(W, H)
  for (let x = 225; x < 250; x++) { // дощатый горбик: дальние перила, настил, балка, ближние перила
    const u = (x - 237) / 12, y = Math.round(66 + u * u * 3 - (x - 237) * 0.1), post = (x - 225) % 6 === 0
    put(bridge, x, y - 4, K(M.wood, 8)); if (post) for (let q = 1; q < 4; q++) put(bridge, x, y - q, K(M.wood, 7))
    for (let q = 0; q < 4; q++) put(bridge, x, y + q, K(M.wood, (x % 3 === 0 ? 7 : 12) - q * 0.8))
    put(bridge, x, y + 4, K(M.wood, 5)); put(bridge, x, y + 5, K(M.wood, 2))
    put(bridge, x, y + 1, K(M.wood, 14)); if (post) { for (let q = 0; q < 6; q++) put(bridge, x, y + q, K(M.wood, 14 - q)); put(bridge, x, y - 1, K(M.wood, 15)) }
  }

  /* ---------- Домик на уступе ---------- */
  const home = layer(W, H)
  const HX = 177, HB = 58
  for (let x = HX - 6; x < HX + 24; x++) { const y0 = Math.round(HB - 0.5 + ((x - HX - 9) / 15) ** 2 * 3 + (noise(x * 0.4, 3) - 0.5)); for (let y = y0; y < y0 + 5; y++) put(home, x, y, K(T.hill, y === y0 ? 12 : 8 - (y - y0) * 1.4)) }
  for (let y = HB - 8; y < HB; y++) for (let x = HX; x < HX + 15; x++) put(home, x, y, K(T.house, (x < HX + 8 ? 7.5 : 4) - ((y - HB) & 1 ? 1.4 : 0)))
  for (let j = 0; j < 7; j++) { rect(home, HX - 2 + j * 0.7, HB - 8 - j, 12 - j * 0.3, 1, K(T.flag, 5 - (j & 1) * 1.6 + (j === 6 ? 3 : 0))); rect(home, Math.round(HX + 10 + j * 0.4), HB - 8 - j, Math.max(1, 7 - j), 1, K(T.flag, 2)) }
  rect(home, HX + 3, HB - 18, 3, 6, K(T.house, 8)); rect(home, HX + 5, HB - 18, 1, 6, K(T.house, 4)); rect(home, HX + 2, HB - 18, 5, 1, K(T.house, 11))
  rect(home, HX + 1, HB - 6, 4, 4, K(T.warm, 11)); rect(home, HX + 1, HB - 6, 2, 2, K(T.warm, 14)); rect(home, HX + 2, HB - 4, 2, 2, K(M.dark, 2)); put(home, HX + 2, HB - 5, K(M.dark, 2)) // кот в окне
  rect(home, HX + 11, HB - 6, 2, 3, K(T.warm, 9)); rect(home, HX + 6, HB - 5, 3, 5, K(M.wood, 9)); put(home, HX + 8, HB - 3, K(T.warm, 12))
  pine(home, HX + 19, HB + 1, 15, 4, M.pine, T.edge, 0.3); pine(home, HX - 4, HB + 2, 11, 9, M.pine, T.edge, 0.3)

  /* ---------- Перевал, путник, кот ---------- */
  const flag = layer(W, H)
  rect(flag, 229, 23, 1, 15, K(M.dark, 2))
  stamp(flag, sprite(['RRr........', 'RRRRr..rRR.', 'rRRRRrrRRRR', 'rRRRRrrRRR.', 'rrRRrrrRRRR', 'rr..rrrrr..', '.......r...'], { r: K(T.flag, 6), R: K(T.flag, 9) }), 230, 23)
  for (const [x, y, w] of [[226, 37, 7], [227, 36, 5], [228, 35, 3]]) rect(flag, x, y, w, 1, K(T.wall, 8 - w)) // тур из камней
  const man = sprite([
    '...hhhh....',
    '..hHHHHh...',
    '.hhhhhhhh..',
    '...fFFk....',
    '...fFFF....',
    '.bbssss....',
    'bBBrrRRRRRf',
    'bBBrrRRRRR.',
    'bBBrrRRr...',
    'bBBrrRRr...',
    '.bbrrrRr...',
    '...pppp....',
    '...pp.pP...',
    '..pP...pP..',
    '..kk...kk..',
  ], { h: K(M.wood, 7), H: K(M.wood, 11), f: K(M.cat, 6), F: K(T.house, 12), k: K(M.dark, 1), b: K(M.wood, 5), B: K(M.wood, 10), s: K(M.scarf, 10), r: K(T.cloth, 6), R: K(T.cloth, 10), p: K(T.wall, 5), P: K(T.wall, 9) })
  const lamp = sprite(['..k..', '.kkk.', 'kbabk', 'kcack', 'kbcbk', '.kkk.'], { k: K(M.dark, 1), a: K(T.warm, 15), b: K(T.warm, 11), c: K(T.warm, 9) })
  const cat = sprite([
    'O........O.O.',
    'oO.......OoO.',
    '.o......oOOOo',
    '.oo.....OkOkO',
    '..oOoOOOOOwkw',
    '..oOOoOOSsssw',
    '..doOOoOOww..',
    '..do.oo..Ow..',
    '..d...o..w...',
  ], { o: K(M.cat, 7), O: K(M.cat, 11), d: K(M.cat, 4), k: K(M.dark, 0), w: K(M.white, 13), s: K(M.scarf, 10), S: K(M.scarf, 6) })

  /* ---------- Ближний план ---------- */
  const fore = layer(W, H)
  for (const [x, y, h, s] of [[6, 84, 30, 1], [20, 86, 22, 2], [34, 84, 34, 3], [52, 86, 20, 4], [66, 85, 27, 5], [84, 86, 18, 6], [99, 85, 24, 7], [118, 86, 17, 8], [134, 85, 21, 9], [265, 84, 31, 11], [255, 85, 17, 12]]) pine(fore, x, y, h, s, T.near, T.edge, 0.05)
  for (let i = 0; i < fore.d.length; i++) { const v = fore.d[i], x = i % W; if (v) fore.d[i] = (v & 0xff00) | Math.round((v & 255) * lerp(0.35, 0.62, smooth(0, 150, x))) }
  for (let x = 0; x < W; x++) { const h = Math.round(smooth(150, 60, x) * 4 + noise(x * 0.3, 4) * 2.6 + (hash(x, 9) < 0.15 ? 1 : 0)); if (x < 158 || x > 214) for (let j = 0; j < h; j++) put(fore, x, H - 1 - j, K(T.near, j === h - 1 ? 6 : 2)) }
  // Ёлочки и кусты на склоне, между витками.
  const shrub = layer(W, H)
  for (const [x, y, h, s] of [[219, 66, 9, 3], [213, 65, 7, 5], [226, 54, 6, 6], [246, 53, 9, 7], [251, 55, 12, 8], [259, 54, 10, 9], [199, 64, 8, 10], [262, 74, 14, 12]]) pine(shrub, x, y, h, s, M.pine, M.pine, 0.1)
  const posts = [[184, 69], [260, 58], [202, 48], [241, 42]] // фонарики у дороги

  const puff = (g, t) => {
    for (let j = 0; j < 20; j++) {
      const q = j / 20, cx = HX + 4 + q * q * 7 + Math.sin(j * 0.5 + t * 2) * (0.4 + q), w = 0.6 + q * 1.8
      for (let x = Math.floor(cx - w); x <= cx + w; x++) if (hash(x, j + t * 9) > q * 0.9) g.dot(x, HB - 20 - j, K(T.cloud, 9 - q * 4))
    }
  }
  const star = (g, x, y, t) => { g.dot(x, y, K(M.star, 15)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, K(M.star, t)) }

  const paint = (g, on) => {
    g.paints(mats, lights)
    g.base(sky)
    for (const [i, [x, y, t]] of stars.entries()) { if (on && i % 3 === 0) { g.dot(x, y, K(M.star, 15)); if (t > 7) star(g, x, y, 5) } else g.dot(x, y, K(M.star, t)) }
    g.draw(moon)
    g.draw(far); g.lamp('b', MX, 34, 60, 0.4)
    g.draw(sea1); g.lamp('b', MX, 44, 70, 0.5)
    g.draw(mid); g.draw(sea2)
    g.lamp('b', 205, 48, 54, 0.3)
    g.draw(hill); g.lamp('b', MX, 34, 34, 0.38)
    g.draw(brook)
    g.draw(way); g.lamp('b', MX, 40, 30, 0.25)
    g.draw(shrub)
    g.draw(bridge)
    g.draw(flag)
    puff(g, on ? 0.6 : 0)
    g.draw(home); g.lamp('b', 192, 44, 22, 0.3)
    const e = on ? 1.35 : 1
    g.lamp('a', HX + 3, HB - 3, on ? 13 : 10, 0.6 * e); g.lamp('a', HX + 12, HB - 3, 8, 0.4 * e)
    for (const [x, y] of posts) { rect2(g, x, y); g.lamp('a', x, y, on ? 8 : 5, on ? 0.7 : 0.4) }
    g.draw(cat, 212, 65)
    g.draw(man, 195, 60)
    for (let y = 59; y < 75; y++) g.dot(205, y, K(M.wood, 4))
    for (let x = 206; x < 210; x++) g.dot(x, 58, K(M.wood, 5)); g.dot(205, 58, K(M.wood, 6))
    g.draw(lamp, 207, 59)
    g.lamp('a', 209, 62, on ? 21 : 17, on ? 0.85 : 0.68); g.lamp('a', 207, 75, on ? 24 : 20, on ? 0.75 : 0.6, 0.4)
    if (on) for (const [x, y] of [[208, 61], [209, 61], [210, 61], [209, 62], [208, 62], [209, 63]]) g.dot(x, y, K(T.warm, 14))
    g.draw(fore)
  }
  const rect2 = (g, x, y) => { x = Math.round(x); y = Math.round(y); g.dot(x, y + 1, K(M.dark, 6)); g.dot(x, y + 2, K(M.dark, 6)); g.dot(x, y, K(T.warm, 13)) }

  // Облака слоя b: сходят на нет задолго до краёв поля.
  const drift = (g) => {
    g.paints(mats, lights)
    // Клубы на ровном, тающем низе: [середина, низ, длина, высота, зерно, тон].
    for (const [cx, by, len, hh, sd, t] of [[238, 15, 22, 2.6, 5, 9], [251, 35, 14, 3, 9, 8], [139, 46, 27, 7, 21, 9], [93, 40, 21, 5, 14, 7.5], [44, 50, 28, 7, 33, 6.5]]) {
      const lumps = []
      const n = Math.round(len / 2.4)
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; lumps.push([cx + u * len * 0.86, hh * (0.25 + hash(i, sd) ** 1.4 * 0.75)]) }
      for (let x = Math.floor(cx - len); x <= cx + len; x++) {
        const u = Math.abs(x - cx) / len
        let up = 0
        for (const [lx, r] of lumps) { const d = (x + 0.5 - lx) / (r * 1.25 + 1.4); if (Math.abs(d) < 1) up = Math.max(up, r * Math.sqrt(1 - d * d)) }
        up = up * (1 - u ** 3) + 0.4
        const down = (1 - u * u) * Math.min(2.4, hh * 0.55) * (0.4 + noise(x * 0.16, sd))
        for (let y = Math.round(by - up); y <= by + down; y++) {
          const q = (y - by + up) / (up + down + 0.01)
          if (q > 0.55 && ((x + y * 2) & 3) / 4 < (q - 0.55) * 2.4) continue
          if (u > 0.8 && ((x + y) & 1)) continue
          g.dot(x, y, K(T.cloud, clamp(t + 2.5 - q * 5.5 + (noise(x * 0.3 + sd, y * 0.7) - 0.5) * 2, 0, 15)))
        }
      }
    }
  }
  return { base: (g) => paint(g, 0), a: { kind: 'diff', draw: (g) => paint(g, 1) }, b: { kind: 'free', draw: drift } }
}
