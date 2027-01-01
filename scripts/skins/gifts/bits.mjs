/* Мелочи шкатулки, кадры 16 × 16: снежинка пустой клетки, древко флажка «ты здесь» и его полотнище. */
import { T, strip } from './_kit.mjs'
export const W = 48, H = 16
export function scene(env) {
  const { ink: I, sprite } = env
  const flake = (g) => g.draw(sprite(['......1......', '....1.1.1....', '.1...111...1.', '..11..1..11..', '..1.1.1.1.1..', '.....111.....', '1.1111.1111.1'.replace(/1\.1/g, '111'), '.....111.....', '..1.1.1.1.1..', '..11..1..11..', '.1...111...1.', '....1.1.1....', '......1......'], { 1: I(T.paper, 7) }), 1, 1)
  const pole = (g) => { for (let y = 1; y < 15; y++) { g.dot(3, y, I(T.wood, y === 1 ? 15 : 10)); g.dot(4, y, I(T.wood, 4)) } g.dot(3, 0, I(T.gold, 14)); g.dot(4, 0, I(T.gold, 9)) }
  const cloth = (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) if (x < 9 - Math.abs(y - 3.5) * 1.7) g.dot(5 + x, 2 + y, I(T.red, (y < 4 ? 10.6 : 6.4) + Math.sin(x * 0.9) * 1.6 + (y === 0 ? 2 : 0))) }
  return strip(env, 16, [flake, pole, cloth])
}
