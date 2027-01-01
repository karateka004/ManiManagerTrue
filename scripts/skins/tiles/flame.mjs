/* «Серия дня»: поляна в ночном лесу, рыжий кот на бревне ждёт костра; палатка, котелок, гитара, ёж.
   base — костёр не разожжён: угли, дымок, луна. a — горит. b — второй кадр огня: вся горящая сцена, ложится поверх a ступенькой. */
export function scene({ W, H, Stage, layer, ink, put, at, shade, rect, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, rim, M, common, pine, catTail }) {
  const T = { far: 12, mid: 13, near: 14, edge: 15, ground: 16, grass: 17, log: 18, tent: 19, fire: 20, smoke: 21, stone: 22, iron: 23, moon: 24, fog: 25, bark: 26, red: 27, fly: 28, edge2: 29, guitar: 30 }
  const SKY = ['#04050f', '#070918', '#0b0c22', '#110f2c', '#1a1236', '#27163d', '#381b42', '#4c2346', '#64304c']
  const mats = [
    ...common({ sky: SKY, snow: SKY, wood: ['#0b0814', '#1a1020', '#30192a', '#4d2833', '#744039', '#a06246', '#cf935f'], pine: ['#04060f', '#070b18', '#0b1122', '#111a2e', '#1a273c', '#28394f', '#3f5468'] }),
    { ramp: ['#170f2a', '#211433', '#2d1a3c', '#3b2145', '#4b2b4d', '#5f3a58'], take: 0.5 },
    { ramp: ['#0d0b1e', '#150f29', '#1f1535', '#2c1d41', '#3d284f', '#523860', '#6c4e74'], take: 0.7 },
    { ramp: ['#04050d', '#070916', '#0b0e1f', '#101629', '#182136', '#243046', '#37465c'] },
    { ramp: ['#141a33', '#1d2746', '#2b395c', '#405274', '#5d7190', '#8596ae'] },
    { ramp: ['#07060f', '#0c0a19', '#131023', '#1c172e', '#28203a', '#372c48', '#4b3d59', '#64546c'] },
    { ramp: ['#0a0c1a', '#111527', '#1a2135', '#273246', '#394759', '#54646f'] },
    { ramp: ['#120b16', '#231421', '#3b212b', '#593334', '#7f4c3f', '#aa704f', '#d79f6c', '#f2cd97'] },
    { ramp: ['#0c1526', '#142338', '#1f364b', '#2f4f5f', '#476c74', '#6a8e8c', '#9bb5a8', '#d2dcc6'] },
    { ramp: ['#4f1222', '#96261f', '#d64a1b', '#f57d21', '#ffae39', '#ffd360', '#fff0a6', '#fffdea'], glow: true },
    { ramp: ['#1c1a31', '#2a2743', '#3c3957', '#54526f', '#737390', '#9a9cb4'], take: 0.8 },
    { ramp: ['#0c0d1a', '#171828', '#262739', '#3a3a4d', '#565564', '#7d7a83', '#a9a3a4'] },
    { ramp: ['#05060d', '#0b0d18', '#141726', '#212638', '#363d52', '#5a6378', '#8d96a8'] },
    { ramp: ['#5f6f9e', '#8fa0c6', '#bccae2', '#dfe7f0', '#f8f6ec', '#fffdf4'], glow: true },
    { ramp: ['#16152d', '#1f1e3b', '#2c2a4b', '#3d3a5d', '#524f73', '#6c6a8b'], take: 0.6 },
    { ramp: ['#06060e', '#0b0b18', '#131222', '#1e1a2e', '#2d263c', '#41364c'] },
    { ramp: ['#25091a', '#4a1226', '#7c2030', '#b13a3a', '#dd6a4c', '#f5a676'] },
    { ramp: ['#3c5a2c', '#8fae3e', '#dcea7c', '#ffffd8'], glow: true },
    { ramp: ['#15112b', '#1f1a3a', '#2d274c', '#423a62', '#5d5379'] },
    { ramp: ['#2a1018', '#54221f', '#8a3e26', '#c06a34', '#e69c50', '#f8cf8c'] },
  ]
  const lights = { a: '#ff8440', b: '#86a8ee' }
  const K = ink
  const FX = 215, FY = 72 // костёр: середина и земля
  const MX = 240, MY = 13, MR = 8

  /* ---------- Небо, звёзды, луна ---------- */
  const sky = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kx = smooth(30, 190, x), d = Math.hypot(x - MX, y - MY)
    put(sky, x, y, K(M.sky, clamp(0.6 + kx * 0.6 + smooth(4, 54, y) * lerp(4.5, 10.5, kx) + clamp(1 - d / 34) ** 2 * 4 + (noise(x * 0.025, y * 0.09) - 0.5) * 2.2, 0, 15)))
  }
  const stars = []
  {
    const r = seeded(31)
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() ** 1.2 * 38), b = r()
      if (Math.hypot(x - MX, y - MY) < MR + 4 || (x > 206 && x < 236 && y > 14)) continue
      stars.push([x, y, x < 140 ? b * 6 : x < 206 && y < 23 ? b * 5 : b > 0.7 ? 14 : b * 9])
    }
  }
  const moon = layer(W, H)
  ell(moon, MX, MY, MR, MR, (x, y, dx, dy) => K(T.moon, Math.round(11.6 - dx * 3 - dy * 2 - (noise(x * 0.36 + 3, y * 0.36 + 1) > 0.56 ? 3.2 : 0) - (dx * dx + dy * dy > 0.8 && dx > -0.2 ? 2.6 : 0))))

  /* ---------- Лес: три плана ---------- */
  const far = layer(W, H), mid = layer(W, H), back = layer(W, H)
  for (let i = 0; i < 78; i++) { const x = Math.round(i * 3.5 + hash(i, 3) * 4) - 3; pine(far, x, 59, 13 + hash(i, 4) * 12 + Math.sin(i * 0.33) * 4, i + 2, T.far, T.far, 0.1) }
  for (let i = 0; i < 33; i++) {
    const x = Math.round(i * 8.3 + hash(i, 13) * 6) - 2, gap = Math.exp(-(((x - 214) / 17) ** 2))
    if (gap > 0.55) continue
    pine(mid, x, 61, 24 + hash(i, 14) * 14 - gap * 12, i + 40, T.mid, T.edge2, 0.16)
  }
  // Ближний лес: слева стеной, справа — за палаткой; над костром просвет.
  for (const [x, h, s] of [[8, 58, 1], [26, 47, 2], [47, 62, 3], [66, 44, 9], [88, 57, 5], [109, 46, 6], [126, 60, 7], [145, 51, 8], [163, 62, 11], [181, 37, 12], [249, 36, 14], [263, 54, 15]]) pine(back, x, 63, h, s, T.near, T.edge, x < 140 ? 0.16 : 0.3)
  const fade = (l, k0) => { for (let i = 0; i < l.d.length; i++) { const v = l.d[i]; if (v) l.d[i] = (v & 0xff00) | Math.round((v & 255) * lerp(k0, 1, smooth(70, 190, i % W))) } }
  fade(far, 0.5); fade(mid, 0.45); fade(back, 0.32)

  /* ---------- Поляна ---------- */
  const land = layer(W, H)
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(60 + (noise(x * 0.07, 3) - 0.5) * 3 - smooth(150, 200, x) * 1)
    for (let y = y0; y < H; y++) {
      const e = 1 - Math.hypot((x - 216) / 62, (y - 68) / 13)
      const n = noise(x * 0.17 + y * 0.2, y * 0.6) * 0.6 + noise(x * 0.5, y * 0.9) * 0.4
      put(land, x, y, K(T.ground, clamp(3 + clamp(e, -0.6, 1) * 6.5 + (n - 0.5) * 5 - smooth(75, 80, y) * 1.6 + (y === y0 ? 1.5 : 0) - smooth(150, 60, x) * 1.2, 0, 15)))
    }
  }
  for (let i = 0; i < 150; i++) { // пучки травы
    const x = Math.round(hash(i, 21) * W), y = Math.round(61 + hash(i, 22) * 17), q = smooth(90, 200, x)
    if (Math.hypot((x - FX) / 16, (y - FY) / 6) < 1) continue
    const t = 2 + q * 6 + hash(i, 23) * 3
    put(land, x, y, K(T.grass, t)); put(land, x + 1, y - 1, K(T.grass, t + 2)); if (i % 3 === 0) { put(land, x - 1, y - 1, K(T.grass, t + 1)); put(land, x, y - 2, K(T.grass, t + 3)) }
  }

  /* ---------- Палатка ---------- */
  const tent = layer(W, H)
  const canvas = (base, seed) => (x, y) => K(T.tent, clamp(base + (noise(x * 0.2 + seed, y * 0.13) - 0.5) * 3 - (y > 66 ? 1.5 : 0), 0, 15))
  poly(tent, [[241, 42], [256, 45], [264, 68], [252, 72]], (x, y) => { // бок
    const u = (x - 241 - (y - 42) * 0.37) / 14
    return K(T.tent, clamp(7.6 - u * 3.2 + Math.sin((y - 42) * 0.24 + u * 2) * 0.9 + (Math.abs(u - 0.5) < 0.05 ? -2 : 0) + (noise(x * 0.3, y * 0.14) - 0.5) * 2, 1, 15))
  })
  poly(tent, [[241, 41], [230, 72], [252, 73]], canvas(5.4, 2)) // перед
  poly(tent, [[241, 48], [236, 73], [247, 73]], (x, y) => K(M.dark, 2 + (y > 68 ? 2 : 0)))
  poly(tent, [[241, 47], [247, 73], [250, 73], [246, 60]], canvas(9, 5)) // отогнутый полог
  line(tent, 241, 42, 230, 71, K(T.tent, 10)); line(tent, 241, 42, 256, 45, K(T.tent, 12)); line(tent, 242, 43, 256, 46, K(T.tent, 10)); line(tent, 241, 43, 252, 72, K(T.tent, 9))
  rect(tent, 241, 38, 1, 4, K(T.log, 10)); rect(tent, 256, 42, 1, 3, K(T.log, 7))
  line(tent, 256, 44, 267, 66, K(T.log, 4)); line(tent, 230, 66, 241, 41, K(T.tent, 11))
  for (const [x, y, c] of [[253, 56, 0], [254, 56, 1], [255, 56, 0], [253, 57, 1], [254, 57, 0], [255, 57, 1], [254, 58, 1], [255, 58, 0], [256, 58, 1]]) put(tent, x, y, K(T.red, c ? 9 : 6)) // заплатка
  // Внутри спальник и подушка.
  rect(tent, 238, 69, 8, 3, K(T.red, 6)); rect(tent, 238, 69, 8, 1, K(T.red, 9)); rect(tent, 238, 68, 3, 2, K(M.white, 8))

  /* ---------- Бревно, кот, кружка, гитара, пень ---------- */
  const seat = layer(W, H)
  for (let y = 66; y < 73; y++) for (let x = 171; x < 201; x++) {
    const d = y - 66
    if ((x < 172 || x > 199) && (d === 0 || d === 6)) continue
    put(seat, x, y, K(T.log, [9, 8, 6.4, 5, 3.6, 2.4, 1][d] + (noise(x * 0.22, y * 1.7) - 0.5) * 3.4))
  }
  ell(seat, 199, 69.5, 2.6, 3.6, (x, y, dx, dy) => K(T.log, dx * dx + dy * dy > 0.6 ? 5 : Math.hypot(dx, dy) < 0.45 ? 7 : 10))
  rect(seat, 175, 72, 3, 2, K(T.log, 2)); rect(seat, 191, 72, 3, 2, K(T.log, 2)); line(seat, 183, 66, 181, 63, K(T.log, 7))
  const cat = layer(W, H)
  // Крупнее общего кота: он тут герой. Сидит, смотрит на поленья.
  const catBig = sprite([
    '..........O......O....',
    '.........OoO....OoO...',
    '.........OpoO..OopO...',
    '.........OpoOOOOopO...',
    '........doOoOoOoOOOo..',
    '........doOOoOoOOOOO..',
    '.......doOOOOOOOOOOO..',
    '.......doOOkKOOOkKOO..',
    '.......doOOkkOOOkkOO..',
    '.......ddoOOOwpwOOO...',
    '........doOOwwwwwO....',
    '.........ddoowwwoo....',
    '........SsssssssssS...',
    '.......dSssttsssstS...',
    '......doOSSSSssttS....',
    '.....doOOoOOwwSstS....',
    '....doOoOOOOwwwSS.....',
    '....doOOoOOOwwww......',
    '...ddoOoOOOOwwww......',
    '...ddoOOoOOOOwwW......',
    '...dddoOoOOOoOww......',
    '...dddooOoOOoOwwO.....',
    '...ddddooOOOdoOwwO....',
    '....ddddooooddOwwWO...',
    '....dddddddddddwwwwO..',
  ], { d: K(M.cat, 3), o: K(M.cat, 7), O: K(M.cat, 10), p: K(M.cat, 5), w: K(M.white, 12), W: K(M.white, 9), k: K(M.dark, 0), K: K(M.white, 14), s: K(M.scarf, 8), S: K(M.scarf, 4), t: K(M.scarf, 12) })
  stamp(cat, catBig, 175, 42)
  const mug = sprite(['rrr.', 'RRRr', 'RRR.'], { r: K(T.red, 11), R: K(T.red, 8) })
  const gtr = layer(W, H)
  ell(gtr, 164.5, 69, 4.5, 4, (x, y, dx, dy) => K(T.guitar, 8 - dx * 3 - dy * 2)); ell(gtr, 165.5, 63.5, 3.4, 3, (x, y, dx, dy) => K(T.guitar, 9 - dx * 3 - dy * 2)); ell(gtr, 165, 66, 1.4, 1.4, K(M.dark, 1))
  line(gtr, 166, 61, 171, 49, K(T.log, 9)); line(gtr, 167, 61, 172, 49, K(T.log, 4)); rect(gtr, 171, 46, 2, 3, K(T.log, 7)); rect(gtr, 162, 71, 4, 1, K(T.log, 3))
  const stump = layer(W, H)
  rect(stump, 148, 68, 10, 7, K(T.log, 4)); for (let y = 68; y < 75; y++) for (let x = 148; x < 158; x++) put(stump, x, y, K(T.log, 5 - (x - 148) * 0.25 + (x % 3 === 0 ? -2 : 0)))
  ell(stump, 153, 68, 5.4, 1.8, (x, y, dx, dy) => K(T.log, dx * dx + dy * dy > 0.55 ? 8 : 11))
  line(stump, 153, 67, 158, 58, K(T.log, 10)); line(stump, 154, 67, 159, 58, K(T.log, 5)); stamp(stump, sprite(['.ii..', 'iIIi.', 'IIIii', '.II..'], { i: K(T.iron, 9), I: K(T.iron, 13) }), 149, 63)
  const hog = sprite(['..K.K.K.....', '.KKKKKKKK...', 'KKkKKkKKKff.', 'KkKKkKKkKfof', 'KKKkKKkKfffn', '.f..f..f....'], { k: K(T.log, 3), K: K(T.log, 7), f: K(T.log, 12), o: K(M.dark, 0), n: K(M.dark, 2) })
  const owl = sprite(['o...o', 'oOOOo', 'yOyOo', 'OnOOo', 'oOoOo', 'oOOo.', '.oo..'], { o: K(T.log, 4), O: K(T.log, 7), y: K(T.fly, 11), n: K(T.fire, 9) })

  /* ---------- Костровище ---------- */
  const pit = (on) => {
    const l = layer(W, H)
    ell(l, FX, FY + 1, 12, 3.6, (x, y) => K(M.dark, 1.5 + noise(x * 0.6, y) * 2)) // зола
    const stone = (x, y, rx, ry, s) => ell(l, x, y, rx, ry, (px, py, dx, dy) => K(T.stone, clamp(6.5 - dy * 4 + dx * (on ? 0 : 2) + (hash(px + s, py) - 0.5) * 2, 0, 15)))
    for (const [x, y] of [[FX - 9, FY - 1.5], [FX + 9.5, FY - 1.5]]) stone(x, y, 2.6, 1.8, x)
    // Поленья крест-накрест, невысоко: торцы светлые, бока тёмные.
    const logs = [[-10, 0, 6, -8, 8], [10, 0, -5, -9, 6.5], [-3, 1, 2, -11, 10], [-11, 1, 10, 1, 5]]
    for (const [x0, y0, x1, y1, t] of logs.slice(0, on ? 2 : 4)) {
      const n = 24, k = on ? 0.62 : 1
      for (let i = 0; i <= n * k; i++) {
        const x = Math.round(FX + lerp(x0, x1, i / n)), y = Math.round(FY + lerp(y0, y1, i / n))
        for (let q = 0; q < 3; q++) put(l, x, y - q, K(T.log, on ? (q === 2 ? 5 : 2) : t + (q - 1) * 2.4 + (hash(i >> 1, x0 + q) - 0.5) * 2))
      }
      if (!on && y1 < 0) { const x = Math.round(FX + x1), y = Math.round(FY + y1); rect(l, x - 1, y - 2, 3, 3, K(T.log, 12)); put(l, x, y - 1, K(T.log, 9)) }
    }
    for (const [x, y] of [[-11, 1.6], [-7, 3.6], [-2, 4.4], [3.5, 4.4], [8, 3.4], [11.5, 1.4]]) stone(FX + x, FY + y, 2.8, 1.9, x * 3)
    // Угли.
    for (let i = 0; i < 26; i++) {
      const x = Math.round(FX - 7 + hash(i, 81) * 14), y = Math.round(FY - 1 + hash(i, 82) * 3.4), d = Math.abs(x - FX) / 8
      if (at(l, x, y) >> 8 !== T.stone) put(l, x, y, K(T.fire, clamp((hash(i, 83) * 8 + 2) * (1 - d * 0.6) + (on ? 5 : 0), 0, 11)))
    }
    return l
  }
  const PIT = [pit(0), pit(1)]
  const pot = layer(W, H)
  // Эмалированный, красный в крапинку: рядом с бирюзой палатки читается сразу.
  for (let y = 69; y < 76; y++) for (let x = 226; x < 235; x++) { const u = (x - 230) / 4.5, w = y > 74 ? 0.75 : 1; if (Math.abs(u) <= w) put(pot, x, y, K(T.red, 7.5 - u * 2.6 - (y - 69) * 0.5 + (x === 228 && y < 74 ? 3 : 0))) }
  for (const [x, y] of [[227, 71], [230, 73], [232, 71], [233, 73]]) put(pot, x, y, K(M.white, 9))
  rect(pot, 225, 68, 11, 1, K(T.iron, 13)); rect(pot, 226, 67, 9, 1, K(T.red, 9)); rect(pot, 228, 66, 5, 1, K(T.red, 11)); rect(pot, 230, 65, 1, 1, K(T.iron, 14)); rect(pot, 226, 69, 9, 1, K(T.red, 3))
  put(pot, 224, 69, K(T.iron, 11)); put(pot, 236, 69, K(T.iron, 9))

  /* ---------- Огонь ---------- */
  // Язык: [сдвиг, высота, полуширина, наклон, изгиб, фаза].
  const TONGUES = [
    [[1, 39, 7.4, 1, 3.4, 0.4], [-5.5, 30, 5, -4.5, 2.6, 2.2], [6, 24, 5.4, 5.5, 2, 3.4], [-9.5, 15, 3.4, -3, 1.4, 0.4], [10.5, 14, 3, 2.5, 1.2, 1.4], [-1, 18, 9.5, 0, 1, 1]],
    [[-1, 36, 7.2, -2, 3.6, 3.3], [-6, 23, 5.2, -3, 2, 4.4], [6, 31, 5.2, 4, 2.8, 5.4], [-10, 17, 3, -1, 1.6, 2.6], [10, 18, 3.4, 4.5, 1.2, 4.4], [1, 17, 9.5, 0, 1, 4]],
  ]
  const flame = (g, n) => {
    for (let y = FY - 42; y <= FY + 2; y++) for (let x = FX - 20; x <= FX + 20; x++) {
      let heat = 0, core = 0
      for (const [o, h, w, lean, amp, ph] of TONGUES[n]) {
        const u = (FY + 2 - y) / h
        if (u < 0 || u >= 1) continue
        const c = FX + o * (1 - u * 0.35) + lean * u ** 1.6 + Math.sin(u * 6 + ph) * amp * u
        const half = w * (u < 0.24 ? lerp(0.78, 1, u / 0.24) : (1 - (u - 0.24) / 0.76) ** 0.95)
        const d = Math.abs(x + 0.5 - c) / (half + 0.3)
        if (d >= 1) continue
        heat = Math.max(heat, (1 - d ** 1.7) * (1 - u * 0.78))
        core = Math.max(core, (1 - d ** 1.3) * (1 - u * 1.25))
      }
      if (heat <= 0) continue
      const e = heat * 0.62 + core * 0.4
      g.dot(x, y, K(T.fire, e > 0.8 ? 15 : e > 0.64 ? 13 : e > 0.44 ? 11 : e > 0.26 ? 9 : e > 0.12 ? 7 : e > 0.04 ? 5 : 3))
    }
  }
  const LICKS = [[[219, 30, 2], [209, 41, 1], [226, 38, 1]], [[211, 33, 2], [222, 43, 1], [205, 46, 1]]] // оторвавшиеся язычки
  const SPARKS = [
    [[208, 31, 9], [222, 24, 7], [214, 27, 11], [229, 33, 5], [203, 38, 7], [218, 17, 5], [225, 14, 3], [210, 21, 3], [233, 24, 3], [200, 28, 3]],
    [[216, 29, 9], [207, 27, 7], [224, 28, 11], [201, 34, 5], [230, 37, 7], [212, 19, 5], [221, 11, 3], [227, 19, 5], [234, 30, 3], [205, 22, 3]],
  ]

  const thinSmoke = (g) => { // дымок: нитка, что наверху распускается
    for (let j = 0; j < 50; j++) {
      const q = j / 50, y = FY - 12 - j, cx = FX + Math.sin(j * 0.2) * (0.6 + q * 3.2) + q * q * 7, w = 0.35 + q * 2.4
      for (let x = Math.floor(cx - w); x <= cx + w; x++) { const e = (1 - q) * 1.15 * (0.5 + noise(x * 0.5, j * 0.24) * 0.9); if (hash(x, y) * 0.5 + 0.12 < e) g.dot(x, y, K(T.smoke, 3.5 + e * 6.5 - (x > cx ? 2 : 0))) }
    }
  }
  const mist = (g, y0, h, k, seed) => {
    for (let y = y0; y < y0 + h; y++) for (let x = 0; x < W; x++) {
      const e = noise(x * 0.03 + seed, y * 0.22 + seed) * (1 - Math.abs((y - y0) / h * 2 - 1)) * lerp(0.35, 1, smooth(60, 200, x))
      if (e * k > 0.3 + ((x + y) & 1) * 0.12 + ((x >> 1) + y & 1) * 0.06) g.dot(x, y, K(T.fog, 3 + e * 9))
    }
  }
  const wisps = (g) => {
    for (let y = 49; y < 66; y++) for (let x = 0; x < 176; x++) { // туман между стволами слева
      const e = noise(x * 0.028 + 2, y * 0.3) * smooth(48, 57, y) * smooth(67, 58, y) * smooth(176, 130, x)
      if (e > 0.42 + ((x + y) & 1) * 0.14 + (((x >> 1) + y) & 1) * 0.07) g.dot(x, y, K(T.fog, 1 + e * 6))
    }
  }
  // Трава у самого края: ровный тёмный низ.
  const fore = layer(W, H)
  for (let x = 0; x < W; x++) { const h = Math.round(1 + noise(x * 0.34, 12) * 2.2 + (hash(x, 7) < 0.14 ? 2 : 0) - (x > 180 && x < 198 ? 1 : 0)); for (let j = 0; j < h; j++) put(fore, x, H - 1 - j, K(T.near, j === h - 1 ? 5 : 1)) }

  const FLIES = [[190, 42], [203, 58], [163, 56], [224, 55], [172, 38], [132, 62], [104, 66]]

  // on: 0 — не разожжён, 1 и 2 — кадры огня.
  const paint = (g, on) => {
    const f = on === 2 ? 0.88 : 1, c = on ? 0.45 : 1 // у огня лунный свет слабеет
    g.paints(mats, lights)
    g.base(sky)
    for (const [x, y, t] of stars) g.dot(x, y, K(M.star, t))
    g.draw(moon)
    g.draw(far)
    mist(g, 42, 16, 0.9, 4)
    g.lamp('b', MX, 46, 44, 0.3 * c)
    if (on) g.lamp('a', FX, 52, 44, 0.5 * f)
    g.draw(mid)
    g.lamp('b', 226, 40, 50, 0.3 * c)
    if (on) g.lamp('a', FX, 54, 60, 0.62 * f)
    mist(g, 50, 12, 0.8, 9)
    g.draw(back)
    g.lamp('b', 214, 36, 62, 0.34 * (on ? 0.7 : 1))
    if (on) { g.lamp('a', FX, 58, 58, 0.62 * f); g.lamp('a', FX, 58, 36, 0.4 * f) }
    g.draw(owl, 255, 29)
    g.draw(land)
    wisps(g)
    g.lamp('b', 214, 68, 62, 0.5 * c, 0.24)
    if (on) { g.lamp('a', FX, 71, on === 2 ? 66 : 72, 0.8 * f, 0.3); g.lamp('a', FX, 73, 40, 0.9 * f, 0.3) }
    g.draw(stump); g.lamp('b', 153, 66, 12, 0.3); if (on) g.lamp('a', 158, 68, 12, 0.5 * f)
    g.draw(gtr); g.lamp('b', 168, 60, 16, 0.3); if (on) g.lamp('a', 172, 62, 15, 0.5 * f)
    g.draw(tent)
    g.lamp('b', 252, 46, 24, 0.55)
    if (on) { g.lamp('a', 226, 62, 32, 1.1 * f); g.lamp('a', 232, 70, 16, 0.4 * f) }
    g.draw(seat)
    g.lamp('b', 188, 62, 22, 0.4); if (on) g.lamp('a', 204, 64, 34, 0.72 * f)
    catTail(g, 180, 65, on === 2 ? 1.1 : 0.3, -1, 13)
    g.draw(cat)
    g.lamp('b', 190, 48, 18, 0.34); if (on) g.lamp('a', 200, 58, 24, 0.8 * f)
    g.draw(mug, 197, 63); if (on) g.lamp('a', 200, 64, 8, 0.6)
    if (!on) thinSmoke(g)
    if (on) flame(g, on - 1)
    g.draw(PIT[on ? 1 : 0])
    if (on) {
      for (let x = FX - 10; x <= FX + 10; x++) for (let y = FY - 7; y < FY + 3; y++) { // огонь лижет поленья спереди
        const u = Math.abs(x - FX) / 10, v = noise(x * 0.5 + on * 7, y * 0.3 + on * 3)
        if (y > FY - 6 * (1 - u * u) * (0.5 + v) && v > 0.34 + u * 0.3) g.dot(x, y, K(T.fire, v > 0.66 ? 13 : v > 0.5 ? 11 : 7))
      }
      g.lamp('a', FX, FY + 2, 18, 0.9, 0.5)
      for (const [x, y, s] of LICKS[on - 1]) { g.dot(x, y, K(T.fire, 7)); g.dot(x, y + 1, K(T.fire, 9)); if (s > 1) { g.dot(x, y + 2, K(T.fire, 7)); g.dot(x + 1, y + 1, K(T.fire, 5)) } }
      for (const [x, y, t] of SPARKS[on - 1]) g.dot(x, y, K(T.fire, t))
    } else g.lamp('a', FX, FY + 1, 15, 0.8, 0.6)
    g.draw(pot); g.lamp('b', 234, 62, 12, 0.5); if (on) g.lamp('a', 222, 70, 13, 1)
    g.draw(hog, 183, 72); g.lamp('b', 190, 74, 9, 0.35); if (on) g.lamp('a', 198, 74, 14, 0.7)
    if (!on) for (const [x, y] of FLIES) { g.dot(x, y, K(T.fly, 11)); g.lamp('b', x, y, 3, 0.2) }
    g.draw(fore)
  }
  const shot = (on) => { const g = new Stage(W, H); paint(g, on); g.resolve(); return g.rgba }
  return {
    base: (g) => paint(g, 0),
    a: { kind: 'diff', draw: (g) => paint(g, 1) },
    b: {
      kind: 'diff',
      draw: (g) => {
        paint(g, 2)
        // Где второй кадр совпал с base, а первый — нет, точку не отдаём прозрачной: сдвигаем красный на единицу.
        const base = shot(0), one = shot(1)
        g.resolve = () => { Stage.prototype.resolve.call(g); for (let i = 0; i < W * H; i++) if (g.rgba[i] === base[i] && one[i] !== base[i]) g.rgba[i] = (g.rgba[i] ^ 1) >>> 0 }
      },
    },
  }
}
