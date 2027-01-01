/* «Подарок ждёт»: коробка приоткрылась, из-под крышки бьёт тёплый свет; вокруг зимняя ночь, ёлки и домик.
   a — свет дышит, окна и гирлянда перемигиваются; b — снег, рисунок повторяется каждые 40 строк. */
export function scene({ W, H, M, layer, ink, put, at, shade, rect, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, cloud, common, pine, Q, THING_RAMPS }) {
  const T = { far: 12, hill: 13, box: 14, gold: 15, beam: 16, warm: 17, wall: 18, moon: 19, bulbR: 20, bulbB: 21, iron: 22, aur: 23, inner: 24 }
  const mats = [
    ...common({
      sky: ['#050a1e', '#070e28', '#0a1433', '#0e1c42', '#142752', '#1d3566', '#2a477c', '#3c5c92', '#5577aa'],
      snow: ['#0a1230', '#101c42', '#182a5a', '#243d76', '#375694', '#5276b2', '#789bcd', '#a3c0e2', '#cde0f2', '#eef6fc'],
      flake: ['#4a66a6', '#8fabdc', '#cfe0f6', '#ffffff'],
      pine: ['#041220', '#071d2c', '#0b2b38', '#123c44', '#1d5250', '#2f6d60', '#4f8f74'],
      wood: ['#120c1c', '#241826', '#3e2830', '#5f3f3a', '#8a5f48', '#b88860'],
    }),
    { ramp: ['#08122c', '#0c1939', '#122448', '#1a3159', '#25406c', '#345282'], take: 0.5 },
    { ramp: ['#0c1838', '#122350', '#1b3468', '#284a84', '#3b65a2', '#5a87c0', '#86aeda'], take: 0.9 },
    { ramp: ['#2a0a1e', '#4c1024', '#7a1828', '#a8242e', '#d03a36', '#ec5e48', '#ff9070', '#ffc4a0'] },
    { ramp: ['#4a220e', '#8a4a14', '#c87e1e', '#f0ae34', '#ffd360', '#ffeca0', '#fffce6'] },
    { ramp: ['#7a3a20', '#b8662a', '#ee9c3c', '#ffc860', '#ffe89c', '#fffbe6'], glow: true },
    { ramp: ['#4a2230', '#8a4028', '#c87028', '#f6a23c', '#ffcc68', '#fff0ac'], glow: true },
    { ramp: ['#170f22', '#2a1a2c', '#442b36', '#644240', '#8a5f4e', '#b4855f'] },
    { ramp: ['#8ea4cc', '#b8c8e0', '#dae2ec', '#f4f2ea', '#ffffff'], glow: true },
    { ramp: ['#6a1830', '#d8383e', '#ff7a5c', '#ffd0b0'], glow: true },
    { ramp: ['#1c3c80', '#4484d8', '#96c8fa', '#eaf8ff'], glow: true },
    { ramp: ['#060914', '#0e1526', '#1b263c', '#303e58', '#50607c'] },
    { ramp: ['#131d44', '#241f50', '#40265a', '#6e3058', '#a8444c', '#e07a44', '#ffbe64', '#ffe6a0'], glow: true },
    { ramp: ['#b8602a', '#f0a040', '#ffd070', '#fff2b8', '#ffffff'], glow: true },
  ]
  for (const [m, ramp] of THING_RAMPS) mats[m] = { ramp }
  for (let i = 1; i < 46; i++) mats[i] ??= { ramp: ['#000000'] }
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  const bay = (x, y) => (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16
  const BX = 219, GY = 58 // середина коробки, даль снежного поля

  /* ---------- Небо ---------- */
  const sky = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [b, side] = cloud(x * 1.1 + 60, y * 1.7 + 12, 0.52)
    const q = smooth(90, 240, x)
    put(sky, x, y, ink(M.sky, clamp(1 + (y / GY) * lerp(4.4, 9, q) + (b * 1.5 + side * 1.2) * lerp(0.4, 1, q), 0, 14)))
  }
  const r = seeded(31)
  for (let i = 0; i < 74; i++) { const x = r() * W, y = r() ** 1.3 * 42; if (x > 138 && x < 208 && y < 25) continue; put(sky, x, y, ink(M.star, r() < 0.16 ? 13 : r() * 7)) }

  /* ---------- Дальние холмы и лес ---------- */
  const land = layer(W, H)
  const hill = (x) => 47 + Math.sin(x * 0.031 + 1) * 4 + noise(x * 0.06, 3) * 5
  for (let x = 0; x < W; x++) {
    const q = smooth(60, 230, x), h = Math.round(hill(x))
    for (let y = h; y < H; y++) put(land, x, y, ink(T.far, 5 + q * 3 - (y - h) * 0.14 + (noise(x * 0.2, y * 0.5) - 0.5) * 1.6 + (y === h ? 3 : 0)))
    // Зубчатый лес на гребне.
    const t = Math.abs(((x * 0.31 + hash(Math.floor(x * 0.31), 2)) % 1) - 0.5) * 2, hh = Math.round((3 + hash(Math.floor(x * 0.31), 9) * 5) * t)
    for (let j = 0; j < hh; j++) put(land, x, h - j, ink(T.far, 3.4 + q * 2 - (j === 0 ? 0 : 0.4)))
  }
  const near = (x) => 57 + Math.sin(x * 0.024 + 2.2) * 3 + (noise(x * 0.05, 8) - 0.5) * 3
  for (let x = 0; x < W; x++) {
    const h = Math.round(near(x)), q = smooth(70, 205, x)
    for (let y = h; y < H; y++) {
      const wave = noise(x * 0.045 + 2, y * 0.26) + noise(x * 0.14, y * 0.7 + 3) * 0.4
      put(land, x, y, ink(M.snow, clamp(lerp(3.4, 6.6, q) + (wave - 0.7) * 3 - (y - h) * 0.07 + (y === h ? 2.4 : 0), 0.6, 12)))
    }
  }
  /* Ёлки по краям. */
  const trees = layer(W, H)
  for (const [x, h, s] of [[18, 17, 3], [33, 23, 8], [52, 15, 5], [84, 20, 2], [101, 14, 6], [126, 19, 9]]) pine(trees, x, Math.round(near(x)) + 4, h, s, M.pine, M.snow, 0.4)
  for (let i = 0; i < W * H; i++) { const v = trees.d[i]; if (v) trees.d[i] = (v & 0xff00) | Math.round((v & 255) * lerp(0.4, 0.7, smooth(20, 140, i % W))) }
  for (const [x, h, s] of [[176, 24, 7], [261, 38, 4], [250, 24, 12], [184, 17, 1]]) pine(trees, x, Math.round(near(x)) + 5, h, s, M.pine, M.snow, 0.6)

  /* ---------- Домик вдали ---------- */
  const hut = layer(W, H), HX = 149, HY = 62
  rect(hut, HX, HY - 9, 17, 10, ink(T.wall, 7))
  for (let y = HY - 9; y < HY + 1; y += 2) rect(hut, HX, y, 17, 1, ink(T.wall, 4.6))
  rect(hut, HX + 12, HY - 9, 5, 10, ink(T.wall, 3))
  poly(hut, [[HX - 2, HY - 9], [HX + 4, HY - 18], [HX + 14, HY - 18], [HX + 20, HY - 9]], (x, y) => ink(M.snow, x > HX + 12 ? 8 : 11.5 + (noise(x * 0.4, y) - 0.5) * 2))
  rect(hut, HX - 2, HY - 9, 22, 1, ink(M.snow, 7)); rect(hut, HX - 1, HY - 8, 19, 1, ink(T.wall, 1))
  rect(hut, HX + 12, HY - 22, 3, 5, ink(T.wall, 8)); rect(hut, HX + 14, HY - 22, 1, 5, ink(T.wall, 4)); rect(hut, HX + 11, HY - 23, 5, 1, ink(M.snow, 13))
  for (const x of [HX + 2, HX + 8]) { rect(hut, x, HY - 6, 3, 4, ink(T.warm, 12)); put(hut, x + 1, HY - 6, ink(T.warm, 6)); put(hut, x + 1, HY - 5, ink(T.warm, 6)); rect(hut, x, HY - 2, 3, 1, ink(M.snow, 12)) }
  rect(hut, HX + 13, HY - 5, 3, 6, ink(T.warm, 5))
  for (let i = -3; i < 21; i++) put(hut, HX + i, HY + 1, ink(M.snow, 9))

  /* ---------- Коробка: два бока, крышка съехала назад и вверх ---------- */
  const BW = 27, BT = 46, BB = 73 // полуширина, верх, низ
  const box = layer(W, H)
  const EDGE = BX + 9 // ребро между светлой и теневой стороной
  for (let x = BX - BW; x <= BX + BW; x++) {
    const left = x < EDGE
    const u = left ? (x - (BX - BW)) / (EDGE - BX + BW) : (x - EDGE) / (BX + BW - EDGE)
    const top = Math.round(left ? BT - 2 + u * 3.4 : BT + 1.4 - u * 4.6)
    const bot = Math.round(left ? BB - 3.4 + u * 4 : BB + 0.6 - u * 6)
    for (let y = top; y <= bot; y++) {
      const v = (y - top) / (bot - top)
      let t = (left ? 9.6 - u * 0.6 : 5.6 - u * 1.2) - v * 2.6 + (noise(x * 0.22, y * 0.3 + 5) - 0.5) * 1.6
      // Узор бумаги: звёздочки-крестики.
      const px = left ? x - BX + BW : x - EDGE, py = y - Math.round(left ? u * 3.4 : 3.4 - u * 4.6)
      const a = px % 8, b = (py + (Math.floor(px / 8) & 1) * 4) % 8
      if ((a === 3 && b >= 2 && b <= 4) || (b === 3 && a >= 2 && a <= 4)) t += left ? 3.2 : 2.2
      if (y === top) t += 3; if (y === bot) t -= 2.6
      if (x === EDGE - 1) t += 2.4; if (x === EDGE) t -= 1.4
      put(box, x, y, ink(T.box, t))
    }
  }
  // Ленты на боках.
  const band = (x0, w, left) => { for (let x = x0; x < x0 + w; x++) for (let y = BT - 6; y <= BB + 2; y++) if (at(box, x, y)) put(box, x, y, ink(T.gold, (left ? 10.6 : 6.4) - (x - x0) * 0.9 - (y - BT) * 0.1 + (x === x0 ? 1.6 : 0))) }
  band(BX - 12, 6, true); band(EDGE + 7, 5, false)

  /* Крышка: приподнята и наклонена. */
  const lid = layer(W, H)
  const LA = -0.2, LC = [BX - 1, 32], ca = Math.cos(LA), sa = Math.sin(LA)
  for (let y = 10; y < 52; y++) for (let x = BX - 40; x < BX + 40; x++) {
    const dx = x + 0.5 - LC[0], dy = y + 0.5 - LC[1], u = dx * ca + dy * sa, v = -dx * sa + dy * ca
    // Борт крышки: 62 × 8, верхняя грань — узкая полоса над ним.
    if (Math.abs(u) <= 31 && v >= 0 && v < 8) {
      const left = u < 9
      let t = (left ? 11 : 6.6) - v * 0.45 + (noise(u * 0.3, v * 0.5) - 0.5) * 1.4 + (v < 1 ? 2 : 0) - (v > 7 ? 3 : 0)
      const b = (u >= -13 && u < -6) || (u >= 17 && u < 22)
      put(lid, x, y, b ? ink(T.gold, (left ? 12 : 7.4) - v * 0.4) : ink(T.box, t))
    } else if (v < 0 && v >= -5) {
      const q = -v / 5, l = -31 + q * 10, rr = 31 - q * 5
      if (u < l || u > rr) continue
      const c = Math.abs(u + 9.5 - q * 9) < 3.4 || Math.abs(u - 19 + q * 14) < 2.6
      put(lid, x, y, c ? ink(T.gold, 13 - q * 2) : ink(T.box, 12.4 - q * 2 - (u > 12 ? 1.4 : 0)))
    }
  }
  /* Бант. */
  const bow = layer(W, H)
  const bcx = BX - 2, bcy = 24
  const loop = (sx, rx, ry, tilt, base) => ell(bow, bcx + sx, bcy - 3, rx, ry, (x, y, dx, dy) => {
    const d = Math.hypot(dx, dy * 1.1), t = base - dx * 2 - dy * 3.4
    if (d < 0.46 && Math.abs(dx) < 0.5) return ink(T.gold, 2.6 + dy * 2)
    return ink(T.gold, t + (Math.sin(dx * 7 + dy * 3) > 0.5 ? -2 : 0))
  })
  loop(-9, 8.4, 6, 0, 10.6); loop(9, 8.4, 6, 0, 8.6)
  ell(bow, bcx, bcy - 2, 3.4, 3.6, (x, y, dx, dy) => ink(T.gold, 11.6 - dx * 2.4 - dy * 3))
  // Хвосты ленты по крышке.
  for (let i = 0; i < 9; i++) { rect(bow, bcx - 5 - i, bcy + 1 + (i >> 1), 3, 2, ink(T.gold, 10 - i * 0.3)); rect(bow, bcx + 3 + i, bcy + (i >> 2), 3, 2, ink(T.gold, 8 - i * 0.3)) }

  /* ---------- Мелочи у коробки ---------- */
  const fore = layer(W, H)
  const k = (m, t) => ink(m, t)
  const CK = { d: k(M.cat, 3), D: k(M.cat, 1.6), o: k(M.cat, 8), O: k(M.cat, 11), y: k(M.cat, 14), w: k(M.white, 14), W: k(M.white, 10), k: k(M.dark, 1), p: k(Q.red, 8), s: k(M.scarf, 9), S: k(M.scarf, 5), t: k(M.scarf, 13) }
  return build()

  function build() {
    const cat = sprite([
      '..O....O......',
      '..oO..oO......',
      '..OpOOpO......',
      '.oOOOOOOO.....',
      '.oOkOOkOO.....',
      '.dOOwwwOO..d..',
      '..oOwpwO...od.',
      '..SssssS....o.',
      '.dstsssSd...o.',
      '.oOwwwOoo..oo.',
      'doOwwwOoodoo..',
      'doOwwOooodd...',
      'dwwowwOodd....',
    ].map((l) => l), CK)
    const gifts = (l, x, y, w, h, m, rb) => { rect(l, x, y - h, w, h, ink(m, 7)); rect(l, x, y - h, w, 1, ink(m, 12)); rect(l, x, y - h, 1, h, ink(m, 10)); rect(l, x + w - 2, y - h + 1, 2, h - 1, ink(m, 4)); rect(l, x + (w >> 1), y - h, 1, h, ink(rb, 12)); put(l, x + (w >> 1) - 1, y - h - 1, ink(rb, 13)); put(l, x + (w >> 1) + 1, y - h - 1, ink(rb, 11)) }
    gifts(fore, 250, 76, 11, 8, Q.blu, M.white); gifts(fore, 256, 78, 9, 6, Q.grn, Q.red)
    // Следы к коробке.
    const steps = layer(W, H)
    const bulbs = []
    // Гирлянда на большой ёлке.
    for (let j = 0; j < 6; j++) for (let i = 0; i <= j + 1; i++) { const w = 1.6 + j * 1.5; bulbs.push([Math.round(261 + (i / (j + 1) * 2 - 1) * w), 31 + j * 5 + (i & 1), i + j]) }

    const beam = (g, alt) => {
      // Свет из щели: расходящиеся лучи сеткой, только по небу и лесу.
      for (let y = 0; y < 48; y++) for (let x = 168; x < W; x++) {
        const i = y * W + x, m = g.px[i] >> 8
        if (m !== M.sky && m !== T.far && m !== M.star) continue
        const dx = x - BX, dy = 50 - y, a = Math.atan2(dx, dy), d = Math.hypot(dx, dy * 1.1)
        const ray = smooth(0.3, 0.62, 0.5 + 0.5 * Math.sin(a * 12 + (alt ? 1.1 : 0.2)))
        const e = clamp(1 - d / (alt ? 64 : 58)) ** 1.1 * (0.5 + ray * 0.36) * (x < 206 && y < 23 ? 0.5 : 1)
        if (m === M.star) continue
        if (e * 5 > bay(x, y)) g.px[i] = ink(T.aur, e * 19.5 - (m === T.far ? 1 : 0))
      }
    }
    const frame = (g, alt) => {
      g.paints(mats, { a: '#ffb054', b: '#86b4ff' })
      g.base(sky)
      g.draw(land)
      for (let i = 0; i < 24; i++) { const u = i / 23, x = Math.round(lerp(165, 196, u)), y = Math.round(64 + u * u * 9) + (i & 1); const q = y * W + x; g.px[q] = (g.px[q] & 0xff00) | Math.max(0, (g.px[q] & 255) - 44) }
      beam(g, alt)
      g.draw(trees)
      for (let j = 0; j < 15; j++) { const cx = HX + 13.5 + Math.sin(j * 0.55) * 1.4 - j * j * 0.045, w = 0.8 + j * 0.16; for (let x = Math.floor(cx - w); x <= cx + w; x++) if (1 - j / 17 > bay(x, j)) g.dot(x, HY - 25 - j, ink(M.snow, 7.4 - j * 0.24)) }
      g.draw(hut)
      g.lamp('a', HX + 6, HY + 4, 14, 0.4, 0.3)
      g.lamp('a', HX + 7, HY - 3, 13, alt ? 0.34 : 0.46)
      for (const [x, y, n] of bulbs) { const on = (n + alt) % 2 === 0; g.dot(x, y, ink([T.warm, T.bulbR, T.bulbB][n % 3], on ? 14 : 4)) }
      g.lamp('a', BX, 50, 52, alt ? 0.66 : 0.54)
      g.lamp('a', BX, 74, 50, alt ? 0.62 : 0.5, 0.26)
      // Тень коробки.
      for (let y = 69; y < 78; y++) for (let x = BX - 20; x < BX + 44; x++) if (((x - BX - 8) / 34) ** 2 + ((y - 73) / 4.4) ** 2 < 1) { const q = y * W + x; g.px[q] = (g.px[q] & 0xff00) | Math.max(16, (g.px[q] & 255) - 60); g.la[q] >>= 1 }
      // Щель: самый яркий свет.
      for (let y = 34; y < 50; y++) for (let x = BX - 25; x <= BX + 25; x++) {
        const u = (x - BX) / 26, edge = (1 - Math.abs(u)) * 3.2 - (44 - y) * 0.07
        if (y < 45 && edge < 0.5) continue
        g.dot(x, y, ink(T.inner, (alt ? 14.2 : 13) - u * u * 7.5 - Math.abs(y - 43) * 0.34 + (noise(x * 0.5, y * 0.08 + alt * 4) - 0.5) * 6))
      }
      for (const [x, y, rr] of [[207, 44, 3.4], [214, 42, 4], [228, 41, 4.4], [236, 42, 3.4]]) for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const d = Math.hypot(a, b) / rr; if (d <= 1) g.dot(x + a, y + b, ink(T.gold, d > 0.72 ? 6.4 : 12.6 - (a + b) * 0.7)) }
      g.draw(box)
      for (let x = BX - BW; x <= BX + BW; x++) for (let y = BT - 4; y < BT + 20; y++) if (at(box, x, y)) { const q = y * W + x; g.la[q] = clamp(g.la[q] + (1 - (y - BT + 4) / 24) ** 1.3 * (alt ? 215 : 175), 0, 255) }
      g.draw(lid)
      for (let i = 0; i < W * H; i++) if (lid.d[i]) { const x = i % W, y = (i / W) | 0; const dx = x - LC[0], dy = y - LC[1], v = -dx * sa + dy * ca; if (v > 3) g.la[i] = clamp((v - 3) * (alt ? 46 : 36), 0, 255) }
      g.draw(bow)
      g.lamp('b', BX + 24, 14, 26, 0.3)
      // Искры над щелью.
      const sp = alt ? [[196, 35], [203, 27], [241, 14], [247, 30], [190, 45], [232, 9]] : [[193, 38], [206, 26], [239, 10], [248, 36], [199, 28], [245, 22]]
      for (const [x, y] of sp) { g.dot(x, y, ink(T.beam, 15)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, ink(T.beam, 6)) }
      g.draw(fore)
      g.lamp('a', 250, 70, 12, 0.3)
      g.draw(cat, 179, 63)
      g.lamp('a', 192, 66, 12, 0.5)
    }
    const P = 40
    const snow = (g) => {
      g.paints(mats, { a: '#ffb054', b: '#86b4ff' })
      for (let i = 0; i < 64; i++) {
        const x = Math.floor(hash(i, 51) * W), y = Math.floor(hash(i, 52) * P), z = hash(i, 53)
        if (x > 196 && x < 244 && z > 0.5) continue
        const dots = z > 0.9 && x > 150 ? [[0, 0, 15], [1, 0, 12], [0, 1, 11], [1, 1, 6]] : z > 0.7 ? [[0, 0, 13], [0, 1, 4]] : [[0, 0, 3 + z * 9]]
        for (const [a, b, c] of dots) for (const o of [0, P]) g.dot(x + a, ((y + b) % P) + o, ink(M.flake, c))
      }
    }
    return { base: (g) => frame(g, 0), a: { kind: 'diff', draw: (g) => frame(g, 1) }, b: { kind: 'free', draw: snow } }
  }
}
