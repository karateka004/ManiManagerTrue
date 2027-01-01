/* Общее для подарков адвента: краски и приёмы. Свет — слева сверху, тёплый; холодная кромка — справа. */
export const T = { nite: 1, vio: 2, teal: 3, snow: 4, gold: 5, red: 6, oran: 7, skin: 8, grn: 9, fur: 10, cream: 11, dark: 12, plum: 13, wood: 14, iron: 15, ice: 16, white: 17, glow: 18, moon: 19, flame: 20, blue: 21, paper: 22, pink: 23, ghost: 24, aura: 25, ruby: 26, brown: 27, pTeal: 28, pRed: 29, pBlue: 30, pGold: 31, pFrost: 32, tRare: 33, tEpic: 34, tLegend: 35, tIce: 36, amber: 37, inner: 38 }
const RAMPS = [
  null,
  ['#060b20', '#0a1230', '#0f1c44', '#172b5e', '#22407c', '#33599a', '#4f7ab6', '#7ba2d0'],
  ['#0d0824', '#170e38', '#24164e', '#362266', '#4c3180', '#67469a', '#8a66b4', '#b392cc'],
  ['#04121a', '#082028', '#0d3238', '#14484c', '#1e6260', '#338074', '#57a088', '#8cc4a4'],
  ['#1a2a58', '#2a437c', '#4464a0', '#6c8cc0', '#98b4da', '#c2d6ec', '#e2eef8', '#ffffff'],
  ['#4a200e', '#8a4412', '#c8741c', '#f0a52e', '#ffcc58', '#ffe898', '#fffbe0'],
  ['#2a0a1e', '#4c1024', '#7a1828', '#a8242e', '#d03a36', '#ec5e48', '#ff9070', '#ffc4a0'],
  ['#4a1410', '#7e2a10', '#b84812', '#e46a18', '#fb8e2a', '#ffb148', '#ffd480', '#fff0bc'],
  ['#5a2430', '#8c4440', '#bc6c54', '#e09672', '#f6bc94', '#ffd8b4', '#fff0d8'],
  ['#04201c', '#0a3a2c', '#14563a', '#237a48', '#3e9e54', '#6cc068', '#a8de8c'],
  ['#28121a', '#432022', '#64342a', '#8a4e34', '#ae6c42', '#cc8e58', '#e6b47c', '#f8d8a8'],
  ['#6a3c38', '#9a6450', '#c68e68', '#e6b888', '#f8dcb0', '#fff4d8'],
  ['#080a18', '#10142a', '#1c2340', '#2e3a5c', '#485a80', '#7088ac'],
  ['#120a26', '#1e1240', '#30205e', '#48327e', '#654a9e', '#8c6cbc'],
  ['#1e0e14', '#381c1a', '#5a3022', '#80482c', '#a6663a', '#c88a50', '#e6b478'],
  ['#0e1424', '#1e283c', '#384660', '#5a6a86', '#8a9ab0', '#c2cedc', '#f2f6fa'],
  ['#123a6c', '#1f5c98', '#3484c0', '#58aede', '#8cd2f0', '#c0ecfa', '#ecfcff'],
  ['#5a6c98', '#8094bc', '#a8badA', '#cad8ec', '#e6eef8', '#ffffff'],
  ['#ffb648', '#ffd470', '#ffeaa4', '#fffbe2'],
  ['#8ea4cc', '#b8c8e0', '#dae2ec', '#f4f2ea', '#ffffff'],
  ['#a82a1c', '#e05018', '#ff8a24', '#ffc046', '#fff0a0', '#fffde8'],
  ['#0c1c44', '#15305e', '#22508a', '#3876b4', '#5c9ed4', '#90c6ec', '#c8e8fc'],
  ['#7a5640', '#a88058', '#cca878', '#e4c898', '#f4e2bc', '#fdf4dc'],
  ['#7a2440', '#b04458', '#dc6c70', '#f69a90', '#ffc8b4'],
  ['#4a4a92', '#6f74b8', '#9aa4d8', '#c4cef0', '#e8ecfc', '#ffffff'],
  ['#0d2048', '#123e62', '#186a78', '#28a088', '#6cd69c', '#c8f8c0'],
  ['#5a0a24', '#a01834', '#e03048', '#ff6c6c', '#ffc0b0'],
  ['#1c100c', '#3a2014', '#62381c', '#8e5626', '#b87c38'],
  ['#08302f', '#0f463f', '#17594f', '#1f6c60', '#2b8272', '#4ba08a', '#86c8ac'],
  ['#4f1119', '#741d24', '#972a2e', '#b43a36', '#cc4f46', '#e4735f', '#f8ab90'],
  ['#0f2748', '#183a62', '#214c78', '#2b608f', '#3a77a8', '#5f9bc6', '#a4cde6'],
  ['#9a5a14', '#c8801f', '#e6a233', '#f6bd4c', '#ffd474', '#ffe6a4', '#fff8dc'],
  ['#7f9db6', '#9db6ca', '#b7cbdb', '#cbdbe7', '#dde8f0', '#eef5f9', '#ffffff'],
  ['#9fb9d0', '#b9cfe0', '#cbdcea', '#dae7f1', '#e8f1f7', '#f8fcff'],
  ['#ac94cc', '#c2acdc', '#d2c0e8', '#e0d2f0', '#ecE2f7', '#fbf6ff'],
  ['#c8902e', '#e2b04c', '#f0c668', '#f9d888', '#ffe6a8', '#fff6d8'],
  ['#8fbcdc', '#a9cfe8', '#c0dff2', '#d4ebf8', '#e6f5fc', '#ffffff'],
  ['#1e1008', '#341b0c', '#522c10', '#764218', '#9c5e22', '#c88434', '#eeb050'],
  ['#8a3c18', '#d07828', '#f8ac44', '#ffd474', '#fff2b8', '#ffffff'],
]
const GLOW = new Set([T.glow, T.moon, T.flame, T.aura, T.inner])
export const MATS = RAMPS.map((ramp, i) => ({ ramp: ramp ?? ['#000000'], glow: GLOW.has(i) }))
export const WARM = { a: '#ffb054', b: '#86b4ff' }

export function tools(env) {
  const { layer, ink, put, at, ell, noise, clamp, hash, sprite } = env
  const k = {
    /** Шар: светлый бок слева сверху, снизу справа — тень и узкий холодный отсвет. */
    ball(l, cx, cy, rx, ry, m, base = 9, pow = 5, grain = 1) {
      ell(l, cx, cy, rx, ry, (x, y, dx, dy) => {
        const d = Math.hypot(dx, dy), q = -dx * 0.62 - dy * 0.78
        return ink(m, clamp(base + q * pow - (d > 0.8 ? (d - 0.8) * 9 * (q < 0 ? 1 : 0.2) : 0) + (d > 0.9 && dx > 0.5 && dy > 0 ? 2 : 0) + (noise(x * 0.45, y * 0.45 + m) - 0.5) * 2 * grain, 0.4, 15))
      })
    },
    /** Симметричный рисунок: левая половина вместе с серединой; правая темнее на dim. */
    sym(rows, key, dim = 1.2) {
      const s = sprite(rows.map((r) => r + [...r.slice(0, -1)].reverse().join('')), key), mid = rows[0].length - 1
      for (let y = 0; y < s.h; y++) for (let x = mid + 1; x < s.w; x++) { const v = s.d[y * s.w + x]; if (v) s.d[y * s.w + x] = (v & 0xff00) | Math.max(1, (v & 255) - dim * 16) }
      return s
    },
    /** Тёмная кромка вокруг рисунка: не чёрный контур, а тень на том, что уже лежит за ним. */
    back(g, l, ox = 0, oy = 0, dt = 4, flat = 0) {
      const { w, h } = g, buf = g.px ?? g.d, hit = (x, y) => at(l, x - ox, y - oy)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (hit(x, y)) continue
        if (hit(x - 1, y) || hit(x + 1, y) || hit(x, y - 1) || hit(x, y + 1)) { const i = y * w + x, v = buf[i]; if (v) buf[i] = (v & 0xff00) | clamp((v & 255) - dt * 16, 1, 255); else if (flat) buf[i] = flat }
      }
    },
    /** Глаз 3×4: тёмный овал, блик внутри. */
    eye(l, x, y, m = T.dark) {
      for (const [a, b] of [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [1, 3]]) put(l, x + a, y + b, ink(m, 1))
      put(l, x, y + 3, ink(m, 2)); put(l, x + 2, y + 3, ink(m, 2)); put(l, x, y, ink(m, 2)); put(l, x + 2, y, ink(m, 2))
      put(l, x + 1, y + 1, ink(T.white, 14))
    },
    stars(l, seed, n, h = 30) { for (let i = 0; i < n; i++) put(l, hash(i, seed) * l.w, hash(i, seed + 1) * h, ink(T.moon, hash(i, seed + 2) * 14)) },
    /** Снежинки перед фигурой. */
    flakes(g, seed, n) { for (let i = 0; i < n; i++) { const x = hash(i, seed) * g.w | 0, y = hash(i, seed + 1) * g.h | 0, t = hash(i, seed + 2); g.dot(x, y, ink(T.snow, 9 + t * 6)); if (t > 0.75) { g.dot(x + 1, y, ink(T.snow, 9)); g.dot(x, y + 1, ink(T.snow, 7)) } } },
    /** Фон: заливка с подсветкой от точки, зерном и сеткой. */
    wall(l, m, lo, hi, cx, cy, r) {
      for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const d = Math.hypot(x - cx, y - cy) / r; put(l, x, y, ink(m, clamp(lo + (hi - lo) * clamp(1 - d) ** 1.1 + (noise(x * 0.16, y * 0.3) - 0.5) * 1.8, 0, 15))) }
    },
    /** Монета: на кадр или на слой. */
    coin(g, cx, cy, r, t = 0, squash = 1) {
      const dot = g.dot ? (x, y, v) => g.dot(x, y, v) : (x, y, v) => put(g, x, y, v)
      for (let y = Math.floor(cy - r); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / (r * squash), d = Math.hypot(dx, dy)
        const th = Math.hypot(dx, (y - 0.5 - cy) / (r * squash))
        if (d <= 1) dot(x, y, ink(T.gold, clamp((d > 0.74 ? 10.4 - (dx + dy) * 4 : 9 - (dx + dy) * 2.2 + (d > 0.6 && dx + dy > 0 ? 2 : d > 0.58 ? -3 : 0)) + t, 1, 15)))
        else if (th <= 1) dot(x, y, ink(T.gold, 2.6 + t + (dx < 0 ? 1.4 : 0)))
      }
    },
    /** Монета лицом с вмятой звездой (поле 24 × 24). */
    star(l, ox = 0, oy = 0) {
      const cx = 12, cy = 11, R = 10.25
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        const dx = (x + 0.5 - cx) / R, dy = (y + 0.5 - cy) / R, d = Math.hypot(dx, dy), q = -(dx * 0.6 + dy * 0.8)
        if (d <= 1) put(l, ox + x, oy + y, ink(T.gold, clamp(d > 0.9 ? 9.6 + q * 5 : d > 0.78 ? 11.4 + q * 3.4 : d > 0.68 ? 4.6 - q * 2 : 7.2 + q * 1.6, 1, 15)))
        else if (Math.hypot(dx, (y + 0.5 - cy - 2) / R) <= 1) put(l, ox + x, oy + y, ink(T.gold, 3.2 - dx * 2 + (x & 1 ? 0 : 1.6)))
      }
      const st = ['....1....', '....1....', '...111...', '111111111', '.1111111.', '..11111..', '..11111..', '.111.111.', '.1.....1.']
      for (const [o, t] of [[1, 2.6], [0, 0]]) st.forEach((r, j) => { for (let i = 0; i < 9; i++) if (r[i] === '1') put(l, ox + 8 + i - 0, oy + 6 + j + o, ink(T.gold, t || 14.6 - (i + j) * 0.24)) })
    },
    /** Петля банта: от узла (x0, y0) в сторону s, капля длиной len и полувысотой h, сквозь неё видно изнанку. */
    loop(l, x0, y0, s, len, h, base, up = 0.16) {
      for (let i = 0; i < len; i++) {
        const u = (i + 0.5) / len, hh = h * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.56) ** 1.05) * (u > 0.62 ? Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.4) ** 2)) : 1) * (u > 0.62 ? 1 : 1), cy = y0 - i * up
        const hole = u > 0.3 && u < 0.84 ? h * 0.4 * Math.sin(((u - 0.3) / 0.54) * Math.PI) ** 0.7 : 0
        for (let y = Math.round(cy - hh); y < cy + hh; y++) {
          const v = (y + 0.5 - cy) / hh, hv = y + 0.5 - cy + h * 0.1
          let t = base - v * 4.4 + (s < 0 ? u * 1.6 : -u * 1.4)
          if (Math.abs(hv) < hole) t = 2 + (hv / Math.max(1, hole)) * 2.4 + (s < 0 ? 0 : 1)
          else if (hole && Math.abs(hv) < hole + 1.1) t += hv > 0 ? 2.6 : -1.6
          else if (Math.abs(v) > 0.84) t += v < 0 ? 2.4 : -2
          else if (u < 0.34 && Math.abs(Math.sin(v * 5)) < 0.3) t -= 2.6
          put(l, x0 + s * i - (s < 0 ? 1 : 0), y, ink(T.gold, clamp(t, 1, 15)))
        }
      }
    },
    spark(g, x, y, big = false) { g.dot(x, y, ink(T.glow, 15)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.dot(x + a, y + b, ink(T.glow, big ? 13 : 5)); if (big) g.dot(x + a * 2, y + b * 2, ink(T.glow, 3)) } },
    new: () => layer(env.W, env.H),
  }
  return k
}
/** Кадры в ряд: каждый рисуется на своём поле size × H, чтобы свет соседа не заходил. extra — свои краски сцены, номера с EXTRA. */
export const EXTRA = MATS.length
export function strip(env, size, draws, extra = []) {
  const mats = [...MATS, ...extra]
  const k = tools({ ...env, W: size })
  return {
    base(g) {
      g.paints(mats, WARM)
      draws.forEach((draw, n) => {
        const f = new env.Stage(size, g.h)
        f.paints(mats, WARM)
        draw(f, k, n)
        for (let y = 0; y < g.h; y++) for (const m of ['px', 'la', 'lb']) g[m].set(f[m].subarray(y * size, (y + 1) * size), y * g.w + n * size)
      })
    },
  }
}
/** Сияние за вещью: лучи из середины и тёмный круг-подставка. */
export function rays({ ink, noise, clamp, smooth, hash }, g, m, seed, cx, cy, r, floor) {
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), ray = smooth(0.42, 0.58, 0.5 + 0.5 * Math.sin(a * 10 + 0.6))
    let t = 2.4 + clamp(1 - d / r) ** 1.2 * 6.4 + ray * 1.5 * clamp(d / 14) + (noise(x * 0.2, y * 0.2 + seed) - 0.5) * 1.6
    if (((x + 0.5 - cx) / 25) ** 2 + ((y - floor) / 4.6) ** 2 < 1) t = t * 0.4 + 0.3
    g.dot(x, y, ink(m, clamp(t, 0.2, 15)))
  }
  for (let i = 0; i < g.w / 4; i++) { const x = (hash(i, seed) * g.w) | 0, y = (hash(i, seed + 1) * g.h * 0.8) | 0; if (Math.hypot(x - cx, y - cy) > 20) g.dot(x, y, ink(m, 12 + hash(i, 7) * 3)) }
}
