/* «Созвездие»: холм с раскрытым куполом, Млечный Путь наискось, в небе — созвездие Кота.
   a — линии созвездия разгораются, фонари и окна теплее, светлячки. b — падающая звезда (едет сама). */
export function scene(k) {
  const { W, H, M, clamp, lerp, hash, noise, fbm, ink, layer, put, at, shade, rect, line, ell, sprite, stamp, seeded, smooth, common, mount, pine } = k
  const T = { mw: 12, far: 13, mid: 14, hill: 15, wall: 16, warm: 17, near: 18, nearS: 19, path: 20, glass: 21, cloth: 22, fly: 23 }
  const SKY = ['#030617', '#050a21', '#07102d', '#0a173b', '#0e204b', '#132b5d', '#1a3870', '#244883', '#345c97', '#4b74ab', '#6c90bf', '#98b0d4', '#c8d2e8', '#f4f1f4']
  const mats = [
    ...common({ sky: SKY, snow: SKY, wood: ['#0a0d20', '#161a33', '#2c2a44', '#4d4054', '#7c6062', '#b08a72'], pine: ['#040a1a', '#071226', '#0b1d36', '#123049', '#1f4a60', '#3a6d7c'] }),
    { ramp: SKY, glow: true },
    { ramp: ['#0b1838', '#102148', '#172d5a', '#213c6d', '#305081', '#486a97', '#6b8bb0', '#9db3cb'], take: 0.4 },
    { ramp: ['#071029', '#0a1735', '#0f2143', '#162e54', '#213f67', '#32557c', '#4d7294'], take: 0.6 },
    { ramp: ['#030816', '#050d20', '#08152c', '#0d203a', '#15304b', '#21465f', '#356276', '#55868c', '#8cb3a2'] },
    { ramp: ['#091027', '#101c40', '#1b2e5c', '#2d477c', '#48679c', '#6f8fbb', '#a2bad8', '#d5e2f0', '#fdfbf4'] },
    { ramp: ['#3a1428', '#75282b', '#b54a25', '#e67e2a', '#ffb043', '#ffd474', '#ffeeb6', '#fffdf2'], glow: true },
    { ramp: ['#02040e', '#040816', '#071022', '#0c1a30', '#142941', '#234256'] },
    { ramp: ['#0a1733', '#13284a', '#223f63', '#3a5d80'] },
    { ramp: ['#0c1630', '#172646', '#293d60', '#45597a', '#6f7f97', '#a5acb5', '#dcd3c4'] },
    { ramp: ['#0a1538', '#152a62', '#2a4f94', '#5485c4', '#9cc8ee', '#f2fbff'], glow: true },
    { ramp: ['#2c0f24', '#611c33', '#a63340', '#d9604f', '#f2a27a'] },
    { ramp: ['#5a6a2c', '#a8b83e', '#e6ea7a', '#ffffd8'], glow: true },
  ]
  mats[M.star] = { ramp: ['#3f66a8', '#a9c8ee', '#ffffff'], glow: true }
  const lights = { a: '#ffab4e', b: '#7fb4ff' }

  /* ---- Небо и Млечный Путь ---- */
  // Ось полосы: от верхней кромки вправо вниз, за купол.
  const BX = 238, BY = 76, ax = 0.7, ay = 0.714
  const milky = (x, y) => {
    const dx = x - BX, dy = y - BY
    const u = dx * ax + dy * ay, v = -dx * ay + dy * ax + (noise(u * 0.03 + 3, 7) - 0.5) * 9
    const wide = 17 + noise(u * 0.035, 2) * 6
    const band = Math.exp(-((v / wide) ** 2)), heart = Math.exp(-((v / 9) ** 2))
    const cl = fbm(u * 0.07 + 4, v * 0.1 + 2, 4), fine = fbm(u * 0.24 + 1, v * 0.28 + 9, 2)
    // Тёмный рукав пыли вдоль оси, с отростками.
    const w = v + (fbm(u * 0.07 + 20, v * 0.05 + 5, 3) - 0.5) * 26
    const rift = clamp(Math.exp(-(((w - 1.5) / 2.9) ** 2)) + Math.exp(-(((w + 9) / 1.7) ** 2)) * 0.75 * smooth(0.4, 0.55, cl) + Math.exp(-(((w - 10) / 1.5) ** 2)) * 0.6 * smooth(0.45, 0.6, fine))
    return { g: band * (0.24 + cl * 0.5 + (fine - 0.5) * 0.4) * (1 - rift * 0.62) + heart * 0.36 * (1 - rift * 0.9), band }
  }
  const skyTone = (x, y) => {
    const right = smooth(90, 215, x)
    return 0.9 + right * 1.4 + smooth(40, 150, y) * (0.5 + right * 2.2) + milky(x, y).g * 11.5 * smooth(130, 200, x) * smooth(165, 105, y)
  }
  const back = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) back.d[y * W + x] = ink(M.sky, clamp(skyTone(x, y), 0, 13))
  {
    const r = seeded(77)
    for (let i = 0; i < 170; i++) {
      const x = r() * W, y = r() * 140
      if (x < 160 && y > 72 && r() < 0.8) continue
      put(back, x, y, ink(M.star, x < 150 && y > 60 ? 2 : r() < 0.12 ? 12 : r() * 9))
    }
    for (let i = 0; i < 5200; i++) {
      const x = 130 + r() * 140, y = r() * 150, m = milky(x, y)
      if (r() < m.g * m.band * 0.4 * smooth(130, 190, x)) put(back, x, y, ink(M.sky, clamp(skyTone(x, y) + 1.4 + r() ** 5 * 8, 0, 15)))
    }
  }

  /* ---- Созвездие Кота ---- */
  const CX = 160, CY = 55
  const V = [[19, 2], [24, 9], [31, 4], [35, 15], [28, 21], [31, 32], [34, 44], [13, 44], [9, 31], [17, 18], [3, 41], [0, 31], [5, 24]].map(([x, y]) => [x + CX, y + CY])
  const E = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [7, 10], [10, 11], [11, 12]]
  const SIZE = [2, 1, 2, 2, 1, 1, 2, 2, 1, 1, 1, 1, 2]
  const figure = (l, on) => {
    for (const [p, q] of E) {
      const [x0, y0] = V[p], [x1, y1] = V[q], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
      for (let i = 3; i <= n - 3; i++) put(l, Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), ink(T.mw, on ? 11 : 8))
    }
    put(l, CX + 29, CY + 13, ink(T.mw, 13)) // глаз
    V.forEach(([x, y], i) => {
      const r = on ? 5 : 4
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        const d = Math.hypot(a, b), v = at(l, x + a, y + b)
        if (d < r && v >> 8 === M.sky) put(l, x + a, y + b, ink(M.sky, clamp((v & 255) / 16 + (1 - d / r) * (on ? 6 : 4), 0, 13)))
      }
      const s = SIZE[i] + (on && SIZE[i] > 1 ? 1 : 0)
      for (let j = 1; j <= s; j++) for (const [a, b] of [[j, 0], [-j, 0], [0, j], [0, -j]]) put(l, x + a, y + b, ink(T.mw, j === 1 ? 13 : 11 - j))
      put(l, x, y, ink(T.mw, 15))
    })
  }
  const back2 = layer(W, H)
  back2.d.set(back.d)
  figure(back, 0); figure(back2, 1)

  /* ---- Дальние горы, долина, деревня ---- */
  const world = layer(W, H)
  const hills = layer(W, H)
  for (const [x, h, w, sd, y] of [[196, 26, 1.1, 4, 150], [160, 30, 1, 11, 153], [126, 21, 1.2, 19, 153], [258, 30, 1, 27, 148], [92, 16, 1.5, 7, 154], [58, 12, 2, 33, 155], [22, 10, 2.2, 3, 156], [178, 18, 1.3, 41, 152]])
    stamp(hills, mount(h, Math.round(h * w), sd, h * 0.42, T.far, T.far), Math.round(x - h * w), y - h)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = at(hills, x, y)
    if (v) put(world, x, y, ink(T.far, clamp((v & 255) / 16 * lerp(0.12, 0.85, smooth(95, 235, x)) + smooth(134, 152, y) * 3 * smooth(80, 200, x), 0, 15)))
  }
  for (let x = 0; x < W; x++) { // долина
    const y0 = Math.round(151 + (noise(x * 0.04, 6) - 0.5) * 5), q = smooth(60, 200, x)
    for (let y = y0; y < H; y++) put(world, x, y, ink(T.mid, clamp(2 + q * 5 - (y - y0) * 0.25 + (y === y0 ? 1.5 : 0) + (noise(x * 0.2, y * 0.6) - 0.5) * 2, 0, 15)))
  }
  const dots = []
  for (const [x, y, t] of [[126, 155, 9], [129, 156, 6], [133, 155, 11], [137, 157, 7], [141, 156, 10], [144, 158, 5], [120, 157, 5], [148, 157, 8], [135, 159, 5]]) { rect(world, x - 1, y - 2, 4, 3, ink(T.mid, 1.5)); put(world, x, y - 1, ink(T.warm, t)); dots.push([x, y]) }
  line(world, 139, 149, 139, 155, ink(T.mid, 1.5)); rect(world, 138, 152, 3, 4, ink(T.mid, 1.5)); put(world, 139, 153, ink(T.warm, 8)) // колокольня

  /* ---- Холм ---- */
  const top = (x) => 139 + smooth(206, 138, x) * 29 + smooth(246, 275, x) * 5 + (noise(x * 0.16, 4) - 0.5) * 1.6
  const pathX = (y) => 213 - smooth(139, 168, y) * 46 + Math.sin((y - 139) * 0.27) * 5 // тропа к двери
  for (let x = 110; x < W; x++) {
    const y0 = Math.round(top(x)), sl = top(x - 3) - top(x + 3)
    for (let y = y0; y < H; y++) {
      const d = y - y0, n = noise(x * 0.16 + y * 0.1, y * 0.42) * 0.65 + noise(x * 0.55, y * 0.8) * 0.35
      let v = ink(T.hill, clamp((d < 1 ? 11.5 : d < 3 ? 9 : 7.8 - d * 0.16) + (n - 0.5) * 5.5 + sl * 0.12 - smooth(185, 120, x) * 3.4, 0.3, 15))
      const px = x - pathX(y), pw = 1.6 + (y - 139) * 0.11
      if (Math.abs(px) < pw) v = ink(T.path, clamp(8.4 + (hash(x >> 1, y) - 0.5) * 4 - px / pw * 1.2 - (y - 139) * 0.06, 1, 15))
      put(world, x, y, v)
    }
  }

  /* ---- Обсерватория ---- */
  const S = layer(W, H), lamps = []
  const OX = 228, OY = 121, R = 20, BASE = 140
  // Стена-барабан.
  for (let y = OY; y < BASE; y++) for (let x = -19; x <= 19; x++) {
    const u = (x + 0.5) / 19.5, c = Math.sqrt(1 - u * u)
    let t = 2 + Math.max(0, -u * 0.72 + c * 0.55) * 11.5 + (u > 0.9 ? 1.5 : 0)
    if (Math.abs(Math.asin(clamp(u, -1, 1)) % 0.52) < 0.07) t -= 1.6 // швы
    if ((y - OY) % 5 === 4) t -= 0.9
    if (y > BASE - 4) t -= 2.2
    put(S, OX + x, y, ink(T.wall, Math.round(clamp(t, 0, 15))))
  }
  // Купол.
  const A = [-0.72, 0, 0.69], N = [0.69, 0, 0.72], Ld = [-0.62, 0.52, 0.59]
  const SLIT = 0.25
  ell(S, OX + 0.5, OY, R, R, (x, y, dx, dy) => {
    if (y >= OY) return 0
    const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)), p = [dx, -dy, z]
    const n = p[0] * N[0] + p[2] * N[2], a = p[0] * A[0] + p[2] * A[2]
    const open = a > -0.22 && p[1] > 0.13
    if (open && Math.abs(n) < SLIT) { // тёплое нутро в щели
      return ink(T.warm, Math.round(clamp(12.5 - p[1] * 8.5 + (n < -0.1 ? -2.4 : 0.6), 2, 13)))
    }
    if (open && Math.abs(n) < SLIT + 0.085) return ink(T.wall, n < 0 ? 15 : 12) // створки
    const lit = dx * Ld[0] - dy * Ld[1] + z * Ld[2]
    let t = 2 + Math.max(0, lit) * 11.5
    const az = Math.atan2(p[0], p[2])
    if (Math.abs(((az + 9.3) % 0.44) - 0.22) > 0.2 && p[1] < 0.93) t -= 1.5
    if (Math.abs(p[1] - 0.5) < 0.03) t -= 1.2
    if (z < 0.3 && dx > 0.3) t += 2 // отсвет Млечного Пути
    return ink(T.wall, Math.round(clamp(t, 0.5, 15)))
  })
  // Карниз и балкон.
  rect(S, OX - 21, OY - 1, 43, 2, ink(T.wall, 12)); rect(S, OX + 4, OY - 1, 18, 2, ink(T.wall, 7)); rect(S, OX - 20, OY + 1, 41, 1, ink(T.wall, 2))
  // Труба телескопа: смотрит на созвездие.
  {
    const x0 = OX - 8, y0 = OY - 10, l = 20, ux = -0.64, uy = -0.768
    for (let y = y0 - 24; y < y0 + 6; y++) for (let x = x0 - 22; x < x0 + 6; x++) {
      const f = (x - x0) * ux + (y - y0) * uy, q = (x - x0) * uy - (y - y0) * ux // q > 0 — сторона, что смотрит влево вниз
      const r = f > 11 ? 3.1 : 2.2
      if (f < 0 || f > l || Math.abs(q) > r) continue
      let t = q > r * 0.45 ? 13 : q > -r * 0.3 ? 10 : 5
      if ((f > 11 && f < 12.2) || (f > 5 && f < 6) || (f > 17 && f < 18)) t = Math.max(2, t - 5)
      put(S, x, y, f > l - 1.3 ? ink(T.glass, q > 0 ? 14 : 9) : ink(T.wall, t))
    }
  }
  // Окна и дверь.
  const key = { a: ink(T.warm, 14), b: ink(T.warm, 11), c: ink(T.warm, 8), d: ink(T.warm, 4), e: ink(T.warm, 2), k: ink(M.dark, 1), o: ink(M.cat, 7), g: ink(M.scarf, 8), r: ink(T.cloth, 9), u: ink(T.glass, 7), W: ink(T.wall, 14), w: ink(T.wall, 3) }
  stamp(S, sprite(['.WWWW.', 'Wbaabw', 'Wabbbw', 'Wbbkbw', 'Wbkkcw', 'Wckkcw', 'WWWWWw'], key), OX - 4, 127)   // астроном за столом
  stamp(S, sprite(['.WWW.', 'Wbbbw', 'Wrgdw', 'Wdddw', 'Wgudw', 'Wddcw', 'WWWWw'], key), OX + 7, 127)            // книжные полки
  stamp(S, sprite(['.WWWWWW.', 'WWbaabWw', 'WbaabbWw', 'WbbbbcWw', 'WbbbbcWw', 'WbbkbcWw', 'WbkkbcWw', 'WbkkkcWw', 'WbkkkcWw', 'WbkkkcWw', 'WckkkdWw', 'WcckkdWw'], { ...key, k: ink(M.dark, 2) }), OX - 19, 128) // дверь, в ней кто-то с кружкой
  rect(S, OX - 21, 139, 11, 1, ink(T.path, 13)); rect(S, OX - 22, 140, 13, 1, ink(T.path, 9))
  lamps.push([OX - 15, 141, 15, 0.8], [OX - 1, 139, 7, 0.3])
  // Пристройка с трубой.
  const HX = 249
  rect(S, HX, 129, 14, 12, ink(T.wall, 5)); rect(S, HX + 11, 129, 3, 12, ink(T.wall, 2)); for (let y = 131; y < 141; y += 3) rect(S, HX, y, 11, 1, ink(T.wall, 3.4))
  for (let i = 0; i < 6; i++) rect(S, HX - 2 + i, 128 - i, 18 - i * 2, 1, ink(M.wood, i === 5 ? 12 : 7 - (i & 1) * 2))
  rect(S, HX + 9, 118, 3, 6, ink(M.wood, 8)); rect(S, HX + 11, 118, 1, 6, ink(M.wood, 4)); rect(S, HX + 8, 117, 5, 1, ink(M.wood, 11))
  stamp(S, sprite(['WWWWWWW', 'WbbbbcW', 'WbkbkcW', 'WbkkkcW', 'WbkkkcW', 'WckkkkW', 'WWWWWWW'], key), HX + 2, 131) // кот на подоконнике
  lamps.push([HX + 6, 139, 9, 0.4])

  /* ---- Ближний план ---- */
  const trees = layer(W, H)
  pine(trees, 268, 146, 34, 5, M.pine, T.nearS, 0.3)
  pine(trees, 197, 143, 15, 8, M.pine, T.nearS, 0.25)
  pine(trees, 190, 147, 20, 3, M.pine, T.nearS, 0.25)
  pine(trees, 181, 151, 14, 12, M.pine, T.nearS, 0.25)
  const fore = layer(W, H)
  // Плед, термос, человек и кот: тоже смотрят вверх.
  const folk = sprite([
    '..gg................',
    '.gGGGg..............',
    'gGGGGGg......o...o..',
    'gggggGg......oo.oo..',
    '.FFfhhh......oOoOO..',
    'FFffhhh......kOOkO..',
    '.Ffhhh.......wwOOO..',
    '..gGGg.......gGGG...',
    '.srRRRr......wOOO...',
    '.srrRRRr....wwoOOO..',
    'bbsrrRRr....wwoOOO.O',
    'bBBsfRRr....wooOOOOO',
    'bBBBBBrr....wowoOOO.',
    'PpPPpPPpPPpPPpPPpPPp',
    '.pPpPPpPPpPPpPPpPPp.'],
  { h: ink(M.wood, 7), f: ink(M.cat, 11), F: ink(M.cat, 14), r: ink(T.cloth, 8), R: ink(T.cloth, 11.5), s: ink(T.cloth, 4), b: ink(T.wall, 4), B: ink(T.wall, 7), k: ink(M.dark, 1), o: ink(M.cat, 7), O: ink(M.cat, 10), w: ink(M.white, 12), p: ink(T.wall, 5), P: ink(T.wall, 9), g: ink(M.scarf, 7), G: ink(M.scarf, 11) })
  stamp(fore, folk, 224, 147)
  // Фонарь у пледа и малый телескоп на треноге.
  const lantern = (x, y, s = 1) => { stamp(fore, sprite(s ? ['.k.', 'kkk', 'aba', 'bab', 'kkk'] : ['kk', 'ab', 'kk'], { k: ink(M.dark, 8), a: ink(T.warm, 15), b: ink(T.warm, 12) }), x - 1, y - (s ? 5 : 3)) }
  lantern(252, 161); lamps.push([253, 159, 17, 0.72])
  line(fore, 212, 162, 215, 153, ink(M.wood, 12)); line(fore, 218, 162, 215, 153, ink(M.wood, 8)); line(fore, 215, 154, 215, 163, ink(M.wood, 9))
  for (let i = 0; i < 9; i++) { put(fore, 218 - i, 153 - Math.floor(i * 0.75), ink(T.wall, 14)); put(fore, 218 - i, 154 - Math.floor(i * 0.75), ink(T.wall, 8)) }
  // Фонарики вдоль тропы.
  const walk = []
  for (const [y, side] of [[144, 1], [149, -1], [155, 1], [161, -1]]) {
    const x = Math.round(pathX(y) + side * (3.4 + (y - 139) * 0.1))
    rect(fore, x, y - 3, 1, 4, ink(M.dark, 7)); put(fore, x, y - 5, ink(M.dark, 8)); put(fore, x, y - 4, ink(T.warm, 15)); walk.push([x, y - 4])
    lamps.push([x, y - 3, 8, x < 180 ? 0.45 : 0.62])
  }
  // Кочки и цветы на склоне.
  for (let i = 0; i < 46; i++) {
    const x = Math.round(150 + hash(i, 61) * 120), y = Math.round(top(x) + 3 + hash(i, 62) * 24)
    if (y > 164 || at(world, x, y) >> 8 !== T.hill || at(fore, x, y)) continue
    const q = smooth(150, 200, x)
    if (i % 5 === 0) { put(world, x, y, ink(M.white, 5 + q * 5)); put(world, x, y + 1, ink(T.hill, 4)) }
    else { put(world, x, y, ink(T.hill, 7 + q * 4)); put(world, x + 1, y - 1, ink(T.hill, 8 + q * 4)); put(world, x + 2, y, ink(T.hill, 6 + q * 4)) }
  }
  // Трава у нижней кромки.
  for (let x = 100; x < W; x++) {
    const h = Math.round(1.5 + noise(x * 0.3, 11) * 5 + (hash(x, 5) < 0.2 ? 2 : 0) - smooth(170, 110, x) * 3)
    for (let j = 0; j < h; j++) put(fore, x + (j > 3 ? (hash(x, 1) < 0.5 ? 1 : -1) : 0), H - 1 - j, ink(T.near, j === h - 1 ? 6 : 2))
  }
  const FLY = [[208, 158], [203, 151], [240, 146], [256, 153], [214, 164], [194, 156], [262, 160], [232, 164]]

  // Дым из трубы, сеткой.
  const puff = (g, t) => {
    for (let i = 0; i < 9; i++) {
      const q = (i + t) / 9, r = 0.8 + q * 2.6, cx = HX + 10 + q * q * 7 + Math.sin(q * 7), cy = 115 - q * 21
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= r * r && hash(x + cx, y + cy) > q * 1.05) g.dot(cx + x, cy + y, ink(T.far, 11 - q * 4 - (x > 0 ? 1.5 : 0)))
    }
  }

  // Второе состояние окон — для слоя a.
  const S2 = layer(W, H)
  S2.d.set(S.d)
  for (let y = OY - R; y < BASE + 1; y++) for (let x = OX - 24; x < HX + 14; x++) if (at(S, x, y) >> 8 === T.warm) shade(S2, x, y, 1.6)

  const paint = (g, on = 0) => {
    g.paints(mats, lights)
    g.base(on ? back2 : back)
    if (on) for (const [x, y, big] of [[236, 62, 1], [256, 84, 0], [219, 78, 0], [204, 60, 0], [262, 56, 0], [246, 104, 1], [148, 62, 0], [104, 58, 0], [207, 101, 0], [251, 70, 0]]) {
      g.dot(x, y, ink(M.star, 15))
      if (big) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, ink(M.star, 7))
    }
    g.draw(world)
    for (const [x, y] of dots) g.lamp('a', x, y, 3, 0.2)
    puff(g, 0.3)
    g.draw(trees)
    g.lamp('a', OX - 13, OY - 10, 20, on ? 0.3 : 0.18)
    g.draw(on ? S2 : S)
    g.lamp('a', OX - 13, OY - 9, 10, on ? 0.3 : 0.16)
    g.draw(fore)
    for (const [x, y, r, p] of lamps) g.lamp('a', x, y, on ? r + 2 : r, p * (on ? 1.15 : 1), 0.75)
    if (on) for (const [x, y] of FLY) { g.dot(x, y, ink(T.fly, 14)); g.lamp('a', x, y, 3, 0.3) }
    else for (const [x, y] of FLY.slice(0, 3)) g.dot(x + 1, y - 1, ink(T.fly, 7))
  }
  // Падающая звезда: голова и хвост вдоль пути.
  const fall = (g) => {
    g.paints(mats, lights)
    const X = 206, Y = 66, n = 42
    for (let i = n; i >= 0; i--) {
      const x = X + i, y = Y - Math.floor(i / 2)
      g.dot(x, y, ink(T.mw, 15 - (i / n) * 7.5))
      if (i < 22 && i > 0) g.dot(x, y + 1, ink(T.mw, 13 - i * 0.35))
    }
    for (const [a, b, t] of [[-1, 0, 13], [0, 1, 13], [-1, 1, 12], [0, -1, 11], [-2, 1, 8], [-1, 2, 8]]) g.dot(X + a, Y + b, ink(T.mw, t))
    g.dot(X, Y, ink(T.mw, 15))
  }
  return { base: (g) => paint(g), a: { kind: 'diff', draw: (g) => paint(g, 1) }, b: { kind: 'free', draw: fall } }
}
