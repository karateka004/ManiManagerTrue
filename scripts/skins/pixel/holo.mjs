/* Голограмма: дождливый переулок, над лавкой плывёт кит из света.
   Земля — y = 143, ниже мокрый асфальт; кит — x 150…258, y 54…104. */
export function scene({ W, H, M, layer, ink, put, at, rect, grad, line, poly, ell, sprite, stamp, trim, hash, noise, fbm, clamp, lerp, smooth, seeded, common, haze, catSit }) {
  const GY = 143
  const T = { far: 12, mid: 13, near: 14, road: 15, cool: 16, awn: 17, metal: 18, skin: 19, coat: 20, leaf: 21, rain: 22, steam: 23, pink: 24, h: 30 }
  const FOG = '#1b1746'
  const HOLO = [
    ['#05212b', '#0a4552', '#128086', '#2fc6ba', '#8af0dd', '#eafff8'],
    ['#08203e', '#0f4479', '#1f7dc0', '#4bb4ec', '#a0e2ff', '#f0fbff'],
    ['#120f3c', '#2c2482', '#5742c6', '#8b74f2', '#c4b4ff', '#f6f0ff'],
    ['#240b3a', '#551a76', '#9634b2', '#d663dc', '#f5a8f2', '#fff0fd'],
    ['#2e0b28', '#6e1d50', '#ba3c78', '#f26e9c', '#ffb0c2', '#fff0f2'],
    ['#33140f', '#783426', '#c6623e', '#fb9a66', '#ffcf9e', '#fff6e4'],
  ]
  const mats = [
    ...common({
      sky: ['#04040b', '#060614', '#090920', '#0e0c2e', '#15113e', '#1e184f', '#2a2062', '#382a76', '#493689'],
      snow: ['#10153a', '#2b376d', '#6175a6', '#bccbe2', '#eef4ff'],
      glow: ['#8a3517', '#cf6420', '#ff9a34', '#ffc65a', '#ffe7a0', '#fffbe4'],
      wood: ['#12080f', '#23101a', '#3f1d24', '#64332f', '#8e5138', '#bd7c4c'],
    }),
    { ramp: ['#0b0a22', '#100e2e', '#17143c', '#201b4b', '#2b245a', '#393069', '#4a3f7a'], take: 0.8 },
    { ramp: ['#070715', '#0b0b1f', '#11112d', '#1a193d', '#25234e', '#343162', '#494478', '#635c8f'] },
    { ramp: ['#04040c', '#080814', '#0e0e20', '#17162f', '#232140', '#343056', '#4b4570', '#6a628c'] },
    { ramp: ['#04040b', '#070813', '#0c0d1e', '#13152c', '#1d203e', '#2c3056', '#434974', '#666e9a'] },
    { ramp: ['#0e2c40', '#16566c', '#2a93a0', '#6bd2cc', '#cffbf0'], glow: true },
    { ramp: ['#240a18', '#4d1526', '#862a32', '#c24a3e', '#ec8158', '#ffbe8c'] },
    { ramp: ['#0a0b18', '#15172a', '#252a42', '#3c4460', '#5f6a86', '#90a0b6', '#ccd8e4'] },
    { ramp: ['#3a1722', '#74362f', '#b06a4c', '#e0a273', '#ffd6a4'] },
    { ramp: ['#0a0a1c', '#141430', '#202048', '#343465', '#525287', '#7c7cae'] },
    { ramp: ['#05141a', '#0a2626', '#124038', '#20624a', '#469066', '#8cc98a'] },
    { ramp: ['#1b1a44', '#332f6c', '#5a56a0', '#9a9ad8'], take: 1 },
    { ramp: ['#1d1638', '#3a2b56', '#674c74', '#a07e90', '#dcc0b4', '#fff0dc'] },
    { ramp: ['#4d1246', '#9a2470', '#ee4f92', '#ff94b4', '#ffe0e4'], glow: true },
  ]
  while (mats.length < T.h) mats.push({ ramp: ['#000000'] })
  for (const ramp of HOLO) mats.push({ ramp, glow: true })
  const LIGHT = { a: '#ff9a46', b: '#9a5cff' }
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  const bay = (x, y) => (BAY[((y & 3) << 2) | (x & 3)] + 0.5) / 16
  /** Радужная краска: u 0…1 — бирюза → персик, соседние цвета сходятся сеткой. */
  const holo = (u, tone, x, y) => {
    const k = clamp(u) * 5
    const i = Math.floor(k)
    return ink(T.h + Math.min(5, i + (k - i > bay(x + 1, y + 2) ? 1 : 0)), tone)
  }

  /* ---------- Кит ---------- */
  const SP = [[151, 78], [160, 74.5], [172, 72.5], [185, 73], [198, 75], [210, 76.3], [221, 75], [231, 71], [239, 65]]
  const UP = [2.5, 7.5, 10.5, 11.5, 10.5, 8, 5.4, 3.4, 2.2]
  const LO = [3.5, 9.5, 14, 15, 12.5, 8.6, 5, 3, 2]
  const spine = []
  for (let i = 0; i < 160; i++) {
    const k = (i / 159) * (SP.length - 1), a = Math.min(SP.length - 2, Math.floor(k)), f = k - a
    const cr = (v) => { const g = (n) => v(clamp(n, 0, SP.length - 1)); const [p0, p1, p2, p3] = [g(a - 1), g(a), g(a + 1), g(a + 2)]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3) }
    spine.push({ x: cr((n) => SP[n][0]), y: cr((n) => SP[n][1]), up: cr((n) => UP[n]), lo: cr((n) => LO[n]), s: i / 159 })
  }
  /** Яркость света в точке кита (0 — пусто) и место вдоль тела. */
  const whale = new Float32Array(W * H)
  const along = new Float32Array(W * H)
  {
    const set = (x, y, v, u) => { if (x >= 0 && y >= 0 && x < W && y < H) { const i = (y | 0) * W + (x | 0); whale[i] = v; along[i] = u } }
    const fin = (pts, u0, u1, base, rays) => {
      const l = layer(W, H)
      poly(l, pts, 1)
      const [ax, ay] = pts[0]
      const far = Math.max(...pts.map((p) => Math.hypot(p[0] - ax, p[1] - ay)))
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!l.d[y * W + x]) continue
        const d = Math.hypot(x - ax, y - ay) / far
        const edge = !at(l, x, y - 1) || !at(l, x - 1, y)
        const low = !at(l, x, y + 1) || !at(l, x + 1, y)
        const ang = Math.atan2(y - ay, x - ax)
        set(x, y, edge ? 0.95 : low ? 0.62 : base + (Math.sin(ang * rays) > 0.5 ? 0.16 : 0) - d * 0.1, lerp(u0, u1, d))
      }
    }
    // Хвост: две лопасти в повороте.
    fin([[237, 67], [239, 61], [243, 56], [248, 53], [254, 52], [252, 57], [248, 62], [244, 66]], 0.86, 1, 0.42, 30)
    fin([[237, 67], [243, 64], [250, 62], [257, 64], [263, 69], [256, 69], [249, 70], [241, 70]], 0.86, 1, 0.34, 30)
    // Спинной плавник.
    fin([[206, 71], [211, 64], [216, 61], [215, 66], [219, 71]], 0.66, 0.72, 0.4, 20)
    for (let y = 40; y < 120; y++) for (let x = 140; x < W; x++) {
      let best = 1e9, q = null
      for (const p of spine) { const d = (x + 0.5 - p.x) ** 2 + (y + 0.5 - p.y) ** 2; if (d < best) { best = d; q = p } }
      const i = spine.indexOf(q), n = spine[Math.min(159, i + 1)], m = spine[Math.max(0, i - 1)]
      const tx = n.x - m.x, ty = n.y - m.y, L = Math.hypot(tx, ty)
      const d = ((x + 0.5 - q.x) * -ty + (y + 0.5 - q.y) * tx) / L
      const over = ((x + 0.5 - q.x) * tx + (y + 0.5 - q.y) * ty) / L
      if (Math.abs(over) > 1.2 && (i === 0 || i === 159)) continue
      const v = d < 0 ? d / q.up : d / q.lo
      if (Math.abs(v) > 1) continue
      const s = q.s
      // Объём: свет сверху, кромка горит, середина глубокая.
      let b = 0.3 + 0.16 * clamp(-v) + 0.5 * Math.abs(v) ** 5
      const mouth = 0.34 + Math.sin(s * 9) * 0.06 - (s < 0.06 ? 0.2 : 0)
      const throat = s < 0.56 && v > mouth
      if (throat) {
        // Складки горла — светлые дуги вдоль тела.
        const k = (v - mouth) / (1 - mouth)
        b = 0.5 + (Math.sin(k * 21 + s * 2) > 0.1 ? 0.2 : -0.16) - smooth(0.42, 0.56, s) * 0.2 + 0.2 * k ** 4
      }
      if (s < 0.3 && Math.abs(v - mouth) < 0.06) b = 0.1
      if (d < 0 && -d > q.up - 1.3) b = 1
      // Созвездие пятен на спине.
      if (v < 0.1 && v > -0.8 && hash(x >> 1, y) > 0.94) b = Math.max(b, 0.8)
      set(x, y, clamp(b, 0.08, 1), s * 0.84)
    }
    // Бугорки на морде, глаз под веком.
    for (const [x, y] of [[155, 73], [159, 71], [164, 69], [169, 67], [157, 76], [163, 73]]) set(x, y, 0.98, 0.05)
    for (let y = 77; y < 81; y++) for (let x = 167; x < 173; x++) set(x, y, 0.06, 0.16)
    for (const [x, y, v] of [[167, 76, 0.8], [168, 75, 0.95], [169, 75, 1], [170, 75, 1], [171, 75, 0.95], [172, 76, 0.8], [169, 77, 1], [170, 77, 1], [169, 78, 1], [170, 78, 0.7], [168, 80, 0.5], [170, 81, 0.5]]) set(x, y, v, 0.16)
    // Линия рта: от носа под глаз.
    for (const [x, y] of [[151, 80], [152, 81], [153, 81], [154, 82], [155, 82], [156, 82], [157, 83], [158, 83], [159, 83], [160, 83], [161, 83], [162, 83], [163, 82], [164, 82], [165, 81], [166, 81]]) { set(x, y, 0.05, 0.1); set(x, y - 1, 0.5, 0.1); set(x, y + 1, 0.86, 0.12) }
    // Ближний грудной плавник: выгнут вперёд, кончик назад.
    fin([[178, 82], [174, 88], [171, 95], [171, 102], [174, 109], [179, 114], [185, 117], [183, 111], [182, 104], [183, 97], [186, 90], [189, 84]], 0.3, 0.6, 0.4, 22)
    for (const [x, y] of [[172, 92], [170, 97], [170, 103], [173, 109]]) set(x, y, 1, 0.45)
  }
  /** Нарисовать кита: shift — сдвиг перелива, gain — яркость. */
  const drawWhale = (l, shift, gain, dx = 0, dy = 0, scan = 0) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = whale[y * W + x]
      if (!v) continue
      let b = v * gain
      if ((y + scan) % 3 === 0) b *= 0.72
      // Сквозь тёмное видно город; хвост рассыпается на искры.
      if (b < 0.34 && b * 2.6 < bay(x, y)) continue
      const u = along[y * W + x] + (y - 76) * 0.004 + shift
      put(l, x + dx, y + dy, holo(u > 1 ? 2 - u : u < 0 ? -u : u, b * 15.5, x, y))
    }
  }

  // Стайка светящихся рыб: [x, y, рисунок, место в радуге].
  const FISH = [
    ['....23...', '..233332..3', '.3333333223', '13e3323233.', '.222332..23', '...22.....2'],
    ['..333..3', '.33333233', '3e332332.', '.2222..23'],
    ['.33..3', '3e3333', '.22..2'],
  ]
  const SHOAL = [[152, 94, 0, 0.02], [149, 88, 2, 0], [157, 103, 1, 0.12], [148, 60, 1, 0.02], [161, 56, 0, 0.16], [176, 53, 2, 0.3], [199, 56, 1, 0.45], [212, 51, 0, 0.56], [228, 57, 2, 0.72], [150, 67, 2, 0], [224, 80, 1, 0.66]]
  const fish = (l, list, shift) => {
    for (const [fx, fy, n, u] of list) FISH[n].forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return
      const hu = u + shift + i * 0.02
      put(l, fx + i, fy + j, c === 'e' ? ink(M.dark, 1) : holo(hu > 1 ? 2 - hu : hu, c === '3' ? (j < 2 ? 13.5 : 10.5) : c === '1' ? 15 : 7.5, fx + i, fy + j))
    }))
  }

  /* ---------- Город ---------- */
  const windows = (l, x, y, w, h, sx, sy, ww, wh, seed, lit, mat, tone) => {
    for (let j = 0; j * sy + wh <= h; j++) for (let i = 0; i * sx + ww <= w; i++) {
      const r = hash(i + seed * 31, j + seed * 7)
      const c = hash(j + seed, i + seed * 3)
      const wx = x + i * sx, wy = y + j * sy
      if (r < lit) {
        const m = c < 0.5 ? M.glow : c < 0.82 ? T.cool : T.pink
        rect(l, wx, wy, ww, wh, ink(m, tone + c * 3))
        if (ww > 2) { rect(l, wx, wy + wh - 1, ww, 1, ink(m, tone - 3)); if (c > 0.3) rect(l, wx + 1 + ((c * 9) | 0) % (ww - 1), wy + 1, 1, wh - 1, ink(M.dark, 4)) }
      } else { rect(l, wx, wy, ww, wh, ink(mat, 1)); put(l, wx, wy, ink(mat, 5)) }
    }
  }
  const back = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Небо темнеет влево; мгла над переулком подсвечена.
    const glow = Math.exp(-(((x - 205) / 74) ** 2) - ((y - 92) / 62) ** 2)
    const c = fbm(x * 0.02 + 7, y * 0.06, 3) - 0.5
    back.d[y * W + x] = ink(M.sky, clamp(2.3 + 2.4 * Math.exp(-(((y - 112) / 46) ** 2)) * smooth(-40, 130, x) + glow * 8.6 + c * 5 * (0.25 + glow), 0, 15))
  }
  // Дальние башни в мгле.
  const towers = [[118, 52, 14, 3], [136, 66, 12, 4], [150, 34, 15, 6], [167, 58, 11, 7], [180, 22, 17, 8], [199, 46, 13, 8], [214, 30, 12, 8], [228, 52, 14, 7]]
  for (const [x, y, w, t] of towers) {
    for (let j = y; j < GY; j++) rect(back, x, j, w, 1, ink(T.far, t - 1 + ((j - y) / (GY - y)) * 3.5))
    rect(back, x + w - 3, y, 3, GY - y, ink(T.far, t - 2.4))
    rect(back, x, y, w, 1, ink(T.far, t + 3))
    rect(back, x + 3, y - 5, 5, 5, ink(T.far, t - 1))
    rect(back, x + 5, y - 13, 1, 9, ink(T.far, t))
    for (let j = y + 4; j < GY - 8; j += 4) for (let i = x + 2; i < x + w - 4; i += 3) if (hash(i, j) < 0.36) { put(back, i, j, ink(hash(j, i) < 0.5 ? T.cool : T.pink, 2 + hash(i, j + 9) * 5)); put(back, i + 1, j, ink(T.far, t + 2)) }
  }
  // Огонёк на антенне.
  put(back, 185, 9, ink(T.pink, 11))

  const city = layer(W, H)
  // Левая сторона — тихие силуэты, гаснут к краю.
  const leftB = [[-2, 74, 24], [22, 62, 20], [42, 82, 26], [68, 58, 18], [86, 76, 24], [110, 88, 20], [130, 70, 17]]
  leftB.forEach(([x, y, w], n) => {
    const t = 1.2 + clamp((x + 20) / 52, 0, 2.6)
    for (let j = y; j < GY; j++) for (let i = Math.max(0, x); i < x + w; i++) put(city, i, j, ink(T.mid, t + smooth(96, 143, j) * 1.3 - (i > x + w - 3 ? 1.2 : 0) + (j === y ? 1.2 : 0)))
    rect(city, x + 4, y - 4, 6, 4, ink(T.mid, t))
    rect(city, x + 12, y - 9, 1, 9, ink(T.mid, t))
    for (let j = y + 5; j < GY - 10; j += 7) for (let i = x + 3; i < x + w - 4; i += 5) if (hash(i * 5, j * 3) < (x > 80 ? 0.1 : 0.05)) rect(city, i, j, 2, 3, x > 100 ? ink(hash(j, i) < 0.3 ? M.glow : T.cool, 0.5) : ink(T.mid, t + 3))
  })
  // Дом слева в глубине переулка.
  const house = (x, y, w, t, side) => {
    for (let j = y; j < GY; j++) for (let i = x; i < x + w; i++) {
      let k = t + (side * (i - x - w / 2)) / w * 2.4 + (noise(i * 0.5, j * 0.12) - 0.5) * 1.6
      if ((j - y) % 11 === 0) k -= 1.6
      put(city, i, j, ink(T.mid, k))
    }
    rect(city, x - 1, y, w + 2, 2, ink(T.mid, t + 3))
    rect(city, x - 1, y + 2, w + 2, 1, ink(T.mid, t - 2))
  }
  house(147, 92, 24, 4, 1)
  windows(city, 150, 98, 20, 30, 6, 11, 4, 6, 3, 0.4, T.mid, 1)
  for (const [x, y] of [[149, 105], [161, 116], [155, 127]]) { rect(city, x, y, 7, 1, ink(T.metal, 6)); for (let i = 0; i < 7; i += 2) rect(city, x + i, y - 3, 1, 3, ink(T.metal, 4)) }
  // Бак и антенны на крыше.
  rect(city, 152, 84, 8, 7, ink(T.mid, 5)); rect(city, 152, 84, 2, 7, ink(T.mid, 7)); rect(city, 152, 84, 8, 1, ink(T.mid, 9)); rect(city, 153, 91, 1, 2, ink(T.metal, 5)); rect(city, 158, 91, 1, 2, ink(T.metal, 5))
  house(171, 104, 22, 3.4, 1)
  windows(city, 174, 110, 18, 30, 6, 9, 3, 5, 5, 0.6, T.mid, 7)

  // Правый ближний дом: плитка, балконы, трубы, кондиционеры.
  const RX = 238
  for (let j = 0; j < GY; j++) for (let i = RX; i < W; i++) {
    let k = 5.4 - (i - RX) * 0.09 + (noise(i * 0.35, j * 0.2) - 0.5) * 1.8
    if (i === RX) k = 9
    if (i === RX + 1) k = 7
    if ((j - 6) % 24 === 0) k += 2.4
    if ((j - 6) % 24 === 1) k -= 2.4
    put(city, i, j, ink(T.near, k))
  }
  // Жильцы: у каждого окна 9 × 13 своя история.
  const G = (t) => ink(M.glow, t), D = ink(M.dark, 3)
  const room = (x, y, kind) => {
    const w = 9, h = 13
    rect(city, x - 1, y - 1, w + 2, h + 2, ink(T.near, 1)); rect(city, x - 1, y + h + 1, w + 2, 1, ink(T.near, 11))
    if (kind === 'off') { grad(city, x, y, w, h, T.near, 3, 1); line(city, x + 1, y + 6, x + 6, y + 1, ink(T.near, 7)); line(city, x + 2, y + 8, x + 8, y + 2, ink(T.near, 5)); return }
    if (kind === 'tv') { grad(city, x, y, w, h, T.cool, 7, 2); rect(city, x + 1, y + 4, 4, 3, ink(T.cool, 15)); rect(city, x + 5, y + 6, 3, 7, D); rect(city, x + 5, y + 4, 2, 2, D); return }
    grad(city, x, y, w, h, M.glow, kind === 'dim' ? 4 : 8.4, kind === 'dim' ? 1 : 3)
    if (kind === 'lamp') { rect(city, x + 4, y, 1, 3, D); rect(city, x + 3, y + 3, 3, 1, G(15)); rect(city, x + 2, y + 4, 5, 1, G(14)); rect(city, x + 1, y + 9, 7, 1, ink(M.wood, 5)); rect(city, x + 3, y + 7, 2, 2, D) }
    if (kind === 'books') for (const j of [3, 7, 11]) { rect(city, x, y + j, w, 1, ink(M.wood, 4)); for (let i = 0; i < w; i++) if (hash(x + i, y + j) > 0.3) rect(city, x + i, y + j - 2, 1, 2, ink(hash(i, j) < 0.5 ? T.awn : T.leaf, 5 + hash(j, i) * 5)) }
    if (kind === 'man') { rect(city, x + 3, y + 3, 3, 3, D); rect(city, x + 2, y + 6, 5, 7, D); put(city, x + 7, y + 7, D); put(city, x + 7, y + 8, G(15)) }
    if (kind === 'cat') { rect(city, x + 2, y + 9, 4, 4, D); rect(city, x + 2, y + 7, 3, 2, D); put(city, x + 2, y + 6, D); put(city, x + 4, y + 6, D); rect(city, x + 6, y + 8, 1, 5, D) }
    if (kind === 'curt' || kind === 'dim') { rect(city, x, y, 2, h, ink(T.awn, 8)); rect(city, x + 7, y, 2, h, ink(T.awn, 6)); rect(city, x + 2, y, 1, h - 3, ink(T.awn, 5)); rect(city, x, y, w, 1, ink(T.awn, 10)) }
    if (kind === 'plant') { rect(city, x + 3, y + 10, 3, 3, ink(T.awn, 7)); for (const [i, j] of [[4, 9], [4, 8], [3, 7], [5, 7], [2, 6], [6, 6], [4, 6], [4, 5], [1, 7], [7, 7], [3, 4], [5, 4]]) put(city, x + i, y + j, ink(T.leaf, 6 + (i % 3) * 2)) }
    rect(city, x + 4, y, 1, h, ink(M.dark, 5))
  }
  const rooms = [['off', 'lamp', 'off'], ['curt', 'off', 'tv'], ['off', 'tv', 'plant'], ['man', 'books', 'off'], ['cat', 'dim', 'lamp']]
  rooms.forEach((row, f) => row.forEach((k, i) => room(245 + i * 12, 10 + f * 24, k)))
  for (let f = 0; f < 5; f++) {
    const y = 27 + f * 24
    // Балкон: плита, прутья, жизнь на нём.
    rect(city, 242, y, 28, 2, ink(T.metal, 7)); rect(city, 242, y + 2, 28, 2, ink(T.near, 0))
    rect(city, 242, y - 7, 28, 1, ink(T.metal, 8))
    for (let i = 242; i < W; i += 3) rect(city, i, y - 6, 1, 6, ink(T.metal, 4))
    if (f % 2) for (const px of [243, 259]) { ell(city, px + 3, y - 8, 4, 3, (x, yy, dx, dy) => (hash(x, yy) > 0.25 ? ink(T.leaf, 8 - dy * 4) : 0)); rect(city, px, y - 6, 6, 3, ink(T.awn, 5)); if (hash(px, y) > 0.3) put(city, px + 1, y - 9, ink(T.pink, 11)) } else { rect(city, 254, y - 8, 10, 8, ink(T.metal, 5)); rect(city, 254, y - 8, 10, 1, ink(T.metal, 9)); ell(city, 259, y - 4, 3, 3, ink(T.metal, 1)); line(city, 257, y - 5, 260, y - 3, ink(T.metal, 7)) }
  }
  // Первый этаж: автомат с напитками и дверь.
  rect(city, 243, 128, 13, 15, ink(T.metal, 5)); rect(city, 243, 128, 13, 1, ink(T.metal, 11)); rect(city, 243, 128, 1, 15, ink(T.metal, 9))
  rect(city, 245, 130, 8, 7, ink(T.cool, 7)); rect(city, 245, 139, 5, 2, ink(T.near, 1)); rect(city, 253, 131, 2, 3, ink(T.pink, 8)); put(city, 253, 136, ink(M.glow, 12))
  for (const j of [130, 134]) { for (let i = 0; i < 4; i++) { const m = [T.awn, T.leaf, M.glow, T.pink][(i + j) % 4]; rect(city, 245 + i * 2, j + 1, 1, 2, ink(m, 11)) } rect(city, 245, j + 3, 8, 1, ink(T.cool, 13)) }
  rect(city, 260, 126, 10, 17, ink(M.wood, 4)); rect(city, 262, 128, 8, 6, ink(M.glow, 7)); rect(city, 262, 131, 8, 1, ink(M.wood, 4)); rect(city, 258, 124, 12, 2, ink(T.awn, 7)); rect(city, 258, 124, 12, 1, ink(T.awn, 11))
  // Водосток и провода.
  rect(city, RX + 3, 0, 2, GY, ink(T.metal, 5)); rect(city, RX + 3, 0, 1, GY, ink(T.metal, 9))
  for (let j = 9; j < GY; j += 21) rect(city, RX + 2, j, 4, 2, ink(T.metal, 7))
  const wire = (x0, y0, x1, y1, sag, t) => { for (let i = 0; i <= 60; i++) { const k = i / 60; put(city, lerp(x0, x1, k), lerp(y0, y1, k) + Math.sin(k * Math.PI) * sag, ink(T.near, t)) } }
  wire(147, 94, 238, 46, 16, 4); wire(139, 70, 238, 33, 20, 3)

  // Вывеска на кронштейне: миска лапши из трубок.
  rect(city, 222, 86, 17, 1, ink(T.metal, 8)); rect(city, 225, 86, 1, 4, ink(T.metal, 6)); rect(city, 235, 86, 1, 4, ink(T.metal, 6))
  rect(city, 222, 89, 17, 15, ink(T.near, 2)); rect(city, 222, 89, 17, 1, ink(T.metal, 7)); rect(city, 222, 89, 1, 15, ink(T.metal, 6)); rect(city, 222, 103, 17, 1, ink(T.metal, 3))
  stamp(city, sprite(['...a..a......', '..a..a...a...', '...a..a.a....', '........a..y.', '.......a.yy..', 'pppppppppppp.', 'p.y.y.y.y..p.', '.p........p..', '..p......p...', '...pppppp....'], { a: ink(T.cool, 11), y: ink(M.glow, 12), p: ink(T.pink, 9) }), 224, 92)

  /* ---------- Лавка ---------- */
  const shop = layer(W, H)
  const sx = 190, sw = 49, roof = 112
  // Задняя стена в тёплом свете, полки с мисками и бутылками.
  grad(shop, sx + 2, roof + 6, sw - 4, 20, T.awn, 5, 3)
  for (const y of [roof + 12, roof + 18]) {
    rect(shop, sx + 4, y, sw - 8, 1, ink(M.wood, 9))
    for (let x = sx + 5; x < sx + sw - 6; x += 3) {
      const k = hash(x, y)
      const m = k < 0.3 ? T.cool : k < 0.55 ? T.leaf : k < 0.8 ? M.white : T.awn
      const h = 2 + ((k * 7) | 0) % 3
      rect(shop, x, y - h, 2, h, ink(m, 7)); put(shop, x, y - h, ink(m, 12))
    }
  }
  // Повар: белый колпак, фартук, рука с половником.
  const cook = sprite([
    '..WWWW...',
    '.WWWWWw..',
    '.WWWWww..',
    '.wwwwww..',
    '..fFFf...',
    '..FkFk...',
    '..fFFf...',
    '.rrwwrr..',
    'rRRwwRRr.',
    'rRWWWWRrf',
    'rRWWWWR.f',
    'f.WWWW..m',
    '..WWWW..m',
  ], { W: ink(M.white, 13), w: ink(M.white, 8), f: ink(T.skin, 6), F: ink(T.skin, 11), k: ink(M.dark, 1), r: ink(T.coat, 5), R: ink(T.coat, 9), m: ink(T.metal, 13) })
  stamp(shop, cook, sx + 21, roof + 9)
  // Котёл.
  rect(shop, sx + 30, roof + 19, 9, 6, ink(T.metal, 8)); rect(shop, sx + 30, roof + 19, 2, 6, ink(T.metal, 12)); rect(shop, sx + 29, roof + 18, 11, 1, ink(T.metal, 14))
  // Прилавок.
  rect(shop, sx, roof + 24, sw, 2, ink(M.wood, 14)); rect(shop, sx, roof + 26, sw, 1, ink(M.wood, 3))
  for (let y = roof + 27; y < GY + 1; y++) for (let x = sx + 1; x < sx + sw - 1; x++) put(shop, x, y, ink(M.wood, ((x - sx) % 6 === 0 ? 3 : 8) - (y - roof - 27) * 0.4 + hash(x >> 1, y >> 2)))
  for (const x of [sx + 5, sx + 13]) { rect(shop, x, roof + 21, 5, 2, ink(M.white, 12)); rect(shop, x + 1, roof + 23, 3, 1, ink(M.white, 6)); rect(shop, x + 1, roof + 20, 3, 1, ink(T.awn, 11)) }
  // Столбы.
  for (const x of [sx, sx + sw - 2]) { rect(shop, x, roof + 4, 2, GY - roof - 4, ink(M.wood, 6)); rect(shop, x, roof + 4, 1, GY - roof - 4, ink(M.wood, 11)) }
  // Навес полосами, фестоны.
  for (let y = 0; y < 9; y++) for (let x = -3 - (y >> 1); x < sw + 3 + (y >> 1); x++) {
    const u = Math.floor((x - sw / 2) * (1 - y * 0.012) / 5 + 100)
    const red = u & 1
    if (y > 6 && ((x + 200) % 5 === 0)) continue
    put(shop, sx + x, roof - 3 + y, ink(red ? T.awn : M.white, (red ? 10 : 9.5) - y * 0.7 + (y === 0 ? 3 : 0) - (x > sw * 0.7 ? 1.6 : 0)))
  }
  rect(shop, sx - 2, roof - 5, sw + 4, 2, ink(T.metal, 7)); rect(shop, sx - 2, roof - 5, sw + 4, 1, ink(T.metal, 11))
  // Фонарики под навесом.
  const lan = sprite(['.kk.', 'aBBa', 'BCCB', 'BCCB', 'aBBa', '.kk.', '.r..'], { k: ink(M.dark, 5), a: ink(M.glow, 4), B: ink(M.glow, 8), C: ink(M.glow, 13), r: ink(T.awn, 9) })
  for (const x of [sx + 2, sx + 12, sx + 41]) stamp(shop, lan, x, roof + 6)
  // Проектор на крыше: линза смотрит вверх.
  rect(shop, sx + 20, roof - 8, 13, 3, ink(T.metal, 6)); rect(shop, sx + 20, roof - 8, 13, 1, ink(T.metal, 12)); rect(shop, sx + 23, roof - 9, 7, 1, ink(T.metal, 4))
  rect(shop, sx + 24, roof - 10, 5, 1, ink(T.h, 15))
  put(shop, sx + 21, roof - 7, ink(T.pink, 9)); put(shop, sx + 31, roof - 7, ink(T.cool, 10))
  const stall = trim(shop)

  /* ---------- Люди ---------- */
  // Гость на табурете, спиной.
  const guest = sprite([
    '..hhh...',
    '.hhhhh..',
    '.hhhhs..',
    '..hss...',
    '.CCCCc..',
    'CCCCCCc.',
    'CCCCCCcc',
    'CCcCCCcs',
    '.CcCCCc.',
    '.pppppp.',
    '.kkkkkk.',
    '..k.pp..',
    '..k..pp.',
    '..k..p..',
    '.kkk.bb.',
  ], { h: ink(M.dark, 6), s: ink(T.skin, 9), C: ink(T.leaf, 9), c: ink(T.leaf, 5), p: ink(T.coat, 4), k: ink(T.metal, 7), b: ink(M.wood, 7) })
  // Прохожий с зонтом: голова задрана к киту.
  const walker = sprite([
    '.........t.........',
    '......ttTTTtt......',
    '....tTTTtTTtTTt....',
    '..tTTTTtTTTtTTTtt..',
    '.tTTTTtTTTTTtTTTtt.',
    'tTTTTTtTTTTTtTTTTtt',
    'tt..tt..m...tt..ttt',
    't.......m.........t',
    '........m..........',
    '.....hhhm..........',
    '....hhhhm..........',
    '....hhssm..........',
    '....hsssm..........',
    '.....RRRm..........',
    '....RRRRRr.........',
    '...yYYYYym.........',
    '...yYYYYYs.........',
    '..yyYYYYym.........',
    '..yyYYYYy..........',
    '..yyYYYyy..........',
    '..yYYYYyy..........',
    '..yYYYYyyy.........',
    '.yyYYYYyyy.........',
    '.yyYYYyyyy.........',
    '...kkk.kk..........',
    '...kk..kk..........',
    '...kk..kk..........',
    '..bbb.bbb..........',
  ], { t: ink(T.h + 2, 7), T: ink(T.h + 2, 10), m: ink(T.metal, 11), h: ink(M.wood, 7), s: ink(T.skin, 11), f: ink(T.skin, 13), R: ink(T.cool, 9), r: ink(T.cool, 5), y: ink(T.coat, 7), Y: ink(T.coat, 11), k: ink(T.coat, 8), b: ink(T.metal, 9) })
  // Ребёнок в жёлтом дождевике показывает на кита.
  const kid = sprite([
    '..yyy...',
    '.yYYYy..',
    '.yYssy.Y',
    '.yyssyYs',
    '..yyyYY.',
    '.yYYYy..',
    '.yYYYy..',
    '.yYYYy..',
    'yyYYYyy.',
    '..k.k...',
    '..k.k...',
    '.RR.RR..',
  ], { y: ink(M.glow, 5), Y: ink(M.glow, 9), s: ink(T.skin, 11), k: ink(T.coat, 8), R: ink(T.awn, 9) })

  /* ---------- Кадр ---------- */
  const road = layer(W, H)
  for (let y = GY; y < H; y++) for (let x = 0; x < W; x++) {
    const d = y - GY
    let t = d < 4 ? 5 - d * 0.5 : 2.6 + (noise(x * 0.12, y * 0.7) - 0.5) * 3
    if (d === 4) t = 7.5
    if (d === 5) t = 1
    if (d < 4 && (x + d * 2) % 13 === 0) t -= 2
    t *= 0.28 + 0.72 * smooth(110, 190, x)
    road.d[y * W + x] = ink(T.road, t)
  }
  const beam = (g, shift, gain) => {
    // Луч проектора: конус редеет сеткой, по краям — кромки.
    const cx = sx + 26, y0 = roof - 11
    for (let y = y0; y > 62; y--) {
      const k = (y0 - y) / (y0 - 62)
      const wl = 2 + k * 62, wr = 2 + k * 26
      for (let x = Math.floor(cx - wl); x <= cx + wr; x++) {
        const e = x < cx ? (cx - x) / wl : (x - cx) / wr
        const ray = noise((x < cx ? -e : e) * 9 + 20, 3)
        const v = (0.16 + 0.55 * (1 - k) ** 1.6) * (1 - e * 0.5) * (0.55 + ray * 0.9) * gain + (e > 0.93 ? 0.1 : 0)
        if (v > bay(x, y)) g.dot(x, y, holo(0.34 + (x < cx ? -e * 0.34 : e * 0.5) + shift, 2 + v * 11, x, y))
      }
    }
  }
  const frame = (g, o) => {
    g.paints(mats, LIGHT)
    g.base(back)
    g.draw(city)
    // Тёплый туман от лавки, холодный от кита.
    g.lamp('b', 198, 76, 62, 0.5)
    g.lamp('b', 166, 82, 40, 0.3)
    g.lamp('b', 246, 64, 26, 0.5)
    g.lamp('b', 230, 97, 15, 0.4)
    g.lamp('b', 249, 134, 16, 0.45)
    const wl = layer(W, H)
    fish(wl, SHOAL.slice(0, 3), o.shift)
    beam(g, o.shift, o.gain)
    drawWhale(wl, o.shift, o.gain, 0, 0, o.scan)
    g.draw(wl)
    g.draw(stall)
    g.draw(catSit, sx + 1, roof - 23)
    g.lamp('b', sx + 12, roof - 14, 20, 0.3)
    for (const x of [sx + 4, sx + 14, sx + 43]) g.lamp('a', x, roof + 10, 15, 0.55)
    g.lamp('a', sx + 26, roof + 20, 30, 0.4)
    g.draw(guest, sx + 8, GY - 14)
    g.lamp('a', sx + 16, GY - 12, 12, 0.35)
    // Пар над котлом.
    for (let i = 0; i < 34; i++) { const k = i / 34; const x = sx + 34 + Math.sin(k * 9) * 2.4 + (hash(i, 3) - 0.5) * 5 * k; if (hash(i, 8) > 0.25 + k * 0.4) g.dot(x, roof + 16 - k * 9, ink(T.steam, 10 - k * 5)) }
    // Земля и отражения.
    const save = g.px.slice(0, GY * W)
    for (let y = GY; y < H; y++) for (let x = 0; x < W; x++) { g.px[y * W + x] = road.d[y * W + x]; g.la[y * W + x] = 0; g.lb[y * W + x] = 0 }
    for (let y = GY + 5; y < H; y++) for (let x = 120; x < W; x++) {
      const d = y - GY - 5
      const wob = Math.round(Math.sin(d * 1.7 + x * 0.03) * 1.1 + Math.sin(d * 0.6) * 0.8)
      const px = clamp(x + wob, 0, W - 1)
      const wet = 0.45 + 0.55 * noise(x * 0.05 + 3, y * 0.5 + 5)
      // Лужа: в ней весь кит, сжатый и дрожащий.
      const pu = ((x - 197) / 60) ** 2 + ((y - 159) / 8.5) ** 2 + (noise(x * 0.11, y * 0.3) - 0.5) * 0.35
      if (pu < 1) {
        const ky = 108 - (y - 152) * 3.5
        let wv = 0, u = 0
        for (let q = 0; q < 3; q++) { const i = Math.round(ky - q) * W + px; wv += whale[i] / 3; u = Math.max(u, along[i]) }
        g.dot(x, y, wv > 0.16 && hash(y, px >> 3) > 0.08 ? holo(u + o.shift, 2 + wv * 9 * o.gain - (y & 1) * 2, x, y) : ink(T.road, 6.2 - pu * 3.6 - (y & 1) + (noise(x * 0.2, y * 1.3) > 0.72 ? 3 : 0)))
        continue
      }
      const v = save[(GY - 1 - Math.floor(d * 1.45)) * W + px]
      const m = v >> 8
      const k = (v & 255) / 16
      if (k > 5 && m !== M.sky && m !== T.mid && wet > bay(x, y) * 0.9) g.dot(x, y, ink(m, k * 0.7 - d * 0.16 - (y & 1) * 1.5))
    }
    g.lamp('a', sx + 24, GY + 2, 44, 0.85, 0.34)
    g.lamp('b', 176, GY + 9, 56, 0.5, 0.36)
    const under = (spr, x, y) => { for (let j = 0; j < spr.h * 0.62; j++) for (let i = 0; i < spr.w; i++) { const v = at(spr, i, spr.h - 1 - Math.floor(j / 0.62)); if (v && y + j < H && bay(i, j) > 0.1 + j * 0.02) g.dot(x + i + Math.round(Math.sin(j * 1.6) * 0.8), y + j, (v & 0xff00) | Math.max(0, (v & 255) * 0.55 - (j & 1) * 20)) } }
    under(walker, 160, GY + 8); under(kid, 173, GY + 8)
    g.draw(walker, 160, GY - 20)
    g.draw(kid, 173, GY - 4)
    g.lamp('b', 168, GY - 8, 15, 0.35)
    g.lamp('a', 182, GY - 4, 12, 0.3)
    // Дождь: короткие косые штрихи, только там, где есть свет.
    for (let i = 0; i < 120; i++) {
      const x = 120 + hash(i, 41) * 150, y = hash(i, 42) * GY, n = 2 + hash(i, 43) * 4
      for (let k = 0; k < n; k++) { const qx = (x - k * 0.34) | 0, qy = (y + k) | 0; const c = g.px[qy * W + qx] >> 8; if (c === M.sky || c === T.far || c === T.mid || c === T.near) g.dot(qx, qy, ink(T.rain, 3 + hash(i, 44) * 7)) }
    }
  }
  return {
    base: (g) => frame(g, { shift: 0, gain: 1, scan: 0 }),
    a: { kind: 'diff', draw: (g) => frame(g, { shift: 0.2, gain: 1.12, scan: 1 }) },
    b: { kind: 'free', draw: (g) => { g.paints(mats, LIGHT); const l = layer(W, H)
      fish(l, SHOAL.slice(3), 0)
      // Искры вокруг кита и блик по хребту.
      for (let i = 0; i < 54; i++) {
        const k = hash(i, 61), q = spine[(k * 159) | 0]
        const up = hash(i, 62) < 0.6
        const y = up ? q.y - q.up - 2 - hash(i, 63) ** 1.6 * 12 : q.y + q.lo + 2 + hash(i, 63) * 9
        const t = 6 + hash(i, 64) * 9
        put(l, q.x, y, holo(k * 0.9, t, 0, 0))
        if (t > 13.4) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(l, q.x + a, y + b, holo(k * 0.9, 7, 0, 0))
      }
      for (const q of spine) if (q.s > 0.1 && q.s < 0.8 && Math.sin(q.s * 23) > -0.2) put(l, q.x, q.y - q.up * 0.72, holo(q.s * 0.84, 14, 0, 0))
      g.draw(l)
    } },
  }
}
