/* «Рейтинг»: пьедестал под лучом. Кот держит над головой золотой кубок, рядом заяц и медведь, внизу — спины зрителей.
   a — лучи шагают, огоньки на трибунах и блик на кубке; b — конфетти, рисунок повторяется каждые 40 строк; c — «ура»: кубок выше, лапы в зале вверх. */
export function scene({ W, H, M, layer, ink, put, at, shade, rect, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, rim, common, Q, THING_RAMPS }) {
  const T = { far: 12, seat: 13, crowd: 14, gold: 15, silver: 16, bronze: 17, floor: 18, beam: 19, lite: 20, iron: 21, flag: 22, conf: 23, bear: 24, hare: 25, spark: 26 }
  const mats = [
    ...common({
      sky: ['#03100f', '#051817', '#072221', '#0a2e2d', '#0e3c3a', '#144c49', '#1d605a', '#2b786f'],
      snow: ['#0a2a2c', '#14484a', '#2a7674', '#6ab4a8', '#c8f0de'],
      cat: ['#3a1a1e', '#762e22', '#b04a26', '#de702a', '#f69a40', '#ffc468', '#ffe6a6'],
    }),
    { ramp: ['#041513', '#061d1b', '#092826', '#0d3533', '#134542', '#1c5852'], take: 0.6 },
    { ramp: ['#051a1a', '#082524', '#0d3433', '#144746', '#1f5d59', '#307970', '#4a988a'], take: 0.8 },
    { ramp: ['#020a0c', '#041215', '#071c20', '#0b292d', '#123a3d', '#1e5250', '#347268', '#5c9c86'], take: 0.9 },
    { ramp: ['#4a200e', '#85440f', '#c0741a', '#eaa22c', '#ffca54', '#ffe796', '#fffce2'] },
    { ramp: ['#1c3040', '#345060', '#557684', '#7f9ea6', '#acc6c8', '#d8e8e4', '#fbfffa'] },
    { ramp: ['#341420', '#5e2822', '#8c4428', '#b86a3a', '#dc9458', '#f6c28c'] },
    { ramp: ['#03100f', '#061c1b', '#0a2b2a', '#103e3b', '#1a5650', '#2a746a', '#479488', '#7cbca8'] },
    { ramp: ['#0a322f', '#10433d', '#1a594e', '#31735d', '#578f6a', '#8bac78', '#c2c88c', '#f2e8b0'], glow: true },
    { ramp: ['#1c6a60', '#4cb89c', '#a8f0cc', '#fbfff0'], glow: true },
    { ramp: ['#04090c', '#0a1519', '#14262b', '#244046', '#3c6064'] },
    { ramp: ['#3a1024', '#741c30', '#b2343a', '#e25a48', '#ff9272'] },
    { ramp: ['#8a3a1c', '#e88a34', '#ffce60', '#fff2b4'], glow: true },
    { ramp: ['#24121a', '#452420', '#6e3e2a', '#9a603a', '#c48a56', '#e8bc86'] },
    { ramp: ['#4c5a70', '#76889a', '#a4b6be', '#d0dcda', '#f2f6ee', '#ffffff'] },
    { ramp: ['#c87c2a', '#ffd066', '#fff3b8', '#ffffff'], glow: true },
  ]
  for (const [m, ramp] of THING_RAMPS) mats[m] = { ramp }
  for (let i = 1; i < 46; i++) mats[i] ??= { ramp: ['#000000'] }
  const CX = 217, FY = 70 // ось пьедестала, пол

  /* ---------- Зал ---------- */
  const hall = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = noise(x * 0.04, y * 0.07) * 0.6 + noise(x * 0.11, y * 0.2 + 5) * 0.4
    put(hall, x, y, ink(M.sky, clamp(2 + (y / 60) * 3.4 + smooth(60, 220, x) * 2 + (n - 0.5) * 2.6, 0, 13)))
  }
  // Фермы под потолком: тёмная решётка.
  for (let x = 0; x < W; x++) { put(hall, x, 3, ink(T.iron, 10)); put(hall, x, 8, ink(T.iron, 8)); const k = x % 10; put(hall, x, 3 + (k < 5 ? k : 10 - k), ink(T.iron, 8)) }
  // Трибуны: ряды голов, ближе — крупнее.
  const liteSpots = []
  const rows = [[30, 3, 4], [35, 3, 5], [41, 4, 6], [47, 4, 7], [54, 5, 7.6]]
  rows.forEach(([y, s, t], j) => {
    for (let x = 0; x < W; x++) {
      const yy = y + Math.round(((x - CX) / 120) ** 2 * -3)
      for (let q = 0; q < 8; q++) put(hall, x, yy + s + q, ink(T.seat, q === 0 ? t - 0.6 : t - 3.4))
    }
    for (let i = 0; i * (s + 1) < W; i++) {
      const x = i * (s + 1) + (j & 1) * 2, yy = y + Math.round(((x - CX) / 120) ** 2 * -3), h = hash(i, j + 20), q = smooth(50, 200, x)
      if (h < 0.12) continue
      const tone = t - 2.2 + q * 1.6 + h * 2
      rect(hall, x, yy + 1, s - 1, s, ink(T.seat, tone)); rect(hall, x, yy + (h > 0.5 ? 0 : 1), s - 1, 1, ink(T.seat, tone + 2.4))
      if (h > 0.72) { put(hall, x, yy, ink(T.seat, tone + 1)); put(hall, x + s - 2, yy, ink(T.seat, tone + 1)) }
      if (hash(i, j + 50) < 0.07 && !(x > 138 && x < 208 && yy < 24)) liteSpots.push([x, yy + 2, i + j])
    }
  })
  // Пол сцены: доски с бликом.
  for (let y = 62; y < H; y++) for (let x = 0; x < W; x++) put(hall, x, y, ink(T.floor, clamp(4 + smooth(90, 214, x) * 5 - Math.abs(x - CX) * 0.01 + (noise(x * 0.06, y * 1.3) - 0.5) * 3 + (y === 62 ? 3 : 0) - (y - 62) * 0.1 - ((y - 62) % 5 === 4 ? 1.4 : 0), 0, 13)))

  /* ---------- Пьедестал ---------- */
  const pod = layer(W, H)
  const block = (x, w, y, mat, pips, dim) => {
    for (let j = 0; j < 3; j++) for (let i = -1; i < w + 1; i++) put(pod, x + i, y + j - 1, ink(mat, (j === 0 ? 11 : j === 1 ? 13 : 9) - (i / w) * 2.2 - dim))
    for (let yy = y + 2; yy < FY + 4; yy++) for (let i = 0; i < w; i++) {
      const v = (yy - y) / (FY + 4 - y)
      let t = 7.6 - v * 2.8 - (i / w) * 2 - dim + (noise((x + i) * 0.24, yy * 0.3) - 0.5) * 0.9
      if (yy === y + 2) t -= 2.6
      if (i === 0) t += 2; if (i >= w - 2) t -= 2
      const inn = i >= 3 && i < w - 3 && yy >= y + 5 && yy < FY + 1
      if (inn) t -= 1.6
      if (inn && (yy === y + 5 || i === 3)) t -= 1.4
      if (inn && (yy === FY || i === w - 4)) t += 2.4
      put(pod, x + i, yy, ink(mat, t))
    }
    // Место — числом ромбов, без цифр.
    for (let n = 0; n < pips; n++) {
      const px = x + (w >> 1) + Math.round((n - (pips - 1) / 2) * 7), py = y + 9
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (Math.abs(a) + Math.abs(b) <= 2) put(pod, px + a, py + b, ink(mat, 13.4 - (a + b) * 1.3 - dim * 0.5))
    }
  }
  block(171, 30, 54, T.silver, 2, 1)
  block(233, 29, 59, T.bronze, 3, 0.4)
  block(200, 34, 46, T.gold, 1, 0)
  for (let x = 166; x < 268; x++) { put(pod, x, FY + 4, ink(T.floor, 11 - Math.abs(x - CX) * 0.05)); put(pod, x, FY + 5, ink(T.floor, 4)) }

  /* ---------- Звери ---------- */
  const k = (m, t) => ink(m, t)
  const sym = (rows) => rows.map((a) => a + [...a.slice(0, -1)].reverse().join(''))
  const CK = { D: k(M.cat, 1.6), d: k(M.cat, 4.6), o: k(M.cat, 7.6), O: k(M.cat, 10), y: k(M.cat, 12.6), p: k(Q.red, 9), w: k(M.white, 14), W: k(M.white, 10), k: k(M.dark, 1), g: k(M.white, 15), n: k(Q.red, 7), s: k(M.scarf, 9), S: k(M.scarf, 5), t: k(M.scarf, 13) }
  const cat = sprite(sym([
    '.D......',
    '.DD.....',
    '.DoD..dO',
    '.DpoDdOd',
    '.DpOOOOd',
    '.DOOOOOO',
    'DoOkkOOy',
    'DdOkkOyw',
    'DoOOOywn',
    '.DOOywkw',
    '..DoOwwk',
    '..SsssSS',
    '..dSsstt',
    '..doOwst',
    '..doOwww',
    '..doOOww',
    '..ddoOOW',
    '..Dwwk.D',
  ]), CK)
  const arm = (g, dir, up) => { // от плеча мимо щеки к подставке
    const P = [[-6, 44], [-9, 41], [-10, 37 - up], [-10, 33 - up], [-9, 30 - up], [-7, 28 - up]]
    for (const pass of [0, 1]) for (let n = 0; n < P.length - 1; n++) for (let q = 0; q <= 6; q++) {
      const x = Math.round(lerp(P[n][0], P[n + 1][0], q / 6)), y = Math.round(lerp(P[n][1], P[n + 1][1], q / 6))
      for (let a = -1; a <= 1; a++) { const X = CX + (x + a) * dir; if (pass) g.dot(X, y, ink(M.cat, (a < 0 ? 8.6 : a ? 5 : 7.2) - (dir < 0 ? 1.4 : 0))); else if (a < 0 || n < 1) g.dot(CX + (x + a * 2) * dir, y, ink(M.cat, 1.4)) }
    }
    for (let b = 0; b < 3; b++) for (let a = -2; a <= 1; a++) if (b || (a > -2 && a < 1)) g.dot(CX + (-7 + a) * dir, 26 + b - up, ink(M.white, 14 - b * 1.6 - (dir < 0 ? 1.5 : 0)))
  }
  const GK = { Y: k(T.gold, 14.6), y: k(T.gold, 11), m: k(T.gold, 8.4), g: k(T.gold, 5), d: k(T.gold, 2.4), w: k(T.gold, 15.9) }
  const cup = sprite([
    '....YwwwwwwwwwYYy....',
    '.yYYYyyyyyyyyyymmmyg.',
    'yY.YYwwyyyyyyyymm.mmg',
    'Yy..Ywwyyyyyyymmm..mg',
    'Yy..Ywwyyydyyymmg..mg',
    'yY..Ywyyyddddymmg.mm.',
    '.yY.Yyywddddddmmg.mg.',
    '..yYYyyyyddddymmgmg..',
    '...yyyyyyydyymmggg...',
    '.....Ywyyyyymmmg.....',
    '......Yyyyymmmg......',
    '.......Yyyymmg.......',
    '.........Ymg.........',
    '.........Ymg.........',
    '........Yymmg........',
    '.....YYyyyymmmmg.....',
    '....ddgggggggdddd....',
  ], GK)
  const hare = sprite(sym([
    '.WwW..',
    '.wpW..',
    '.wpW..',
    '.wpW..',
    '.wpwW.',
    '.wwwww',
    'Wwwwww',
    'Wwkkww',
    'Wwkkwp',
    'Wwwwwk',
    '.Wwwww',
    '.qbbbB',
    '.wwqby',
    'Wwwwyy',
    'Wwwwwy',
    '.Wwwww',
    '.Wwwww',
    '.qWw.W',
  ]), { w: k(T.hare, 11.4), W: k(T.hare, 7.4), q: k(T.hare, 3), p: k(Q.red, 12), g: k(M.white, 15), k: k(M.dark, 1), b: k(Q.blu, 7), B: k(Q.blu, 10), y: k(T.silver, 14.6) })
  const bear = sprite(sym([
    '.nNn...',
    'nNpNnnN',
    '.nNNNNN',
    '.NNNNNN',
    '.NkkNNL',
    '.NkkNLK',
    '.nNNNLL',
    '..nNNNN',
    '.nrrrrr',
    '.nNrRry',
    'nNNNryy',
    'nNNLLLy',
    'nNNLLLL',
    '.nNNLLL',
    '.nnNN.n',
  ]), { n: k(T.bear, 4), N: k(T.bear, 8), L: k(T.bear, 13), p: k(T.bear, 11), k: k(M.dark, 1), K: k(M.dark, 1), g: k(M.white, 14), r: k(Q.red, 6), R: k(Q.red, 10), y: k(T.bronze, 14.4) })
  const half = (s) => { for (let y = 0; y < s.h; y++) for (let x = (s.w >> 1) + 2; x < s.w; x++) if (at(s, x, y)) shade(s, x, y, -1.2) }
  for (const s of [cat, hare, bear]) half(s)
  for (const [s, y, xs] of [[cat, 6, [3, 10]], [hare, 7, [2, 7]], [bear, 4, [2, 9]]]) for (const x of xs) put(s, x, y, ink(M.dark, s === hare ? 1 : 9))

  /* ---------- Флажки под фермой и стяги ---------- */
  const flags = layer(W, H)
  const swag = (x0, x1, y0, sag, dim) => { for (let x = x0; x <= x1; x++) { const u = (x - x0) / (x1 - x0), y = Math.round(y0 + Math.sin(u * Math.PI) * sag); put(flags, x, y, ink(T.iron, 11 - dim * 2)); const i = x - x0; if (i % 7 === 3) { const m = [T.flag, T.gold, Q.grn][((i / 7) | 0) % 3]; for (let j = 0; j < 4; j++) for (let a = -2 + Math.ceil(j / 2); a <= 2 - Math.ceil(j / 2); a++) put(flags, x + a, y + 1 + j, ink(m, 9.6 - j * 1.2 - a * 0.8 - dim)) } } }
  swag(227, 276, 9, 7, 2); swag(70, 138, 8, 8, 6); swag(0, 70, 8, 8, 7)
  const pole = (x, y0, dir, m, wob) => {
    rect(flags, x, y0, 1, 66 - y0, ink(T.iron, 13)); rect(flags, x + 1, y0, 1, 66 - y0, ink(T.iron, 7)); put(flags, x, y0 - 1, ink(T.gold, 13))
    for (let i = 1; i < 14; i++) for (let j = 0; j < 9; j++) {
      if (i > 10 && Math.abs(j - 4) < i - 10) continue
      const yy = y0 + 1 + j + Math.round(Math.sin(i * 0.5 + wob) * 1.2)
      put(flags, x + (dir > 0 ? 1 : 0) + i * dir, yy, ink(Math.abs(i - 6) + Math.abs(j - 4) < 3 ? T.gold : m, (Math.abs(i - 6) + Math.abs(j - 4) < 3 ? 11 : 8.4) + Math.cos(i * 0.5 + wob) * 2.6 - (j > 6 ? 1.4 : 0)))
    }
  }
  pole(156, 27, 1, T.flag, 0.3)
  pole(266, 29, -1, T.flag, 2)

  /* ---------- Зрители: спины, подсвеченные сценой ---------- */
  const people = (up) => {
    const l = layer(W, H)
    const q = seeded(19)
    let x = -4, i = 0
    while (x < W + 4) {
      const w = 7 + Math.floor(q() * 2) * 2, kind = Math.floor(q() * 4), by = 69 + Math.floor(q() * 3), cheer = q() < 0.45, hop = up && cheer ? 1 : 0, c = x + (w >> 1), y = by - hop, R = w >> 1
      const lit = smooth(90, 190, c) * (1 - smooth(0, 90, Math.abs(c - CX)) * 0.3), tone = 1.6 + lit * 1.4 + q() * 1.2, edge = tone + 2 + lit * 7
      const row = (yy, h, e) => { for (let a = -h; a <= h; a++) put(l, c + a, yy, ink(T.crowd, e || Math.abs(a) === h ? edge - (a > 0 ? 1.5 : 0) : tone)) }
      // Плечи, потом голова поверх.
      row(y + 7, R + 1, 1); for (let j = 8; j < 14; j++) row(y + j, R + 2, 0)
      row(y, R - 1, 1); for (let j = 1; j < 6; j++) row(y + j, j === 5 ? R - 1 : R, 0); row(y + 6, R - 1, 0)
      for (const d of [-1, 1]) {
        const ex = c + d * (R - (kind === 1 ? 2 : 0))
        if (kind === 0) { put(l, ex, y - 2, ink(T.crowd, edge)); put(l, ex, y - 1, ink(T.crowd, edge)); put(l, ex - d, y - 1, ink(T.crowd, edge)); put(l, ex, y, ink(T.crowd, edge)) }
        if (kind === 1) for (let j = 1; j < 6; j++) { put(l, ex, y - j, ink(T.crowd, j === 5 ? edge : tone + 1)); put(l, ex - 1, y - j, ink(T.crowd, edge)) }
        if (kind === 2) for (const [a, b] of [[0, -1], [1, -1], [0, 0], [1, 0]]) put(l, ex + a * d, y + b, ink(T.crowd, b ? edge : tone + 1))
      }
      if (cheer) { const ax = c + R + 1, h = up ? 7 : 4; rect(l, ax, y + 5 - h, 2, h + 3, ink(T.crowd, tone + 0.6)); rect(l, ax, y + 5 - h, 2, 1, ink(T.crowd, tone + 3 + lit * 8)); if (i % 3 === 0 && c > 140) { rect(l, ax, y - h, 1, 5, ink(T.iron, 13)); for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if (a < 4 || b !== 1) put(l, ax + 1 + a, y - h + b + (a > 2 && up ? 1 : 0), ink(i % 2 ? T.flag : T.gold, 9 - b * 1.4)) } }
      x += w + 4 + Math.floor(q() * 2); i++
    }
    return l
  }
  const folkA = people(0), folkB = people(1)

  const beams = (g, alt) => {
    const sh = alt ? 1 : 0
    // [x сверху, x у пола, полуширина, сила]
    const list = [[CX, CX, 33, 1], [150, 186 + sh * 12, 11, 0.42], [268, 246 - sh * 12, 11, 0.42], [88, 40 + sh * 14, 10, 0.16]]
    for (let y = 9; y < 70; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, m = g.px[i] >> 8
      if (m !== M.sky && m !== T.seat && m !== T.floor && m !== T.iron) continue
      let e = 0
      for (const [a, b, w, p] of list) {
        const u = (y - 2) / 66, c = lerp(a, b, u), ww = lerp(w > 30 ? 6 : 2, w, u), d = Math.abs(x + 0.5 - c) / ww
        if (d < 1) e += p * (d > 0.86 ? 0.5 : 1 - d * 0.35) * (1 - u * 0.5)
      }
      if (x > 141 && x < 206 && y < 23) e *= 0.35
      if (e > 0.02) { const v = (g.px[i] & 255) / 16; g.px[i] = m === T.iron ? ink(m, v + e * 3) : ink(T.beam, clamp(m === M.sky ? v * 0.3 + e * 9.6 : (v - 3) * 0.7 + e * 8.4, 0, 14)) }
    }
  }
  function frame(g, alt, tick) {
    g.paints(mats, { a: '#ffc06a', b: '#74f0d8' })
    g.base(hall)
    beams(g, alt)
    for (const [x, y, i] of liteSpots) if ((i + alt) % 2 === 0) g.dot(x, y, ink(T.lite, x < 140 ? 5 : 11))
    // Прожектора на ферме.
    for (const [x, on] of [[150, 9], [CX, 15], [266, 12], [88, 5]]) { for (let a = -3; a < 4; a++) for (let b = 0; b < 4; b++) g.dot(x + a, 4 + b, ink(T.iron, 7 - b)); for (let a = -2; a < 3; a++) g.dot(x + a, 8, ink(T.lite, on)) }
    g.draw(flags)
    g.lamp('a', CX, 30, 44, 0.34)
    g.lamp('a', CX, FY + 2, 62, 0.5, 0.24)
    g.draw(pod)
    g.lamp('a', CX, 42, 30, 0.34); g.lamp('b', 176, 50, 26, 0.3); g.lamp('b', 262, 56, 22, 0.26)
    // Тени под лапами.
    for (const [x0, x1, y] of [[178, 194, 54], [210, 226, 46], [240, 256, 59]]) for (let x = x0; x < x1; x++) { const q = y * W + x; g.px[q] = (g.px[q] & 0xff00) | Math.max(0, (g.px[q] & 255) - 60) }
    g.draw(hare, 180, 54 - hare.h + 1); g.lamp('b', 180, 44, 12, 0.3)
    g.draw(bear, 241, 59 - bear.h + 1)
    const up = tick ? 2 : 0
    g.draw(cat, 210, 46 - cat.h + 1)
    g.draw(cup, 207, 12 - up); arm(g, 1, up); arm(g, -1, up)
    g.lamp('a', CX, 20, 12, 0.24)
    const stars = alt ? [[204, 27], [231, 11], [212, 9]] : [[203, 24], [232, 15], [224, 9]]
    for (const [x, y] of stars) { g.dot(x, y, ink(T.spark, 15)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, ink(T.spark, 5)) }
    g.draw(tick ? folkB : folkA)
    g.lamp('b', CX, 74, 60, 0.2, 0.2)
  }
  const P = 40
  const confetti = (g) => {
    g.paints(mats, { a: '#ffc06a', b: '#74f0d8' })
    const C = [[T.conf, 11], [Q.red, 10], [T.lite, 9], [Q.vio, 11], [T.conf, 15], [Q.blu, 11]]
    for (let i = 0; i < 46; i++) {
      const u = hash(i, 61), x = Math.floor(i < 36 ? 150 + u * 118 : u * 150), y = Math.floor(hash(i, 62) * P), [m, t] = C[i % 6], z = i < 36 ? 0 : 7
      const s = i % 4
      const dots = s === 0 ? [[0, 0, 0], [1, 0, -2]] : s === 1 ? [[0, 0, 0], [0, 1, -3]] : s === 2 ? [[0, 0, 0], [1, 1, -3]] : [[0, 0, 0]]
      for (const [a, b, c] of dots) for (const o of [0, P]) g.dot(x + a, ((y + b) % P) + o, ink(m, t + c - z))
    }
  }
  return { base: (g) => frame(g, 0, 0), a: { kind: 'diff', draw: (g) => frame(g, 1, 0) }, b: { kind: 'free', draw: confetti }, c: { kind: 'diff', draw: (g) => frame(g, 0, 1) } }
}
