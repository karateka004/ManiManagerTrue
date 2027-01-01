/* «Магазин»: вечерняя лавка. Полосатый навес, тёплый фонарь, за прилавком рыжий продавец; на прилавке монеты, катушка и кольцо-рамка.
   a — лампочки перемигиваются, кот щурится, по золоту идёт блик; b — кот машет лапой, мышь тянет монету выше (ступенчатый «тик»). */
export function scene({ W, H, M, layer, ink, put, at, shade, rect, grad, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, rim, common, Q, THING_RAMPS }) {
  const T = { far: 12, near: 13, wall: 14, awn: 15, cream: 16, gold: 17, iron: 18, stone: 19, warm: 20, bulb: 21, apron: 22, ring: 23, gem: 24, cold: 25, mouse: 26 }
  const mats = [
    ...common({
      sky: ['#070a18', '#0a0e20', '#0e132b', '#141a38', '#1c2246', '#282a52', '#38325b', '#4c3c62'],
      snow: ['#1a2040', '#3a4a7c', '#7f96c8', '#d0def4'],
      wood: ['#120a12', '#22131a', '#3a2020', '#5a3326', '#82502f', '#ad743f', '#d8a25a', '#f4cf8c'],
      cat: ['#3a1620', '#6e2a22', '#a84624', '#d96a26', '#f2933a', '#ffbd62', '#ffe2a0'],
    }),
    { ramp: ['#0b0f22', '#10152d', '#171d3a', '#212847', '#2f3557', '#434668', '#5d5b7a'], take: 0.6 },
    { ramp: ['#0c0c1c', '#131227', '#1d1932', '#2a213d', '#3b2c48', '#523b54', '#6e4f60'], take: 0.8 },
    { ramp: ['#160c14', '#26141b', '#3a1f21', '#532e27', '#70422e', '#925c38', '#b87e48'], take: 0.72 },
    { ramp: ['#2e0f1c', '#5a1b24', '#8e2c2a', '#bf4630', '#e46e40', '#ffa068'] },
    { ramp: ['#3a2a3a', '#6a4e4c', '#a07c62', '#d0ab80', '#f2d8a8', '#fff3d4'] },
    { ramp: ['#4a200e', '#8a4412', '#c8741c', '#f0a52e', '#ffcc58', '#ffe898', '#fffbe0'] },
    { ramp: ['#08080f', '#11111d', '#1f1f30', '#353449', '#565368', '#857d8c'] },
    { ramp: ['#0a0a18', '#101022', '#19172d', '#252039', '#372c44', '#523e4c', '#775a54'] },
    { ramp: ['#7a3414', '#b85a1a', '#ee8f2a', '#ffb94a', '#ffdc80', '#fff4c8'], glow: true },
    { ramp: ['#8a4a1c', '#e0862a', '#ffc050', '#ffe594', '#fffdf0'], glow: true },
    { ramp: ['#0c2a34', '#124450', '#1c6a6c', '#36988a', '#74cba8', '#c4f0cc'] },
    { ramp: ['#1f1440', '#38246a', '#583c94', '#7e5fb8', '#ab90d8', '#e0d0f4'] },
    { ramp: ['#1a5a78', '#36a4c0', '#8ae6ea', '#f0ffff'], glow: true },
    { ramp: ['#131b3c', '#23346a', '#4264a4', '#7ba2d6'], glow: true },
    { ramp: ['#252034', '#443c54', '#6f6579', '#a2969f', '#d8cac8'] },
  ]
  for (const [m, ramp] of THING_RAMPS) mats[m] = { ramp }
  for (let i = 1; i < 46; i++) mats[i] ??= { ramp: ['#000000'] }
  const GY = 73, X0 = 174, X1 = 262, AY = 21, CY = 59 // земля, стойки, навес, верх прилавка

  /* ---------- Улица ---------- */
  const back = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = noise(x * 0.03 + 7, y * 0.11) * 0.7 + noise(x * 0.09, y * 0.3 + 4) * 0.3
    put(back, x, y, ink(M.sky, 1 + (y / 60) * lerp(3, 8, smooth(60, 230, x)) + (n - 0.5) * 3.4))
  }
  const r = seeded(12)
  for (let i = 0; i < 44; i++) { const x = r() * W, y = r() * 26; if (x > 138 && x < 208) continue; put(back, x, y, ink(M.star, r() * 6)) }
  const roofs = (seed, y0, y1, mat, tone, win, wmin) => {
    const q = seeded(seed)
    for (let x = -5; x < W;) {
      const w = wmin + Math.floor(q() * 11), h = Math.round(lerp(y0, y1, smooth(30, 240, x)) + (q() - 0.5) * 10), kind = q(), t = tone + smooth(90, 240, x) * 2.4
      for (let i = 0; i < w; i++) {
        const u = Math.abs(i - (w - 1) / 2) / (w / 2)
        const top = Math.round(h - (kind < 0.6 ? (1 - u) * w * 0.5 : 1))
        for (let y = top; y < H; y++) put(back, x + i, y, ink(mat, t - (i > w * 0.6 ? 1.7 : 0) + (noise((x + i) * 0.4, y * 0.5) - 0.5) * 1.4))
        put(back, x + i, top, ink(mat, t + (i < w * 0.5 ? 3.4 : 1.4)))
        if (kind < 0.6 && u > 0.1) put(back, x + i, h, ink(mat, t - 2))
      }
      if (q() < 0.6) { const cx = x + 2 + Math.floor(q() * 3); rect(back, cx, h - 6, 2, 7, ink(mat, t - 0.6)); rect(back, cx - 1, h - 7, 4, 1, ink(mat, t + 2.4)) }
      for (let wy = h + 3; wy < GY - 8; wy += 7) for (let wx = x + 2; wx < x + w - 3; wx += 4) {
        const on = q() < win * (wx > 138 && (wx < 208 && wy < 27 || wx < 176) ? 0 : 1)
        rect(back, wx, wy, 2, 3, on ? ink(T.warm, x < 140 ? 0.6 + q() * 2 : 2 + q() * 5) : ink(mat, t - 2.2))
        if (on) put(back, wx, wy + 2, ink(T.warm, 0.5))
      }
      x += w
    }
  }
  roofs(4, 40, 14, T.far, 4, 0.13, 10)
  roofs(23, 54, 30, T.near, 2.4, 0.1, 13)
  for (const [x, y, t] of [[225, 14, 7], [240, 12, 9], [244, 12, 5], [261, 15, 7], [212, 17, 5], [265, 31, 8], [265, 47, 5]]) { rect(back, x, y, 2, 3, ink(T.warm, t)); rect(back, x, y + 2, 2, 1, ink(T.warm, t - 4)) }
  // Дымок над крышами справа.
  for (let j = 0; j < 15; j++) { const cx = 234 + Math.sin(j * 0.5) * 1.6 + j * j * 0.05, w = 1 + j * 0.2; for (let x = Math.floor(cx - w); x <= cx + w; x++) if (hash(x, j) > j / 22) put(back, x, 11 - j, ink(T.far, 11 - j * 0.3)) }
  // Дымка у земли.
  for (let y = 50; y < GY; y++) for (let x = 0; x < W; x++) { const v = at(back, x, y); if (v >> 8 !== T.warm) shade(back, x, y, smooth(50, GY, y) * (1.6 + smooth(70, 200, x) * 3.4) * (0.6 + noise(x * 0.05, y * 0.2) * 0.8)) }

  /* ---------- Мостовая ---------- */
  for (let y = GY; y < H; y++) for (let x = 0; x < W; x++) {
    const row = y - GY, cw = 5 + (row >> 1), cx = Math.floor((x + (row >> 1) * 3) / cw)
    const seam = (x + (row >> 1) * 3) % cw === 0 || row % 2 === 1 && hash(cx, row) < 0.4
    put(back, x, y, ink(T.stone, lerp(3.4, 6, smooth(90, 210, x)) + hash(cx, row >> 1) * 2.4 - (seam ? 2.4 : 0) - (row === 0 ? 1.4 : 0)))
  }

  /* ---------- Лавка ---------- */
  const shop = layer(W, H)
  // Нутро: доски, к углам темнее.
  for (let y = AY + 8; y < CY; y++) for (let x = X0; x < X1; x++) {
    const u = (x - 214) / 46
    put(shop, x, y, ink(T.wall, 7.4 - u * u * 4.6 - ((x - X0) % 7 === 0 ? 1.8 : 0) + (noise(x * 0.25, y * 0.9) - 0.5) * 1.8 - (y < AY + 15 ? 2.4 : 0)))
  }
  // Полка: маленькие обложки и банки.
  const shelf = (x, w, y) => { rect(shop, x, y, w, 1, ink(M.wood, 11)); rect(shop, x, y + 1, w, 1, ink(M.wood, 3)) }
  const mini = (x, y, m, sky, k) => {
    rect(shop, x, y, 9, 6, ink(M.wood, 12)); rect(shop, x + 1, y + 1, 7, 4, ink(m, 4)); rect(shop, x + 1, y + 3, 7, 2, ink(m, 7)); put(shop, x + 5, y + 1, ink(T.bulb, 12)); put(shop, x + 2 + k, y + 2, ink(m, 10)); put(shop, x + 3 + k, y + 2, ink(m, 10)); rect(shop, x + 8, y, 1, 6, ink(M.wood, 7))
  }
  shelf(226, 13, 44)
  mini(228, 38, Q.blu, 0, 0)

  // Прилавок.
  for (let y = CY + 3; y < GY; y++) for (let x = X0 - 1; x < X1 + 1; x++) {
    const p = (x - X0 + 1) % 8
    put(shop, x, y, ink(M.wood, (p === 7 ? 2.4 : p === 0 ? 8.4 : 6.8) + (noise(x * 0.3 + Math.floor((x - X0 + 1) / 8) * 9, y * 0.35) - 0.5) * 3 - (y - CY - 3) * 0.16 - (y === CY + 3 ? 3.4 : 0)))
  }
  rect(shop, X0 - 1, GY - 2, X1 - X0 + 2, 1, ink(M.wood, 9)); rect(shop, X0 - 1, GY - 1, X1 - X0 + 2, 1, ink(M.wood, 3))
  rect(shop, X0 - 4, CY, X1 - X0 + 8, 1, ink(M.wood, 14)); rect(shop, X0 - 4, CY + 1, X1 - X0 + 8, 1, ink(M.wood, 11)); rect(shop, X0 - 4, CY + 2, X1 - X0 + 8, 1, ink(M.wood, 6))
  for (let x = X0 - 4; x < X1 + 4; x++) if (hash(x, 6) < 0.16) put(shop, x, CY + 1, ink(M.wood, 8.6))
  // Коврик на прилавке: ромбы.
  for (let y = CY + 3; y < GY - 3; y++) for (let x = 202; x < 227; x++) {
    const a = Math.abs(((x - 202) % 8) - 4) + Math.abs(((y - CY - 3) % 8) - 4)
    const edge = x < 204 || x > 224 || y > GY - 6
    put(shop, x, y, edge ? ink(T.gold, y === GY - 4 && x & 1 ? 2 : 6.4) : ink(T.apron, a < 2 ? 11 : a < 4 ? 7 : 4))
  }
  // Стойки.
  for (const x of [X0 - 1, X1 - 1]) { rect(shop, x, AY + 8, 3, GY - AY - 8, ink(M.wood, 6)); rect(shop, x, AY + 8, 1, GY - AY - 8, ink(M.wood, 10)); rect(shop, x + 2, AY + 8, 1, GY - AY - 8, ink(M.wood, 3)) }

  /* Навес: полосы расходятся книзу, по краю фестоны. */
  const awn = layer(W, H)
  const N = 13
  for (let j = 0; j < 14; j++) {
    const ex = j < 10 ? j * 0.9 : 9, xl = X0 + 5 - ex, xr = X1 - 5 + ex
    for (let x = Math.ceil(xl); x <= xr; x++) {
      const k = ((x - xl) / (xr - xl + 0.01)) * N, st = Math.floor(k) % 2, f = Math.abs(k % 1 - 0.5)
      if (j > 10 && f > [0.46, 0.38, 0.22][j - 11]) continue
      const fold = k % 1 < 0.18 ? -1.4 : k % 1 > 0.4 && k % 1 < 0.7 ? 1 : 0
      put(awn, x, AY + j, ink(st ? T.cream : T.awn, (j < 10 ? 11.6 - j * 0.42 : 7.4 - (j - 10) * 1.3) + fold - (x - 200) * 0.022 + (j === 0 ? 2 : 0) - (j === 10 ? 2.4 : 0)))
    }
  }
  /* ---------- Кот ---------- */
  const k = (m, t) => ink(m, t)
  const CK = { D: k(M.cat, 2), d: k(M.cat, 4.6), o: k(M.cat, 7.6), O: k(M.cat, 10), y: k(M.cat, 12.6), p: k(Q.red, 9), w: k(M.white, 14), W: k(M.white, 10), k: k(M.dark, 1), g: k(M.white, 15), n: k(Q.red, 7), e: k(T.apron, 12), s: k(T.apron, 9), S: k(T.apron, 6), t: k(T.apron, 12), b: k(T.gold, 11) }
  const sym = (rows) => rows.map((a) => a + [...a.slice(0, -1)].reverse().join(''))
  const face = (shut) => sprite(sym([
    '.D.........',
    '.DoD.......',
    '.DOoD......',
    '.DOpoDooOdO',
    '.DOppoOOOdO',
    '.DOpoOOOOdO',
    '.DOoOOyyOOO',
    'DoOOOyyyyOO',
    'DOOOyyyyyOy',
    ...(shut ? ['DOOOykkyyOy', 'DddOkyykOww', 'DOOOyyyywww'] : ['DOOOkkkyyOy', 'DddOkgkyOww', 'DOOOkkkywww']),
    'DddOyyyywnn',
    'DOOOOyywwwk',
    '.DoOOywkwwk',
    '..DoOOwwkkw',
    '...DDoowwWW',
  ]), CK)
  const body = sprite(sym([
    '....DsttSSs',
    '...DoSsstts',
    '..DoOOwSsst',
    '..DoOOwwwSs',
    '..DoOdwwwws',
    '..DoOOwwwww',
  ]), CK)
  const CX = 204, CTY = 36
  const catL = (shut) => { const l = layer(W, H); stamp(l, body, CX, CTY + 17); stamp(l, face(shut), CX, CTY); for (let y = CTY; y < CY; y++) for (let x = CX + 13; x < CX + 21; x++) if (at(l, x, y)) shade(l, x, y, -1.3); return l }
  const catOpen = catL(false), catShut = catL(true)
  const pawDown = sprite(['.DooD.', 'DoOOoD', 'DwwwwD', 'wwkwkw', '.WWWW.'], CK)
  const pawUp = sprite(['.DwwwD.', 'DwwwwwD', 'DwwpwwD', 'DwpppwD', '.DwwwD.', '.DOOod.', '.DoOOD.', '..DOod.', '..DoOD.', '...Dod.'], CK)

  /* ---------- Товар ---------- */
  const goods = layer(W, H)
  const stack = (x, n, sd) => {
    for (let i = 0; i < n; i++) {
      const y = CY - 2 - i * 2, o = i === 0 ? 0 : Math.round((hash(i, sd) - 0.5) * 1.8)
      for (let j = 0; j < 8; j++) { put(goods, x + o + j, y, ink(T.gold, 13 - j * 0.9)); put(goods, x + o + j, y + 1, ink(T.gold, (j & 1 ? 4.4 : 7.4) - j * 0.3)) }
    }
    const y = CY - 2 - (n - 1) * 2, o = n === 1 ? 0 : Math.round((hash(n - 1, sd) - 0.5) * 1.8)
    rect(goods, x + o + 1, y - 1, 6, 1, ink(T.gold, 14)); rect(goods, x + o + 2, y, 4, 1, ink(T.gold, 9))
  }
  stack(178, 3, 3); stack(187, 6, 8); stack(195, 4, 5)
  // Катушка ниток.
  rect(goods, 227, CY - 10, 9, 2, ink(M.wood, 13)); rect(goods, 227, CY - 2, 9, 2, ink(M.wood, 12)); rect(goods, 234, CY - 10, 2, 2, ink(M.wood, 8)); rect(goods, 234, CY - 2, 2, 2, ink(M.wood, 7))
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) put(goods, 228 + i, CY - 8 + j, ink(Q.red, (j & 1 ? 11.4 : 7.4) - Math.abs(i - 2) * 0.9))
  rect(goods, 230, CY - 11, 3, 1, ink(M.dark, 3))
  for (const [x, y] of [[235, 3], [236, 2], [237, 2], [238, 1], [238, 0], [237, -1]]) put(goods, x, CY - y, ink(Q.red, 11))
  // Кольцо-рамка на подставке.
  const RX = 249, RY = 49
  for (let y = RY - 10; y <= RY + 10; y++) for (let x = RX - 10; x <= RX + 10; x++) {
    const d = Math.hypot(x - RX, y - RY)
    if (d > 9.3 || d < 5.7) continue
    const a = (x - RX) * -0.6 + (y - RY) * -0.8
    put(goods, x, y, ink(T.ring, 7.6 + (a / 9) * 4.4 + (d > 8.4 ? -2 : d < 6.5 ? -2.6 : 1.4)))
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, x = Math.round(RX + Math.cos(a) * 7.5), y = Math.round(RY + Math.sin(a) * 7.5); put(goods, x, y, ink(i % 2 ? T.gold : T.gem, 13)) }
  rect(goods, RX - 4, CY - 1, 9, 1, ink(M.wood, 12)); put(goods, RX - 4, CY - 2, ink(M.wood, 10)); put(goods, RX + 4, CY - 2, ink(M.wood, 8))

  /* ---------- Мелочи ---------- */
  const fore = layer(W, H)
  // Фонарь под навесом.
  const LX = 188, LY = 36
  const lantern = (g, alt) => {
    for (let y = AY + 11; y < LY; y++) g.dot(LX + 2, y, ink(T.iron, 8))
    for (let i = 0; i < 3; i++) g.dot(LX + 1 + i, LY, ink(T.iron, 11 - i * 2))
    for (let i = -1; i < 6; i++) { g.dot(LX + i, LY + 1, ink(T.iron, 10 - i)); g.dot(LX + i, LY + 8, ink(T.iron, 8 - i)) }
    for (let j = 2; j < 8; j++) for (let i = -1; i < 6; i++) g.dot(LX + i, LY + j, i === -1 || i === 5 ? ink(T.iron, 5) : ink(T.bulb, 15.9 - Math.abs(j - 5) * (alt ? 0.6 : 2) - Math.abs(i - 2) * (alt ? 0.8 : 2)))
    for (let i = 1; i < 4; i++) g.dot(LX + i, LY + 9, ink(T.iron, 7))
  }
  // Вывеска-монета слева на кронштейне.
  rect(fore, 161, 33, 13, 1, ink(T.iron, 9)); line(fore, 173, 38, 168, 33, ink(T.iron, 5)); put(fore, 163, 34, ink(T.iron, 7)); put(fore, 167, 34, ink(T.iron, 7))
  ell(fore, 165.5, 40.5, 5.6, 5.6, (x, y, dx, dy) => ink(T.gold, 9.4 - (dx + dy) * 2.6 - (Math.hypot(dx, dy) > 0.78 ? -2 : Math.hypot(dx, dy) > 0.58 ? 4 : 0)))
  put(fore, 165, 39, ink(T.gold, 15)); put(fore, 164, 40, ink(T.gold, 14)); put(fore, 165, 41, ink(T.gold, 13)); put(fore, 166, 40, ink(T.gold, 13)); put(fore, 165, 40, ink(T.gold, 15))
  // Ящик и мышь-покупатель с монетой.
  rect(fore, 157, GY - 6, 13, 8, ink(M.wood, 6)); rect(fore, 157, GY - 6, 13, 1, ink(M.wood, 11)); rect(fore, 157, GY - 3, 13, 1, ink(M.wood, 3)); rect(fore, 157, GY + 1, 13, 1, ink(M.wood, 2)); rect(fore, 157, GY - 6, 1, 8, ink(M.wood, 9)); rect(fore, 168, GY - 5, 2, 7, ink(M.wood, 4))
  const MK = { m: k(T.mouse, 8), M: k(T.mouse, 11), D: k(T.mouse, 4), p: k(Q.red, 9), k: k(M.dark, 1), r: k(Q.blu, 9), R: k(Q.blu, 12), q: k(Q.blu, 5), y: k(T.gold, 13), Y: k(T.gold, 15), g: k(T.gold, 8) }
  const mouse = (up) => sprite(up
    ? ['.......yYg', '.......Yyg', 'MM..MMyygg', 'MpMMpMmgg.', '.MMMMMm...', '.kMMkMm...', '.MMpMm.m..', '..rRRrm...', 'D.rRrq....', 'D.rrrq....', '.DDMMD....']
    : ['..........', '..........', 'MM..MM....', 'MpMMpM.yYg', '.MMMMMyYyg', '.kMMkMyygg', '.MMpMm.gg.', '..rRRrmm..', 'D.rRrq....', 'D.rrrq....', '.DDMMD....'], MK)
  const mouseA = mouse(false), mouseB = mouse(true)
  // Кот-гость спит на навесе? Нет: там воробьи.
  const bird = sprite(['.nN..', 'nNky.', 'nwNN.', '.ww..'], { n: k(Q.brn, 6), N: k(Q.brn, 10), k: k(M.dark, 1), y: k(T.gold, 11), w: k(T.cream, 11) })

  // Лампочки под навесом.
  const bulbs = []
  for (let i = 0; i < 10; i++) bulbs.push([X0 + 5 + i * 8.6 | 0, AY + 13 + (i % 2), i])

  function frame(g, alt, tick) {
    g.paints(mats, { a: '#ffa94e', b: '#7f96ff' })
    g.base(back)
    g.lamp('b', 236, 4, 40, 0.26)
    g.lamp('a', 216, GY + 2, 62, 0.62, 0.26); g.lamp('a', 168, GY, 26, 0.4, 0.4)
    g.lamp('a', 165, 44, 26, 0.24)
    g.draw(fore)
    g.lamp('a', 172, 44, 18, 0.4); g.lamp('a', 172, 66, 18, 0.34)
    g.draw(shop)
    g.lamp('a', LX + 2, LY + 4, 34, 0.6); g.lamp('a', LX + 2, LY + 5, 13, 0.5); g.lamp('a', 226, 40, 40, 0.34); g.lamp('a', 250, 38, 20, 0.24)
    g.lamp('a', 214, CY + 2, 50, 0.24, 0.3)
    g.draw(alt ? catShut : catOpen)
    g.lamp('a', LX + 6, LY + 6, 30, 0.34)
    g.draw(pawDown, CX + 1, CY - 4)
    if (!tick) g.draw(pawDown, CX + 14, CY - 4); else g.draw(pawUp, CX + 19, CY - 17)
    g.draw(goods)
    g.lamp('a', LX + 2, LY + 6, 20, 0.24)
    if (alt) for (const [x, y] of [[180, 53], [189, 47], [242, 46], [243, 45], [197, 51]]) g.dot(x, y, ink(T.bulb, 15))
    lantern(g, alt)
    g.draw(awn)
    g.lamp('a', LX + 2, LY - 2, 17, 0.4, 0.5); g.lamp('a', 226, AY + 15, 40, 0.26, 0.24); g.lamp('b', 248, AY - 2, 30, 0.3, 0.5)
    for (const [x, y, i] of bulbs) { const on = (i + alt) % 2 === 0; if (Math.abs(x - LX - 2) < 4) continue; g.dot(x, y - 1, ink(T.iron, 5)); g.dot(x, y, ink(T.bulb, on ? 15 : 5)); g.dot(x, y + 1, ink(T.bulb, on ? 11 : 2)) }
    g.draw(bird, 236, AY - 4); g.draw(bird, 244, AY - 4, true)
    g.draw(tick ? mouseB : mouseA, 159, GY - 17)
    g.lamp('a', 168, GY - 10, 12, 0.3)
  }
  return { base: (g) => frame(g, 0, 0), a: { kind: 'diff', draw: (g) => frame(g, 1, 0) }, b: { kind: 'diff', draw: (g) => frame(g, 0, 1) } }
}
