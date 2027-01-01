/* Гильош: ночной монетный двор. Станок дорезает золотую розетку на эмалевой пластине, кот-мастер смотрит в лупу.
   Пол — y = 146; пластина — центр (198, 95), радиус 42; слева — тихий сводчатый зал.
   Слой a — блик обошёл пластину; слой b — «тик» станка: шестерни на ползуба дальше, искры в других местах. */
export function scene({ W, H, M, layer, ink, put, at, rect, grad, line, poly, ell, sprite, stamp, rim, hash, noise, clamp, lerp, smooth, common, catTail }) {
  const GY = 146, CX = 198, CY = 95, R = 42
  const T = { wall: 12, gold: 13, iron: 14, brass: 15, enam: 16, pane: 17, floor: 18, paper: 19, shade: 20, spark: 21, red: 22, apron: 23 }
  const mats = [
    ...common({
      sky: ['#010605', '#02100d', '#051b16'],
      snow: ['#0d2a24', '#2c6a58', '#8fc8ae', '#eafff0'],
      glow: ['#7a3c12', '#c47420', '#f5ab3c', '#ffd474', '#fff0b4', '#fffdea'],
      wood: ['#0d0a07', '#1c130c', '#352213', '#57381c', '#80552b', '#b08044', '#d9b070'],
    }),
    { ramp: ['#010706', '#020d0b', '#041612', '#07211b', '#0b2f26', '#113f33', '#1a5343', '#286b57', '#3e8a70'] },
    { ramp: ['#1a0f05', '#3b2208', '#6b430f', '#a16c1a', '#d39a30', '#f4c452', '#ffe596', '#fffae0'], take: 0.55 },
    { ramp: ['#020807', '#06110f', '#0c1d1a', '#152d29', '#22423c', '#375e55', '#5b8678', '#94b9a6', '#d6ecdc'] },
    { ramp: ['#160c06', '#33200c', '#5b3a13', '#8a5c1f', '#b98733', '#dfb257', '#f8dc94', '#fff6d2'], take: 0.8 },
    { ramp: ['#010c0a', '#021512', '#04211b', '#063026', '#094234', '#0e5744', '#187257', '#2b9472', '#57b892'], take: 0.5 },
    { ramp: ['#04211c', '#07342b', '#0c4c3e', '#146a55', '#258f70', '#57bd94', '#a8ebc4'], glow: true },
    { ramp: ['#010605', '#020c0a', '#041511', '#08211b', '#0e3128', '#184539', '#2a5f4e', '#47806b'] },
    { ramp: ['#06140f', '#0e271f', '#1e4236', '#456a55', '#8a9f7c', '#d3d3a4', '#fbf4d0'] },
    { ramp: ['#03130f', '#07271f', '#0d4234', '#16654e', '#279072', '#66c69e', '#c6f4d6'], take: 0.6 },
    { ramp: ['#d3761c', '#ffb23e', '#ffdf86', '#fffdf0'], glow: true },
    { ramp: ['#240b0c', '#571a18', '#93332a', '#cf6246', '#f5a67c'] },
    { ramp: ['#0a1f1a', '#123a30', '#1d5a49', '#2f7f66', '#55a888'] },
  ]
  const LIGHT = { a: '#ffb656', b: '#2fe0a0' }
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  const bay = (x, y) => (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16

  /* ---------- Розетка: честные кривые, накопленные в точки ---------- */
  const TOOL = -0.84 // угол, где стоит резец
  const cut = new Float32Array(W * H)
  const ghost = new Float32Array(W * H)
  // Кривая — цепочка точек; ступеньки уголком выбрасываем, остаётся чистая линия в одну точку.
  const curve = (f, power, part) => {
    const path = []
    for (let i = 0; i < 14000; i++) {
      const th = (i / 14000) * Math.PI * 2, r = f(th)
      const x = Math.floor(CX + 0.5 + Math.cos(th) * r), y = Math.floor(CY + 0.5 + Math.sin(th) * r), l = path[path.length - 1]
      if (l && l[0] === x && l[1] === y) continue
      const q = path[path.length - 2]
      if (q && Math.abs(q[0] - x) === 1 && Math.abs(q[1] - y) === 1 && (l[0] === x || l[1] === y)) path.pop()
      path.push([x, y, th])
    }
    for (const [x, y, th] of path) {
      const a = (((th - TOOL) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      // Недорезанный сектор сразу за резцом: там только разметка.
      const buf = part && a < 0.95 ? ghost : cut
      buf[y * W + x] += power
    }
  }
  for (let k = 0; k < 3; k++) curve((t) => 30.4 + 6 * Math.cos(12 * t + (k * Math.PI * 2) / 3), 1, true)
  for (let k = 0; k < 2; k++) curve((t) => 16.8 + 5 * Math.cos(12 * t + k * Math.PI), 1)
  curve((t) => 8.2 + 2.2 * Math.cos(6 * t), 1)
  for (const r of [37.4, 23.4]) curve(() => r, 0.62)

  const gear = (l, cx, cy, r, n, ph, mat, t, hub = 0.34) => {
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx)
      const tooth = Math.cos(a * n + ph) > 0 ? 1.1 : -1
      if (d > r + tooth) continue
      const spoke = Math.abs(Math.sin(a * 2.5 + ph / n * 2.5)) < 2.1 / d
      if (r > 6 && d < r - 3 && d > r * hub && !spoke) continue
      let k = t + (-dx - dy) / r * 2.6
      if (d > r - 0.6) k += 1.6
      if (Math.abs(d - (r - 2.6)) < 0.6) k -= 2
      if (d < 1.2) k = 1
      else if (d < 2.3) k += 3
      put(l, x, y, ink(mat, k))
    }
  }

  /* ---------- Зал ---------- */
  const hall = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const glow = Math.exp(-(((x - 212) / 70) ** 2) - ((y - 80) / 58) ** 2)
    let t = 2.2 + glow * 6 + smooth(20, 170, x) * 1.2
    // Кладка: ряд 7, камень 14, швы чуть темнее.
    const row = Math.floor(y / 7)
    if (y % 7 === 0 || (x + (row & 1) * 7) % 14 === 0) t -= 1.1 * (0.3 + glow)
    t += (hash(Math.floor((x + (row & 1) * 7) / 14), row) - 0.5) * 1.3 * (0.35 + glow)
    hall.d[y * W + x] = ink(T.wall, t)
  }
  // Арочные окна: чем левее, тем дальше и тише.
  const window = (cx, top, bot, hw, t, near) => {
    for (let y = top - hw; y < bot; y++) for (let x = cx - hw - 3; x <= cx + hw + 3; x++) {
      const d = y < top ? Math.hypot(x - cx, y - top) : Math.abs(x - cx)
      if (d > hw + 3) continue
      if (d > hw) { put(hall, x, y, ink(T.wall, (near ? 8 : 2.4 + t * 0.24) - (x > cx ? 2 : 0) + (d > hw + 2 ? 1.5 : 0))); continue }
      const bar = (x - cx) % (near ? 7 : 5) === 0 || (y - top + 700) % (near ? 11 : 9) === 0
      const sky = t * (1.06 - (y - top) / (bot - top) * 0.55) + (noise(x * 0.1 + cx, y * 0.16) - 0.5) * 2.4
      put(hall, x, y, bar ? ink(T.wall, near ? 2 : 1) : ink(T.pane, sky))
    }
    rect(hall, cx - hw - 4, bot, hw * 2 + 9, 2, ink(T.wall, near ? 10 : 2 + t * 0.3)); rect(hall, cx - hw - 4, bot + 2, hw * 2 + 9, 1, ink(T.wall, 0))
  }
  window(251, 26, 96, 15, 10, true)
  window(136, 62, 104, 8, 3, false); window(106, 66, 102, 7, 1.7, false); window(80, 69, 101, 6, 1, false); window(57, 71, 100, 5, 0.6, false)
  // Луна и крыши в большом окне.
  ell(hall, 246, 42, 5, 5, (x, y) => (at(hall, x, y) >> 8 === T.pane ? ink(T.pane, 15 - (x > 247 ? 2 : 0)) : 0))
  for (let x = 236; x <= 266; x++) { const h = 9 + Math.floor(noise(Math.floor(x / 5) * 1.7, 4) * 14); for (let y = 96 - h; y < 96; y++) if (at(hall, x, y) >> 8 === T.pane) put(hall, x, y, hash(x, y) > 0.95 ? ink(M.glow, 7) : ink(T.pane, 2)) }
  // Полуколонны и свод.
  for (const [x, w, t] of [[226, 6, 7], [154, 5, 4.4], [121, 4, 2.6], [93, 4, 1.8], [69, 3, 1.3]]) {
    for (let y = 0; y < GY; y++) for (let i = 0; i < w; i++) put(hall, x + i, y, ink(T.wall, t + 1.6 - Math.abs(i / (w - 1) - 0.3) * 4))
    rect(hall, x - 2, 44, w + 4, 2, ink(T.wall, t + 2)); rect(hall, x - 1, 46, w + 2, 2, ink(T.wall, t - 1)); rect(hall, x - 1, GY - 6, w + 2, 6, ink(T.wall, t))
  }
  for (const [x0, x1, t] of [[157, 229, 6], [123, 156, 3.4], [95, 123, 2.3]]) for (let i = 0; i <= 160; i++) { const k = i / 160; const x = lerp(x0, x1, k), y = 44 - Math.sin(k * Math.PI) * (x1 - x0) * 0.46; for (let q = 0; q < 3; q++) put(hall, x, y - q, ink(T.wall, t + 1.5 - q * 1.6)) }

  /* ---------- Тихая левая часть: пресс и листы на просушке ---------- */
  const quiet = layer(W, H)
  for (let i = 0; i <= 130; i++) put(quiet, 18 + i, 66 + Math.sin((i / 130) * Math.PI) * 4, ink(T.iron, 3))
  for (let n = 0; n < 7; n++) {
    const x = 26 + n * 17, y = 67 + Math.round(Math.sin(((x - 12) / 130) * Math.PI) * 4), t = 1 + n * 0.42
    for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) { const d = Math.hypot(i - 6, (j - 4) * 1.2); put(quiet, x + i, y + j, ink(T.paper, t + (i === 0 || j === 8 ? -0.8 : 0) + (Math.abs(d - 3.2) < 0.6 ? 1.3 : 0))) }
    put(quiet, x + 1, y - 1, ink(T.brass, 2 + n * 0.5)); put(quiet, x + 11, y - 1, ink(T.brass, 2 + n * 0.5))
  }
  // Винтовой пресс с балансиром.
  {
    const x = 116, t = 3.2
    rect(quiet, x - 12, 138, 26, 8, ink(T.iron, t)); rect(quiet, x - 12, 138, 26, 1, ink(T.iron, t + 3))
    rect(quiet, x - 9, 112, 4, 26, ink(T.iron, t)); rect(quiet, x + 7, 112, 4, 26, ink(T.iron, t + 0.6)); rect(quiet, x + 10, 112, 1, 26, ink(T.iron, t + 4))
    rect(quiet, x - 11, 108, 24, 5, ink(T.iron, t + 0.4)); rect(quiet, x - 11, 108, 24, 1, ink(T.iron, t + 3))
    rect(quiet, x, 97, 2, 30, ink(T.iron, t + 2)); for (let y = 98; y < 127; y += 2) put(quiet, x + 1, y, ink(T.iron, t + 4))
    rect(quiet, x - 18, 97, 38, 1, ink(T.iron, t + 3)); ell(quiet, x - 18, 97.5, 3, 3, ink(T.iron, t)); ell(quiet, x + 20, 97.5, 3, 3, (a, b, dx, dy) => ink(T.iron, t + 1 + dx * 2.4 - dy * 1.5))
    rect(quiet, x - 4, 127, 10, 4, ink(T.iron, t + 1)); rect(quiet, x - 3, 136, 8, 2, ink(T.gold, 3))
  }

  /* ---------- Станок ---------- */
  const mach = layer(W, H)
  // Чугунная стойка за пластиной.
  poly(mach, [[176, GY], [186, 126], [210, 126], [220, GY]], (x, y) => ink(T.iron, 5.4 - (x - 200) * 0.1 - (y - 122) * 0.06 + (x < 184 ? 2 : 0)))
  poly(mach, [[187, GY], [191, 139], [205, 139], [209, GY]], ink(T.iron, 1))
  rect(mach, 171, 142, 54, 4, ink(T.iron, 6)); rect(mach, 171, 142, 54, 1, ink(T.iron, 10)); for (const x of [174, 181, 214, 221]) put(mach, x, 144, ink(T.brass, 11))
  // Колонна суппорта справа, риски.
  for (let y = 54; y < GY; y++) for (let i = 0; i < 7; i++) put(mach, 246 + i, y, ink(T.iron, [10, 8, 6, 5, 4, 3, 5][i]))
  for (let y = 58; y < 128; y += 3) rect(mach, 247, y, y % 9 === 4 ? 4 : 2, 1, ink(T.brass, 9))
  rect(mach, 244, 51, 11, 3, ink(T.brass, 9)); rect(mach, 244, 51, 11, 1, ink(T.brass, 13)); rect(mach, 246, 49, 7, 2, ink(T.brass, 7))
  // Ремень от вала под сводом.
  for (const x of [258, 264]) line(mach, x, 0, x, 84, ink(M.wood, 8))
  for (let y = 2; y < 84; y += 5) { put(mach, 258, y, ink(M.wood, 11)); put(mach, 264, y + 2, ink(M.wood, 5)) }

  /** Пластина: обод с делениями, эмаль, розетка; turn — куда смотрит блик. */
  const plate = (l, turn, ph) => {
    gear(l, CX, CY, R, 66, ph, T.brass, 7, 0.1)
    for (let y = CY - R; y <= CY + R; y++) for (let x = CX - R; x <= CX + R; x++) {
      const dx = x + 0.5 - CX, dy = y + 0.5 - CY, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx)
      if (d > 40.6) continue
      const sheen = Math.max(0, Math.cos(2 * (a - turn))) ** 7 * (0.35 + 0.65 * smooth(4, 30, d))
      if (d > 38.2) {
        // Обод: фаска, канавка и деления через 12°.
        const deg = (a / Math.PI) * 180 + 360
        const tick = Math.abs(((deg + 6) % 12) - 6) * d * 0.01745 < 0.6
        put(l, x, y, ink(T.brass, tick && d > 39 ? 3 : (d > 39.6 ? 11 : 8) - (dx + dy) * 0.075 + sheen * 5)); continue
      }
      const i = y * W + x
      // Эмаль: глубокий центр, мягкий конический блик.
      const base = 4.6 + sheen * 4.4 + (d > 37.2 ? -1 : 0) - (dx + dy) * 0.03
      const g = Math.min(2, cut[i])
      if (g > 0.5) put(l, x, y, ink(T.gold, clamp(5 + g * 3 + sheen * 5 - (dx + dy) * 0.045, 0, 15)))
      else put(l, x, y, ink(T.enam, base + (ghost[i] > 0.5 ? 5 : 0) - (at(l, x, y - 1) >> 8 === T.gold ? 1.6 : 0)))
    }
    // Ступица.
    ell(l, CX, CY, 4.5, 4.5, (x, y, dx, dy) => ink(T.brass, 9 - (dx + dy) * 4))
    ell(l, CX, CY, 1.6, 1.6, ink(T.red, 9)); put(l, CX - 1, CY - 1, ink(T.red, 15))
  }

  /* ---------- Кот-мастер ---------- */
  const master = sprite([
    '.......O........O......',
    '......Oo.......oO......',
    '.....OpO......OpOo.....',
    '.....OOVVVVVVVVVOo.....',
    '..vvvvVVVVVVVVVVVo.....',
    '.vvvvvvVVVVVVVVVVd.....',
    '..BBBB.OOOOOOOOood.....',
    '.BLLLLBkOOOOOOoood.....',
    '.BLlLLBkOOOOOOoood.....',
    '.BLLLLBOOOOOOooodd.....',
    '..BBBBpwwOOOooood......',
    '...BwwwwwwOOooodd......',
    '...B.wwwwOOoood........',
    '...m..SssssssssSS......',
    '...m.SsssssssSSSS......',
    '..Oww.wwAOoooood.......',
    '..OOOOAAAAOOOoood......',
    '...oOOAAAAAOOoood......',
    '......AAgAAAOOoodd.....',
    '......AgggAAAOoood.....',
    '......AAgAAAAOoood.....',
    '......AAAAAAAOoood.....',
    '.....AAaaaaAAAooodd....',
    '.....AaAAAAaAAooodd....',
    '.....AaAAAAaAAoodd.....',
    '.....AAAAAAAAAoodd.....',
    '......OOo..AOOood......',
    '......OOo...OOod.......',
    '.....wwwo..wwwod.......',
  ], { O: ink(M.cat, 11), o: ink(M.cat, 7), d: ink(M.cat, 3.5), p: ink(T.red, 12), w: ink(M.white, 13), k: ink(M.dark, 1), V: ink(T.apron, 8), v: ink(T.shade, 11), B: ink(T.brass, 11), L: ink(T.pane, 12), l: ink(T.pane, 15), m: ink(M.wood, 9), S: ink(T.red, 5), s: ink(T.red, 9), A: ink(T.apron, 5), a: ink(T.apron, 9), g: ink(T.gold, 10) })

  /* ---------- Передний план ---------- */
  const front = layer(W, H)
  // Ящик под котом, железные углы.
  grad(front, 237, 131, 24, 17, M.wood, 9, 5)
  for (const y of [136, 142]) rect(front, 237, y, 24, 1, ink(M.wood, 2))
  rect(front, 237, 130, 24, 1, ink(M.wood, 13)); for (const x of [237, 258]) { rect(front, x, 130, 3, 18, ink(T.iron, 5)); rect(front, x, 130, 1, 18, ink(T.iron, 9)); for (const y of [133, 145]) put(front, x + 1, y, ink(T.brass, 12)) }
  // Слитки пирамидой.
  const bar = (x, y) => { rect(front, x + 1, y, 10, 2, ink(T.gold, 13)); rect(front, x, y + 2, 12, 3, ink(T.gold, 8.5)); rect(front, x + 9, y + 2, 3, 3, ink(T.gold, 5.5)); rect(front, x, y + 4, 12, 1, ink(T.gold, 4)); put(front, x + 2, y, ink(T.gold, 15)) }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) bar(233 + r * 6 + i * 12.5, 155 - r * 5)
  // Столбики монет.
  const pile = (x, y, n) => { for (let i = 0; i < n; i++) { const j = Math.round((hash(x, i) - 0.5) * 1.4); rect(front, x + j, y - i * 2, 7, 2, ink(T.gold, 6)); rect(front, x + j, y - i * 2, 4, 1, ink(T.gold, 11)); put(front, x + j + 1, y - i * 2 + 1, ink(T.gold, 9)) } const j = Math.round((hash(x, n - 1) - 0.5) * 1.4); rect(front, x + j + 1, y - n * 2 + 1, 5, 1, ink(T.gold, 14)) }
  pile(222, 157, 5); pile(214, 158, 3); pile(226, 161, 2)
  for (const [x, y] of [[206, 160], [198, 157], [211, 163]]) { rect(front, x, y, 5, 1, ink(T.gold, 11)); rect(front, x, y + 1, 5, 1, ink(T.gold, 5)) }
  // Мышь катит монету.
  stamp(front, sprite([
    '......ee......',
    '.....eEEgg....',
    '.YY..gGGGGGg..',
    'Y33ygkGGGGGGg.',
    'Y3yypGGGGGGGgt',
    'Y33y.gwGGGwg.t',
    '.YY..p.p.p.tt.',
  ], { e: ink(T.red, 8), E: ink(T.red, 12), g: ink(T.iron, 9), G: ink(T.iron, 13), w: ink(M.white, 11), k: ink(M.dark, 0), p: ink(T.red, 12), t: ink(T.red, 8), Y: ink(T.gold, 12), y: ink(T.gold, 7), 3: ink(T.gold, 4) }), 176, 150)
  // Полки с пигментами справа.
  for (const y of [110, 121]) { rect(front, 257, y, 13, 1, ink(M.wood, 10)); rect(front, 257, y + 1, 13, 1, ink(M.wood, 3)); for (let i = 0; i < 4; i++) { const m = [T.gold, T.red, T.shade, T.paper][(i + y) % 4], h = 3 + ((i * 5 + y) % 3); rect(front, 258 + i * 3, y - h, 2, h, ink(m, 8)); put(front, 258 + i * 3, y - h, ink(m, 12)); rect(front, 258 + i * 3, y - h - 1, 2, 1, ink(M.wood, 8)) } }

  // Лампа: эмалевый абажур на шнуре.
  const lamp = layer(W, H)
  rect(lamp, 168, 0, 1, 50, ink(T.iron, 5)); rect(lamp, 166, 49, 5, 2, ink(T.brass, 10))
  for (let j = 0; j < 6; j++) for (let i = -2 - Math.round(j * 1.35); i <= 2 + Math.round(j * 1.35); i++) put(lamp, 168 + i, 51 + j, ink(T.shade, 8.6 - i * 0.3 + (j === 5 ? 3 : 0) - (Math.abs(i) < 2 ? -1.5 : 0)))
  rect(lamp, 165, 57, 7, 1, ink(M.glow, 15)); rect(lamp, 166, 58, 5, 1, ink(M.glow, 12))

  // Суппорт и резец — к точке реза.
  const tx = CX + Math.cos(TOOL) * 31, ty = CY + Math.sin(TOOL) * 31
  const arm = layer(W, H)
  rect(arm, 226, 59, 22, 4, ink(T.brass, 8)); rect(arm, 226, 59, 22, 1, ink(T.brass, 13)); rect(arm, 226, 62, 22, 1, ink(T.brass, 4))
  rect(arm, 241, 56, 14, 10, ink(T.iron, 8)); rect(arm, 241, 56, 14, 1, ink(T.iron, 13)); rect(arm, 241, 65, 14, 1, ink(T.iron, 3)); for (const [x, y] of [[243, 58], [252, 58], [243, 63], [252, 63]]) put(arm, x, y, ink(T.brass, 13))
  gear(arm, 248, 61, 3, 6, 0, T.brass, 9)
  rect(arm, 221, 56, 6, 9, ink(T.iron, 9)); rect(arm, 221, 56, 6, 1, ink(T.iron, 14)); rect(arm, 221, 56, 1, 9, ink(T.iron, 12)); put(arm, 224, 60, ink(T.brass, 13))
  for (let k = 0; k <= 12; k++) { const x = lerp(223, tx, k / 12), y = lerp(65, ty - 1, k / 12); put(arm, x, y, ink(T.iron, 14 - k * 0.2)); if (k < 8) { put(arm, x + 1, y, ink(T.iron, 7)); put(arm, x + 2, y, ink(T.iron, 4)) } }

  /* ---------- Кадр ---------- */
  const sparks = (g, seed) => {
    for (let i = 0; i < 22; i++) {
      const a = -3 + hash(i, seed) * 2.9, s = 3 + hash(i, seed + 1) ** 1.3 * 11
      const at2 = (q) => [tx + Math.cos(a) * q, ty + Math.sin(a) * q * 0.9 + q * q * 0.04]
      const [x, y] = at2(s), [x2, y2] = at2(s - 1.2)
      g.dot(x2, y2, ink(T.spark, 9 - s * 0.5)); g.dot(x, y, ink(T.spark, 15 - s * 0.6))
    }
    for (const [i, j, t] of [[0, 0, 15], [1, 0, 13], [-1, 0, 13], [0, 1, 13], [0, -1, 13], [1, 1, 7], [-1, 1, 7], [1, -1, 7], [-1, -1, 7], [2, 0, 12], [-2, 0, 12], [0, 2, 12], [0, -2, 12], [3, 0, 8], [-3, 0, 8], [0, 3, 8], [-4, 0, 3], [0, 4, 3]]) g.dot(tx + i, ty + j, ink(T.spark, t))
  }
  const frame = (g, o) => {
    g.paints(mats, LIGHT)
    g.base(hall)
    g.draw(quiet)
    g.lamp('b', 251, 52, 46, 0.35)
    g.lamp('a', 171, 62, 52, 0.42)
    const l = layer(W, H)
    stamp(l, mach, 0, 0)
    gear(l, 261, 90, 11, 14, o.ph * 1.0, T.brass, 7)
    gear(l, 245.5, 89, 4, 7, -o.ph + 0.5, T.iron, 11)
    plate(l, o.turn, o.ph)
    g.draw(l)
    // Свет лампы скользит по левому верху пластины.
    g.lamp('a', 172, 66, 34, 0.5)
    g.lamp('a', tx, ty, 20, 0.8)
    g.lamp('b', 236, 88, 26, 0.25)
    g.draw(lamp)
    g.draw(arm)
    g.lamp('a', tx + 3, ty - 6, 12, 0.5)
    // Пол: полированные плиты, в них — розетка и огни.
    const save = g.px.slice(0, GY * W)
    for (let y = GY; y < H; y++) for (let x = 0; x < W; x++) {
      const d = y - GY, i = y * W + x
      const wx = (x - 200) / (1 + d * 0.05)
      const seam = Math.abs(((wx + 400) % 20) - 10) < 0.5 || d === 4 || d === 11
      let t = (1.6 + smooth(70, 200, x) * 3.4) - d * 0.05 + (hash(Math.floor((wx + 400) / 20), d < 4 ? 0 : d < 11 ? 1 : 2) - 0.5) * 1.4
      if (seam) t -= 1.8
      if (d === 0) t += 3 * smooth(60, 180, x)
      g.px[i] = ink(T.floor, t); g.la[i] = 0; g.lb[i] = 0
      // Отражение — длинными штрихами через строку.
      if (x < 150 || d < 1 || seam || (d & 1)) continue
      const row = (GY - 1 - Math.floor(d * 1.9)) * W
      let best = 0
      for (let q = -1; q <= 1; q++) { const v = save[row + clamp(x + q + Math.round(Math.sin(d * 1.3)), 0, W - 1)], m = v >> 8; if (m === T.gold || m === T.brass || m === M.glow) best = Math.max(best, (m << 8) | (v & 255)) }
      if (best && noise(x * 0.13 + d * 9.7, d * 3.3) > 0.34 + d * 0.012) g.px[i] = ink(best >> 8, ((best & 255) / 16) * 0.42 - d * 0.06)
    }
    g.lamp('a', 200, GY + 6, 58, 0.5, 0.32)
    g.lamp('b', 250, GY + 8, 30, 0.25, 0.4)
    catTail(g, 249, 128, o.tail, 1, 12)
    g.draw(front)
    g.draw(master, 233, 102)
    g.lamp('a', 230, 106, 24, 0.5)
    g.lamp('a', 238, 156, 26, 0.3)
    sparks(g, o.seed)
    // Звёздочки на слитках и монетах — только в слое блика.
    if (o.glint) for (const [x, y, n] of [[241, 150, 3], [262, 155, 2], [224, 148, 2], [200, 157, 1], [CX - 3, CY - 3, 2]]) for (let k = -n; k <= n; k++) { g.dot(x + k, y, ink(T.spark, 15 - Math.abs(k) * 4)); g.dot(x, y + k, ink(T.spark, 15 - Math.abs(k) * 4)) }
  }
  const BASE = { turn: -2.25, ph: 0, seed: 71, tail: 0.4 }
  return {
    base: (g) => frame(g, BASE),
    a: { kind: 'diff', draw: (g) => frame(g, { ...BASE, turn: -1.5, glint: 1 }) },
    b: { kind: 'diff', draw: (g) => frame(g, { ...BASE, ph: Math.PI, seed: 171 }) },
  }
}
