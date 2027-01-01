/* Общее для мест «Пути»: поле 520×H точек, точка = 1,5 px. На телефоне видна правая половина (x ≥ 260), левая — для широких экранов;
   края сходятся (картинка повторяется вбок). Пустое прозрачно: небо — отдельной полосой (skies.mjs) под рисунком.
   Ближний слой залит ровно верхом следующего места — места сходятся по силуэту. */
export const W = 520
export const X = 260 // левый край экрана телефона
/** Верх неба каждого места — он же цвет ближнего слоя соседа сверху. Те же числа в styles/pg-path.css (--from). */
export const TOP = { galaxy: '#0b0a1a', stars: '#15215f', sun: '#4a2430', moon: '#0d2d37', summit: '#17365f', trail: '#39245f', town: '#432a6b' }

export function tools({ H, layer, ink, put, at, hash, noise, clamp, lerp, smooth, mount, stamp }) {
  const K = ink
  /** Сомкнуть края: у x = 0 функция продолжает x = W. */
  const per = (f) => (x) => lerp(f(x), f(x + W), smooth(60, 0, x))
  /** Ближний слой: кромка с бликом, ниже — ровный цвет (целый тон, без сетки). Краски — nearRamp. */
  const near = (mat, top, tuft = 0) => {
    const l = layer(W, H)
    for (let x = 0; x < W; x++) {
      const a = Math.round(top(x)), up = top(x + 2) - top(x - 2)
      for (let y = Math.max(0, a); y < H; y++) { const d = y - a; put(l, x, y, K(mat, d === 0 ? (up < 0.4 ? 13 : 9) : d === 1 ? 7 : d < 5 && hash(x >> 1, y) < 0.2 ? 5 : 1)) }
      if (tuft && hash(x, 7) < tuft) for (let q = 1; q <= 1 + (hash(x, 8) < 0.4); q++) put(l, x, a - q, K(mat, 9))
    }
    return l
  }
  const nearRamp = (flat, mid, rim, hi) => [flat, flat, flat, flat, mid, mid, rim, hi]
  /** Холм: сверху светлее, по склону — мягкие пятна. */
  const hill = (mat, top, { t0 = 8, fall = 0.16, rim = 4, grain = 3, sd = 1 } = {}) => {
    const l = layer(W, H)
    for (let x = 0; x < W; x++) {
      const a = Math.round(top(x)), sl = top(x + 3) - top(x - 3)
      for (let y = Math.max(0, a); y < H; y++) {
        const d = y - a, n = noise(x * 0.09 + y * 0.12 + sd, y * 0.14), m = noise(x * 0.3 + sd, y * 0.5)
        put(l, x, y, K(mat, clamp(t0 + (d < 1 ? rim : d < 2 ? rim * 0.5 : 0) - d * fall - sl * 0.45 + (n - 0.5) * grain * 1.6 + (m - 0.5) * grain * 0.6, 0.4, 15)))
      }
    }
    return l
  }
  /** Хребет из гор [x, высота, ширина, зерно]; дымка у подножия. */
  const ridge = (list, mat, y0, { depth = 0.62, mist = 4, snow = 0, ice = mat } = {}) => {
    const l = layer(W, H)
    for (const [x, h, w, sd] of list) for (const o of [0, -W, W]) {
      if (x + o + h * w < 0 || x + o - h * w > W) continue
      stamp(l, mount(h, Math.round(h * w), sd, h * snow, mat, ice), Math.round(x + o - h * w), y0 - h)
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = at(l, x, y)
      if (v && v >> 8 === mat) put(l, x, y, K(mat, clamp(((v & 255) / 16) * depth + smooth(y0 - 22, y0 + 4, y) * mist, 0, 15)))
    }
    return l
  }
  /** Кучевая гряда: три яруса круглых верхушек; у каждой — блик по кромке слева сверху, ниже полутон и тень (solid — в ровный цвет). */
  const clouds = (mat, y0, { t = 11, solid = false, sd = 1, amp = 11, puff = 9, tiers = 3 } = {}) => {
    const l = layer(W, H)
    const swell = per((x) => amp * Math.max(0, noise(x * 0.022 + sd, sd) * 1.6 - 0.45))
    for (let tier = 0; tier < tiers; tier++) {
      const balls = []
      for (let x = -4, i = 0; x < W; i++) {
        const r = puff * (0.5 + hash(i + tier * 77, sd) ** 1.3 * 0.95) * (1 - tier * 0.14), cx = x + r * 0.8
        balls.push([cx, y0 + tier * puff * 0.95 - swell(clamp(cx, 0, W - 1)) * (1 - tier * 0.3) + (hash(i, sd + tier) - 0.5) * 3 + r * 0.9, r])
        x += r * 1.45
      }
      for (const b of [...balls]) for (const o of [-W, W]) if (b[0] + o > -20 && b[0] + o < W + 20) balls.push([b[0] + o, b[1], b[2]])
      for (let x = 0; x < W; x++) {
        let top = 1e9, side = 0, rr = 1
        for (const [cx, cy, r] of balls) { const u = (x + 0.5 - cx) / r; if (Math.abs(u) < 1) { const y = cy - Math.sqrt(1 - u * u) * r * 0.92; if (y < top) { top = y; side = u; rr = r } } }
        if (top > 1e8) continue
        top = Math.round(top)
        for (let y = Math.max(0, top); y < H; y++) {
          const d = y - top, m = (noise(x * 0.3 + sd, y * 0.3 + tier * 9) - 0.5) * 1.6
          // Блик толще на левом плече клуба, на правом — сразу полутон.
          const k = (d + m) / (1.6 + rr * 0.24 * (1 - side))
          const v = t + 2.6 - tier * 2.1 - (k < 0.55 ? 0 : k < 1.35 ? 2.6 : k < 2.6 ? 4.6 : 6) - Math.max(0, side) * 1.6
          put(l, x, y, K(mat, Math.round(clamp(solid && d > 9 && tier === tiers - 1 ? 1 : v, 1, 15))))
        }
      }
    }
    return l
  }
  /** Облачко-полоса для слоя, который едет вбок. */
  const wisp = (g, cx, by, len, hh, sd, mat, t) => {
    for (let x = Math.floor(cx - len); x <= cx + len; x++) {
      const u = Math.abs(x - cx) / len, up = (1 - u * u) * hh * (0.45 + noise(x * 0.22, sd) * 0.9)
      for (let y = Math.round(by - up); y <= by + (1 - u) * 1.2; y++) if (u < 0.8 || (x + y) & 1) g.dot(x, y, K(mat, clamp(t + 2.4 - ((y - by + up) / (up + 1)) * 5, 0.5, 15)))
    }
  }
  return { K, per, near, nearRamp, hill, ridge, clouds, wisp }
}
/** Кот сбоку, 13×9: идёт вправо. */
export const catWalk = ({ sprite, ink: K, M }) => sprite([
  'O........O.O.',
  'oO.......OoO.',
  '.o......oOOOo',
  '.oo.....OkOkO',
  '..oOoOOOOOwkw',
  '..oOOoOOSsssw',
  '..doOOoOOww..',
  '..do.oo..Ow..',
  '..d...o..w...',
], { o: K(M.cat, 7), O: K(M.cat, 11), d: K(M.cat, 4), k: K(M.dark, 0.5), w: K(M.white, 13), s: K(M.scarf, 10), S: K(M.scarf, 6) })
