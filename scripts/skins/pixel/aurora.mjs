/* «Северное сияние»: озеро, избушка на мысу, лодка у мостков, человек с псом смотрят вверх.
   a — вторая форма сияния и её отражение; b — блики воды, звёзды, огонь в окне. */
export function scene({ W, H, Stage, layer, ink, put, at, shade, rect, line, poly, ell, sprite, stamp, hash, noise, seeded, clamp, lerp, smooth, rim, M, common, pine, mount, Q, THING_RAMPS }) {
  const T = { green: 12, violet: 13, rock: 14, ice: 15, rock2: 16, ice2: 17, log: 18, warm: 19, roof: 20, near: 21, nearSnow: 22, boat: 23, sil: 24, stone: 25, fog: 26, water: 27 }
  const mats = [
    ...common({
      sky: ['#02060f', '#040a18', '#061122', '#08192d', '#0b2239', '#0f2d46', '#163b54', '#214d63', '#326273'],
      snow: ['#050f1e', '#08182a', '#0d2438', '#153449', '#22495d', '#365f71', '#527b88', '#7a9da3', '#aac3c0', '#dbe8de', '#f7faf0'],
      pine: ['#030b14', '#05131d', '#081d27', '#0d2a31', '#153a3c', '#214f49', '#356a58'],
      wood: ['#0b0a14', '#18121d', '#2b1d27', '#452d31', '#67453c', '#8f644a', '#bb8c62'],
    }),
    { ramp: ['#052028', '#08353a', '#0c524c', '#16785f', '#2ba377', '#5fd097', '#a8f0bf', '#e6fde2'], glow: true },
    { ramp: ['#0a1430', '#171d48', '#2b2762', '#47327c', '#6c4394', '#9a5ea8', '#cb8abd', '#f2c2d6'], glow: true },
    { ramp: ['#050f20', '#08182b', '#0d2337', '#143144', '#1e4253', '#2c5664', '#426f78'] },
    { ramp: ['#0b2034', '#123046', '#1c4459', '#2c5c6e', '#457a86', '#6c9da0', '#9fc4bd', '#d4e9da'] },
    { ramp: ['#081a2c', '#0c2337', '#122f43', '#1a3d50', '#254d5e', '#355f6c'], take: 0.6 },
    { ramp: ['#0d273a', '#143549', '#1f485a', '#305f6d', '#487983', '#68959a'], take: 0.6 },
    { ramp: ['#120d17', '#241824', '#3c2730', '#5a3a38', '#7e5543', '#a67653', '#d09f6c', '#f0cb92'] },
    { ramp: ['#47181c', '#7c2f1e', '#bb561f', '#ec8a2e', '#ffb74c', '#ffd774', '#ffeeb0', '#fffbe4'], glow: true },
    { ramp: ['#0d101d', '#181a2a', '#272738', '#3a3747', '#534d59', '#746c70'] },
    { ramp: ['#02060d', '#030912', '#040e18', '#06141d', '#0a1e27', '#122d33', '#1f433f'] },
    { ramp: ['#040c19', '#071524', '#0b2031', '#122f41', '#1e4454', '#345f6b', '#578489', '#8db3ae', '#cfe2d6'] },
    { ramp: ['#170b12', '#30161a', '#542523', '#82392b', '#b05a37', '#d8884d', '#f2bd7c'] },
    { ramp: ['#03060c', '#070c15', '#0e1622', '#182433', '#273848', '#3e5462'] },
    { ramp: ['#0a0e19', '#141a28', '#222b3a', '#354050', '#4f5b68', '#728088'] },
    { ramp: ['#0b2133', '#123043', '#1b4253', '#295663', '#3c6d76', '#568889'], take: 0.5 },
    { ramp: ['#030a15', '#05111f', '#081a2b', '#0c2538', '#123347', '#1c4659', '#2f6070', '#4f838a', '#86b3ad', '#cbe6d4'] },
  ]
  for (const [m, ramp] of THING_RAMPS) mats[m] = { ramp }
  for (let i = 1; i < 46; i++) mats[i] ??= { ramp: ['#000000'] }

  const SH = 126 // дальний берег
  /* ---------- Небо и звёзды ---------- */
  const sky = layer(W, H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kx = smooth(40, 210, x)
    put(sky, x, y, ink(M.sky, clamp(0.8 + clamp(y / SH) ** 1.7 * lerp(4.4, 9.5, kx) + (noise(x * 0.02, y * 0.05) - 0.5) * 1.6, 0, 15)))
  }
  const r = seeded(19)
  const stars = []
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() ** 1.35 * 104), b = r()
    if (x < 160 && y > 66 && b < 0.85) continue
    stars.push([x, y, x < 160 ? b * 4.5 : b > 0.86 ? 14 : b * 8])
  }

  /* ---------- Сияние: лента со складками, из каждой точки — луч вверх ---------- */
  const curtains = (ph) => {
    const I = new Float32Array(W * H), V = new Float32Array(W * H)
    const C = [
      // дальняя: высокая, бледная, уходит влево
      { n: 1800, x: (s) => 290 - s * 250 + 13 * Math.sin(s * 9 + 1.6 + ph * 0.6), y: (s) => 66 - 16 * s + 7 * Math.sin(s * 7.5 + ph * 0.7), h: 40, k: 0.34, sd: 40, viol: 0.25 },
      // главная: крупная складка — ближний виток ниже дальнего
      { n: 3200, x: (s) => 292 - s * 140 + 27 * Math.sin(s * 9.6 + 0.9 + ph * 0.34), y: (s) => 84 + 12 * Math.sin(s * 9.6 - 0.5 + ph * 0.34) + 5 * Math.sin(s * 21 + ph * 1.3) - 10 * s, h: 58, k: 0.66, sd: 7, viol: 0.4 },
    ]
    for (const c of C) for (let i = 0; i < c.n; i++) {
      const s = i / c.n
      const x = Math.floor(c.x(s)), yf = c.y(s)
      if (x < 0 || x >= W) continue
      const fine = noise(s * 120 + ph * 5, c.sd), mid = noise(s * 38 - ph * 2, c.sd + 3), big = noise(s * 8 + ph * 0.8, c.sd + 9)
      const ray = (0.12 + fine ** 1.6 * 0.6 + mid ** 1.5 * 0.95) * (0.3 + big)
      const hh = c.h * (0.38 + mid * 0.62 + fine * 0.3)
      const slope = Math.abs(c.x(s + 0.002) - c.x(s)) / 0.002 / W // на сгибе ленты свет не слипается в столб
      const env = smooth(0, 0.08, s) * (1 - smooth(0.8, 1, s)) * lerp(0.05, 1, smooth(96, 190, x))
      const a = c.k * ray * env * (W / c.n) * 2.3 * (0.07 + slope * smooth(0, 1.05, slope) * 1.12)
      for (let q = -2; q < hh; q++) {
        const y = Math.round(yf - q)
        if (y < 0 || y >= SH) continue
        const u = q / hh
        const v = a * (q < 0 ? 0.34 : q < 3 ? 0.8 + q * 0.1 : (1 - u) ** 1.5 * 1.1)
        I[y * W + x] += v
        V[y * W + x] += v * (q < 0 ? 0.9 : smooth(c.viol * 0.5, c.viol + 0.42, u))
      }
    }
    return { I, V }
  }
  const AUR = [curtains(0), curtains(1.5)]
  const TH = [0.1, 0.6, 0.25, 0.75, 0.85, 0.35, 0.95, 0.45, 0.28, 0.8, 0.15, 0.65, 0.98, 0.5, 0.88, 0.38]
  const drawAurora = (g, n) => {
    const { I, V } = AUR[n]
    for (let y = 0; y < SH; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x
      // мягкое сглаживание вбок: лучи без дыр
      const v = I[i] * 0.5 + ((x ? I[i - 1] : 0) + (x < W - 1 ? I[i + 1] : 0)) * 0.25
      if (v < 0.07) continue
      const q = V[i] / (I[i] + 1e-6)
      const t = 15.4 * (1 - Math.exp(-v * 0.78))
      if (t < 1 + TH[((y & 3) << 2) | (x & 3)] * 1.6) continue
      g.px[i] = ink(q > 0.32 + TH[((y & 3) << 2) | (x & 3)] * 0.32 ? T.violet : T.green, Math.min(15, t))
    }
  }

  /* ---------- Горы и дальний берег ---------- */
  const land = layer(W, H)
  const fade = (l, from = 0) => { for (let i = from; i < l.d.length; i++) { const v = l.d[i]; if (v) { const k = lerp(0.16, 1, smooth(70, 205, i % W)); l.d[i] = (v & 0xff00) | Math.round((v & 255) * k) } } }
  for (const [x, h, half, sd] of [[62, 24, 34, 5], [104, 30, 36, 17], [146, 36, 36, 29], [252, 42, 40, 41]]) stamp(land, mount(h, half, sd, h * 0.6, T.rock2, T.ice2), Math.round(x - half), SH - h)
  for (const [x, h, half, sd] of [[212, 47, 42, 13], [172, 36, 33, 51], [126, 21, 30, 61], [88, 15, 30, 71]]) stamp(land, mount(h, half, sd, h * 0.62, T.rock, T.ice), Math.round(x - half), SH - h + 1)
  for (let i = 0; i < land.d.length; i++) if (land.d[i] >> 8 === T.ice) land.d[i] = (T.ice << 8) | Math.round((land.d[i] & 255) * 0.74)
  fade(land)
  for (let y = SH - 12; y < SH; y++) for (let x = 0; x < W; x++) if (hash(x, y) * 0.4 + noise(x * 0.05, y * 0.35) * 0.6 < (y - SH + 12) / 15) put(land, x, y, ink(T.fog, lerp(1, 7, smooth(70, 220, x))))
  const wood = layer(W, H)
  for (let i = 0; i < 74; i++) { const x = Math.round(hash(i, 3) * (W + 8)) - 4; pine(wood, x, SH + 1, 5 + hash(i, 4) * 6 + smooth(140, 250, x) * 7, i + 2, M.pine, M.snow, 0.22) }
  rect(wood, 0, SH - 1, W, 1, ink(M.snow, 7))
  fade(wood)

  /* ---------- Мыс с избушкой ---------- */
  const cape = layer(W, H)
  const edge = (x) => x < 196 ? 999 : 140 + Math.sqrt(clamp((x - 196) / 74)) * 16 + (noise(x * 0.16, 3) - 0.5) * 3
  const crest = (x) => 139 - Math.sqrt(clamp((x - 196) / 60)) * 8 + (noise(x * 0.09, 8) - 0.5) * 2
  for (let x = 196; x < W; x++) {
    const a = Math.round(crest(x)), b = Math.round(edge(x))
    for (let y = a; y <= b; y++) {
      const d = y - a
      let t = 7.4 - d * 0.16 + (noise(x * 0.07 + 2, y * 0.34) - 0.5) * 3.4 + (d < 1 ? 2.6 : 0)
      if (y > b - 2) t = y === b ? 2 : 4.4 // подмытая кромка
      put(cape, x, y, ink(M.snow, t))
    }
  }
  // Камни у воды в снежных шапках.
  for (const [x, y, rx, ry] of [[201, 143, 3.4, 2], [219, 150.5, 4, 2.4], [236, 154, 3, 1.8], [244, 155, 4.4, 2.6], [196, 141, 2, 1.3]]) ell(cape, x, y, rx, ry, (px, py, dx, dy) => dy < -0.25 ? ink(M.snow, 11 - dx * 2) : ink(T.stone, 7 - dx * 3 - dy * 3))

  const back = layer(W, H)
  for (const [x, y, h, s] of [[203, 134, 22, 3], [252, 132, 40, 8], [261, 133, 47, 12], [209, 133, 30, 15], [244, 131, 33, 21], [232, 131, 26, 24]]) pine(back, x, y, h, s, M.pine, M.snow, 0.5)

  const K = (m, t) => ink(m, t)
  const hut = layer(W, H)
  const hx = 212, hb = 138, ev = 121, pk = 108 // щипец слева, длинная стена справа
  for (let y = pk; y < hb; y++) for (let x = hx; x < hx + 15; x++) {
    if (y < ev && Math.abs(x + 0.5 - hx - 7.5) > ((y - pk) / (ev - pk)) * 7.6 + 0.4) continue
    const logs = (y - pk) % 3
    put(hut, x, y, K(T.log, logs === 0 ? 8 : logs === 1 ? 6.4 : 3.4))
  }
  for (let y = ev; y < hb; y++) for (let x = hx + 15; x < hx + 36; x++) { const q = (y - pk) % 3; put(hut, x, y, K(T.log, (q === 0 ? 6 : q === 1 ? 4.6 : 2.2) - (y < ev + 2 ? 2 : 0))) }
  for (let y = ev; y < hb; y += 3) { rect(hut, hx - 1, y, 2, 2, K(T.log, 10)); rect(hut, hx + 14, y, 2, 2, K(T.log, 9)); rect(hut, hx + 35, y, 2, 2, K(T.log, 5)) }
  // Крыша: скат к нам, снег толстой подушкой, сосульки.
  poly(hut, [[hx + 7.5, pk - 2], [hx + 32, pk - 2], [hx + 39.5, ev + 1], [hx + 16, ev + 1]], (x, y) => {
    const q = (y - pk + 2) / (ev - pk + 3)
    return K(M.snow, [11, 10, 8][Math.min(2, Math.floor(q * 2 + noise(x * 0.16, y * 0.42) * 1.3))])
  })
  for (let i = 0; i < 15; i++) { const u = Math.abs(i - 7) / 7, y = Math.round(pk - 2 + u * (ev - pk + 2)); rect(hut, hx + i, y, 1, 3, K(M.snow, i < 7 ? 13 : 9)); put(hut, hx + i, y + 3, K(T.log, 1)) }
  rect(hut, hx - 1, ev, 2, 2, K(M.snow, 12)); rect(hut, hx + 7, pk - 3, 25, 1, K(M.snow, 14))
  for (let x = hx + 16; x < hx + 39; x++) { put(hut, x, ev + 1, K(M.snow, 7)); put(hut, x, ev + 2, K(T.log, 0)); if (hash(x, 5) < 0.3) for (let j = 0; j < 1 + hash(x, 6) * 3; j++) put(hut, x, ev + 2 + j, K(M.snow, 11 - j * 2)) }
  // Труба из камня.
  for (let y = pk - 10; y < pk + 1; y++) for (let x = 0; x < 6; x++) put(hut, hx + 24 + x, y, K(T.stone, 9 - x * 1.1 - ((y + (x >> 1)) % 3 === 0 ? 3 : 0)))
  rect(hut, hx + 23, pk - 11, 8, 1, K(T.stone, 8)); rect(hut, hx + 23, pk - 13, 8, 2, K(M.snow, 12)); rect(hut, hx + 25, pk - 13, 3, 1, K(T.warm, 5))
  const WK = { a: K(T.warm, 15), b: K(T.warm, 12), c: K(T.warm, 10), d: K(T.warm, 7), e: K(T.warm, 4), k: K(M.dark, 1), K: K(M.dark, 4), r: K(Q.red, 7), R: K(Q.red, 4), o: K(M.cat, 8), O: K(M.cat, 11), D: K(M.cat, 4), g: K(Q.grn, 6), m: K(T.log, 5), w: K(M.white, 13), s: K(M.scarf, 10), S: K(M.scarf, 6), f: K(M.cat, 13), F: K(M.cat, 9), n: K(T.sil, 6), N: K(T.sil, 9), q: K(T.sil, 3), i: K(Q.blu, 6), I: K(Q.blu, 3), l: K(T.log, 11), L: K(T.log, 7), Y: K(Q.yel, 12), y: K(Q.yel, 9), v: K(M.snow, 12) }
  const sp = (...rows) => sprite(rows, WK)
  // Окно щипца: кот на подоконнике и лампа; боковое: человек у книжной полки.
  const win1 = sp('rbabbr', 'rkbkbr', 'rkkkbr', 'Rkkkcr', 'Rkkkkd')
  const win2 = sp('babmdrde', 'abbmrdre', 'bkbmeeee', 'kkkmdbcd', 'kkkmcccd')
  rect(hut, hx + 3, 122, 9, 8, K(T.log, 11)); stamp(hut, win1, hx + 5, 124); rect(hut, hx + 4, 123, 7, 1, K(T.log, 4)); rect(hut, hx + 3, 130, 9, 1, K(M.snow, 13))
  rect(hut, hx + 4, 124, 1, 5, K(T.log, 6))
  rect(hut, hx + 5, 114, 4, 3, K(T.log, 10)); rect(hut, hx + 6, 114, 2, 3, K(T.warm, 9))
  rect(hut, hx + 24, 125, 10, 7, K(T.log, 8)); stamp(hut, win2, hx + 25, 126); rect(hut, hx + 24, 131, 10, 1, K(M.snow, 11))
  // Дверь, венок, фонарь, крыльцо.
  rect(hut, hx + 17, 125, 6, 13, K(T.log, 9)); rect(hut, hx + 18, 126, 4, 12, K(Q.red, 4)); rect(hut, hx + 18, 126, 1, 12, K(Q.red, 7)); put(hut, hx + 21, 132, K(Q.yel, 12))
  for (const [x, y] of [[19, 128], [20, 128], [18, 129], [21, 129], [19, 130], [20, 130]]) put(hut, hx + x, y, K(Q.grn, 8)); put(hut, hx + 20, 130, K(Q.red, 13))
  rect(hut, hx + 15, 126, 2, 3, K(T.warm, 14)); put(hut, hx + 15, 125, K(M.dark, 6)); put(hut, hx + 16, 125, K(M.dark, 6))
  rect(hut, hx + 16, 138, 9, 1, K(T.log, 10)); rect(hut, hx + 15, 139, 11, 1, K(T.log, 6))
  // Поленница под снегом, лыжи у стены, сани.
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { put(hut, hx + 26 + i * 2, 133 + j * 2, K(T.log, 11)); put(hut, hx + 27 + i * 2, 133 + j * 2, K(T.log, 7)); put(hut, hx + 26 + i * 2, 134 + j * 2, K(T.log, 5)); put(hut, hx + 27 + i * 2, 134 + j * 2, K(T.log, 2)) }
  line(hut, hx + 1, 138, hx + 2, 124, K(Q.red, 9)); line(hut, hx + 3, 138, hx + 2, 123, K(Q.red, 6))

  /* ---------- Мостки, лодка, люди ---------- */
  const pier = layer(W, H)
  const PY = (x) => Math.round(lerp(143, 139, (x - 172) / 30))
  for (const x of [173, 182, 191]) { rect(pier, x, PY(x) - 3, 2, 10, K(M.wood, 6)); rect(pier, x + 1, PY(x) - 3, 1, 10, K(M.wood, 3)); rect(pier, x, PY(x) - 4, 2, 1, K(M.snow, 12)) }
  for (let x = 171; x < 203; x++) { const y = PY(x); put(pier, x, y, K(M.snow, 11)); put(pier, x, y + 1, K(M.wood, x % 4 === 0 ? 5 : 11)); put(pier, x, y + 2, K(M.wood, x % 4 === 0 ? 3 : 7)); put(pier, x, y + 3, K(M.wood, 2)) }
  const boat = layer(34, 12)
  for (let x = 0; x < 32; x++) {
    const u = Math.abs(x - 15.5) / 16, top = Math.round(4 - u ** 3 * 4), bot = Math.round(9.6 - u ** 4 * 6)
    for (let y = top; y <= bot; y++) put(boat, x, y, K(T.boat, y === top ? 13 : y === top + 1 ? 9 : 8 - (y - top) * 0.8 - (x > 22 ? 1.5 : 0)))
    if (u < 0.8 && u > 0.05) put(boat, x, top - 1, K(M.snow, x > 20 ? 8 : 11))
  }
  rect(boat, 9, 3, 2, 2, K(T.boat, 11)); rect(boat, 20, 3, 2, 2, K(T.boat, 10)); line(boat, 5, 1, 25, 3, K(M.wood, 12))
  // Человек с псом на краю мостков, спиной к нам; рядом фонарь.
  const man = sp('..rr..', '.rrrr.', '.wwww.', '.qfFq.', 'sssssS', 'IiiiiI', 'IiiiII', 'IiiiiI', 'iiiiII', 'IIIIII', '.kkkk.')
  const dog = sp('.D..D', '.oD.o', '.oooo', '.oOoo', '..vvo', '.oooo', '.oOoD', 'DoOoD', 'DooDD')
  const lan = sp('.k.', 'kkk', 'bab', 'bab', 'kkk')
  // Лось на дальнем берегу — для внимательных.
  const moose = sprite(['k.k.k.k...', 'kkk.kkk...', '..kkk.....', '.kkk.kkk..', 'kkkkkkkkk.', 'k..kkkkkkk', '...kkkkkk.', '...k.k.k.k', '...k.k.k.k'], { k: K(T.sil, 1) })

  /* ---------- Ближний план: тёмная ель справа, сугроб, камыши ---------- */
  const fore = layer(W, H)
  for (let x = 214; x < W; x++) { const top = 168 - 12 * clamp((x - 214) / 56) ** 0.8 + (noise(x * 0.1, 5) - 0.5) * 3; for (let y = Math.round(top); y < H; y++) put(fore, x, y, ink(T.nearSnow, 7.5 - (y - top) * 0.5 + (noise(x * 0.1, y * 0.4) - 0.5) * 3 + (y - top < 1 ? 3 : 0))) }
  pine(fore, 264, 165, 66, 31, T.near, T.nearSnow, 0.55)
  pine(fore, 249, 167, 17, 37, T.near, T.nearSnow, 0.5)
  // Ближняя ель — почти силуэт: тени ровные, живут только кромки.
  for (let i = 0; i < fore.d.length; i++) { const v = fore.d[i]; if (v >> 8 === T.near) fore.d[i] = ink(T.near, Math.max(3, (v & 255) / 16 - 1.5)) }
  // Сова на лапе ели.
  const owl = sprite(['n.n', 'nnn', 'ynyn', 'nNNn', 'nNNn', '.nn.'], { n: K(T.sil, 9), N: K(T.sil, 13), y: K(T.warm, 13) })
  const reeds = layer(W, H)
  for (let i = 0; i < 9; i++) {
    const x = 208 + i * 2.6 + hash(i, 61) * 1.4, h = 5 + hash(i, 62) * 8, b = hash(i, 63) * 3 - 0.8, y = 168
    line(reeds, x, y, x + b * 0.4, y - h * 0.6, K(T.near, 9)); line(reeds, x + b * 0.4, y - h * 0.6, x + b, y - h, K(T.near, 12))
    if (i % 3 === 1) rect(reeds, x + b, y - h - 2, 1, 3, K(M.wood, 9))
  }

  const inWater = (x, y) => y >= SH && !(at(cape, x, y)) && !at(fore, x, y)

  function frame(g, aur, glint) {
    g.paints(mats, { a: '#ffa64e', b: '#58f5b0' })
    g.base(sky)
    drawAurora(g, aur)
    for (const [i, [x, y, t]] of stars.entries()) { const q = y * W + x, m = g.px[q] >> 8; if (m === M.sky || (g.px[q] & 255) < 70) g.dot(x, y, ink(M.star, glint && i % 4 === 0 ? 15 : t)) }
    g.draw(land)
    g.lamp('b', 212, 84, 56, 0.24); g.lamp('b', 168, 96, 40, 0.14)
    g.draw(wood)
    for (let y = SH - 12; y < SH; y++) for (let x = 146; x < 168; x++) { const q = 1 - Math.hypot((x - 156) / 11, (y - SH + 3) / 9); if (q > 0 && TH[((y & 3) << 2) | (x & 3)] < q * 2) g.dot(x, y, ink(T.fog, 7)) }
    g.draw(moose, 151, SH - 9)
    // Дым: столб от трубы клонится влево.
    const x0 = hx + 27, y0 = pk - 14
    for (let j = 0; j < 38; j++) {
      const q = j / 38, cx = x0 - q * q * 15 + Math.sin(j * 0.34) * (0.5 + q * 2.2), w = 1.2 + q * 5 + noise(j * 0.3, 2) * 1.5
      for (let x = Math.floor(cx - w); x <= cx + w; x++) {
        const e = (1 - ((x + 0.5 - cx) / (w + 0.5)) ** 2) * (1 - q) ** 0.9 * (0.55 + noise(x * 0.35, j * 0.28) * 0.8)
        if (e > 0.16 + TH[(((y0 - j) & 3) << 2) | (x & 3)] * 0.3) g.dot(x, y0 - j, ink(T.fog, 7 + e * 8 - (x > cx ? 2 : 0)))
      }
    }

    /* Вода: небо сжато в полтора раза, строки дрожат, края гаснут. */
    const px = g.px.slice(), la = g.la.slice(), lb = g.lb.slice()
    for (let y = SH; y < H; y++) {
      const j = y - SH
      const sh = Math.round(Math.sin(j * 1.9) * (0.5 + j * 0.03) + Math.sin(j * 0.7 + 1) * (0.4 + j * 0.035))
      const from = SH - 2 - Math.floor(j * 1.62 + Math.sin(j * 0.9) * 0.8)
      for (let x = 0; x < W; x++) {
        if (!inWater(x, y)) continue
        const sx = clamp(x + sh, 0, W - 1), s = from * W + sx, i = y * W + x, v = px[s], m = v >> 8
        const wave = noise(x * 0.07 + j * 0.31, y * 0.9)
        const dim = 1.6 + j * 0.035 + (wave > 0.62 ? 1.8 : wave < 0.3 ? -0.8 : 0)
        const t = (v & 255) / 16 - dim
        g.px[i] = m === T.green || m === T.violet ? (t < 1.2 ? ink(T.water, 3 + t * 0.5) : ink(m, t)) : m === M.sky || m === M.star ? ink(T.water, clamp(Math.min(t, 9) * 0.8 + (wave > 0.7 ? 1.4 : 0), 0.3, 9)) : ink(T.water, clamp((t + dim) * 0.42 + 0.4, 0.3, 8))
        g.la[i] = la[s] * 0.5; g.lb[i] = lb[s] * 0.5
      }
    }
    // Туман на кромке дальнего берега.
    for (let x = 0; x < W; x++) for (let y = SH - 3; y < SH + 3; y++) if (inWater(x, y) && noise(x * 0.045 + 4, y * 0.6) > 0.56) g.dot(x, y, ink(T.fog, lerp(1, 8, smooth(80, 210, x))))

    g.draw(back)
    g.lamp('b', 214, 100, 50, 0.2)
    g.draw(cape)
    g.lamp('b', 200, 132, 50, 0.16)
    g.draw(hut)
    // Свет окон на снегу и стенах.
    g.lamp('a', hx + 8, 127, 12, 0.5); g.lamp('a', hx + 29, 129, 12, 0.45); g.lamp('a', hx + 16, 128, 9, 0.6)
    g.lamp('a', hx + 7, 141, 17, 0.72, 0.42); g.lamp('a', hx + 28, 142, 17, 0.6, 0.42); g.lamp('a', hx + 27, pk - 14, 7, 0.5)

    // Золотые дорожки от окон и фонаря.
    const gold = (cx, y0, y1, w, p) => {
      for (let y = y0; y < y1; y++) {
        const q = (y - y0) / (y1 - y0), ww = w * (0.5 + q * 0.9)
        for (let x = Math.floor(cx - ww); x <= cx + ww; x++) if (inWater(x, y)) {
          const e = (1 - Math.abs(x - cx) / (ww + 0.5)) * (1 - q * 0.75) * p
          const dash = hash((x + y * 3 + glint * 2) >> 1, y + glint * 31)
          if (dash < e * 0.8) g.dot(x, y, ink(T.warm, e > 0.62 ? 10 : e > 0.36 ? 6 : 3))
        }
      }
    }
    g.draw(pier)
    g.lamp('a', 178, 139, 13, 0.7)
    gold(176, 147, 165, 3.6, 0.8)
    gold(207, 148, 166, 4, 0.55)
    // Отражение лодки и свай.
    const bx = 186, by = 147
    for (let y = 0; y < 7; y++) for (let x = 0; x < 32; x++) { const v = at(boat, x, 9 - y), X = bx + x + Math.round(Math.sin(y * 2.1)), Y = by + 9 + y; if (v && inWater(X, Y) && (y < 3 || hash((x + y * 5) >> 2, y) > y * 0.13)) g.dot(X, Y, ink(v >> 8 === M.snow ? T.water : T.boat, clamp(((v & 255) >> 4) * 0.45 - y * 0.3, 0, 15))) }
    g.draw(boat, bx, by)
    g.lamp('a', bx, by + 3, 14, 0.5)
    line2(g, 191, 141, bx + 3, by + 4)
    g.draw(man, 172, PY(174) - 10); g.draw(dog, 179, PY(181) - 8); g.draw(lan, 185, PY(186) - 5)
    g.lamp('a', 186, PY(186) - 2, 10, 0.55)
    // Рябь: короткие светлые чёрточки.
    for (let i = 0; i < 74; i++) {
      const y = SH + 3 + Math.floor(hash(i, 71 + glint) ** 0.8 * (H - SH - 4)), x = Math.floor(120 + hash(i, 72 + glint) * 150), n = 2 + Math.floor((y - SH) * 0.12 * hash(i, 73))
      for (let q = 0; q < n; q++) if (inWater(x + q, y)) { const p = y * W + x + q, m = g.px[p] >> 8; if (m === T.water || m === T.green || m === T.violet) g.px[p] = ink(m === T.water ? T.water : m, clamp((g.px[p] & 255) / 16 + 2.6, 0, 14)) }
    }
    g.draw(reeds)
    g.draw(fore)
    g.lamp('b', 246, 112, 34, 0.22)
    g.draw(owl, 254, 128)
  }
  const line2 = (g, x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) g.dot(lerp(x0, x1, i / n), lerp(y0, y1, i / n) + Math.sin((i / n) * Math.PI) * 2, K(M.wood, 9)) }

  // Блики: мятные чёрточки по воде, золотые под окнами, вспышки звёзд — только там, где в кадре вода и небо.
  const glints = (g) => {
    const f = new Stage(W, H)
    frame(f, 0, 0)
    g.paints(mats, { a: '#ffa64e', b: '#58f5b0' })
    const wet = (x, y) => x >= 0 && x < W && y > SH + 1 && y < H && [T.water, T.green, T.violet, T.warm].includes(f.px[y * W + x] >> 8)
    for (let i = 0; i < 90; i++) {
      const y = SH + 3 + Math.floor(hash(i, 171) ** 0.8 * (H - SH - 4)), x = Math.floor(150 + hash(i, 172) ** 0.7 * 118), n = 2 + Math.floor((y - SH) * 0.15 * hash(i, 173))
      const gold = Math.abs(x - 176) < 6 && y > 146 || Math.abs(x - 207) < 6 && y > 148
      for (let q = 0; q < n; q++) if (wet(x + q, y)) g.dot(x + q, y, gold ? ink(T.warm, q && q < n - 1 ? 11 : 7) : ink(T.green, q && q < n - 1 ? 13 : 9))
    }
    for (const [i, [x, y, t]] of stars.entries()) if (i % 5 === 0 && f.px[y * W + x] >> 8 === M.star) { g.dot(x, y, ink(M.star, 15)); if (t > 6) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.dot(x + a, y + b, ink(M.star, 2)) }
  }
  // Вторая форма сияния: в слое не больше 16 красок — иначе файл вдвое тяжелее.
  const second = (g) => {
    const f = new Stage(W, H)
    frame(f, 0, 0)
    frame(g, 1, 0)
    for (let i = 0; i < W * H; i++) {
      const v = g.px[i], m = v >> 8, t = (v & 255) >> 4, o = f.px[i], was = o >> 8
      const aur = m === T.green || m === T.violet, wasAur = was === T.green || was === T.violet
      if (!aur && !wasAur) { g.px[i] = o; g.la[i] = f.la[i]; g.lb[i] = f.lb[i]; continue }
      if (m === T.violet) g.px[i] = ink(m, Math.min(t, 7))
      else if (m === T.green) g.px[i] = (v & 0xff00) | Math.min(v & 255, 0xcf)
      else g.px[i] = i >= SH * W ? ink(T.water, t < 4 ? 2 : 5) : ink(M.sky, t < 5 ? 3 : 6)
      if (!aur) g.la[i] = g.lb[i] = 0
    }
  }
  return { base: (g) => frame(g, 0, 0), a: { kind: 'diff', draw: second }, b: { kind: 'free', draw: glints } }
}
