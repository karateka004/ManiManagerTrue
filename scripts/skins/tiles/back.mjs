/* «С возвращением» (баннер «Прогресса»): рассвет над городком под горами, на холме ждёт кот с рюкзаком и машет лапой.
   Слева — спокойная ночь под заголовок и кнопку. a — рассвет теплеет (проявляется и гаснет), b — второе положение лапы и улыбка.
   Слой a держится правее x = 205: лапа (x < 205) перерисовывается слоем b и не должна спорить со светом. */
export const W = 270, H = 120
export function scene({ W, H, layer, ink, put, at, rect, line, ell, sprite, stamp, hash, noise, fbm, seeded, clamp, lerp, smooth, M, common, mount, pine }) {
  const T = { far: 12, mid: 13, hill: 14, sun: 15, cloud: 16, house: 17, roof: 18, warm: 19, bag: 20, roll: 21, pink: 22, grass: 23 }
  const SKY = ['#0c0a24', '#120e30', '#19123c', '#22184a', '#2e1f58', '#402867', '#593475', '#7b4380', '#a35685', '#ca6e85', '#ea8c80', '#faae7c', '#ffcd86']
  const mats = [
    ...common({ sky: SKY, snow: SKY, wood: ['#150d1e', '#2a1828', '#4a2b36', '#734640', '#a06c4e', '#cf9c68'], pine: ['#080818', '#0e0e26', '#161634', '#212044', '#322f58', '#4b4570'], cat: ['#3a1620', '#6e2a22', '#a84624', '#d96a26', '#f2933a', '#ffbd62', '#ffe2a0'] }),
    { ramp: ['#2b1c50', '#38245d', '#4a2e6b', '#643c78', '#855084', '#ab6a8c', '#d38d92', '#f2b694'] },
    { ramp: ['#1b1440', '#241a4c', '#30225a', '#412d68', '#593d76', '#775383', '#9c708e'] },
    { ramp: ['#0a0b20', '#10122c', '#181a38', '#232646', '#343556', '#504867', '#7a6274', '#b08a7c'] },
    { ramp: ['#e8702e', '#f78f3a', '#ffb04c', '#ffcd6a', '#ffe596', '#fff6cf'], glow: true },
    { ramp: ['#3c2663', '#54336f', '#74447b', '#9c5b84', '#c97a88', '#f0a088', '#ffc892'], glow: true },
    { ramp: ['#100d28', '#171334', '#211b42', '#2f2752', '#443766'] },
    { ramp: ['#1a1030', '#2c183c', '#452448', '#663453', '#8f4d5c'] },
    { ramp: ['#7a2e1c', '#c25a20', '#f08c2c', '#ffb64c', '#ffdc84', '#fff4c4'], glow: true },
    { ramp: ['#0c2430', '#123c44', '#1a5a5a', '#267c70', '#46a488', '#86cfa6', '#c9efca'] },
    { ramp: ['#4a1428', '#7e2234', '#b8383c', '#e25c48', '#f88e66', '#ffc49a'] },
    { ramp: ['#8a3040', '#d4606a', '#f79a96'] },
    { ramp: ['#0d1024', '#151a30', '#20283c', '#31394a', '#525058', '#8a6c5e', '#cf9868'] },
  ]
  const K = ink
  const SX = 243, SY = 67, SR = 13, HOR = 86

  const near = (x, y) => Math.hypot(x - SX, (y - SY) * 1.25)
  const sky = (on) => {
    const l = layer(W, H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = near(x, y), kx = smooth(70, 250, x)
      let t = 0.6 + clamp(y / HOR) ** 1.7 * lerp(3.2, 7.4, kx) + clamp(1 - d / 92) ** 1.8 * 7.5 + (fbm(x * 0.016, y * 0.08, 2) - 0.5) * 1.7
      if (on) t += clamp(1 - d / 38) ** 0.8 * 3
      put(l, x, y, K(M.sky, clamp(t, 0, 15)))
    }
    return l
  }
  const stars = []
  const r0 = seeded(7)
  for (let i = 0; i < 52; i++) {
    const x = Math.floor(r0() * 215), y = Math.floor(r0() ** 1.2 * 66), b = r0()
    // За словами (обычный шрифт — строки 41–67) звёзд нет: точка у буквы читается знаком препинания.
    if (y < 38) stars.push([x, y, (b > 0.85 ? 14 : b * 9) * (1 - smooth(150, 225, x) * 0.7)])
  }

  /* Горы: три хребта, правые бока ловят рассвет. */
  const ridge = (list, mat, y0, depth) => {
    const l = layer(W, H)
    for (const [x, h, w, sd] of list) stamp(l, mount(h, Math.round(h * w), sd, 0, mat, mat), Math.round(x - h * w), y0 - h)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = at(l, x, y)
      if (v) { const q = 1 - ((v & 255) / 255); put(l, x, y, K(mat, Math.round(clamp((q * 9 * depth + smooth(y0 - 20, y0 + 2, y) * 3 + smooth(120, 250, x) * 3.4) * lerp(0.3, 1, smooth(60, 165, x)), 0, 15)))) }
    }
    return l
  }
  const far = ridge([[20, 20, 1.5, 3], [64, 27, 1.3, 9], [104, 20, 1.5, 15], [146, 30, 1.25, 22], [186, 22, 1.4, 31], [221, 17, 1.7, 37], [251, 15, 2, 47], [276, 21, 1.3, 41]], T.far, 90, 0.62)
// Лесистые холмы перед горами: сплошной гребень с зубцами ельника.
  const mid = layer(W, H)
  for (let x = 0; x < W; x++) {
    const a = 83.5 + Math.sin(x * 0.045 + 1) * 2.6 + (noise(x * 0.05, 12) - 0.5) * 7, top = Math.round(a - [0, 1, 2.4, 1][(x + Math.floor(noise(x * 0.11, 4) * 4)) & 3] * (0.5 + hash(x >> 2, 3)))
    for (let y = top; y < H; y++) put(mid, x, y, K(T.mid, Math.round(clamp(((y - top < 1 ? 6 : 2.6) + noise(x * 0.16, y * 0.3) * 2.6 + smooth(84, 104, y) * 2.4 + smooth(130, 250, x) * 4) * lerp(0.35, 1, smooth(60, 165, x)), 0, 15))))
  }

  /* Солнце наполовину за хребтом, облака полосами. */
  const sun = (on) => { const l = layer(W, H); ell(l, SX, SY, SR, SR, (x, y, dx, dy) => K(T.sun, Math.round(clamp(12.4 - dy * 2.6 - (dx * dx + dy * dy > 0.8 ? 2 : 0) + on * 2, 4, 15)))); return l }
  const clouds = (on) => {
    const l = layer(W, H)
    for (const [cx, cy, len, sd] of [[244, 42, 20, 4], [262, 55, 13, 9], [222, 57, 15, 14], [256, 73, 17, 19], [196, 47, 12, 26], [229, 74, 10, 31]]) for (let x = cx - len; x <= cx + len; x++) {
      const u = (x - cx) / len, up = (1 - u * u) * (1.6 + noise(x * 0.3, sd) * 2.2)
      for (let y = Math.round(cy - up); y <= cy; y++) {
        const t = 13 - clamp(near(x, y) / 74) * 10 - (y === cy ? -1.5 : (cy - y) * 0.7)
        put(l, x, y, K(T.cloud, Math.round(clamp(t + (on && x > 205 ? clamp(1 - near(x, y) / 38) * 5 : 0), 1, 15))))
      }
    }
    return l
  }

  /* Городок у подножия. */
  const town = layer(W, H)
  const win = []
  {
    const r = seeded(21)
    for (let x = 134; x < 194;) {
      const w = 7 + Math.floor(r() * 5), h = 6 + Math.floor(r() * 7), b = Math.round(101 + Math.sin(x * 0.05) * 1.5), y = b - h
      rect(town, x, y, w, h + 16, K(T.house, 7)); rect(town, x + w - 2, y, 2, h + 16, K(T.house, 11))
      const rh = Math.ceil(w / 2)
      for (let j = 0; j < rh; j++) { rect(town, x - 1 + j, y - 1 - j, w + 2 - j * 2, 1, K(T.roof, 6)); put(town, x + w - j, y - 1 - j, K(T.roof, 14)) }
      if (r() < 0.5) rect(town, x + 2, y - rh - 1, 2, 4, K(T.roof, 4))
      for (let yy = y + 2; yy < b - 1; yy += 4) for (let xx = x + 1; xx < x + w - 3; xx += 3) if (r() < 0.4) win.push([xx, yy])
      x += w + (r() < 0.3 ? 2 : 0)
    }
    // Часовая башня — не выше кнопки: на узком экране городок целиком за ней.
    const TX = 156, TY = 84
    rect(town, TX, TY, 8, 30, K(T.house, 8)); rect(town, TX + 6, TY, 2, 30, K(T.house, 13)); rect(town, TX - 1, TY - 1, 10, 1, K(T.roof, 13))
    for (let j = 0; j < 9; j++) { const q = Math.round(4.5 - j * 0.5); rect(town, TX + 4 - q, TY - 2 - j, q * 2, 1, K(T.roof, 6)); put(town, TX + 3 + q, TY - 2 - j, K(T.roof, 15)) }
    ell(town, TX + 3.5, TY + 5, 2.5, 2.5, K(T.warm, 12)); put(town, TX + 3, TY + 4, K(M.dark, 1)); put(town, TX + 3, TY + 5, K(M.dark, 1)); put(town, TX + 4, TY + 5, K(M.dark, 1))
  }

  /* Ближний холм с котом. */
  const crest = (x) => 104 + smooth(200, 120, x) * 9 - smooth(215, 268, x) * 3 + smooth(90, 0, x) * -4 + (noise(x * 0.06, 3) - 0.5) * 2
  const hill = layer(W, H)
  for (let x = 0; x < W; x++) {
    const a = Math.round(crest(x)), e = smooth(120, 235, x)
    for (let y = a; y < H; y++) { const d = y - a; put(hill, x, y, K(T.grass, clamp((d < 1 ? 6 + e * 8 : d < 2 ? 4 + e * 5 : 5 - d * 0.3 + e * 2.2) + (noise(x * 0.22, y * 0.5) - 0.5) * 2.4, 0, 15))) }
    if (hash(x, 5) < 0.3) for (let q = 1; q <= 1 + (hash(x, 6) < 0.3); q++) put(hill, x, a - q, K(T.grass, 4 + e * 8))
  }
  for (const [x, y] of [[190, 110], [226, 112], [244, 108], [259, 113], [212, 115], [176, 115], [251, 116]]) { put(hill, x, y, K(M.white, 14)); put(hill, x + 1, y, K(T.sun, 9)); put(hill, x, y + 1, K(T.grass, 1)) }
  pine(hill, 264, 107, 24, 5, M.pine, T.grass, 0.2);

  /* ---------- Кот ---------- */
  const CK = { D: K(M.cat, 1.6), d: K(M.cat, 4.6), o: K(M.cat, 7.6), O: K(M.cat, 10), y: K(M.cat, 12.6), p: K(T.pink, 8), w: K(M.white, 14), W: K(M.white, 10), k: K(M.dark, 1), g: K(M.white, 15), n: K(T.pink, 4), s: K(M.scarf, 9), S: K(M.scarf, 5), t: K(M.scarf, 13) }
  const sym = (rows) => rows.map((a) => a + [...a.slice(0, -1)].reverse().join(''))
  const cat = sprite(sym([
    '..D.........',
    '..DD........',
    '..DoD.......',
    '..DpoD......',
    '..DppoDdOOdO',
    '..DpoOOdOOdO',
    '..DoOOOOOOdO',
    '.DooOOOOOOOy',
    '.DoOOOOOOOyy',
    'DddOOOOOOOyw',
    '.DoOOOOOOyww',
    'DddOOOOOwwww',
    '.DoOOOOwwwwn',
    '.DdoOOOwwwwk',
    '..DdoOOwwkkw',
    '...DddowwwWW',
    '...SSssssssS',
    '..SssttssssS',
    '...SSsssstSS',
    '....DdoOwwtt',
    '...DdooOwwww',
    '...DooOdwwww',
    '..DdoOOOwwww',
    '..DooOddOwww',
    '..DoOOOOOwwW',
    '.DdoOddOOwWD',
    '.DooOOOOoWwD',
    '.DdoOddoowwD',
    '.DddOOOoowwD',
    '..DDdoowwwwD',
    '...DDDwwwwwD',
  ]), CK)
  const CX = 200, CY = 75
  const eyes = (g, happy) => {
    for (const x of [CX + 5, CX + 15]) {
      if (happy) for (const [a, b] of [[0, 2], [1, 1], [2, 2]]) g.dot(x + a, CY + 8 + b, K(M.dark, 1))
      else { for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) g.dot(x + a, CY + 8 + b, K(M.dark, 1)); g.dot(x, CY + 8, K(M.white, 15)) }
    }
  }
  // Правая (от кота) лапа поднята: плечо — у шарфа, ладонь с подушечками к нам.
  const arm = (g, x1, y1) => {
    const x0 = CX + 5, y0 = CY + 22
    for (const pass of [0, 1]) for (let i = 0; i <= 24; i++) {
      const q = i / 24, bx = lerp(x0, x1, q) - Math.sin(q * Math.PI) * 1.6, by = lerp(y0, y1, q) + Math.sin(q * Math.PI) * 1.4
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a * a + b * b < (pass ? 3 : 6)) g.dot(Math.round(bx + a - pass * 0.4), Math.round(by + b - pass * 0.6), K(M.cat, !pass ? 3.4 : i % 8 < 2 ? 5.4 : 9))
    }
    const paw = sprite(['..www..', '.wwwww.', 'wpwpwpw', 'wwwwwww', 'wwpppwW', '.wpppW.', '..wWW..'], CK)
    g.draw(paw, Math.round(x1) - 3, Math.round(y1) - 4)
  }
  const tail = (g) => {
    for (let i = 0; i < 26; i++) {
      const q = i / 25, x = CX + 20 + Math.sin(q * 2.6) * 8, y = CY + 29 - q * 15 - Math.sin(q * 3) * 1.5
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) g.dot(Math.round(x + a), Math.round(y + b), q > 0.82 ? K(M.white, a === 2 ? 10 : 14) : K(M.cat, a === 2 ? 10.6 : i % 6 < 2 ? 4.6 : 7.6))
    }
  }
  /* Рюкзак: бирюзовый, с красным пледом-скаткой, карман на пряжке. */
  const bag = sprite([
    '..rrrrrrrrrrr..',
    '.rRRRRRRRRRRRq.',
    'rRqqRRRRRRRqqRr',
    'rRqqRRRRRRRqqRr',
    '.rrwwrrrrrwwrr.',
    '..bBwBBBBBwBc..',
    '.bBBwBBBBBwBBc.',
    '.bBBwBBBBBwBBc.',
    'bbBBwwBBBwwBBcc',
    'bbBBBBBBBBBBBcc',
    'bbBhhhhhhhhhBcc',
    'bbBhBBByBBBbBcc',
    'bbBhBByYyBBbBcc',
    'bbBhBBByBBBbBcc',
    'bbBhBBBBBBBbBcc',
    '.bBbbbbbbbbbBc.',
    '.bbbbbbbbbbbbb.',
  ], { r: K(T.roll, 5), R: K(T.roll, 9), q: K(T.roll, 13), b: K(T.bag, 3.6), B: K(T.bag, 7), c: K(T.bag, 11), h: K(T.bag, 10), w: K(M.wood, 11), y: K(T.warm, 9), Y: K(T.warm, 15) })

  const scene1 = (g, on, wave) => {
    g.paints(mats, { a: '#ff9a4c', b: '#ff9a78' })
    g.base(sky(on))
    for (const [x, y, t] of stars) g.dot(x, y, K(M.star, t))
    g.draw(sun(on))
    g.draw(clouds(on))
    g.draw(far); g.lamp('b', SX, SY + 14, on ? 37 : 34, on ? 0.75 : 0.45)
    g.draw(mid); g.lamp('b', SX, SY + 16, on ? 37 : 32, on ? 0.6 : 0.35)
    g.draw(town)
    for (const [x, y] of win) { g.dot(x, y, K(T.warm, 9)); g.dot(x, y + 1, K(T.warm, 6)) }
    g.draw(hill)
    g.lamp('b', SX, 98, on ? 37 : 34, on ? 0.6 : 0.34)
    for (let x = CX - 1; x < CX + 42; x++) for (let y = 0; y < 2; y++) if (((x + y) & 1) || y === 0) g.dot(x, Math.round(crest(x)) + 2 + y, K(T.grass, 1)) // тень
    tail(g)
    g.draw(bag, 231, 89)
    g.draw(cat, CX, CY)
    eyes(g, wave)
    if (wave) arm(g, CX + 1, CY + 8); else arm(g, CX - 6, CY + 12)
  }
  return {
    base: (g) => scene1(g, 0, 0),
    a: { kind: 'diff', draw: (g) => scene1(g, 1, 0) },
    b: { kind: 'diff', draw: (g) => scene1(g, 0, 1) },
  }
}
