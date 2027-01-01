/* Вещи окошек 48 × 48 на прозрачном: сундучок, льдинка-заморозка (огонёк серии внутри), горсть монет, мешочек, монетный дождь.
   Порядок кадров — THINGS в components/advent/calendar/GiftGlyph.tsx. */
import { T, strip } from './_kit.mjs'
export const W = 240, H = 48
export function scene(env) {
  const { layer, ink, put, at, rect, poly, ell, noise, clamp, hash, line, lerp } = env
  const S = 48, I = ink, new_ = () => layer(S, S)

  const chest = (g, k) => {
    const back = new_(), l = new_()
    // Откинутая крышка: изнутри, дугой.
    for (let y = 5; y < 23; y++) { const u = (23 - y) / 18, w = 19.5 - Math.max(0, u - 0.55) ** 2 * 22; for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x - 24) / w, edge = y < 8 || Math.abs(q) > 0.88; put(back, x, y, edge ? I(T.gold, 10 - q * 3.4 + (y < 6 ? 2 : 0)) : I(T.wood, 4.4 - q * 1.6 + ((x + 1) % 7 === 0 ? -2.4 : 0) + (noise(x * 0.2, y) - 0.5) * 2)) } }
    for (const x of [13, 31]) for (let y = 5; y < 23; y++) { put(back, x, y, I(T.gold, 9)); put(back, x + 1, y, I(T.gold, 11)); put(back, x + 2, y, I(T.gold, 6)) }
    g.draw(back); g.lamp('a', 24, 23, 21, 0.85)
    // Гора монет.
    for (const [x, y, r] of [[10, 24, 4], [37, 24, 4], [17, 22, 4.4], [30, 22, 4.4], [24, 19, 5], [13, 20, 3.4], [34, 19, 3.6], [20, 25, 4], [28, 25, 4]]) k.coin(g, x, y, r, 1.4, 0.8)
    for (const [x, y, m] of [[15, 17, T.ruby], [32, 15, T.ice]]) { const b = new_(); k.ball(b, x, y, 2.4, 2.2, m, 10, 7, 0); g.draw(b) }
    // Передняя стенка.
    for (let y = 26; y < 45; y++) { const w = 20.4 - (y - 26) * 0.1; for (let x = Math.round(24 - w); x < 24 + w; x++) { const q = (x - 24) / w; put(l, x, y, I(T.wood, 10.4 - q * 3.4 - (y - 26) * 0.16 + ((y - 27) % 6 === 0 ? -4 : (y - 27) % 6 === 1 ? 1.6 : 0) + (noise(x * 0.18, y * 0.9) - 0.5) * 3)) } }
    const gold = (x0, y0, w, h, t) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(l, x, y, I(T.gold, t - (x - 4) * 0.1 - (y === y0 + h - 1 ? 4 : 0) + (y === y0 ? 2.6 : 0))) }
    gold(3, 25, 42, 4, 10.6); gold(4, 42, 40, 3, 9.4); gold(4, 29, 4, 13, 10.6); gold(40, 29, 4, 13, 10); gold(13, 29, 3, 13, 10.4); gold(32, 29, 3, 13, 10.2)
    for (const [x, y] of [[5, 31], [5, 39], [41, 31], [41, 39], [14, 31], [14, 39], [33, 31], [33, 39]]) { put(l, x, y, I(T.gold, 15)); put(l, x + 1, y + 1, I(T.gold, 3)) }
    gold(20, 27, 9, 10, 12); rect(l, 23, 30, 3, 2, I(T.dark, 1)); rect(l, 24, 32, 1, 3, I(T.dark, 1)); rect(l, 21, 36, 7, 1, I(T.gold, 3))
    k.back(g, l, 0, 0, 5); g.draw(l); g.lamp('a', 24, 24, 16, 0.35)
    k.coin(g, 41, 43, 3.6, 0.6); k.coin(g, 6, 44, 3, 0.2)
    k.spark(g, 24, 11, true); k.spark(g, 15, 11); k.spark(g, 36, 8)
  }

  const ice = (g, k) => {
    const l = new_()
    // Ледяной куб: верх, левый и правый бок.
    const X0 = 5, X1 = 43, E = 27
    for (let x = X0; x < X1; x++) {
      const left = x < E, u = left ? (x - X0) / (E - X0) : (x - E) / (X1 - E)
      const top = Math.round(left ? 13 + u * 5 : 18 - u * 5.4), bot = Math.round(left ? 40 + u * 5 : 45 - u * 5.6)
      for (let y = top; y < bot; y++) { const v = (y - top) / (bot - top); put(l, x, y, I(T.ice, (left ? 9 : 5.4) - v * 2.4 + (noise(x * 0.16 + y * 0.1, y * 0.13) - 0.5) * 5 + (y === top ? 4 : 0) + (x === E - 1 ? 5 : x === E ? 2.4 : 0) + (x === X0 ? 3 : 0) + (y === bot - 1 ? -2 : 0))) }
    }
    for (let y = 7; y < 19; y++) for (let x = X0; x < X1; x++) { const a = (x - X0) / (X1 - X0); const t = a < 0.42 ? 13 - (a / 0.42) * 6 : 7 + ((a - 0.42) / 0.58) * 6, b = a < 0.58 ? 13 + (a / 0.58) * 5 : 18 - ((a - 0.58) / 0.42) * 5.4; if (y >= t && y < b) put(l, x, y, I(T.ice, 12.6 - (y - 7) * 0.12 + (noise(x * 0.3, y * 0.6) - 0.5) * 3)) }
    g.draw(l)
    // Огонёк серии, застывший внутри.
    const fl = [['....f....'], ['...ff....'], ['...fff...'], ['..ffoff..'], ['.ffoooff.'], ['.ffoyoff.'], ['ffooyyoff'], ['foo yy of'.replace(/ /g, 'y')], ['foyywyyof'], ['foyywwyof'], ['ffyywwyff'], ['.ffyyyff.'], ['..fffff..']].map((r) => r[0])
    const K = { f: 4.4, o: 7.4, y: 10.6, w: 14 }
    fl.forEach((r, j) => { for (let i = 0; i < 9; i++) if (K[r[i]]) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.dot(9 + i * 2 + a, 16 + j * 2 + b - (j > 11 ? 1 : 0), I(T.flame, K[r[i]] + (hash(i * 2 + a, j * 2 + b) - 0.5) * 2)) })
    g.lamp('a', 18, 30, 15, 0.5)
    // Грани и трещины поверх огня.
    for (const [x0, y0, x1, y1, t] of [[7, 18, 13, 24, 15], [8, 18, 14, 24, 12], [7, 23, 10, 26, 15], [30, 22, 38, 31, 12], [33, 21, 40, 28, 10], [22, 40, 25, 43, 12]]) { const b = new_(); line(b, x0, y0, x1, y1, I(T.ice, t)); for (let i = 0; i < S * S; i++) if (b.d[i]) g.px[i] = b.d[i] }
    for (const [x, y] of [[32, 34], [33, 35], [33, 36], [34, 37], [36, 36], [35, 38]]) g.dot(x, y, I(T.ice, 2))
    // Снежная шапка с подтёками.
    const s = new_()
    for (let x = 3; x < 45; x++) { const a = (x - 3) / 42, y0 = Math.round(a < 0.42 ? 11 - (a / 0.42) * 6 : 5 + ((a - 0.42) / 0.58) * 5.6) , b = a < 0.58 ? 14 + (a / 0.58) * 5 : 19 - ((a - 0.58) / 0.42) * 5.4, drip = Math.round(b + Math.max(0, Math.sin(x * 0.62 + 1) * 2.6) + (noise(x * 0.4, 9) - 0.5) * 2); for (let y = y0; y <= drip; y++) put(s, x, y, I(T.snow, clamp(13.4 - a * 2.6 - Math.max(0, y - b + 2) * 1.6 + (noise(x * 0.2, y * 0.3) - 0.5) * 3, 4, 15))) }
    k.back(g, s, 0, 0, 4); g.draw(s)
    for (const [x, h] of [[10, 5], [20, 4], [40, 5], [31, 3]]) for (let j = 0; j < h; j++) g.dot(x, 20 + j - (x > 30 ? 1 : 0), I(T.ice, 14 - j))
    k.spark(g, 39, 7, true); k.spark(g, 7, 44)
  }

  const shadow = (g, x0, x1, y) => { for (let x = x0; x < x1; x++) for (let j = 0; j < 2; j++) if (j === 0 || (x > x0 + 2 && x < x1 - 3)) g.dot(x, y + j, I(T.brown, 1)) }
  const handful = (g, k) => {
    shadow(g, 3, 45, 44)
    // Две стопки и монета, прислонённая спереди.
    for (let i = 0; i < 6; i++) k.coin(g, 33 + (i % 3 === 1 ? 1 : 0), 40 - i * 4, 9, 0.2 - (i === 5 ? -1 : 0.6), 0.42)
    for (let i = 0; i < 3; i++) k.coin(g, 13 - (i & 1), 41 - i * 4, 9, 0.6 - (i === 2 ? -1 : 0.6), 0.42)
    const l = new_(); k.star(l, 9, 21); k.back(g, l, 0, 0, 5); g.draw(l)
    k.spark(g, 39, 11, true); k.spark(g, 9, 24); k.spark(g, 27, 20)
  }
  const pouch = (g, k) => {
    shadow(g, 4, 45, 45)
    const l = new_()
    for (let y = 15; y < 46; y++) { const u = (y - 15) / 31, w = 6.5 + 12.6 * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2) - Math.max(0, u - 0.86) * 20; for (let x = Math.round(23 - w); x < 23 + w; x++) { const q = (x + 0.5 - 23) / w; put(l, x, y, I(T.ruby, 8.8 - q * 3.8 - (u > 0.8 ? 1.6 : 0) + Math.sin(q * 9 + u * 2) * (1.5 - u) * 1.2 + (noise(x * 0.3, y * 0.2) - 0.5) * 1.6 + (Math.abs(q) > 0.9 ? -2 : 0))) } }
    // Горловина с оборкой и монетами.
    const c = new_(); k.coin(c, 17, 9, 4.6, 0.6); k.coin(c, 29, 9, 4.6, 0); k.coin(c, 23, 6, 5.4, 1); g.draw(c)
    for (let x = 11; x < 36; x++) { const q = (x - 23) / 12.5, y0 = Math.round(10 + Math.sin(x * 1.25) * 1.3 + Math.abs(q) * 1.2); for (let y = y0; y < 15; y++) if (Math.abs(q) < 1 - (y - 9) * 0.07) put(l, x, y, I(T.ruby, 9.6 - q * 3.4 + Math.sin(x * 1.25) * 2 - (y === y0 ? -3 : 0))) }
    for (let x = 14; x < 33; x++) { put(l, x, 15, I(T.gold, 12 - (x - 14) * 0.28 + (x % 3 === 0 ? -3 : 0))); put(l, x, 16, I(T.gold, 8 - (x - 14) * 0.24 + (x % 3 === 1 ? -2 : 0))) }
    for (const [x0, d] of [[28, 1], [26, 0]]) for (let j = 0; j < 8 + d * 2; j++) { put(l, x0 + d * 2 + Math.round(Math.sin(j * 0.5) * 1.2), 17 + j, I(T.gold, 11 - j * 0.3)); if (j > 5 + d * 2) put(l, x0 + d * 2 + 1 + Math.round(Math.sin(j * 0.5) * 1.2), 17 + j, I(T.gold, 8)) }
    // Вышитая звезда.
    for (const [r, y] of [['...L...', 0], ['..LLM..', 1], ['LLLMMMM', 2], ['.LLMMM.', 3], ['.LMMMS.', 4], ['LL...SS', 5]]) for (let i = 0; i < 7; i++) if (r[i] !== '.') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(l, 13 + i * 2 + a, 27 + y * 2 + b, I(T.gold, { L: 13, M: 10.4, S: 7 }[r[i]]))
    k.back(g, l, 0, 0, 5); g.draw(l)
    k.coin(g, 39, 40, 6, 0.4); k.coin(g, 31, 43.5, 4.4, 0, 0.5); k.coin(g, 7, 43, 4.6, 0.3, 0.5)
    k.spark(g, 11, 6, true); k.spark(g, 38, 31)
  }
  const rain = (g, k) => {
    shadow(g, 1, 47, 45)
    // Гора монет снизу, сверху — падают, за каждой светлый след.
    const r = env.seeded(9)
    for (let row = 0; row < 5; row++) for (let i = 0; i < 8 - row; i++) { const x = 24 + (i - (7 - row) / 2) * 5.4 + (r() - 0.5) * 2, y = 42 - row * 3.6 + Math.abs(x - 24) * 0.08; k.coin(g, x, y, 5, (r() - 0.5) * 2.4 + row * 0.35 - (x > 30 ? 1 : 0), 0.56) }
    for (const [x, y, rr, q] of [[24, 24, 5.6, 1], [11, 18, 4.6, 0.8], [37, 16, 5, 1], [26, 8, 4.8, 0.7], [7, 5, 3.6, 1], [43, 4, 3, 1]]) {
      for (let j = 2; j < 9; j++) { const yy = y - rr * q - j; if (j & 1 || j < 5) { g.dot(x - 2, yy, I(T.gold, 11 - j)); g.dot(x + 1, yy - 1, I(T.gold, 10 - j)) } }
      const l = new_(); k.coin(l, x, y, rr, 0.8, q); k.back(g, l, 0, 0, 5); g.draw(l)
    }
    k.spark(g, 17, 9, true); k.spark(g, 32, 27); k.spark(g, 45, 24); k.spark(g, 3, 28)
  }
  return strip(env, S, [chest, ice, handful, pouch, rain])
}
