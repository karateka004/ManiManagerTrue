/* «Галактика»: лунная обсерватория у планеты с кольцом, над ней — спиральная галактика.
   a — мерцание: окна, маяк, ядро галактики, звёзды. b — челнок с выхлопом (едет сам). */
export function scene(k) {
  const { W, H, M, clamp, lerp, hash, noise, fbm, ink, layer, put, at, shade, rect, line, ell, sprite, stamp, rim, seeded, smooth, common, mount } = k
  const T = { pl: 12, ring: 13, rock: 14, far: 15, hull: 16, warm: 17, glass: 18, leaf: 19, red: 20, jet: 21, suit: 22 }
  const SKY = ['#05031a', '#080520', '#0c0828', '#120b33', '#1a1040', '#25164f', '#341d60', '#47266f', '#5f317c', '#7d4085', '#9f5489', '#c06f88', '#dc9186', '#f0b785', '#fbdc9a', '#fff6d8']
  const mats = [
    ...common({ sky: SKY, snow: SKY }),
    { ramp: ['#0c0724', '#170c35', '#281347', '#421c59', '#642a64', '#8c3f69', '#b35966', '#d57c62', '#eca565', '#f8cb7f', '#fee9ae'], take: 0.25 },
    { ramp: ['#170d32', '#2a184c', '#4a2c66', '#744a78', '#a4707e', '#cf9a7e', '#edc68c', '#fdeabc'], take: 0.2 },
    { ramp: ['#04030f', '#080619', '#0f0a27', '#1a1139', '#291a4d', '#3d2a64', '#594180', '#7f609a', '#ad88ab', '#dcb9b4', '#fbe3c6'] },
    { ramp: ['#0d0826', '#170e38', '#24154c', '#351f60', '#4c2f74', '#6c4787', '#956896', '#c495a0'], take: 0.5 },
    { ramp: ['#0c0822', '#171035', '#261b4c', '#3b2c68', '#584686', '#7e6ba6', '#ad9cc6', '#dccfe0', '#fff6ea'] },
    { ramp: ['#351030', '#6f2430', '#b04626', '#e57a28', '#ffae40', '#ffd470', '#ffeeb4', '#fffdf0'], glow: true },
    { ramp: ['#0c1030', '#16204e', '#27387a', '#4664a6', '#7fa6d4', '#c2e2f4', '#ffffff'], glow: true },
    { ramp: ['#0b1c30', '#103a40', '#1b6350', '#3f9a62', '#8bcf7c', '#dcf5a8'] },
    { ramp: ['#3c0d2c', '#86182f', '#e23c3e', '#ff8a70', '#ffe0cc'], glow: true },
    { ramp: ['#1b1a5c', '#33409e', '#5f8be6', '#a9dcff', '#ffffff'], glow: true },
    { ramp: ['#2c2354', '#5b4f88', '#9a8fc0', '#d8d0e6', '#fffaf2'] },
  ]
  const lights = { a: '#ffae52', b: '#b06cff' }

  // Сетка — только в узкой полосе между тонами: пятна чище.
  const crisp = (t) => Math.floor(t) + clamp((t - Math.floor(t) - 0.5) * 2.6 + 0.5, 0, 0.99)

  /* ---- Небо и галактика: один материал, свет — тоном ---- */
  const GX = 199, GY = 75, GA = -0.36, SQ = 0.44
  const gal = (x, y) => {
    const dx = x - GX, dy = y - GY
    const u = dx * Math.cos(GA) + dy * Math.sin(GA), v = (-dx * Math.sin(GA) + dy * Math.cos(GA)) / SQ
    const r = Math.hypot(u, v) + 0.001, th = Math.atan2(v, u)
    const ph = 2 * (th + Math.log(r / 4) * 2.5)
    const arm = (0.5 + 0.5 * Math.cos(ph)) ** 1.25
    const lane = (0.5 + 0.5 * Math.cos(ph + 1.5)) ** 4 // пылевая полоса по внутреннему краю рукава
    const n = fbm(u * 0.13 + 9, v * 0.13 + 4, 3)
    const disk = Math.exp(-r / 27) * smooth(70, 38, r)
    const core = Math.exp(-((r / 7.5) ** 1.3))
    return { r, arm, d: disk * (0.26 + arm * 0.98) * (0.45 + n * 1.1) * (1 - lane * 0.55 * smooth(5, 14, r)) + core * 1.05 }
  }
  const sky = (x, y) => {
    const right = smooth(70, 200, x)
    const neb = fbm(x * 0.021 + y * 0.012 + 3, y * 0.034 - x * 0.008 + 11, 4)
    const low = smooth(70, 150, y)
    return 0.7 + right * (1.3 + low * 1.5) + clamp((neb - 0.42) * 9, 0, 3.4) * (0.12 + right * 0.88) + gal(x, y).d * 11.5 * smooth(118, 168, x)
  }
  const back = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) back.d[y * W + x] = ink(M.sky, clamp(sky(x, y), 0, 15.4))
  {
    const r = seeded(41)
    for (let i = 0; i < 190; i++) {
      const x = r() * W, y = r() * H, left = x < 165 && y > 74
      if (left && r() < 0.75) continue
      put(back, x, y, ink(M.star, left ? 2 : r() < 0.14 ? 12 : r() * 9))
    }
    // Звёзды рукавов: гуще там, где светлее.
    for (let i = 0; i < 1500; i++) {
      const x = 150 + r() * 108, y = 40 + r() * 70, g = gal(x, y)
      if (g.r > 9 && r() < g.d * 0.5 * smooth(140, 175, x)) put(back, x, y, ink(M.sky, clamp(g.d * 11 + 4.5 + r() * 2, 0, 15)))
    }
  }

  /* ---- Планета и кольцо ---- */
  const PX = 247, PY = 113, PR = 37, TA = 0.27, SB = 0.235, CB = Math.sqrt(1 - SB * SB)
  const L = [-0.66, -0.52, 0.54], ct = Math.cos(TA), st = Math.sin(TA)
  const Lu = L[0] * ct + L[1] * st, Lv = -L[0] * st + L[1] * ct, Lz = L[2]
  const R0 = 1.3, R1 = 2.12
  const world = layer(W, H)
  stamp(world, sprite(['...aaab...', '.aabaabcc.', '.abbaabbcd', 'aaaabbccdd', 'aabcabccde', 'aaaabbccde', 'bbabbccdde', '.bbbcddde.', '.cccddee..', '...ddee...'], { a: ink(T.ring, 15), b: ink(T.ring, 12), c: ink(T.ring, 8), d: ink(T.ring, 4), e: ink(T.ring, 2) }), 252, 60) // спутник
  const ringTone = (q) => { // q — радиус в долях планеты
    if (q < R0 || q > R1) return 0
    if (q > 1.8 && q < 1.86) return 3 // щель
    const s = Math.sin(q * 33) * 1 + Math.sin(q * 19 + 1) * 1.6
    return 9 + s - (q < 1.45 ? 4.5 : 0) - (q > 1.99 ? 3 : 0)
  }
  const ringAt = (x, y, front) => {
    const dx = (x + 0.5 - PX) / PR, dy = (y + 0.5 - PY) / PR
    const a = dx * ct + dy * st, b = (-dx * st + dy * ct) / SB
    if ((b > 0) !== front) return 0
    const q = Math.hypot(a, b)
    let t = ringTone(q)
    if (t <= 0) return 0
    if (front && a > 0.6) t = q > 1.99 ? 6 : q > 1.62 ? 10 : q > 1.45 ? 8 : 5 // узкий край — ровными полосами
    // Тень планеты на кольце.
    const p = [a, b * SB, b * CB], d = p[0] * Lu + p[1] * Lv + p[2] * Lz
    const off = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - d * d))
    return ink(T.ring, Math.round(clamp(d < 0 && off < 1 ? 1.5 : t + (front ? 1.2 : -1) - smooth(0.4, 2, a) * 3, 0.6, 15)))
  }
  for (let y = 0; y < H; y++) for (let x = 120; x < W; x++) {
    const v = ringAt(x, y, false)
    if (v) put(world, x, y, v)
  }
  ell(world, PX, PY, PR, PR, (x, y, dx, dy) => {
    const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy))
    const lat = -dx * st + dy * ct - z * SB * 0.9, lon = dx * ct + dy * st
    const w = (fbm(lon * 3.4 + 5, lat * 9 + 2, 3) - 0.5) * 0.17
    const band = Math.sin((lat + w) * 17) * 1.5 + Math.sin((lat + w) * 39 + 1) * 0.9 + Math.sin((lat + w) * 7 + 2) * 1.3
    const lit = dx * L[0] + dy * L[1] + z * L[2]
    // Глаз бури.
    const ex = (lon + 0.28) / 0.17, ey = (lat - 0.2) / 0.075, eye = ex * ex + ey * ey
    let t = 1.2 + smooth(-0.18, 0.95, lit) * 12.4 + (band + (eye < 1 ? 2.2 : eye < 1.8 ? -1.8 : 0)) * smooth(-0.1, 0.5, lit)
    if (z < 0.24 && lit > 0.05) t += 2
    if (z < 0.2 && lit < 0) t += 1.4 // отсвет по тёмному краю
    // Тень кольца.
    const pu = lon, pv = -dx * st + dy * ct
    // Плоскость кольца: v·CB = z·SB.
    const n = Lv * CB - Lz * SB, s = -(pv * CB - z * SB) / n
    if (s > 0) {
      const q = Math.hypot(pu + Lu * s, (pv + Lv * s) * SB + (z + Lz * s) * CB)
      if (ringTone(q) > 5) t -= 4.2
    }
    return ink(T.pl, crisp(clamp(t, 0.4, 15)))
  })
  ell(world, 235, 98, 2.5, 2, ink(T.pl, 4)) // тень спутника
  for (let y = 0; y < H; y++) for (let x = 120; x < W; x++) {
    const v = ringAt(x, y, true)
    if (v) put(world, x, y, v)
  }

  /* ---- Луна: дальняя гряда и площадка ---- */
  const ground = (x) => x > 172 ? 148 + (noise(x * 0.2, 2) - 0.5) * 0.9 : 148 + smooth(176, 96, x) * 13 + smooth(100, 0, x) * 6 + (noise(x * 0.07, 2) - 0.5) * 3
  const hills = layer(W, H)
  for (const [x, h, w, sd] of [[98, 12, 1.5, 17], [76, 8, 2, 23], [52, 6, 2.4, 29], [128, 15, 1.15, 3], [150, 22, 0.9, 8], [112, 9, 1.4, 5], [176, 15, 1, 12], [164, 12, 1.1, 21], [240, 12, 1.3, 9], [262, 17, 1, 31], [216, 10, 1.3, 14]])
    stamp(hills, mount(h, Math.round(h * w), sd, -99, T.far, T.far), Math.round(x - h * w), Math.round(ground(x)) - h + 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // к цифрам тише, у подножия дымка
    const v = at(hills, x, y)
    if (v) put(hills, x, y, ink(T.far, clamp((v & 255) / 16 * lerp(0.1, 1.15, smooth(95, 212, x)) + smooth(138, 150, y) * 1.6 * smooth(90, 180, x), 0, 15)))
  }
  stamp(world, hills, 0, 0)
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(ground(x)), sl = ground(x + 3) - ground(x - 3), dark = smooth(185, 105, x)
    for (let y = y0; y < H; y++) {
      const d = y - y0, n = noise(x * 0.09, y * 0.34) * 0.6 + noise(x * 0.3, y * 0.7) * 0.4
      put(world, x, y, ink(T.rock, clamp((d < 1 ? 10.5 : 7.4 - d * 0.18) + (n - 0.5) * 4.2 - sl * 0.3 - dark * (d < 1 ? 6.5 : 5.2), 0.2, 15)))
    }
  }
  for (const [x, h] of [[177, 1], [224, 1], [243, 2], [244, 1], [265, 2], [266, 3], [267, 2], [155, 2], [156, 1], [141, 1]]) rect(world, x, Math.round(ground(x)) - h, 1, h, ink(T.rock, 9 - smooth(185, 105, x) * 5))
  const crater = (x, y, rows) => stamp(world, sprite(rows, { a: ink(T.rock, 5.5), i: ink(T.rock, 1), j: ink(T.rock, 3.4), b: ink(T.rock, 10) }), x, y)
  const BIG = ['...aaaaaaa...', '.aaiiiiiiibb.', 'aiiiijjjjjjjb', '.bbjjjjjjjbb.', '...bbbbbbb...'], SMALL = ['..aaaa..', '.iiijjb.', '..bbbb..']
  crater(178, 159, BIG); crater(154, 161, SMALL); crater(228, 165, SMALL); crater(262, 162, SMALL)

  /* ---- Станция ---- */
  const S = layer(W, H)
  const hull = (x, y, t) => put(S, x, y, ink(T.hull, t))
  const GYR = 148 // уровень площадки
  const lamps = []
  const body = (x0, y0, w, h, lo = 0) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w
      let t = 11.2 - Math.abs(u - 0.24) * 10.5 + (u > 0.9 ? 1.6 : 0) + lo
      if (y === 0) t += 2.4
      if (y === h - 1) t -= 3
      if ((x + 3) % 9 === 0) t -= 1.5
      if (y === 3 || y === h - 4) t -= 1.1
      hull(x0 + x, y0 + y, t)
    }
  }
  // Тарелка связи за оранжереей.
  line(S, 243, 138, 243, 147, ink(T.hull, 7)); line(S, 244, 140, 244, 147, ink(T.hull, 3))
  stamp(S, sprite(['......d.', '.....dab', '...d.abc', 'e..dabc.', '.e.abcc.', '..eabc..', '.dabc...', '.abc....', '.bc.....'], { a: ink(T.hull, 13), b: ink(T.hull, 9), c: ink(T.hull, 4), d: ink(T.hull, 15), e: ink(T.hull, 8) }), 239, 130)

  // Башня.
  const TX = 226
  body(TX, 104, 11, 44, -1.4)
  rect(S, TX - 1, 146, 13, 2, ink(T.hull, 4))
  for (const y of [113, 122, 131, 140]) rect(S, TX, y, 11, 1, ink(T.hull, 3.4))
  // Смотровая головка.
  stamp(S, sprite([
    '.......r.......', '.......m.......', '.......m.......', '.......m.......', '.....m.m.......', '.....mmm..m....', '......Mm..m....',
    '.....MaabbM....', '...MaaabbbccM..', '..aaaabbbbcccc.', '.aWWwWWwWWwWWd.', '.awwkwwwwkwwvd.', '.aaabbbbccccdd.', '..ebbbccccddd..', '....cbbccdd....'],
  { r: ink(T.red, 12), m: ink(T.hull, 7), M: ink(T.hull, 15), a: ink(T.hull, 13), b: ink(T.hull, 9.5), c: ink(T.hull, 6), d: ink(T.hull, 3), e: ink(T.hull, 7), W: ink(T.warm, 12), w: ink(T.warm, 9), v: ink(T.warm, 6), k: ink(T.hull, 2) }), TX - 2, 90)
  const RED = [TX + 5, 90]

  // Главный корпус.
  const DX = 199, DY = 133, DR = 21
  body(DX - 22, 134, 45, 14)
  rect(S, DX - 23, 133, 47, 2, ink(T.hull, 13)); rect(S, DX - 23, 135, 47, 1, ink(T.hull, 4)); rect(S, DX + 9, 133, 15, 2, ink(T.hull, 8))
  rect(S, DX - 23, 146, 47, 2, ink(T.hull, 3))
  // Переход к башне.
  body(DX + 23, 139, 6, 7, -2)
  rect(S, DX + 24, 141, 2, 2, ink(T.warm, 11))

  // Купол: стекло, внутри тёплый зал.
  ell(S, DX + 0.5, DY, DR, DR, (x, y, dx, dy) => {
    if (y >= DY) return 0
    const e = Math.hypot(dx, dy)
    if (e > 0.95) return ink(T.hull, dx < 0.1 ? 14 : 8)
    const warm = 1 - Math.hypot((x - DX + 2) / 24, (y - DY - 1) / 20)
    return ink(T.warm, Math.round(clamp(2.4 + warm * 9.6, 1, 12)))
  })
  // Ригель и рёбра купола.
  for (const q of [-0.5, 0.2, 0.8]) for (let y = DY - DR + 1; y < DY; y++) {
    if (q === 0.2 && y > DY - 15) continue
    const x = Math.round(DX + 0.5 + q * Math.sqrt(Math.max(0, DR * DR - (y - DY) ** 2)) - 0.5)
    put(S, x, y, ink(T.hull, q < 0 ? 9 : 6))
  }
  for (let x = DX - 12; x <= DX + 16; x++) put(S, x, DY - 15, ink(T.hull, x < DX ? 8 : 5))
  // Раскрытая щель: в ней видно небо.
  for (let y = 108; y < 131; y++) for (let x = 176; x < 200; x++) {
    const d = Math.hypot(x - DX, y - DY + 0.5), q = Math.abs((x - DX) * 0.72 - (y - DY) * 0.69 - 1)
    if (d > DR - 3.2 && q < 4.6) S.d[y * W + x] = 0
    else if (d > DR - 3.2 && d < DR - 0.4 && q < 5.8) put(S, x, y, ink(T.hull, 14))
  }
  // Телескоп на вилке смотрит на галактику.
  const tube = (x0, y0, x1, y1, r0, r1) => {
    const n = 70, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l
    for (let i = 0; i <= n; i++) for (let q = -1; q <= 1; q += 0.1) {
      const f = i / n, r = f > 0.6 ? r1 : r0
      let t = ny * q < -0.3 ? 14 : ny * q < 0.35 ? 9 : 4
      if (Math.abs(f - 0.6) < 0.03 || Math.abs(f - 0.3) < 0.025) t = 3
      put(S, Math.round(x0 + dx * f + nx * q * r), Math.round(y0 + dy * f + ny * q * r), f > 0.96 ? ink(T.glass, 9 - q * 4) : ink(T.hull, t))
    }
  }
  tube(199, 129, 180, 111, 1.2, 2.5)
  for (const [x, y, w, h] of [[193, 126, 2, 7], [191, 131, 6, 2]]) rect(S, x, y, w, h, ink(T.hull, 2))
  put(S, 193, 126, ink(T.hull, 9))
  // Экран с картой неба, перед ним кот; рядом астроном в скафандре — оба смотрят на галактику.
  rect(S, 208, 121, 9, 9, ink(T.hull, 3)); rect(S, 209, 122, 7, 8, ink(T.glass, 5))
  for (const [x, y, t] of [[209, 122, 9], [210, 123, 7], [211, 122, 12], [214, 123, 11], [215, 125, 9], [212, 124, 8], [213, 122, 7]]) put(S, x, y, ink(T.glass, t))
  const Z = { k: ink(M.dark, 1), w: ink(T.suit, 15), W: ink(T.suit, 11), s: ink(T.suit, 6), S: ink(T.suit, 2), v: ink(T.glass, 3), V: ink(T.glass, 12), r: ink(T.red, 7) }
  stamp(S, sprite(['.wwW..', 'wVvWs.', 'wvvWs.', '.wWs..', '.wWWsS', 'wwWWsS', 'w.rWsS', 'w.WWsS', '..WWs.', '..W.s.', '..W.s.', '.wW.sS'], Z), 201, 121)
  stamp(S, sprite(['O..O..', 'OOOo..', 'OkOo..', 'WOOo..', '.WOoo.', '.WOoo.', '.WOOoo'], { O: ink(M.cat, 11), o: ink(M.cat, 7), k: ink(M.dark, 1), W: ink(M.white, 13) }), 210, 124)
  rect(S, 209, 131, 9, 2, ink(T.hull, 3)); rect(S, 209, 131, 9, 1, ink(T.hull, 8))
  put(S, 216, 129, ink(M.cat, 9)); put(S, 217, 128, ink(M.cat, 9)); put(S, 217, 127, ink(M.white, 12))
  // Блик на стекле.
  for (const [x, y] of [[181, 126], [180, 128], [180, 129], [214, 118], [215, 119], [216, 120]]) put(S, x, y, ink(T.glass, x < 200 ? 12 : 8))

  // Окна корпуса: у каждого своя жизнь.
  const win = (x, y, rows) => {
    rect(S, x - 1, y - 1, rows[0].length + 2, rows.length + 2, ink(T.hull, 3.5)); rect(S, x - 1, y - 1, rows[0].length + 2, 1, ink(T.hull, 13))
    stamp(S, sprite(rows, { a: ink(T.warm, 14), b: ink(T.warm, 11), c: ink(T.warm, 8), d: ink(T.warm, 5), e: ink(T.warm, 2), k: ink(M.dark, 2), g: ink(T.leaf, 8), G: ink(T.leaf, 12), o: ink(M.cat, 7), t: ink(T.glass, 11), u: ink(T.glass, 7), v: ink(T.glass, 4), r: ink(T.red, 6) }), x, y)
  }
  win(180, 139, ['bbab', 'bGbb', 'gGgc', 'crrc'])
  win(188, 139, ['abbb', 'bbkb', 'bkkk', 'ckkk'])
  win(207, 139, ['ttuv', 'tuuv', 'ukvv', 'kkkv'])
  win(215, 139, ['bbbc', 'babc', 'okoc', 'oooc'])
  // Шлюз: свет ложится на грунт.
  rect(S, 196, 137, 8, 11, ink(T.hull, 13)); rect(S, 197, 138, 6, 10, ink(T.warm, 11)); rect(S, 197, 138, 6, 2, ink(T.warm, 14)); rect(S, 202, 138, 1, 10, ink(T.warm, 6)); rect(S, 197, 146, 6, 2, ink(T.warm, 8))
  rect(S, 198, 136, 4, 1, ink(T.warm, 15))
  lamps.push([200, 148, 17, 0.85], [200, 143, 9, 0.35])

  // Этажи башни.
  win(229, 107, ['bab', 'bbb', 'ccd'])
  win(229, 116, ['tuv', 'kuv', 'kkv'])
  win(229, 125, ['bbb', 'Gbc', 'gGc'])
  win(229, 134, ['dcd', 'eee', 'dde'])
  rect(S, 234, 109, 1, 2, ink(T.warm, 10)); rect(S, 234, 127, 1, 2, ink(T.warm, 8)); rect(S, 234, 136, 1, 2, ink(T.warm, 10))

  // Оранжерея.
  ell(S, 252, 148, 11, 11, (x, y, dx, dy) => {
    if (y >= 148) return 0
    if (y >= 146) return ink(T.hull, x < 250 ? 8 : 4)
    const e = Math.hypot(dx, dy)
    if (e > 0.9) return ink(T.hull, dx < 0 ? 12 : 7)
    return ink(T.glass, clamp(5.5 - dy * 2 - Math.abs(dx) * 4, 1, 9))
  })
  const gr = seeded(7)
  for (let x = 244; x < 261; x++) {
    const h = 1 + (noise(x * 0.55, 3) * 6.5 * (1 - Math.abs(x - 252) / 12)) | 0
    for (let j = 0; j <= h; j++) put(S, x, 145 - j, ink(T.leaf, 4 + j * 1.5 + gr() * 3))
  }
  for (const [x, y] of [[247, 143], [251, 140], [256, 142], [254, 144]]) put(S, x, y, ink(T.red, 11))
  line(S, 252, 137, 252, 145, ink(T.hull, 8)); rect(S, 249, 139, 7, 1, ink(T.warm, 13))
  lamps.push([252, 141, 9, 0.45])
  rect(S, 238, 143, 4, 5, ink(T.hull, 5)); rect(S, 238, 142, 4, 1, ink(T.hull, 11))

  /* ---- Перед станцией ---- */
  const fore = layer(W, H)
  // Луноход и его колея.
  const rover = sprite(['..m.......', '..m.ggGg..', '..dggGggd.', 'ydddddddd.', 'ybbbbbbbcb', '.kkk..kkk.', 'kwsk.kwsk.', '.kkk..kkk.'], { m: ink(T.hull, 10), g: ink(T.glass, 7), G: ink(T.glass, 12), d: ink(T.hull, 14), b: ink(T.hull, 9), c: ink(T.hull, 5), y: ink(T.warm, 13), k: ink(M.dark, 1), w: ink(T.hull, 13), s: ink(T.hull, 8) })
  for (let i = 0; i < 40; i++) if (i % 3) { shade(world, 219 + i * 0.9, 161 + Math.sin(i * 0.07) * 1.5, -4); shade(world, 220 + i * 0.9, 163 + Math.sin(i * 0.07) * 1.5, -4) }
  stamp(fore, rover, 209, 155)
  lamps.push([205, 160, 10, 0.6])
  // Площадка и челнок на ней.
  ell(fore, 246, 158, 14, 3.4, (x, y, dx, dy) => { const e = dx * dx + dy * dy; return ink(T.hull, e > 0.74 ? (dy < 0 ? 7 : 10.5) : e > 0.36 && e < 0.5 ? 8 : 4.6) })
  stamp(fore, sprite([
    '..aa...............', '..abb..............', '..aabb.............', '..aaabb...VGg......', '.caaaaabbVGgga.....', 'ccaaaaaaaaaaaaaab..', 'ecbbbbbbbbbbbbbbbbb', 'ecdbbrrbbbbbbbbbcc.', '..ddddddddccccc....', '...m...m....m......', '..mm...mm...mm.....'],
  { a: ink(T.hull, 14), b: ink(T.hull, 10), c: ink(T.hull, 6), d: ink(T.hull, 4), e: ink(T.red, 5), r: ink(T.red, 8), V: ink(T.glass, 13), G: ink(T.glass, 9), g: ink(T.glass, 5), m: ink(T.hull, 8) }), 236, 147)
  for (const x of [233, 240, 252, 259]) { put(fore, x, x < 240 || x > 255 ? 159 : 161, ink(T.warm, 14)); lamps.push([x, x < 240 || x > 255 ? 159 : 161, 5, 0.55]) }
  // Следы к флажку и флажок.
  for (let i = 0; i < 11; i++) shade(world, 195 - i * 2, 151 + i * 0.55 + (i & 1), -4)
  line(fore, 173, 149, 173, 157, ink(T.hull, 11))
  stamp(fore, sprite(['yyyyy', 'yYYy.', 'yyyyy'], { y: ink(M.glow, 7), Y: ink(M.glow, 11) }), 174, 149)
  // Огоньки дорожки.
  const PADS = [[184, 153], [191, 156], [212, 152], [222, 153]]
  for (const [x, y] of PADS) { put(fore, x, y, ink(T.warm, 14)); put(fore, x, y + 1, ink(M.dark, 5)); lamps.push([x, y + 1, 5, 0.6]) }
  // Ближние камни — тёмная рамка кадра.
  const rocks = [[266, 169, 12, 7], [140, 171, 18, 6]]
  for (const [cx, cy, rx, ry] of rocks) ell(fore, cx, cy, rx, ry, (x, y, dx, dy) => {
    const q = dx * 0.5 + dy + (noise(x * 0.45, y * 0.5) - 0.5) * 0.9
    return ink(T.rock, q < -0.85 ? 6.5 : q < -0.4 ? 3.4 : 1)
  })

  // Второе состояние света — слой a.
  const back2 = layer(W, H), S2 = layer(W, H)
  back2.d.set(back.d); S2.d.set(S.d)
  for (let y = 44; y < 108; y++) for (let x = 150; x < 250; x++) {
    const g = gal(x, y), v = at(back2, x, y)
    if (v >> 8 === M.sky && g.d > 0.16) put(back2, x, y, ink(M.sky, clamp((v & 255) / 16 + 1.2 + g.arm * 0.9, 0, 15.4)))
  }
  for (const [x, y, big] of [[184, 57, 1], [233, 58, 0], [167, 63, 0], [161, 97, 1], [245, 70, 0], [215, 54, 0], [172, 115, 0], [146, 70, 0], [205, 92, 0], [251, 53, 1], [120, 58, 0], [98, 64, 0]]) {
    put(back2, x, y, ink(M.star, 15))
    if (big) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(back2, x + i, y + j, ink(M.star, 7))
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { // экраны мигают, в тёмном окне зажгли свет
    put(S2, 208 + i, 139 + j, ink(j > 2 || (j > 1 && i === 1) ? M.dark : T.glass, j > 2 ? 2 : 13 - i * 2))
    if (i < 3 && j < 3) { put(S2, 229 + i, 116 + j, ink(T.warm, 12 - i * 2 - j)); put(S2, 229 + i, 134 + j, ink(T.warm, 13 - i - j)) }
  }
  for (const [x, y] of [[210, 124], [212, 122], [214, 125], [215, 122]]) if (at(S2, x, y) >> 8 === T.glass) put(S2, x, y, ink(T.glass, 15))
  stamp(S2, sprite(['rRr', 'RWR', 'rRr'], { r: ink(T.red, 6), R: ink(T.red, 10), W: ink(T.red, 15) }), RED[0] - 1, RED[1] - 1)

  const paint = (g, on = 0) => {
    g.paints(mats, lights)
    g.base(on ? back2 : back)
    g.draw(world)
    g.lamp('a', 198, 124, 34, on ? 0.38 : 0.3)
    g.draw(on ? S2 : S)
    g.draw(fore)
    for (const [x, y, r, p] of lamps) g.lamp('a', x, y, on ? r + 2 : r, p * (on ? 1.15 : 1), 0.7)
    if (on) g.lamp('b', RED[0], RED[1], 9, 0.7)
  }
  // Челнок: летит вправо и чуть вверх, за ним гаснущий след.
  const ship = (g) => {
    g.paints(mats, lights)
    const X = 166, Y = 101
    for (let i = 0; i < 26; i++) {
      const x = X - i, y = Y + 3 + Math.floor(i / 4)
      if (i > 10 && hash(i, 3) < i / 30) continue
      g.dot(x, y, ink(T.jet, 15 - i * 0.55))
      if (i < 9) g.dot(x, y + 1, ink(T.jet, 9 - i * 0.7))
    }
    const l = layer(W, H)
    stamp(l, sprite(['.aa........', '..aab..VG..', 'caaaaaVGgab.', 'cbbbaaaaaaab', '.ddbbbbbbc..', '..cdd.......'], { a: ink(T.hull, 15), b: ink(T.hull, 11), c: ink(T.hull, 7), d: ink(T.hull, 5), V: ink(T.glass, 14), G: ink(T.glass, 10), g: ink(T.glass, 6) }), X, Y)
    g.draw(l)
  }
  return { base: (g) => paint(g), a: { kind: 'diff', draw: (g) => paint(g, 1) }, b: { kind: 'free', draw: ship } }
}
