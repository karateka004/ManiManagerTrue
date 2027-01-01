/* Гирлянда над картой уровня: один пролёт провода между двумя крючками, плиткой по ширине (styles/advent.css).
   Основа — провод и погашенные лампочки; слои 0…3 — по одной горящей лампочке со светом: они и мигают. */
export const W = 67, H = 17
const ON = [
  ['#fff3c4', '#ffc24d', '#d9822b'], // янтарь
  ['#ffd2c0', '#f0614f', '#b02f38'], // коралл
  ['#fff3c4', '#ffc24d', '#d9822b'],
  ['#d8f4ff', '#63b6e0', '#2f6fa8'], // лёд
]
const X = [13, 27, 40, 53]
const wire = (x) => 1 + (22 * (x / W) * (1 - x / W)) // провисание, точки
const BULB = ['.##.', '#ab#', '#bb#', '#bc#', '.cc.']
function bulb(set, i, lit) {
  const x0 = X[i] - 1, y0 = Math.round(wire(X[i])) + 1
  // Патрон.
  set(x0 + 1, y0, '#39493f'); set(x0 + 2, y0, '#1d2822')
  const [hi, mid, lo] = lit ? ON[i] : ON[i].map((c) => dim(c))
  const rows = ['.bb.', 'abbc', 'abbc', 'bbbc', '.bc.']
  rows.forEach((r, y) => [...r].forEach((c, x) => c !== '.' && set(x0 + x, y0 + 1 + y, { a: hi, b: mid, c: lo }[c])))
  set(x0 + 1, y0 + 2, lit ? '#ffffff' : hi)
}
function dim(c) {
  const v = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))
  const g = v[0] * 0.3 + v[1] * 0.5 + v[2] * 0.2
  return '#' + v.map((n, k) => Math.round((n * 0.62 + g * 0.38) * 0.46 + [6, 8, 16][k]).toString(16).padStart(2, '0')).join('')
}
export function scene() {
  const layers = {
    '': (set) => {
      for (let x = 0; x < W; x++) {
        const y = Math.round(wire(x + 0.5))
        set(x, y, x % 4 === 1 ? '#5d7a68' : '#2c4236')
        set(x, y + 1, '#0c1512', 0.5)
      }
      X.forEach((_, i) => bulb(set, i, false))
      // Крючок на стыке пролётов: золотая петелька.
      for (const [x, y, c] of [[0, 0, '#ffe3a0'], [W - 1, 0, '#d99a3a'], [0, 1, '#d99a3a'], [W - 1, 1, '#8f5a1c'], [0, 2, '#8f5a1c']]) set(x, y, c)
    },
  }
  X.forEach((x0, i) => {
    layers[i] = (set) => {
      const cy = Math.round(wire(x0)) + 4.5, cx = x0 + 0.5
      const c = ON[i][1]
      // Свет ступенями: три кольца, без размытия.
      for (let y = 0; y < H; y++) for (let x = Math.ceil(cx - 8); x <= cx + 8; x++) {
        const d = Math.hypot(x - cx, (y - cy) * 0.95)
        const a = d < 4 ? 0.34 : d < 5.6 ? 0.18 : d < 7.4 ? 0.08 : 0
        if (a) set(x, y, c, a)
      }
      bulb(set, i, true)
    }
  })
  return layers
}
