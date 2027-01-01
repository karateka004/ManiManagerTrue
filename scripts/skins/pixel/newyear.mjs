/* «Новогодняя ночь»: площадь старого города. Ёлка — сердце, луна за котом на коньке, лавки, каток.
   a — гирлянды и окна перемигиваются; b — снег, рисунок повторяется каждые 84 строки. */
export function scene({ W, H, layer, ink, put, at, shade, rect, grad, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, cloud, rim, M, common, pine, bareTree, Q, THING_RAMPS }) {
  const T = { far: 12, tower: 13, ochre: 14, rose: 15, teal: 16, plum: 17, cream: 18, roof: 19, warm: 20, ice: 21, moon: 22, curtain: 23, bulbR: 24, bulbB: 25, bulbG: 26, haze: 27, iron: 28, stone: 29 }
  const SKY = ['#04061a', '#060922', '#090d2c', '#0e1339', '#151a48', '#1e2158', '#2a2a67', '#393475', '#4c3f81', '#634d8b', '#7d5f95']
  const mats = [
    ...common({
      sky: SKY,
      snow: ['#080c24', '#0d1330', '#141c40', '#1e2a56', '#2d3d70', '#43578d', '#6079ab', '#869fc8', '#b1c5e0', '#d9e5f2', '#f6f8fb'],
      flake: ['#5d6ca8', '#95a5d2', '#cfdaf0', '#ffffff'],
      pine: ['#04101c', '#071a28', '#0b2734', '#12383f', '#1c4d4a', '#2c6657', '#468268', '#6fa37f'],
      wood: ['#140b18', '#261422', '#3f222c', '#5f3536', '#865040', '#b0744f', '#d9a06c'],
    }),
    { ramp: ['#0a0e2a', '#0e1333', '#141a40', '#1c224e', '#272b5d', '#35366c', '#474479', '#5d5587'], take: 0.5 },
    { ramp: ['#11143a', '#191c48', '#242657', '#333367', '#474377', '#615785', '#807294', '#a695a6'], take: 0.8 },
    { ramp: ['#1a1230', '#2e1d3a', '#4b2f43', '#70474a', '#996650', '#c08a5c', '#dfb276', '#f4d79f'] },
    { ramp: ['#1a0f2e', '#301737', '#4d2340', '#713446', '#96494c', '#b96757', '#d68f70', '#ecbb97'] },
    { ramp: ['#0c1430', '#12203f', '#1a304e', '#26455c', '#385f6b', '#55807d', '#7fa294', '#b3c6b0'] },
    { ramp: ['#150f33', '#231742', '#352352', '#4d3462', '#6a4a72', '#8b6784', '#ae8d99', '#d2b8b2'] },
    { ramp: ['#1b1736', '#2d2547', '#463859', '#64506a', '#877079', '#ab948b', '#cebba3', '#ecdfc4'] },
    { ramp: ['#10102c', '#1b1838', '#2a2144', '#3e2d50', '#56405e', '#73596f'] },
    { ramp: ['#4a1f2a', '#7a3427', '#b5561f', '#e5842a', '#ffb043', '#ffd067', '#ffe79b', '#fff8d8'], glow: true },
    { ramp: ['#0c1838', '#12264c', '#1b3963', '#29527c', '#3f7096', '#6194b0', '#90b9ca', '#c9e2e6'], take: 0.9 },
    { ramp: ['#8f93b8', '#b9b7cb', '#d9d3d6', '#f0e8dc', '#fdf7e6', '#ffffff'], glow: true },
    { ramp: ['#4c1326', '#86202f', '#c23c38', '#e8694a'], glow: true },
    { ramp: ['#5c1428', '#a62435', '#ee4b45', '#ff8a6a', '#ffd0b0'], glow: true },
    { ramp: ['#1d2c6c', '#3457a8', '#5f93e0', '#a2caf8', '#e6f4ff'], glow: true },
    { ramp: ['#0f3a38', '#1b6a4e', '#45a765', '#93d98a', '#e2f8c8'], glow: true },
    { ramp: ['#1a1d4c', '#2a2b60', '#3d3a73', '#564c86', '#746497'], take: 0.5 },
    { ramp: ['#080916', '#101223', '#1b1d35', '#2d2e4b', '#484866', '#70708c'], take: 0.8 },
    { ramp: ['#0e1230', '#171c40', '#232a54', '#353d6a', '#4e5680', '#6f7798'] },
  ]
  for (const [m, ramp] of THING_RAMPS) mats[m] = { ramp }
  for (let i = 1; i < 46; i++) mats[i] ??= { ramp: ['#000000'] }

  const GY = 135 // линия домов
  /* ---------- Небо ---------- */
  const sky = layer(W, H)
  const MX = 246, MY = 79, MR = 12
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const right = smooth(70, 230, x)
    const k = clamp((y - 20) / (GY - 20))
    const [b, side] = cloud(x * 1.25 + 420, y * 1.5 + 30, 0.5)
    let t = 0.8 + k ** 1.5 * lerp(3, 10.2, right) + (b * 1.5 + side * 1.1) * lerp(0.25, 1, right) * smooth(18, 70, y)
    const d = Math.hypot(x - MX, (y - MY) * 1.1)
    t += 4.2 * clamp(1 - d / 54) ** 1.8
    put(sky, x, y, ink(M.sky, clamp(t, 0, 15)))
  }
  const r = seeded(77)
  for (let i = 0; i < 96; i++) {
    const x = r() * W, y = r() ** 1.5 * 98
    if (Math.hypot(x - MX, y - MY) < 26 || (x < 175 && y > 62 && r() < 0.8)) continue
    put(sky, x, y, ink(M.star, x < 165 ? r() * 4.6 : r() < 0.2 ? 13 : r() * 8))
  }
  // Луна с морями; внизу её режут полосы дымки.
  ell(sky, MX, MY, MR, MR, (x, y, dx, dy) => {
    const sea = noise(x * 0.21 + 3, y * 0.23 + 8) * 0.7 + noise(x * 0.5, y * 0.5 + 2) * 0.3
    const d = Math.hypot(dx + 0.38, dy + 0.42)
    return ink(T.moon, 15.4 - d * d * 4.6 - (sea > 0.57 ? 3.4 : sea > 0.5 ? 1.7 : 0))
  })
  for (const [x0, x1, y] of [[226, 251, 86], [229, 247, 87], [241, 264, 83], [245, 261, 84], [220, 238, 74]]) for (let x = x0; x < x1; x++) if (at(sky, x, y) >> 8 === M.sky) shade(sky, x, y, 1.6)
    else put(sky, x, y, ink(T.haze, 12))

  /* ---------- Дальний город: силуэты в дымке ---------- */
  const far = layer(W, H)
  const fr = seeded(5)
  const roofline = (y0, y1, seed, tone, mat = T.far) => {
    let x = -6
    const q = seeded(seed)
    while (x < W) {
      const w = 9 + Math.floor(q() * 9)
      const h = lerp(y0, y1, smooth(20, 230, x)) + (q() - 0.5) * 9
      const kind = q()
      const t = tone + smooth(60, 220, x) * 3
      for (let i = 0; i < w; i++) {
        const u = Math.abs(i - (w - 1) / 2) / (w / 2)
        const top = Math.round(h - (kind < 0.55 ? (1 - u) * w * 0.55 : kind < 0.8 ? (u < 0.5 ? 4 : 0) : 2))
        rect(far, x + i, top, 1, H - top, ink(mat, t - (i > w * 0.62 ? 1.6 : 0)))
        put(far, x + i, top, ink(M.snow, (i > w * 0.62 ? 2.6 : 4) + smooth(80, 220, x) * 3.4))
      }
      if (q() < 0.5) { rect(far, x + 2, h - 5, 2, 6, ink(mat, t - 1)); put(far, x + 2, h - 6, ink(M.snow, 5)); put(far, x + 3, h - 6, ink(M.snow, 5)) }
      for (let wy = Math.round(h) + 3; wy < GY - 12; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (q() < 0.17) rect(far, wx, wy, 1, 2, ink(T.warm, x < 150 ? 0.5 + q() * 2 : 2 + q() * 3))
      x += w
    }
  }
  roofline(113, 96, 31, 3.4)
  // Костёл с двумя шпилями вдали слева: тихий силуэт.
  for (const cx of [116, 127]) {
    poly(far, [[cx - 3, 104], [cx + 0.5, 84], [cx + 4, 104]], (x) => ink(T.far, x > cx ? 3.4 : 5))
    rect(far, cx - 3, 104, 7, 30, ink(T.far, 4.6))
    rect(far, cx + 2, 104, 2, 30, ink(T.far, 3))
    put(far, cx, 83, ink(T.far, 7)); put(far, cx, 82, ink(T.far, 7))
    rect(far, cx, 107, 1, 3, ink(T.warm, 2))
  }
  roofline(123, 112, 48, 1.8)
  // Дымка у земли: низ города тонет, остаются крыши.
  for (let y = 112; y < GY; y++) for (let x = 0; x < W; x++) { const q = smooth(112, GY, y) * 0.95; if (hash(x, y * 7) * 0.5 + noise(x * 0.06, y * 0.3) * 0.5 < q * 0.62) put(far, x, y, ink(T.far, lerp(2.6, 4.4, smooth(60, 200, x)))) }
  // Парк у края площади: голые ветки и ели, тише и темнее домов.
  const park = layer(W, H)
  for (const [x, h, s] of [[104, 13, 4], [121, 17, 9], [134, 15, 2], [150, 21, 7]]) pine(park, x, GY + 2, h, s, M.pine, M.snow, 0.45)
  bareTree(park, 112, GY + 2, 24, 11, T.tower); bareTree(park, 142, GY + 2, 30, 6, T.tower)
  for (let i = 0; i < W * H; i++) { const v = park.d[i]; if (!v) continue; const q = lerp(0.18, 0.5, smooth(100, 156, i % W)); park.d[i] = (v & 0xff00) | Math.round((v & 255) * q); far.d[i] = park.d[i] }

  /* ---------- Дома ---------- */
  const k = (m, t) => ink(m, t)
  const WK = { a: k(T.warm, 15), b: k(T.warm, 12), c: k(T.warm, 9), d: k(T.warm, 6), e: k(T.warm, 3), k: k(M.dark, 2), r: k(T.curtain, 10), R: k(T.curtain, 4), g: k(T.bulbG, 5), G: k(T.bulbG, 2), t: k(T.bulbB, 11), u: k(T.bulbB, 7), v: k(T.bulbB, 3), o: k(M.cat, 9), w: k(M.white, 13), y: k(T.warm, 14) }
  const STORY = [
    ['bab', 'abb', 'bbc', 'ccd'], ['rar', 'rbr', 'rbr', 'RcR'], ['bbb', 'bkb', 'kkk', 'kkk'], ['bgb', 'bGb', 'gyg', 'GGG'],
    ['uuv', 'tuv', 'uuv', 'vvv'], ['eee', 'bab', 'bbb', 'ccc'], ['dad', 'aaa', 'ddd', 'eee'], ['bbb', 'kbb', 'kkb', 'kkk'],
    ['dcd', 'cbc', 'cwc', 'drd'], ['abb', 'bbo', 'boo', 'coo'], ['rab', 'rbb', 'rbc', 'Rcc'], ['bbk', 'bkk', 'bbk', 'kbk'],
  ].map((s) => sprite(s, WK))
  const lampsWin = [], winAlt = []
  const houses = layer(W, H)
  let wn = 0
  const windowAt = (l, x, y, wall, story, dark = 0) => {
    rect(l, x - 1, y - 1, 5, 6, ink(wall, 10 - dark))
    put(l, x - 1, y - 1, ink(wall, 7 - dark)); put(l, x + 3, y - 1, ink(wall, 7 - dark))
    if (story >= 0) { stamp(l, STORY[story], x, y); lampsWin.push([x + 1, y + 2]) }
    else {
      rect(l, x, y, 3, 4, ink(T.iron, 3)); put(l, x, y, ink(T.stone, 11)); put(l, x + 1, y, ink(T.stone, 7)); put(l, x, y + 1, ink(T.stone, 7)); put(l, x + 2, y + 3, ink(T.iron, 1))
      if (hash(x, y) < 0.5) winAlt.push([x, y, [0, 2, 7, 11][Math.floor(hash(y, x + 5) * 4)]])
    }
    rect(l, x - 1, y + 4, 5, 1, ink(M.snow, 12)); put(l, x + 3, y + 4, ink(M.snow, 8))
    wn++
  }
  /* Фасад: gable — step (уступы), tri, bell (барокко), side (скат к нам). */
  const facade = (o) => {
    const { x, w, top, mat, gable, rows, cols, lit, dark = 0, gh = 14 } = o
    const mid = x + (w - 1) / 2
    for (let y = top - gh; y < GY; y++) for (let i = 0; i < w; i++) {
      if (y < top) {
        const q = (top - y) / gh
        const u = Math.abs(x + i - mid) / (w / 2)
        const lim = gable === 'step' ? 1 - Math.ceil(q * 5) / 5 + 0.16 : gable === 'bell' ? (q > 0.82 ? 0.16 : q > 0.45 ? 0.62 - (q - 0.45) * 0.9 : 0.94 - Math.sin(q * 3.4) * 0.3) : 1 - q
        if (gable === 'side' || u > lim) continue
      }
      let t = 7.4 - dark + clamp((y - GY + 34) / 34) * 2 + (noise(x + i, y * 0.7) - 0.5) * 1.5 - (i / w) * 1.6
      if (i === 0) t += 1.6
      if (i >= w - 2) t -= 2
      if (hash(x + i, y) < 0.05) t -= 1.6
      put(houses, x + i, y, ink(mat, t))
    }
    if (gable === 'side') {
      // Черепица рядами, снег сползает вниз языками.
      for (let j = 0; j < gh; j++) {
        const y = top - 1 - j, inset = Math.round((j / gh) * 3)
        for (let i = inset - 1; i < w + 1 - inset; i++) {
          const edge = gh - 4 - noise((x + i) * 0.2, 4) * gh * 0.95 // докуда сполз снег
          const sn = j > edge || j < 2
          const row = j % 3 === 0 ? -2.6 : (i + (Math.floor(j / 3) & 1) * 2) % 4 === 0 ? -1.3 : 0
          put(houses, x + i, y, sn ? ink(M.snow, (j > edge && j < edge + 1.2) ? 8 : j > gh - 2 ? 13 : 9.6 + (noise((x + i) * 0.2, j * 0.5) > 0.55 ? 1.5 : 0)) : ink(T.roof, 9 + row))
        }
      }
      rect(houses, x - 1, top, w + 2, 1, ink(T.roof, 2))
      for (let i = -1; i <= w; i++) { put(houses, x + i, top - 1, ink(M.snow, 13 - (i / w) * 3)); if (hash(i, x) < 0.3) for (let j = 0; j < 1 + hash(x, i) * 3; j++) put(houses, x + i, top + j, ink(M.snow, 11 - j * 2)) }
    } else {
      // Снег по кромке щипца.
      for (let i = 0; i < w; i++) for (let y = top - gh - 1; y < top + 1; y++) if (at(houses, x + i, y) >> 8 === mat) {
        put(houses, x + i, y - 1, ink(M.snow, i < w / 2 ? 14 : 10)); put(houses, x + i, y, ink(M.snow, i < w / 2 ? 11 : 7)); put(houses, x + i, y + 1, ink(mat, 4 - dark)); break
      }
      const o2 = Math.round(mid)
      if (gh > 11) { rect(houses, o2 - 1, top - 7, 3, 4, ink(mat, 10)); rect(houses, o2, top - 6, 1, 3, ink(T.warm, o.attic ?? 9)) }
    }
    // Карнизы со снегом.
    const fh = Math.floor((GY - 11 - top) / rows)
    for (let f = 0; f < rows; f++) {
      const y = top + f * fh
      rect(houses, x, y, w, 1, ink(mat, 11 - dark)); rect(houses, x, y + 1, w, 1, ink(mat, 4 - dark))
      for (let i = 0; i < w; i++) if (gable !== 'side' || f) put(houses, x + i, y - 1, ink(M.snow, noise(i * 0.5 + x, f) > 0.4 ? 10 : 7))
      const gap = (w - cols * 3) / (cols + 1)
      for (let c = 0; c < cols; c++) windowAt(houses, Math.round(x + gap + c * (3 + gap)), y + 3, mat, lit[f * cols + c] ?? -1, dark)
    }
  }
  const chimney = (l, x, y, h) => { rect(l, x, y - h, 4, h, ink(T.rose, 5)); rect(l, x, y - h, 1, h, ink(T.rose, 9)); rect(l, x - 1, y - h, 6, 1, ink(T.rose, 7)); rect(l, x - 1, y - h - 2, 6, 2, ink(M.snow, 13)); rect(l, x + 3, y - h - 2, 2, 2, ink(M.snow, 9)) }

  // Ратуша с часами: второй план, в дымке.
  const tower = layer(W, H)
  const tx = 181
  rect(tower, tx, 88, 13, 48, ink(T.tower, 7)); rect(tower, tx + 9, 88, 4, 48, ink(T.tower, 4)); rect(tower, tx, 88, 1, 48, ink(T.tower, 10))
  for (let y = 90; y < 134; y += 3) for (let x = tx + 1; x < tx + 12; x += 4) put(tower, x + ((y / 3) & 1) * 2, y, ink(T.tower, x > tx + 7 ? 3 : 5.4))
  rect(tower, tx - 2, 86, 17, 2, ink(T.tower, 9)); rect(tower, tx - 2, 85, 17, 1, ink(M.snow, 10)); rect(tower, tx + 10, 85, 5, 1, ink(M.snow, 7))
  rect(tower, tx - 1, 103, 15, 1, ink(T.tower, 9)); rect(tower, tx - 1, 102, 15, 1, ink(M.snow, 9))
  poly(tower, [[tx - 1, 85], [tx + 3.5, 76], [tx + 4.5, 70], [tx + 6.5, 56], [tx + 8.5, 70], [tx + 9.5, 76], [tx + 14, 85]], (x, y) => x < tx + 6 + (y % 7 === 0 ? 2 : 0) ? ink(M.snow, 9 - (y % 4 === 0 ? 2 : 0)) : ink(T.tower, 4.4 - (x > tx + 9 ? 1 : 0)))
  for (const d of [0, 11]) { poly(tower, [[tx - 1 + d, 85], [tx + 0.5 + d, 78], [tx + 2.5 + d, 85]], ink(T.tower, d ? 4 : 7)); put(tower, tx + d, 78, ink(M.snow, 11)) }
  rect(tower, tx + 6, 52, 1, 5, ink(T.tower, 10)); put(tower, tx + 7, 53, ink(T.tower, 12)); put(tower, tx + 8, 53, ink(T.tower, 9)); put(tower, tx + 7, 54, ink(T.tower, 8))
  rect(tower, tx + 4, 79, 5, 4, ink(T.warm, 3)); rect(tower, tx + 6, 79, 1, 4, ink(T.tower, 3)); rect(tower, tx + 4, 83, 5, 1, ink(M.snow, 9))
  ell(tower, tx + 6.5, 94.5, 5.6, 5.6, ink(T.tower, 12)); ell(tower, tx + 6.5, 94.5, 4.5, 4.5, (x, y, dx, dy) => ink(T.warm, 12 - (dx * dx + dy * dy) * 2.6))
  for (const [a, b] of [[6, 90], [6, 98], [2, 94], [10, 94]]) put(tower, tx + a, b, ink(T.warm, 2))
  line(tower, tx + 6, 94, tx + 6, 91, ink(M.dark, 2)); line(tower, tx + 6, 94, tx + 5, 92, ink(M.dark, 2))
  for (const y of [107, 115]) { rect(tower, tx + 3, y, 2, 5, ink(T.warm, 4)); rect(tower, tx + 8, y, 2, 5, ink(T.tower, 2)) }

  facade({ x: 157, w: 17, top: 119, gh: 11, mat: T.plum, gable: 'tri', rows: 1, cols: 3, lit: [-1, 5, -1], dark: 3.4, attic: 3 })
  facade({ x: 193, w: 24, top: 104, gh: 13, mat: T.teal, gable: 'bell', rows: 2, cols: 3, lit: [1, -1, 3, 6, 2, -1], dark: 1.6 })
  facade({ x: 172, w: 22, top: 114, gh: 15, mat: T.rose, gable: 'step', rows: 1, cols: 3, lit: [3, 7, 1], dark: 1.6 })
  chimney(houses, 222, 101, 8)
  facade({ x: 214, w: 23, top: 104, gh: 15, mat: T.ochre, gable: 'step', rows: 2, cols: 3, lit: [-1, 0, 8, 1, 4, 11], dark: 1 })
  chimney(houses, 262, 98, 7)
  facade({ x: 236, w: 38, top: 106, gh: 14, mat: T.cream, gable: 'side', rows: 2, cols: 5, lit: [9, -1, 2, -1, 1, 5, 3, -1, 10, 6], dark: 2.2 })
  // Слуховое окно на скате.
  rect(houses, 255, 98, 6, 6, ink(T.cream, 7)); rect(houses, 256, 99, 3, 4, ink(T.warm, 11)); put(houses, 257, 101, ink(M.dark, 3)); put(houses, 257, 102, ink(M.dark, 3)); rect(houses, 254, 96, 8, 2, ink(M.snow, 12)); rect(houses, 255, 95, 6, 1, ink(M.snow, 14)); rect(houses, 260, 98, 1, 6, ink(T.cream, 3))
  // Первые этажи: арки и витрины.
  const arch = (x, w, tone, mat) => { rect(houses, x - 1, GY - 9, w + 2, 9, ink(mat, 10)); rect(houses, x, GY - 8, w, 8, ink(T.warm, tone)); put(houses, x, GY - 8, ink(mat, 8)); put(houses, x + w - 1, GY - 8, ink(mat, 8)); rect(houses, x, GY - 3, w, 3, ink(T.warm, tone - 3)) ; lampsWin.push([x + (w >> 1), GY - 3, 9]) }
  arch(178, 4, 8, T.rose); arch(186, 4, 10, T.rose); arch(239, 7, 11, T.cream); arch(250, 4, 7, T.cream); arch(258, 8, 12, T.cream); arch(229, 5, 9, T.ochre)
  for (const [x, w] of [[238, 9], [257, 10]]) for (let i = 0; i < w; i++) { put(houses, x + i, GY - 10, ink(i % 3 === 1 ? M.white : Q.red, 11)); put(houses, x + i, GY - 9, ink(i % 3 === 1 ? M.white : Q.red, 7)); put(houses, x + i, GY - 11, ink(M.snow, 14)) }
  put(houses, 241, GY - 5, ink(Q.brn, 12)); put(houses, 243, GY - 5, ink(Q.red, 10)); put(houses, 260, GY - 5, ink(T.bulbG, 4)); put(houses, 262, GY - 4, ink(Q.red, 10)); put(houses, 263, GY - 5, ink(Q.blu, 11))

  /* ---------- Площадь ---------- */
  const ground = layer(W, H)
  const RX = 223, RY = 158, RW = 39, RH = 6.6
  const inRink = (x, y) => ((x + 0.5 - RX) / RW) ** 2 + ((y + 0.5 - RY) / RH) ** 2
  for (let y = GY - 1; y < H; y++) for (let x = 0; x < W; x++) {
    const d = (y - GY) / (H - GY)
    const kx = smooth(104, 206, x)
    const wave = noise(x * 0.05 + 3, y * 0.3) + noise(x * 0.16, y * 0.8 + 9) * 0.4
    let t = lerp(2.3, 7.6, kx) + (wave - 0.7) * lerp(1.2, 3, kx) - d * lerp(0.9, 1.6, kx)
    if (y > 162 + (noise(x * 0.04, 2) - 0.5) * 7) t += lerp(-0.4, -1.4, kx)
    put(ground, x, y, ink(M.snow, clamp(t, 0.6, 12)))
  }
  // Тропинка следов с тихой стороны к ёлке.
  for (let i = 0; i < 26; i++) { const u = i / 25, x = lerp(96, 184, u), y = 163 - Math.sin(u * 1.5) * 13 + (i & 1) * 2; shade(ground, x | 0, y | 0, -1.7); shade(ground, (x + 1) | 0, y | 0, -1.2); shade(ground, x | 0, (y + 1) | 0, 0.9) }
  for (let y = 148; y < 168; y++) for (let x = RX - RW - 3; x < RX + RW + 4; x++) {
    const q = inRink(x, y)
    if (q <= 1) put(ground, x, y, ink(T.ice, 6.2 + (noise(x * 0.07, y * 0.5) - 0.5) * 3 + (y - RY) * 0.18))
    else if (q < 1.34) put(ground, x, y, ink(M.snow, y < RY ? 11 : 9.5 + (q > 1.17 ? -3 : 2)))
  }
  // Росчерки коньков.
  for (const [cx, cy, a, b, s, e] of [[208, 158, 15, 2.6, 1.9, 4.2], [236, 159, 13, 2.8, 4, 6.2], [223, 161, 20, 2, 0.4, 2.2]]) for (let q = s; q < e; q += 0.05) { const x = cx + Math.cos(q) * a, y = cy + Math.sin(q) * b; if (inRink(x, y) < 0.94) put(ground, x, y, ink(T.ice, 11)) }

  /* ---------- Ёлка ---------- */
  const TX = 212, TOP = 68, BOT = 147
  const tree = layer(W, H)
  const halfAt = (y) => 1.5 + 22 * clamp((y - TOP) / (BOT - 4 - TOP)) ** 0.93
  rect(tree, TX - 2, BOT - 5, 5, 6, ink(M.wood, 3)); rect(tree, TX - 2, BOT - 5, 1, 6, ink(M.wood, 7))
  const TIERS = 9
  for (let i = TIERS - 1; i >= 0; i--) {
    const ye = TOP + 5 + (BOT - 4 - TOP - 5) * ((i + 1) / TIERS) ** 1.08
    const ys = i ? TOP + (BOT - 4 - TOP) * ((i - 0.5) / TIERS) ** 1.08 : TOP
    const w = halfAt(ye) + 1.2
    for (let x = Math.floor(TX - w - 1); x <= TX + w + 1; x++) {
      const u = (x + 0.5 - TX - 0.5) / (w + 0.5)
      if (Math.abs(u) > 1) continue
      const paw = Math.abs(((x + i * 2.3) / 4.6) % 1 - 0.5) * 2 // зубцы лап
      const bot = ye - 2.6 + paw * 3 + Math.abs(u) ** 3 * 2.6
      const topY = ys + Math.abs(u) ** 1.2 * (ye - ys)
      for (let y = Math.floor(topY); y <= bot; y++) {
        const q = clamp((y - topY) / (bot - topY + 0.01))
        let t = 1.2 + q * 7 - u * 1.8 + (hash(x, y) - 0.5) * 2.4 + (paw > 0.6 ? 1 : paw < 0.25 ? -1.4 : 0)
        if (y > bot - 1) t -= 2.4
        put(tree, x, y, ink(M.pine, t))
      }
      // Снег — тонким серпом на концах лап, не на каждой.
      const id = Math.floor((x + i * 2.3) / 4.6)
      if (paw > 0.34 && hash(id, i) < 0.62) {
        const s = Math.floor(bot) - 2
        put(tree, x, s, ink(M.snow, 11.6 - u * 2.6)); if (paw > 0.7) put(tree, x, s - 1, ink(M.snow, 13 - u * 2.6))
        else put(tree, x, s, ink(M.snow, 8.6 - u * 2))
      }
    }
  }
  rim(tree, 1, -1, 1.2)
  // Гирлянды по спирали и шары.
  const bulbs = []
  const GAR = 8, strand = []
  for (let j = 0; j < GAR; j++) {
    const y0 = TOP + 9 + j * 8.7
    const w = halfAt(y0 + 2) - 0.5
    const n = Math.max(3, Math.round(w / 1.9))
    const yAt = (u) => Math.round(y0 + (1 - u * u) * (1.5 + w * 0.15) + u * -1.6)
    for (let x = Math.round(TX - w); x <= TX + w; x++) strand.push([x, yAt((x - TX) / w)])
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1
      bulbs.push({ x: Math.round(TX + u * w), y: Math.round(y0 + (1 - u * u) * (1.5 + w * 0.15) + u * -1.6), i: i + j * 3 })
    }
  }
  const balls = []
  for (let j = 0; j < 7; j++) {
    const y0 = TOP + 15 + j * 8.7
    const w = halfAt(y0) - 3
    const n = 1 + Math.floor(j * 0.62)
    for (let i = 0; i < n; i++) balls.push([Math.round(TX + (n === 1 ? (j % 2 ? 2 : -2) : ((i / (n - 1)) * 2 - 1) * w * 0.82 + (j % 2 ? 1 : -1))), Math.round(y0 + 1 + hash(i, j) * 2), [Q.red, Q.yel, Q.red, Q.blu][(i + j) % 4]])
  }
  const ball = (x, y, m) => { rect(tree, x, y, 2, 2, ink(m, 8)); put(tree, x, y, ink(m, 14)); put(tree, x + 1, y + 1, ink(m, 4)) }
  for (const [x, y, m] of balls) ball(x, y, m)

  /* ---------- Лавки, люди, мелочи ---------- */
  const PK = { r: k(Q.red, 7), R: k(Q.red, 11), q: k(Q.red, 4), b: k(Q.blu, 7), B: k(Q.blu, 11), n: k(Q.blu, 4), g: k(Q.grn, 7), G: k(Q.grn, 11), y: k(Q.yel, 9), Y: k(Q.yel, 12), v: k(Q.vio, 7), V: k(Q.vio, 11), f: k(M.cat, 14), F: k(M.cat, 10), k: k(M.dark, 2), K: k(M.dark, 8), w: k(M.white, 13), W: k(M.white, 9), s: k(M.scarf, 10), t: k(M.scarf, 6), o: k(M.cat, 9), O: k(M.cat, 11), D: k(M.cat, 4), N: k(Q.brn, 6), z: k(M.wood, 9), Z: k(M.wood, 5), S: k(M.snow, 15), x: k(M.snow, 10), X: k(M.snow, 7), c: k(T.ice, 13) }
  const sp = (...rows) => sprite(rows, PK)
  const dad = sp('.kk.', 'kkkk', '.ff.', 'ssss', 'bbbn', 'bBbn', 'bbbn', 'bbnn', '.kk.', '.kk.')
  const mom = sp('.ww.', '.RR.', '.ff.', 'wwww', 'RRrq', 'RRrq', 'RrrqK', 'rrrq', '.kk.', '.kk.')
  const pair = sp('.kk..w.', 'kkkk.Yy', '.ff..ff', 'tttt.ww', 'ggGggyY', 'gGggyYY', 'gGggkyY', 'gggg.yy', '.kk..kk', '.kk..kk')
  const kid = sp('.Y.', 'YYY', '.f.', 'ggG', 'ggg', 'k.k')
  const kidUp = sp('w..', 'RRr', '.f.g', 'bbg.', 'bbn', 'k.k')
  const skate1 = sp('..RR..', '..ff..', '.ssss.', 'ssvVv.', '..vVvv', '..vvv.', '..k.k.', '.k..k.', 'cc..cc')
  const skate2 = sp('.ww..', '.ff..', '.YYs.', 'yYYy.', '.yyyy', '.kk..', '.k.k.', '.k..k', 'cc..c')
  const skate3 = sp('.bb.', '.ff.', 'rrRr', '.rR.', '.rr.', '.kk.', 'k.k.', 'c.cc')
  const snowman = sp('...kkkk..', '...kkkk..', '..rrrrrr.', '..SSSSx..', '.SkSkSxX.', '.SSooSxX.', '..SSSxX..', '.ssssssS.', '.SSStSxXz', 'zSkSSSxX.', '.zSSSSxX.', '.SSkSSxX.', 'SSSSSSSxX', 'SSkSSSxxX', 'SSSSSSxxX', '.SSSSxxX.')
  const stall = (x, base, w, c1, goods) => {
    const l = layer(w + 6, 28)
    rect(l, 3, 9, w, 15, ink(M.wood, 4)) // нутро
    for (let j = 0; j < 9; j++) for (let i = 0; i < w - 2; i++) put(l, 4 + i, 9 + j, ink(M.wood, 8 + (i % 4 === 0 ? -2 : 0) - j * 0.2))
    rect(l, 4, 13, w - 2, 1, ink(M.wood, 11))
    goods(l, 4, w - 2)
    rect(l, 2, 18, w + 2, 2, ink(M.wood, 12)); rect(l, 2, 19, w + 2, 1, ink(M.wood, 8))
    for (let i = 0; i < w; i++) for (let j = 0; j < 6; j++) put(l, 3 + i, 20 + j, ink(M.wood, (i % 4 === 3 ? 3 : 7) - j * 0.4 - (i > w - 4 ? 1.5 : 0)))
    rect(l, 2, 8, 1, 18, ink(M.wood, 9)); rect(l, w + 3, 8, 1, 18, ink(M.wood, 5))
    for (let j = 0; j < 5; j++) for (let i = -1; i < w + 3; i++) { const st = ((i + 1) >> 1) % 2; if (j === 4 && st) continue; put(l, 2 + i, 5 + j, ink(st ? M.white : c1, (st ? 9 : 8) + (j < 2 ? 2 : 0) - (j === 4 ? 3 : 0) - (i / w) * 2)) }
    for (let i = -1; i < w + 3; i++) { const n = Math.round(1.6 + noise(i * 0.35 + x, 3) * 2.6 - (i < 1 || i > w ? 1 : 0)); for (let j = 0; j < n; j++) put(l, 2 + i, 5 - j, ink(M.snow, (j === n - 1 ? 13 : 10) - (i / w) * 2)) }
    return { l, x: x - 3, y: base - 26, w, base }
  }
  const vendor = (l, x, c) => { rect(l, x, 14, 4, 4, ink(c, 4)); rect(l, x, 14, 1, 4, ink(c, 7)); rect(l, x + 1, 12, 2, 2, ink(M.cat, 11)); rect(l, x, 11, 4, 1, ink(M.white, 9)); rect(l, x + 1, 10, 2, 1, ink(c, 6)); rect(l, x + 1, 15, 2, 3, ink(M.white, 7)) }
  const st1 = stall(171, 150, 18, Q.red, (l, x, w) => {
    vendor(l, x + 11, Q.grn)
    for (let i = 0; i < 4; i++) { rect(l, x + 1 + i * 2, 11, 1, 2, ink(i % 2 ? Q.red : Q.yel, 10)) }
    rect(l, x + 1, 15, 5, 3, ink(M.dark, 7)); rect(l, x + 1, 15, 5, 1, ink(Q.red, 8)); rect(l, x + 7, 16, 2, 2, ink(M.white, 12)) // котёл глинтвейна
  })
  const st2 = stall(242, 149, 22, Q.grn, (l, x, w) => {
    vendor(l, x + 5, Q.vio)
    for (let i = 0; i < 6; i++) ball2(l, x + 11 + i * 2, 11 + (i % 2), [Q.red, Q.yel, Q.blu][i % 3])
    for (let i = 0; i < 4; i++) { rect(l, x + 11 + i * 3, 15, 2, 3, ink([Q.brn, Q.red, Q.yel, Q.brn][i], 9)); put(l, x + 11 + i * 3, 15, ink([Q.brn, Q.red, Q.yel, Q.brn][i], 13)) }
    rect(l, x + 1, 15, 3, 3, ink(Q.brn, 8)); put(l, x + 2, 16, ink(M.white, 13))
  })
  function ball2(l, x, y, m) { put(l, x, y, ink(m, 11)); put(l, x, y + 1, ink(m, 7)) }
  // Кот на коньке, за ним луна.
  const cat = sp('..D..D.', '..oD.oD', '..oooOo', '..oyoyo', '..DoowO', '..ssss.', '.DooOw.', '.DoooOw', 'DDoooOw', 'DDDoooO', 'DDDooOO')
  const gift = (l, x, y, w, h, m, rb) => { rect(l, x, y - h, w, h, ink(m, 7)); rect(l, x, y - h, w, 1, ink(m, 11)); rect(l, x, y - h, 1, h, ink(m, 10)); rect(l, x + (w >> 1), y - h, 1, h, ink(rb, 12)); put(l, x + (w >> 1) - 1, y - h - 1, ink(rb, 13)); put(l, x + (w >> 1) + 1, y - h - 1, ink(rb, 11)) }
  const gifts = layer(W, H)
  gift(gifts, 203, 149, 6, 5, Q.red, Q.yel); gift(gifts, 218, 149, 6, 4, Q.blu, M.white); gift(gifts, 208, 150, 5, 4, Q.grn, Q.red); gift(gifts, 214, 150, 4, 3, Q.vio, Q.yel); gift(gifts, 224, 150, 4, 5, Q.yel, Q.red)

  const lampL = (l, x, y, h) => {
    rect(l, x, y - h, 1, h, ink(T.iron, 11)); rect(l, x + 1, y - h, 1, h, ink(T.iron, 5)); rect(l, x - 1, y - 3, 4, 3, ink(T.iron, 7)); rect(l, x - 1, y - h, 4, 1, ink(T.iron, 9))
    rect(l, x - 1, y - h - 4, 4, 4, ink(T.warm, 14)); put(l, x - 1, y - h - 4, ink(T.iron, 7)); put(l, x + 2, y - h - 4, ink(T.iron, 7)); rect(l, x - 1, y - h - 5, 4, 1, ink(T.iron, 7)); rect(l, x - 1, y - h - 6, 4, 1, ink(M.snow, 14)); put(l, x, y - h - 7, ink(M.snow, 13)); put(l, x + 1, y - h - 7, ink(M.snow, 12))
  }

  const post = layer(W, H)
  lampL(post, 166, 157, 23)

  /* Провисшая гирлянда между домами. */
  const wires = []
  const swag = (x0, y0, x1, y1, sag, step) => { const n = Math.round(Math.abs(x1 - x0) / step); for (let i = 0; i <= n * step; i++) { const u = i / (n * step); wires.push({ x: Math.round(lerp(x0, x1, u)), y: Math.round(lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag), b: i % step === 0 && i > 0 && i < n * step, i: i / step }) } }
  swag(174, 113, 203, 103, 6, 4)
  for (let i = 0; i < 9; i++) wires.push({ x: 238 + i * 4, y: 106, b: true, i })

  // Дым — светлее самого неба: клубы плывут и тают.
  const plume = (g, x0, y0, h, wind) => {
    for (let j = 0; j < h; j++) {
      const q = j / h, cx = x0 + q * q * wind + Math.sin(j * 0.36 + x0) * (0.6 + q * 2.4), w = 1.3 + q * 4.6 + noise(j * 0.3, x0) * 1.6
      for (let x = Math.floor(cx - w); x <= cx + w; x++) {
        const i = (y0 - j) * W + x, m = g.px[i] >> 8
        if (x < 0 || x >= W || (m !== M.sky && m !== T.far && m !== T.moon)) continue
        const e = (1 - ((x + 0.5 - cx) / (w + 0.5)) ** 2) * (1 - q) ** 0.8 * (0.6 + noise(x * 0.35, j * 0.3) * 0.7)
        if (e > 0.1) g.px[i] = m === T.moon ? (g.px[i] & 0xff00) | Math.max(0, (g.px[i] & 255) - e * 60) : ink(M.sky, clamp(Math.max((g.px[i] & 255) / 16, 4.5) + e * 7.5, 0, 14))
      }
    }
  }

  function frame(g, alt) {
    g.paints(mats, { a: '#ffb058', b: '#9dbcff' })
    g.base(sky)
    g.draw(far)
    g.draw(tower)
    g.lamp('a', tx + 6, 94, 11, 0.42)
    plume(g, 224, 90, 30, 9); plume(g, 265, 88, 34, -7)
    g.draw(houses)
    for (const [x, y, rr] of lampsWin) g.lamp('a', x, y, rr ?? 5, 0.26)
    if (alt) for (const [x, y, s] of winAlt) { const l = STORY[s]; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) g.dot(x + i, y + j, l.d[j * 3 + i]) }
    g.draw(ground)
    g.lamp('a', TX, 128, 56, 0.56); g.lamp('a', TX, 150, 44, 0.5, 0.42)
    g.lamp('b', 262, 100, 46, 0.35)
    const col = (i) => [T.warm, T.warm, T.bulbR, T.warm, T.warm, T.bulbB][i % 6]
    for (const w of wires) if (!w.b) g.dot(w.x, w.y, ink(T.iron, 4))
    for (const w of wires) if (w.b) { const on = (w.i + alt) % 2 === 0; g.dot(w.x, w.y + 1, ink(T.warm, on ? 15 : 8)); g.lamp('a', w.x, w.y + 1, 4, 0.34) }
    // Кот и луна.
    g.draw(cat, 243, 82)
    for (const [x, y, t] of [[243, 93, 3], [242, 93, 7], [241, 93, 8], [240, 92, 8], [239, 91, 9]]) g.dot(x, y, ink(M.cat, t))
    g.dot(239, 90, ink(M.white, 12))

    g.draw(st1.l, st1.x, st1.y); g.draw(st2.l, st2.x, st2.y)
    for (const s of [st1, st2]) {
      g.lamp('a', s.x + 3 + s.w / 2, s.base - 11, 14, 0.5); g.lamp('a', s.x + 3 + s.w / 2, s.base + 1, 17, 0.5, 0.4)
      for (let i = 0; i < s.w; i += 3) { const on = (i / 3 + alt) % 2 === 0; g.dot(s.x + 4 + i, s.base - 16, ink(T.warm, on ? 15 : 7)) }
    }
    g.draw(tree)
    g.draw(gifts)
    for (const [x, y] of strand) { const v = g.px[y * W + x]; if (v >> 8 === M.pine) g.dot(x, y, ink(M.pine, 3)) }
    for (const b of bulbs) g.lamp('a', b.x, b.y, 4, 0.5)
    for (const b of bulbs) { const on = (b.i + alt) % 2 === 0; g.dot(b.x, b.y, ink(col(b.i), on ? 15 : 7)) }
    // Звезда.
    g.lamp('a', TX, TOP - 3, 15, 0.8)
    if (alt) for (const [x, y, t] of [[0, -8, 12], [0, -9, 8], [4, -4, 12], [5, -4, 8], [-4, -4, 12], [-5, -4, 8], [2, -6, 7], [-2, -6, 7]]) g.dot(TX + x, TOP + y, ink(T.warm, t))
    const star = ['...W...', '...W...', '..WWW..', 'WWWwWWW', '..WwW..', '..W.W..', '.w...w.']
    star.forEach((s, j) => [...s].forEach((c, i) => { if (c !== '.') g.dot(TX - 3 + i, TOP - 7 + j, ink(T.warm, c === 'W' ? 13.5 + alt * 1.5 : 15)) }))

    // Отражение ёлки на льду: тёмный клин, в нём дорожки огней.
    for (let y = 150; y < 167; y++) for (let x = RX - RW; x < RX + RW; x++) {
      const i = y * W + x
      if (inRink(x, y) > 0.96 || g.px[i] >> 8 !== T.ice) continue
      const j = y - 150, u = Math.abs(x - TX + Math.sin(y * 1.9) * 1.3) / (23 - j * 0.9)
      g.la[i] = Math.round(g.la[i] * 0.5)
      if (u < 1) {
        g.px[i] = ink(T.ice, 3.6 + noise(x * 0.3, y * 1.1) * 2.4)
        // Огни — короткими дрожащими строками, ближе к середине гуще.
        const c = hash((x + (y >> 1)) >> 1, y * 3 + 900) + u * 0.5
        if (c < 0.3) { g.px[i] = ink(T.ice, 7); g.la[i] = 185 } else if (c < 0.42) { g.px[i] = ink(T.ice, 6); g.la[i] = 110 }
      }
      else if (Math.abs(x - 182) < 9 || Math.abs(x - 252) < 10) g.la[i] = clamp(g.la[i] + 60 * hash(x, 77), 0, 255)
    }
    const shadow = (x, y, w) => { for (let i = 0; i < w; i++) { const q = y * W + x + i; if (g.px[q]) g.px[q] = (g.px[q] & 0xff00) | Math.max(0, (g.px[q] & 255) - 40) } }
    const person = (s, x, y, flip) => { shadow(x - 1, y, s.w + 2); g.draw(s, x, y - s.h, flip) }
    const lit = (x, y, r2, p) => g.lamp('a', x, y, r2, p)
    person(mom, 192, 152); person(dad, 197, 152, true); person(kid, 189, 153); lit(195, 146, 8, 0.3)
    person(pair, 231, 152); lit(234, 147, 7, 0.3)
    person(skate1, 210, 161); person(skate2, 238, 163); person(skate3, 226, 158, true)
    lit(214, 155, 7, 0.24); lit(240, 157, 7, 0.24)
    // Снеговик и малыш.
    shadow(173, 165, 13); shadow(174, 166, 10)
    g.draw(snowman, 174, 149); g.lamp('a', 185, 153, 10, 0.34)
    person(kidUp, 185, 165, true)
    g.draw(post)
    g.lamp('a', 167, 131, 12, 0.56); g.lamp('a', 168, 158, 22, 0.34, 0.3)
  }

  /* ---------- Снег: полотно 84 строки, сшитое само с собой ---------- */
  const P = 84
  const snowDraw = (g) => {
    g.paints(mats, { a: '#ffb058', b: '#9dbcff' })
    for (let i = 0; i < 104; i++) {
      const x = Math.floor(hash(i, 401) * W), y = Math.floor(hash(i, 402) * P), z = hash(i, 403)
      const quiet = x < 165
      if (quiet && z < 0.6) continue
      const t = quiet ? 3 : 4 + z * 10
      const dots = z > 0.93 && !quiet ? [[0, 0, 15], [1, 0, 13], [0, 1, 12], [1, 1, 6]] : z > 0.8 && !quiet ? [[0, 0, 14], [0, 1, 5]] : [[0, 0, t]]
      for (const [a, b, c] of dots) for (const o of [0, P]) g.dot(x + a, ((y + b) % P) + o, ink(M.flake, c))
    }
  }
  return { base: (g) => frame(g, 0), a: { kind: 'diff', draw: (g) => frame(g, 1) }, b: { kind: 'free', draw: snowDraw } }
}
