/* Титулы новогодней коллекции — портреты 48 × 48: снеговик, эльф, Барон Мандарин, олень, пингвин, царь сугробов, Дед Мороз, дух.
   Порядок кадров — TITLES в components/advent/calendar/GiftArt.tsx. */
import { T, strip } from './_kit.mjs'
export const W = 384, H = 48
export function scene(env) {
  const { layer, ink, put, at, rect, line, poly, ell, noise, clamp, hash, sprite, stamp, pine, lerp } = env
  const S = 48
  const I = (m, t) => ink(m, t)
  const new_ = () => layer(S, S)
  const ground = (l, y0, m = T.snow, base = 9, seed = 1) => { for (let x = 0; x < S; x++) { const h = Math.round(y0 + Math.sin(x * 0.13 + seed) * 1.6 + (noise(x * 0.15, seed) - 0.5) * 2); for (let y = h; y < S; y++) put(l, x, y, I(m, clamp(base - (y - h) * 0.35 + (y === h ? 3 : 0) + (noise(x * 0.12, y * 0.5 + seed) - 0.5) * 4, 1, 15))) } }
  const tree = (l, x, y, h, s) => pine(l, x, y, h, s, T.grn, T.snow, 0.7)
  const dim = (l, k) => { for (let i = 0; i < l.d.length; i++) { const v = l.d[i]; if (v) l.d[i] = (v & 0xff00) | Math.round((v & 255) * k) } }

  const snowman = (g, k) => {
    const bg = new_()
    k.wall(bg, T.nite, 4, 11, 30, 30, 34); k.stars(bg, 11, 22, 26)
    const f = new_(); tree(f, 5, 41, 26, 3); tree(f, 44, 40, 19, 8); dim(f, 0.55); stamp(bg, f, 0, 0)
    ground(bg, 38, T.snow, 5.5, 2)
    g.base(bg)
    const l = new_()
    k.ball(l, 24, 46, 17, 15, T.snow, 10.5, 5)
    // Ветка-рука с красной варежкой: машет.
    for (const [x, y] of [[36, 40], [37, 39], [38, 38], [39, 37], [40, 36], [41, 35], [41, 34], [42, 33], [42, 32], [43, 31]]) { put(l, x, y, I(T.wood, 9)); put(l, x + 1, y, I(T.wood, 5)) }
    k.ball(l, 44, 27.5, 2.8, 3.6, T.red, 9, 5); rect(l, 42, 31, 5, 1, I(T.white, 12)); rect(l, 40, 27, 2, 2, I(T.red, 9))
    k.ball(l, 24, 23, 12, 11.4, T.snow, 11.5, 5)
    // Шарф.
    for (let x = 12; x <= 36; x++) { const y0 = Math.round(32 + Math.sin(((x - 12) / 24) * Math.PI) * 2.6); for (let j = 0; j < 4; j++) put(l, x, y0 + j, I(T.red, (x < 26 ? 9.5 : 7) - j * 1.1 + ((x + j) % 5 === 0 ? 3.4 : 0))) }
    for (let j = 0; j < 11; j++) for (let i = 0; i < 5; i++) put(l, 28 + i + (j >> 2), 34 + j, I(j % 4 === 3 ? T.white : T.red, j % 4 === 3 ? 11 : 9 - i * 0.9 - j * 0.2))
    for (const i of [0, 2, 4]) put(l, 30 + i, 45, I(T.red, 8))
    // Цилиндр.
    for (let y = 1; y < 12; y++) { const a = 16 - (y < 3 ? 1 : 0), b = 32 + (y < 3 ? 1 : 0); for (let x = a; x <= b; x++) put(l, x, y, I(y > 7 && y < 11 ? T.gold : T.plum, (y > 7 && y < 11 ? 9 : 8) + (x < 20 ? 3 : 0) - (x - 16) * 0.32 + (y === 1 ? 3 : 0) - (y === 7 ? 2 : 0))) }
    for (let x = 11; x <= 37; x++) { put(l, x, 12, I(T.plum, x < 24 ? 12 : 8)); put(l, x, 13, I(T.plum, x < 24 ? 7 : 4)); if (x > 13 && x < 35) put(l, x, 14, I(T.snow, 5)) }
    for (const [x, y] of [[14, 11], [15, 11], [16, 11], [17, 10], [18, 11], [30, 11], [31, 11]]) put(l, x, y, I(T.snow, 14))
    put(l, 27, 9, I(T.red, 10)); put(l, 28, 8, I(T.red, 12)); put(l, 29, 9, I(T.red, 8)); put(l, 28, 10, I(T.grn, 9)); put(l, 30, 8, I(T.grn, 11))
    k.eye(l, 18, 18); k.eye(l, 27, 18)
    for (const x of [15, 16, 31, 32]) { put(l, x, 24, I(T.pink, 11)); put(l, x, 25, I(T.pink, 9)) }
    for (const [x, y] of [[17, 26], [19, 28], [22, 29], [25, 29], [28, 28], [30, 26]]) { put(l, x, y, I(T.dark, 2)); put(l, x + 1, y, I(T.dark, 3)) }
    // Морковка.
    for (let i = 0; i < 10; i++) { const h = 3 - Math.floor(i / 3.4); for (let j = 0; j < h; j++) put(l, 23 + i, 22 + j + (i >> 2), I(T.oran, 11 - j * 3 + (i % 3 === 0 ? -2 : 0))) }
    k.flakes(g, 5, 16); k.back(g, l, 0, 0, 5); g.draw(l)
    g.lamp('b', 44, 20, 24, 0.3)
  }

  const elf = (g, k) => {
    const bg = new_()
    k.wall(bg, T.vio, 4, 12, 9, 14, 40)
    // Мастерская: полка с игрушками и окно.
    rect(bg, 0, 0, 17, 21, I(T.wood, 7)); rect(bg, 0, 0, 15, 19, I(T.nite, 8)); for (let i = 0; i < 9; i++) put(bg, hash(i, 3) * 15, hash(i, 4) * 15, I(T.moon, 12)); rect(bg, 7, 0, 1, 19, I(T.wood, 9)); rect(bg, 0, 9, 15, 1, I(T.wood, 9)); rect(bg, 0, 17, 15, 2, I(T.snow, 13))
    rect(bg, 35, 20, 13, 2, I(T.wood, 9)); rect(bg, 35, 22, 13, 1, I(T.wood, 3))
    rect(bg, 41, 13, 7, 7, I(T.blue, 8)); rect(bg, 44, 13, 1, 7, I(T.white, 9)); rect(bg, 41, 13, 7, 1, I(T.blue, 12))
    g.base(bg); g.lamp('a', 4, 30, 30, 0.45)
    const l = new_()
    // Плечи: зелёный кафтан с зубчатым воротником.
    for (let y = 40; y < 48; y++) for (let x = 24 - 10 - (y - 40); x <= 24 + 10 + (y - 40); x++) put(l, x, y, I(T.grn, (x < 24 ? 9 : 6) - (y - 40) * 0.3))
    for (let i = 0; i < 5; i++) poly(l, [[12 + i * 5, 39], [17 + i * 5, 39], [14.5 + i * 5, 45]], (x) => I(T.red, x < 26 ? 9.5 : 7))
    // Уши.
    poly(l, [[13, 25], [1, 19], [3, 25], [12, 34]], (x, y) => I(T.skin, y > 25 + (13 - x) * 0.1 ? 7.5 : 10.5)); poly(l, [[11, 27], [4, 22], [6, 26], [11, 31]], I(T.pink, 8))
    poly(l, [[35, 25], [47, 19], [45, 25], [36, 34]], (x, y) => I(T.skin, y > 25 ? 5 : 8)); poly(l, [[37, 27], [44, 22], [42, 26], [37, 31]], I(T.pink, 5))
    k.ball(l, 24, 28, 12, 12.4, T.skin, 10.5, 4, 0.4)
    // Чёлка.
    for (let x = 13; x < 36; x++) { const d = 19 + Math.round(Math.abs(Math.sin(x * 0.9)) * 3) + (x < 16 || x > 32 ? 4 : 0); for (let y = 17; y < d; y++) put(l, x, y, I(T.oran, (x < 24 ? 8 : 5.5) + (x % 4 === 0 ? 2 : 0) - (y - 17) * 0.3)) }
    // Колпак: падает вправо, на кончике бубенчик.
    for (let y = 1; y < 17; y++) { const u = (17 - y) / 16, cx = 24 + u * u * 12, w = 13 * (1 - u) ** 0.75 + 1.5; for (let x = Math.round(cx - w); x <= cx + w; x++) { const q = (x - cx) / w; put(l, x, y, I(T.grn, 9 - q * 4 - (noise(x * 0.3, y * 0.4) - 0.5) * 2 - (Math.abs(q - 0.3 - u * 0.4) < 0.08 ? 3 : 0) + (q < -0.7 ? 1.6 : 0))) } }
    for (let j = 0; j < 9; j++) { const x = 38 + Math.round(Math.sin(j * 0.3) * 3); put(l, x, 2 + j, I(T.grn, 7)); put(l, x + 1, 2 + j, I(T.grn, 5)); if (j < 7) put(l, x - 1, 2 + j, I(T.grn, 9)) }
    for (let x = 11; x <= 37; x++) { const y0 = 15 + Math.round(Math.abs(x - 24) * 0.12); for (let j = 0; j < 4; j++) put(l, x, y0 + j, I(T.white, (x < 27 ? 13 : 8.5) - j * 1.6 - (hash(x >> 1, j) > 0.6 ? 2 : 0))) }
    k.ball(l, 41.5, 13, 3.4, 3.4, T.gold, 10, 6, 0.4); rect(l, 40, 14, 4, 1, I(T.gold, 2)); put(l, 42, 15, I(T.gold, 1))
    k.eye(l, 17, 25); k.eye(l, 28, 25); for (let i = 0; i < 4; i++) { put(l, 16 + i, i === 0 ? 24 : 23 - (i > 1 ? 1 : 0), I(T.oran, 3)); put(l, 31 - i, i === 0 ? 24 : 23 - (i > 1 ? 1 : 0), I(T.oran, 3)) }
    for (const [x, y] of [[14, 30], [16, 31], [15, 32], [32, 30], [31, 32], [33, 31]]) put(l, x, y, I(T.pink, 7))
    put(l, 23, 29, I(T.skin, 13)); put(l, 24, 29, I(T.skin, 11)); rect(l, 22, 30, 4, 1, I(T.skin, 7))
    // Улыбка во весь рот, с зубами.
    for (let x = 18; x <= 30; x++) { const q = (x - 24) / 6.4, a = Math.round(33 - q * q * 0.6), b = Math.round(37 - q * q * 3.6); for (let y = a; y <= b; y++) put(l, x, y, y === a || y === b ? I(T.skin, 1) : y === a + 1 ? I(T.white, 13) : I(T.ruby, 6)) }
    k.back(g, l, 0, 0, 5); g.draw(l)
    // Монета в руке: эльф-то бюджетный.
    g.lamp('a', 8, 34, 18, 0.3)
    const c = new_(); k.coin(c, 9, 38, 6.5, 0.6); for (const [x, y] of [[2, 41], [3, 43], [5, 45]]) { rect(c, x, y, 5, 2, I(T.skin, 10 - (y - 41) * 0.6)); rect(c, x, y + 1, 5, 1, I(T.skin, 6)) } rect(c, 12, 42, 3, 4, I(T.skin, 9)); put(c, 14, 43, I(T.skin, 5)); rect(c, 7, 46, 8, 2, I(T.red, 8))
    k.back(g, c, 0, 0, 5); g.draw(c); k.spark(g, 3, 31, true)
  }

  const tangerine = (g, k) => {
    const bg = new_()
    k.wall(bg, T.teal, 3, 9.5, 14, 16, 36)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (x + (Math.floor(y / 8) & 1) * 5) % 10 - 5, b = y % 8 - 4; if (Math.abs(a) + Math.abs(b) === 2) env.shade(bg, x, y, 2.4) }
    g.base(bg)
    const l = new_()
    // Фрак и бабочка.
    for (let y = 41; y < 48; y++) for (let x = 24 - 12 - (y - 41) * 2; x <= 24 + 12 + (y - 41) * 2; x++) put(l, x, y, I(T.plum, (x < 24 ? 7 : 4.5) + (x === 13 || x === 35 ? 3 : 0)))
    poly(l, [[18, 41], [30, 41], [24, 50]], I(T.white, 12))
    k.ball(l, 24, 29.5, 17, 14.2, T.oran, 9, 6.5, 0.7)
    for (let i = 0; i < 46; i++) { const x = 8 + hash(i, 6) * 32 | 0, y = 16 + hash(i, 7) * 27 | 0; if (at(l, x, y) >> 8 === T.oran) { env.shade(l, x, y, -1.7); env.shade(l, x - 1, y - 1, 1) } }
    for (const [x, y] of [[11, 24], [12, 23], [12, 22], [13, 22], [11, 25]]) put(l, x, y, I(T.oran, 15))
    poly(l, [[16, 40], [24, 43], [16, 47]], (x, y) => I(T.ruby, 11 - (y - 40))); poly(l, [[32, 40], [24, 43], [32, 47]], (x, y) => I(T.ruby, 8 - (y - 40) * 0.7)); rect(l, 22, 42, 4, 3, I(T.ruby, 13))
    // Листок.
    poly(l, [[33, 17], [37, 11], [46, 10], [44, 16], [38, 20]], (x, y) => I(T.grn, y < 14 + (x - 40) * -0.3 ? 11 : 7)); line(l, 34, 17, 43, 12, I(T.grn, 14))
    // Цилиндр.
    for (let y = 1; y < 15; y++) { const a = 15 - (y < 4 ? 1 : 0), b = 33 + (y < 4 ? 1 : 0); for (let x = a; x <= b; x++) { const band = y > 9 && y < 13; put(l, x, y, I(band ? T.ruby : T.plum, (band ? 9 : 7.5) + (x > 17 && x < 20 ? 4 : 0) - (x - 15) * 0.27 + (y === 1 ? 4 : 0))) } }
    for (let x = 9; x <= 39; x++) { const y = 15 - (x < 11 || x > 37 ? 1 : 0); put(l, x, y, I(T.plum, x < 25 ? 13 : 9)); put(l, x, y + 1, I(T.plum, x < 25 ? 8 : 4)); if (x > 11 && x < 37) put(l, x, y + 2, I(T.oran, 3)) }
    // Бровь, глаз, монокль на цепочке.
    for (let i = 0; i < 6; i++) put(l, 14 + i, 23 - (i > 1 && i < 5 ? 1 : 0), I(T.brown, 3))
    k.eye(l, 16, 25)
    ell(l, 32, 27, 7.2, 7.2, I(T.oran, 2.4)); ell(l, 32, 27, 6, 6, (x, y, dx, dy) => { const d = Math.hypot(dx, dy); return d > 0.76 ? I(T.gold, 12 - (dx + dy) * 3) : I(T.ice, 13 - (dx + dy) * 3) })
    k.eye(l, 31, 25); put(l, 29, 24, I(T.white, 15)); put(l, 28, 25, I(T.white, 15)); put(l, 30, 23, I(T.white, 15))
    for (let j = 0; j < 9; j++) put(l, 38 + (j > 5 ? 0 : j >> 2), 30 + j, I(T.gold, j & 1 ? 12 : 5))
    for (const x of [12, 13, 36]) put(l, x, 31, I(T.pink, 8))
    // Усы с завитками.
    const mus = sprite(['m..........', 'Mm......mm.', '.Mmm..mMMMm', '.MMMmMMMMMm', '..DMMMMMMDD', '....DMMDD..'], { m: I(T.brown, 9), M: I(T.brown, 4), D: I(T.brown, 1) })
    stamp(l, mus, 12, 32); stamp(l, mus, 24, 32, true)
    rect(l, 22, 39, 4, 1, I(T.oran, 2))
    k.back(g, l, 0, 0, 4); g.draw(l); g.lamp('b', 46, 34, 16, 0.3)
  }

  const reindeer = (g, k) => {
    const bg = new_()
    k.wall(bg, T.teal, 2.5, 9, 24, 30, 32); k.stars(bg, 21, 18, 24)
    const f = new_(); tree(f, 2, 46, 30, 5); tree(f, 46, 46, 28, 9); tree(f, 11, 44, 17, 2); tree(f, 38, 44, 16, 4); dim(f, 0.5); stamp(bg, f, 0, 0)
    g.base(bg); k.flakes(g, 15, 12)
    const l = new_()
    // Шея и шарф.
    for (let y = 36; y < 48; y++) for (let x = 16; x <= 32; x++) put(l, x, y, I(T.fur, (x < 25 ? 7 : 4) + (noise(x * 0.5, y * 0.3) - 0.5) * 2))
    for (let x = 11; x <= 37; x++) { const y0 = 42 + Math.round(Math.sin(((x - 11) / 26) * Math.PI) * 2); for (let y = y0; y < 48; y++) put(l, x, y, I((x >> 2) & 1 ? T.ruby : T.white, ((x >> 2) & 1 ? 9 : 11) - (y - y0) * 0.9 - (x > 26 ? 2 : 0))) }
    // Рога.
    const horn = [[17, 14, 13, 9], [13, 9, 9, 7], [9, 7, 7, 1], [13, 9, 14, 2], [10, 7, 4, 7], [4, 7, 2, 4]]
    for (const s of [1, -1]) for (const [a, b, c, d] of horn) for (const o of [0, 1, 2]) line(l, s > 0 ? a + o : 47 - a - o, b, s > 0 ? c + (o > 1 ? 1 : o) : 47 - c - (o > 1 ? 1 : o), d, I(T.cream, (s > 0 ? [13, 10, 6] : [5, 8, 10])[o] - (b - d) * 0.05))
    // Уши.
    poly(l, [[13, 18], [2, 15], [4, 21], [13, 25]], (x, y) => I(T.fur, y > 19 ? 7 : 11)); poly(l, [[11, 20], [5, 17], [7, 21], [11, 23]], I(T.pink, 8))
    poly(l, [[35, 18], [46, 15], [44, 21], [35, 25]], (x, y) => I(T.fur, y > 19 ? 4.5 : 8)); poly(l, [[37, 20], [43, 17], [41, 21], [37, 23]], I(T.pink, 5))
    // Голова сужается к морде.
    for (let y = 12; y < 42; y++) { const u = (y - 12) / 30, w = 12.4 * Math.sin(Math.min(1, u * 2.2) * Math.PI / 2) - Math.max(0, u - 0.45) * 7; for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x + 0.5 - 24) / w; put(l, x, y, I(T.fur, 9.4 - q * 3.2 - u * 1.4 + (noise(x * 0.6, y * 0.35) - 0.5) * 2.4 - (Math.abs(q) > 0.88 ? 2 : 0))) } }
    for (let y = 12; y < 20; y++) for (let x = 22; x <= 26; x++) if (Math.abs(x - 24) < 3 - (y - 12) * 0.3) put(l, x, y, I(T.fur, 12.5 - (x - 22)))
    k.ball(l, 24, 35, 9.6, 7.6, T.cream, 10, 4.5, 0.6)
    k.eye(l, 16, 21); k.eye(l, 29, 21)
    for (const [x, y] of [[15, 21], [33 - 1, 21]]) put(l, x, y, I(T.dark, 1)); rect(l, 15, 18, 4, 1, I(T.fur, 13)); rect(l, 29, 18, 4, 1, I(T.fur, 11))
    for (let x = 20; x <= 28; x++) put(l, x, 39 - (Math.abs(x - 24) > 2 ? 1 : 0) - (Math.abs(x - 24) > 3 ? 1 : 0), I(T.brown, 2))
    k.back(g, l, 0, 0, 5); g.draw(l)
    // Нос-фонарик и огоньки на рогах.
    g.lamp('a', 24, 31, 15, 0.7)
    const n = new_(); k.ball(n, 24, 31, 4.8, 4.2, T.ruby, 9.5, 6, 0.2); g.draw(n); for (const [x, y] of [[21, 28], [22, 28], [21, 29]]) g.dot(x, y, I(T.ruby, 15))
    for (const [x, y, m] of [[5, 9, T.flame], [15, 12, T.ice], [10, 9, T.ruby], [42, 9, T.ruby], [32, 12, T.flame], [37, 9, T.ice]]) { g.dot(x, y, I(T.dark, 6)); g.dot(x, y + 1, I(m, 13)); g.dot(x, y + 2, I(m, 9)); g.dot(x + 1, y + 1, I(m, 9)); g.dot(x + 1, y + 2, I(m, 6)) }
  }

  const penguin = (g, k) => {
    const bg = new_()
    k.wall(bg, T.nite, 3, 7, 24, 8, 40); k.stars(bg, 31, 16, 22)
    for (let x = 0; x < S; x++) { const y0 = 14 + Math.sin(x * 0.17) * 4 + Math.sin(x * 0.4) * 1.4; for (let j = 0; j < 13; j++) if ((1 - j / 13) * (0.5 + noise(x * 0.5, 2) * 0.6) > ((x * 3 + j * 5) % 8) / 9) put(bg, x, y0 - j, I(T.aura, 11.5 - j * 0.8)) }
    for (let x = 0; x < S; x++) { const h = 31 - Math.abs(((x + 6) % 26) - 13) * 0.7; for (let y = Math.round(h); y < S; y++) put(bg, x, y, I(T.ice, 3.6 + (((x + 6) % 26) < 13 ? 3 : 0) - (y - h) * 0.12 + (y - h < 1 ? 3 : 0))) }
    ground(bg, 42, T.snow, 8, 4); g.base(bg); k.flakes(g, 25, 10)
    const l = new_()
    // Тело и голова одним силуэтом.
    for (let y = 2; y < 48; y++) { const w = y < 26 ? 12.6 * Math.sqrt(1 - ((y - 15) / 13.2) ** 2 * (y < 15 ? 1 : 0.35)) : 11.4 + (y - 26) * 0.42; for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x + 0.5 - 24) / w; put(l, x, y, I(T.dark, 6 - q * 3 + (y < 15 ? 6 * (1 - Math.min(1, Math.hypot((x - 19) / 7, (y - 7) / 5))) : 0) + (q > 0.84 ? 3.4 : 0))) } }
    k.ball(l, 24, 45, 13, 17, T.white, 11, 3.5, 0.5)
    ell(l, 18.4, 20.5, 7.4, 7.5, (x, y) => (y < 15 ? 0 : I(T.white, 12.6 - (y - 15) * 0.3))); ell(l, 29.6, 20.5, 7.4, 7.5, (x, y) => (y < 15 ? 0 : I(T.white, 10.4 - (y - 15) * 0.3)))
    // Крылья: одно упёрто в бок.
    poly(l, [[12, 32], [5, 41], [6, 48], [12, 46]], (x, y) => I(T.dark, 10 - (x - 5) * 0.4)); poly(l, [[36, 32], [44, 39], [37, 46], [34, 44], [39, 39]], (x, y) => I(T.dark, 5 + (x > 41 ? 3 : 0)))
    // Клюв.
    poly(l, [[18, 24], [30, 24], [24, 31]], (x, y) => I(T.oran, (x < 25 ? 11 : 8) - (y > 26 ? 3 : 0))); rect(l, 19, 26, 10, 1, I(T.oran, 3))
    // Шарф.
    for (let x = 12; x <= 36; x++) { const y0 = 30 + Math.round(Math.sin(((x - 12) / 24) * Math.PI) * 2); for (let j = 0; j < 3; j++) put(l, x, y0 + j, I(T.blue, (x < 26 ? 12 : 8) - j * 2 + (x % 4 === 0 ? -2.4 : 0))) }
    // Тёмные очки с полярным сиянием в стёклах.
    rect(l, 12, 15, 25, 2, I(T.dark, 1)); rect(l, 12, 15, 11, 1, I(T.iron, 6)); rect(l, 26, 15, 11, 1, I(T.iron, 4))
    for (const x0 of [12, 26]) for (let y = 16; y < 23; y++) for (let x = x0; x < x0 + 11; x++) { const e = y - 19; if (e > 0 && (x - x0 < e || x0 + 10 - x < e)) continue; const r = x - x0 - (22 - y); put(l, x, y, r > -3 && r < 1 ? I(T.aura, 13 - (y - 16)) : r === 2 ? I(T.aura, 8) : I(T.dark, 1.4)) }
    rect(l, 23, 17, 3, 1, I(T.dark, 1))
    for (const [x, y] of [[22, 2], [23, 1], [24, 0], [25, 1], [26, 3]]) put(l, x, y, I(T.dark, 8))
    k.back(g, l, 0, 0, 3); g.draw(l); g.lamp('b', 40, 16, 20, 0.35)
  }

  const drifts = (g, k) => {
    const bg = new_()
    k.wall(bg, T.vio, 4, 12, 24, 20, 32); k.stars(bg, 41, 16, 24)
    const f = new_(); tree(f, 4, 44, 20, 3); tree(f, 44, 44, 23, 7); dim(f, 0.6); stamp(bg, f, 0, 0); g.base(bg)
    g.lamp('a', 24, 14, 24, 0.5); k.flakes(g, 35, 12)
    const l = new_()
    // Сугроб с подтёками и складками.
    for (let x = 0; x < S; x++) { const q = (x - 24) / 22, h = Math.round(45 - 28 * Math.exp(-q * q * 2.1) + (noise(x * 0.3, 4) - 0.5) * 2); for (let y = h; y < S; y++) put(l, x, y, I(T.snow, clamp(12.6 - q * 3.6 - (y - h) * 0.12 + (y === h ? 2 : 0) + (noise(x * 0.16 + y * 0.05, y * 0.22) - 0.5) * 5, 3, 15))) }
    // Корона.
    const arc = (x) => Math.round(Math.cos(((x - 24) / 13) * 1.5) * 2)
    poly(l, [[11, 20], [10, 7], [16, 13], [19, 4], [24, 12], [29, 4], [32, 13], [38, 7], [37, 20]], (x, y) => I(T.gold, 11.6 - (x - 11) * 0.24 + (y < 9 ? 1.4 : 0) + ((x * 7 + y * 3) % 13 === 0 ? 2 : 0)))
    for (let x = 11; x <= 37; x++) { const y = 15 + arc(x); put(l, x, y, I(T.gold, 3)); for (let j = 1; j < 6; j++) put(l, x, y + j, I(T.gold, 11 - (x - 11) * 0.2 - j * 0.6)) }
    for (const [x, y, m] of [[10.5, 6, T.ruby], [19.5, 3.4, T.ice], [29.5, 3.4, T.ice], [38, 6, T.ruby]]) k.ball(l, x, y, 2, 2, m, 11, 6, 0)
    for (const [x, y, m] of [[15, 17, T.ice], [23, 18, T.ruby], [31, 17, T.ice]]) { rect(l, x, y, 3, 3, I(m, 9)); put(l, x, y, I(m, 15)); put(l, x + 2, y + 2, I(m, 4)) }
    for (let x = 10; x <= 38; x++) { const y = 21 + Math.round(Math.cos(((x - 24) / 13) * 1.5) * 1.6); for (let j = 0; j < 3; j++) { put(l, x, y + j, I(T.white, (x < 27 ? 14 : 9) - j * 2)); if (j && (x + j * 2) % 5 === 0) put(l, x, y + j, I(T.dark, 3)) } }
    k.eye(l, 17, 27); k.eye(l, 28, 27)
    for (const x of [14, 15, 32, 33]) { put(l, x, 32, I(T.pink, 11)); put(l, x, 33, I(T.pink, 9)) }
    for (let x = 20; x <= 28; x++) put(l, x, 35 - (Math.abs(x - 24) > 2 ? 1 : 0) - (Math.abs(x - 24) > 3 ? 1 : 0), I(T.dark, 2))
    rect(l, 23, 36, 3, 1, I(T.pink, 8))
    // Варежка со скипетром: на конце льдинка.
    for (let j = 0; j < 20; j++) { put(l, 41, 25 + j, I(T.gold, 11)); put(l, 42, 25 + j, I(T.gold, 5)) }
    rect(l, 39, 24, 6, 2, I(T.gold, 10)); rect(l, 39, 25, 6, 1, I(T.gold, 4)); k.ball(l, 42, 19.5, 3.8, 4.2, T.ice, 10, 7, 0); put(l, 40, 17, I(T.ice, 15)); put(l, 41, 17, I(T.ice, 15)); put(l, 40, 18, I(T.ice, 15))
    k.ball(l, 41.5, 37, 4, 3.8, T.ruby, 9, 5); k.ball(l, 38, 35.4, 1.8, 2, T.ruby, 10, 5)
    k.back(g, l, 0, 0, 4); g.draw(l); g.lamp('b', 2, 44, 22, 0.35); k.spark(g, 42, 11); k.spark(g, 5, 12, true)
  }

  const santa = (g, k) => {
    const bg = new_()
    k.wall(bg, T.nite, 3.5, 11, 8, 30, 34); k.stars(bg, 51, 18, 30); ground(bg, 40, T.snow, 5, 3); g.base(bg); g.lamp('a', 3, 38, 24, 0.6); k.flakes(g, 45, 12)
    const l = new_()
    for (let y = 36; y < 48; y++) for (let x = 24 - 16 - (y - 36) * 0.6; x <= 24 + 16 + (y - 36) * 0.6; x++) put(l, x, y, I(T.red, (x < 24 ? 9.5 : 6) + (noise(x * 0.3, y * 0.3) - 0.5) * 2))
    // Борода: пряди волной.
    for (let y = 19; y < 48; y++) { const u = (y - 19) / 29, w = 15.4 * Math.sin(Math.min(1, 0.45 + u * 1.3) * Math.PI / 2) * (u > 0.45 ? Math.sqrt(Math.max(0, 1 - ((u - 0.45) / 0.6) ** 2)) : 1); for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x + 0.5 - 24) / w; put(l, x, y, I(T.white, 11.6 - q * 3 - u * 1.4 + Math.sin(q * 11 + Math.sin(y * 0.35 + q * 3) * 1.5) * 2)) } }
    k.ball(l, 24, 23, 11, 9.4, T.skin, 10, 4, 0.4)
    for (const [x, m] of [[16, 9], [30, 7]]) { rect(l, x, 27, 3, 2, I(T.pink, m + 1)) }
    // Шапка: сползает вправо.
    for (let y = 1; y < 15; y++) { const u = (15 - y) / 14, cx = 24 + u * u * 7, w = 14 * Math.sqrt(1 - u * u * 0.86); for (let x = Math.round(cx - w); x <= cx + w; x++) { const q = (x - cx) / w; put(l, x, y, I(T.red, 9.4 - q * 4 + (noise(x * 0.25, y * 0.5) - 0.5) * 1.6 - (Math.abs(q - 0.35 - u * 0.3) < 0.07 ? 2.6 : 0) + (u > 0.85 ? 1.6 : 0))) } }
    for (let j = 0; j < 13; j++) { const x0 = 36 + Math.round(Math.sin(j * 0.22) * 5); for (let i = -3; i < 5; i++) put(l, x0 + i - 1, 3 + j, I(T.red, 7.4 - Math.max(0, i) * 1.2)) }
    k.ball(l, 42.5, 17.5, 4, 4, T.white, 11, 5)
    for (let x = 8; x <= 40; x++) { const y0 = 13 + Math.round(Math.abs(x - 24) * 0.1); for (let j = 0; j < 6; j++) { if ((x === 8 || x === 40) && (j === 0 || j === 5)) continue; put(l, x, y0 + j, I(T.white, (x < 27 ? 13.6 : 9.6) - j * 1.1 - (hash(x >> 1, (j + x) >> 1) > 0.62 ? 2.6 : 0))) } }
    // Брови, глаза, усы, нос.
    for (const [x, d] of [[15, 1], [28, -1]]) for (let i = 0; i < 6; i++) { put(l, x + i, 20 - (i > 0 && i < 5 ? 1 : 0), I(T.white, 13 - (d < 0 ? 2 : 0))); put(l, x + i, 21 - (i > 0 && i < 5 ? 1 : 0), I(T.white, 9)) }
    k.eye(l, 17, 22); k.eye(l, 28, 22)
    const mus = sprite(['....mMMMM', '.mmMMMMMD', 'mMMMMMMD.', 'MMMMMDD..', '.DDDD....'], { m: I(T.white, 15), M: I(T.white, 13), D: I(T.white, 8) })
    stamp(l, mus, 15, 29); stamp(l, mus, 24, 29, true)
    for (let x = 20; x <= 28; x++) { const e = Math.abs(x - 24), y = 35 - (e > 2 ? 1 : 0) - (e > 3 ? 1 : 0); put(l, x, y, I(T.ruby, 2)); if (e < 3) put(l, x, y + 1, I(T.ruby, 8)) }
    k.ball(l, 24, 28, 3.6, 3, T.pink, 9.5, 6, 0)
    k.back(g, l, 0, 0, 5); g.draw(l); g.lamp('a', 2, 40, 19, 0.3); g.lamp('b', 46, 30, 16, 0.3)
    // Фонарь.
    const f = new_(); rect(f, 1, 29, 8, 1, I(T.iron, 9)); rect(f, 2, 28, 6, 1, I(T.iron, 6)); line(f, 3, 27, 5, 25, I(T.iron, 7)); line(f, 6, 27, 5, 25, I(T.iron, 7)); rect(f, 1, 30, 8, 9, I(T.flame, 11)); rect(f, 3, 32, 4, 6, I(T.flame, 14)); rect(f, 1, 30, 1, 9, I(T.iron, 5)); rect(f, 8, 30, 1, 9, I(T.iron, 3)); rect(f, 0, 39, 10, 2, I(T.iron, 7)); g.draw(f)
  }

  const spirit = (g, k) => {
    const bg = new_()
    k.wall(bg, T.vio, 2.5, 8, 24, 30, 34); k.stars(bg, 61, 14, 30)
    // Салют за спиной.
    for (const [cx, cy, r, m, n] of [[8, 10, 9, T.flame, 12], [41, 20, 8, T.aura, 10], [43, 41, 5, T.ruby, 9]]) for (let i = 0; i < n; i++) for (let d = 2; d <= r; d++) { const a = (i / n) * Math.PI * 2; if (d < r * 0.5 && d & 1) continue; put(bg, cx + Math.cos(a) * d, cy + Math.sin(a) * d + d * d * 0.02, I(m, 3 + (d / r) * 11)) }
    ground(bg, 45, T.snow, 5, 6); g.base(bg); g.lamp('b', 24, 28, 24, 0.5)
    const l = new_()
    for (let y = 10; y < 47; y++) { const w = y < 24 ? 12.6 * Math.sqrt(1 - ((24 - y) / 14.4) ** 2) : 12.6 + (y - 24) * 0.09; for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x + 0.5 - 24) / w; if (y > 40 + Math.cos((x - 24) * 0.84) * 3.4) continue; put(l, x, y, I(T.ghost, clamp(12.4 - q * 4 - (y > 32 ? (y - 32) * 0.34 : 0) + (q > 0.86 ? 3 : 0) + Math.sin(x * 0.84 + 1.2) * (y > 32 ? 1.3 : 0), 1, 15))) } }
    // Ручки.
    k.ball(l, 10, 31, 3.6, 3, T.ghost, 11.5, 4, 0); k.ball(l, 39, 29, 3.6, 3, T.ghost, 9.5, 4, 0)
    // Праздничный колпачок.
    for (let y = 0; y < 15; y++) { const w = y * 0.62 + 0.6, cx = 27 - (y - 14) * 0.18; for (let x = Math.round(cx - w); x <= cx + w; x++) { const s = Math.floor((y * 1.1 + x * 0.55) / 3.4) & 1; put(l, x, y + 1, I(s ? T.gold : T.ruby, (s ? 11 : 9) - ((x - cx) / (w + 1)) * 3)) } }
    for (let x = 16; x <= 35; x++) { put(l, x, 15 + (x > 31 || x < 18 ? 1 : 0), I(T.white, x < 27 ? 14 : 10)); put(l, x, 16 + (x > 31 || x < 18 ? 1 : 0), I(T.white, 8)) }
    k.ball(l, 29.5, 1.6, 2.8, 2.6, T.flame, 12, 5, 0)
    k.eye(l, 17, 22); k.eye(l, 28, 22)
    for (const x of [14, 15, 31, 32]) put(l, x, 28, I(T.pink, 13))
    for (let y = 27; y < 33; y++) for (let x = 20; x <= 28; x++) { const q = (x - 24) / 4.6, e = (y - 27) / 5.4; if (q * q + e * e < 1) put(l, x, y, e > 0.5 && Math.abs(q) < 0.6 ? I(T.pink, 8) : I(T.vio, 2)) }
    k.back(g, l, 0, 0, 2); g.draw(l)
    // Бенгальский огонь.
    for (let j = 0; j < 9; j++) g.dot(42 + (j >> 2), 27 - j, I(T.iron, 10))
    g.lamp('a', 44, 17, 15, 0.45)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i & 1 ? 6 : 3.6; for (let d = 1; d <= r; d++) g.dot(44 + Math.cos(a) * d, 17 + Math.sin(a) * d, I(T.flame, 15 - d * 1.6)) }
    g.dot(44, 17, I(T.glow, 15)); g.dot(43, 17, I(T.glow, 15)); g.dot(44, 16, I(T.glow, 15))
  }
  return strip(env, S, [snowman, elf, tangerine, reindeer, penguin, drifts, santa, spirit])
}
