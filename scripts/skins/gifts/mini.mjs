/* Та же коробка маленькой, 24 × 24: коробка и крышка с бантом — ячейка «Главный подарок» и пропущенное окошко. */
import { T, strip } from './_kit.mjs'
export const W = 48, H = 24
export function scene(env) {
  const { ink: I, layer, rect, sprite } = env
  const body = (g) => {
    const l = layer(24, 24)
    for (let y = 11; y < 23; y++) for (let x = 3; x < 21; x++) { const left = x < 15, r = (x >= 7 && x < 10) || x === 17 || x === 18; l.d[y * 24 + x] = r ? I(T.gold, (left ? 11.5 : 7.4) - (x === 9 || x === 18 ? 2 : 0) - (y - 11) * 0.2) : I(T.red, (left ? 9.4 : 5.4) - (y - 11) * 0.24 + (y === 22 ? -2 : 0) + (x === 3 ? 2 : 0) + (x === 14 ? 2 : 0) + ((x + y * 2) % 7 === 3 ? 2.4 : 0)) }
    g.draw(l)
    for (let x = 4; x < 21; x++) { const q = 11 * 24 + x; g.px[q] = (g.px[q] & 0xff00) | Math.max(1, (g.px[q] & 255) - 70) }
  }
  const lid = (g) => {
    const l = layer(24, 24)
    for (let y = 7; y < 12; y++) for (let x = 2; x < 22; x++) { const left = x < 15, r = (x >= 7 && x < 10) || x === 17 || x === 18; l.d[y * 24 + x] = r ? I(T.gold, (left ? 12.6 : 8.4) - (x === 9 || x === 18 ? 2 : 0) + (y === 7 ? 2 : 0) - (y === 11 ? 3 : 0)) : I(T.red, (left ? 11 : 6.8) + (y === 7 ? 3 : 0) - (y === 11 ? 3 : 0) + (x === 14 ? 2 : 0)) }
    const bow = sprite(['..aaa.....bbb..', '.aaaaa...bbbcc.', '.aakaab.bbkbcc.', '.aakkaabbkkbc..', '..abbkabbkbcc..', '....bbaabcc....', '...bb.aab.cc...'], { a: I(T.gold, 13.6), b: I(T.gold, 10), c: I(T.gold, 6.6), k: I(T.gold, 1.6) })
    g.draw(l); g.draw(bow, 4, 1)
  }
  return strip(env, 24, [body, lid])
}
