/* Главный подарок — коробка с плитки «Подарок ждёт» (tiles/gift.mjs), кадры 72 × 72: коробка с монетами и закрытая крышка с бантом. Свет изнутри — light.mjs.
   Крышка приподнимается и слетает сдвигом и поворотом (styles/advent.css, .adv-gift). */
import { T, strip } from './_kit.mjs'
export const W = 144, H = 72
export function scene(env) {
  const { layer, ink, put, at, ell, noise, clamp } = env
  const S = 72, I = ink, BX = 36, BW = 27, BT = 38, EDGE = BX + 9
  /** Кромка верха: слева спускается к ребру, справа поднимается. */
  const slope = (x, w) => (x < EDGE ? -2 + ((x - BX + w) / (EDGE - BX + w)) * 3.4 : 1.4 - ((x - EDGE) / (BX + w - EDGE)) * 4.6)
  const ribbon = (x) => (x >= BX - 12 && x < BX - 6 ? x - BX + 12 : x >= EDGE + 7 && x < EDGE + 12 ? x - EDGE - 7 : -1)

  const body = (g, k) => {
    for (let x = BX - 24; x < BX + 32; x++) for (let y = 62; y < 71; y++) if (((x - BX - 3) / 29) ** 2 + ((y - 66) / 4) ** 2 < 1) g.dot(x, y, I(T.dark, 0.5))
    // Раскрытый верх: светится изнутри.
    for (let x = BX - BW + 1; x < BX + BW; x++) { const a = (x - BX + BW) / (BW * 2), t = BT - (a < 0.34 ? 2 + (a / 0.34) * 6 : 8 - ((a - 0.34) / 0.66) * 4.4); for (let y = Math.round(t); y < BT + slope(x, BW); y++) g.dot(x, y, I(T.inner, 9 + (y - t) * 0.9 - Math.abs(a - 0.5) * 7)) }
    for (const [x, y, r] of [[19, 34, 4], [51, 33, 4], [28, 32, 4.6], [43, 32, 4.6], [35, 31, 5.2]]) k.coin(g, x, y, r, 2, 0.86)
    const l = layer(S, S)
    for (let x = BX - BW; x <= BX + BW; x++) {
      const left = x < EDGE, u = left ? (x - BX + BW) / (EDGE - BX + BW) : (x - EDGE) / (BX + BW - EDGE)
      const top = Math.round(BT + slope(x, BW)), bot = Math.round(left ? 62.4 + u * 4.4 : 66.8 - u * 6.4), b = ribbon(x)
      for (let y = top; y <= bot; y++) {
        const v = (y - top) / (bot - top)
        if (b >= 0) { put(l, x, y, I(T.gold, (left ? 11.4 : 7) - b * 0.9 - v * 2.4 + (b === 0 ? 2 : 0) + (y === top ? 2 : 0))); continue }
        let t = (left ? 9.8 - u * 0.6 : 5.8 - u * 1.2) - v * 2.8 + (noise(x * 0.22, y * 0.3 + 5) - 0.5) * 1.6
        const px = left ? x - BX + BW : x - EDGE, py = y - Math.round(slope(x, BW)) + 2, c = px % 8, d = (py + (Math.floor(px / 8) & 1) * 4) % 8
        if ((c === 3 && d >= 2 && d <= 4) || (d === 3 && c >= 2 && c <= 4)) t += left ? 3.4 : 2.4
        if (y === top) t += 3; if (y === bot) t -= 2.6; if (x === EDGE - 1) t += 2.6; if (x === EDGE) t -= 1.4; if (x === BX - BW) t += 1.6
        put(l, x, y, I(T.red, t))
      }
    }
    g.draw(l)
    for (let x = BX - BW; x <= BX + BW; x++) for (let y = BT - 4; y < BT + 14; y++) if (at(l, x, y)) g.la[y * S + x] = clamp((1 - (y - BT + 4) / 18) ** 1.4 * 190, 0, 255)
  }
  const LW = 31, LT = BT - 7
  const lid = (g, k) => {
    const l = layer(S, S), edge = (x) => slope(x, LW) + (x < EDGE ? 0 : 0)
    // Верхняя грань.
    for (let x = BX - LW; x <= BX + LW; x++) {
      const a = (x - BX + LW) / (LW * 2), t = LT - (a < 0.34 ? 2 + (a / 0.34) * 7.5 : 9.5 - ((a - 0.34) / 0.66) * 6.3), bot = LT + edge(x)
      for (let y = Math.round(t); y < bot; y++) { const q = (y - t) / 10, c = Math.abs(x - (BX - 9) - (bot - y) * 1.3) < 3.4 || Math.abs(x - (EDGE + 9) + (bot - y) * 1.9) < 3; put(l, x, y, c ? I(T.gold, 13 - q * 2) : I(T.red, 11.4 - q * 2 - (a - 0.5) * 2 + (noise(x * 0.3, y * 0.7) - 0.5) * 1.6)) }
    }
    // Борт.
    for (let x = BX - LW; x <= BX + LW; x++) {
      const left = x < EDGE, top = Math.round(LT + edge(x)), b = ribbon(x)
      for (let j = 0; j < 10; j++) put(l, x, top + j, b >= 0 ? I(T.gold, (left ? 12.6 : 8) - b * 0.9 - j * 0.3 + (b === 0 ? 2 : 0) - (j === 9 ? 4 : 0)) : I(T.red, (left ? 11 : 6.8) - j * 0.4 + (noise(x * 0.3, j * 0.5) - 0.5) * 1.4 + (j === 0 ? 3 : 0) - (j === 9 ? 3.4 : 0) + (x === EDGE - 1 ? 2.4 : x === EDGE ? -1 : 0)))
    }
    k.back(g, l, 0, 0, 0); g.draw(l)
    // Бант.
    const w = layer(S, S), cx = BX - 1, cy = LT - 7
    for (let i = 0; i < 10; i++) { for (let j = 0; j < 4; j++) { put(w, cx - 5 - i, cy + 1 + (i >> 1) + j, I(T.gold, 11 - j * 1.6)); put(w, cx + 4 + i, cy + 1 + (i >> 2) + j, I(T.gold, 8.4 - j * 1.4)) } }
    k.loop(w, cx - 1, cy - 1, -1, 20, 8.6, 10.6, 0.2); k.loop(w, cx + 2, cy - 1, 1, 20, 8.6, 9, 0.2)
    ell(w, cx + 0.5, cy - 2.5, 4.2, 4.6, (x, y, dx, dy) => I(T.gold, 11.4 - dx * 3 - dy * 3.4))
    const sh = g.px.slice(); for (let y = 1; y < S; y++) for (let x = 0; x < S; x++) if (at(w, x, y - 2) && !at(w, x, y) && sh[y * S + x]) g.px[y * S + x] = (sh[y * S + x] & 0xff00) | Math.max(1, (sh[y * S + x] & 255) - 64)
    g.draw(w)
  }
  return strip(env, S, [body, lid])
}
