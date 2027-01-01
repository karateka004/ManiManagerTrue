/* Баночки эффектов 48 × 48 на прозрачном: стекло без заливки — сквозь него видно фон. Порядок — EFFECTS в calendar/GiftArt.tsx. */
import { T, strip } from './_kit.mjs'
export const W = 240, H = 48
export function scene(env) {
  const { layer, ink: I, put, at, ell, noise, clamp, hash, pine } = env
  /** Полуширина банки на высоте y (0 — не банка). */
  const half = (y) => (y < 13 ? 0 : y < 15 ? 10 : y < 22 ? 10 + 8.4 * Math.sin(((y - 14) / 8) * Math.PI / 2) : y < 41 ? 18.4 : y < 46 ? 18.4 - ((y - 40) / 5) ** 2.2 * 4 : 0)
  const C = 24
  const inside = {
    sparks(g, k) {
      const l = layer(48, 48)
      for (const [x, y, rx, ry] of [[12, 39, 6, 5.6], [35, 39, 6.4, 5.6], [17, 33, 5.4, 5], [31, 33, 6, 5.2], [24, 38, 7, 6]]) {
        const b = layer(48, 48)
        ell(b, x, y, rx, ry, (px, py, dx, dy) => { const c = Math.abs(noise(px * 0.34 + x, py * 0.34 + y) - 0.5); return c < 0.055 ? I(T.flame, 11 - dy * 3) : c < 0.11 ? I(T.flame, 5) : I(T.brown, 5.4 - dx * 3 - dy * 4) })
        k.back(l, b, 0, 0, 3); for (let i = 0; i < b.d.length; i++) if (b.d[i] && inJar(i)) l.d[i] = b.d[i]
      }
      g.draw(l)
      for (const [x, y] of [[17, 23], [24, 19], [30, 24], [12, 28], [35, 28], [25, 27]]) { g.dot(x, y - 1, I(T.flame, 11)); g.dot(x, y, I(T.flame, 15)); g.dot(x, y + 1, I(T.flame, 8)); g.dot(x + 1, y, I(T.flame, 8)) }
    },
    confetti(g) {
      const l = layer(48, 48), M = [T.red, T.gold, T.blue, T.grn, T.vio, T.ice, T.pink]
      const bit = (x, y, m, s, t) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const on = s === 0 ? i < 3 : s === 1 ? i >= 1 - (j & 1) && i < 3 + (j & 1) && !(j !== 1 && i === 3) : i <= j + 1 && i >= 1 - (j > 0); if (on && inJar((y + j) * 48 + x + i)) put(l, x + i, y + j, I(m, t - j * 2.4 - i * 0.6)) } }
      for (let i = 0; i < 74; i++) { const u = hash(i, 3), x = 6 + u * 33, top = 30 + Math.abs(u - 0.5) * 10, y = 42 - (i / 74) * (42 - top); bit(Math.round(x), Math.round(y), M[(hash(i, 9) * 7) | 0], (hash(i, 5) * 3) | 0, 12 + hash(i, 6) * 2) }
      for (const [x, y, m, s] of [[12, 22, 0, 0], [20, 19, 1, 1], [28, 23, 4, 2], [33, 20, 0, 0], [16, 27, 5, 1], [34, 27, 3, 1], [24, 26, 6, 0]]) bit(x, y, M[m], s, 13.4)
      g.draw(l)
    },
    stars(g, k) {
      const star = (cx, cy, R, t) => { const l = layer(48, 48); ell(l, cx, cy, R, R, (x, y, dx, dy) => { const a = Math.atan2(dx, -dy), d = Math.hypot(dx, dy), s = (2 * Math.PI) / 5, b = ((a % s) + s * 1.5) % s - s / 2, e = 0.42 / Math.max(0.42, Math.cos(Math.abs(b) - s / 2 + 0.0) * 1.0) ; return d < 0.44 + (1 - Math.abs(b) / (s / 2)) ** 1.5 * 0.62 && e ? I(T.gold, t + (b > 0 ? -3.6 : 2.2) - dx * 2 - dy * 1.6) : 0 }); for (let i = 0; i < l.d.length; i++) if (!inJar(i)) l.d[i] = 0; k.back(g, l, 0, 0, 5); g.draw(l) }
      for (const [x, y, r, t] of [[13, 34, 8, 7], [35, 34, 8, 6], [24, 30, 9, 8.6], [16, 39, 7.6, 9], [33, 39, 7.6, 8], [25, 40, 6.6, 10]]) star(x, y, r, t)
      star(14, 24, 4, 11); star(34, 23, 4.4, 10); k.spark(g, 24, 19, true)
    },
    coins(g, k) {
      const pile = (x, y0, n, r) => { for (let i = 0; i < n; i++) { const y = y0 - i * 3; for (let px = Math.round(x - r); px < x + r; px++) { const q = (px + 0.5 - x) / r; for (let j = 0; j < 3; j++) g.dot(px, y + Math.round(Math.sqrt(Math.max(0, 1 - q * q)) * 1.6) + j, I(T.gold, (j === 2 ? 2.6 : px & 1 ? 9.6 : 7.2) - q * 3.4 + (j === 0 ? 2.6 : 0))) } } ; const t = y0 - n * 3 + 2; for (let py = t - 2; py < t + 3; py++) for (let px = Math.round(x - r); px < x + r; px++) { const dx = (px + 0.5 - x) / r, dy = (py + 0.5 - t) / 2.4; if (dx * dx + dy * dy <= 1) g.dot(px, py, I(T.gold, dx * dx + dy * dy > 0.6 ? 13.4 - dx * 2 : 9.4 - dx * 2)) } }
      pile(25, 38, 5, 6.6); pile(14, 40, 2, 6.4); pile(35, 40, 3, 6)
      k.coin(g, 13, 27, 3.6, 2); k.coin(g, 34, 24, 3.4, 1.6); k.coin(g, 20, 19.5, 2.6, 2.6)
    },
    snow(g, k) {
      const l = layer(48, 48)
      for (let x = 5; x < 43; x++) { const y0 = Math.round(36 + Math.sin(x * 0.2 + 1) * 1.4 - Math.cos((x - 24) / 12) * 1.6); for (let y = y0; y < 46; y++) if (inJar(y * 48 + x)) put(l, x, y, I(T.snow, clamp(13.6 - (y - y0) * 0.7 - (x - 16) * 0.1 + (noise(x * 0.2, y * 0.5) - 0.5) * 3, 1, 15))) }
      const p = layer(48, 48); pine(p, 25, 38, 21, 4, T.grn, T.snow, 0.75); k.back(l, p, 0, 0, 3)
      for (let i = 0; i < p.d.length; i++) if (p.d[i]) l.d[i] = p.d[i]
      g.draw(l)
      for (const [x, y, b] of [[11, 24, 1], [16, 20, 0], [34, 22, 1], [38, 28, 0], [12, 31, 0], [33, 30, 0], [19, 26, 0], [30, 18, 0], [8, 28, 0]]) { g.dot(x, y, I(T.white, 15)); if (b) { g.dot(x + 1, y, I(T.white, 13)); g.dot(x, y + 1, I(T.white, 11)); g.dot(x + 1, y + 1, I(T.white, 9)) } }
    },
  }
  const inJar = (i) => { const x = i % 48, y = (i / 48) | 0; return Math.abs(x + 0.5 - C) < half(y) - 1 && y < 45 }
  const jar = (name) => (g, k) => {
    for (let x = 7; x < 41; x++) for (let y = 43; y < 47; y++) if (((x + 0.5 - C) / 17) ** 2 + ((y - 44.5) / 2.4) ** 2 < 1) g.dot(x, y, I(T.ice, 2.4))
    inside[name](g, k)
    const l = layer(48, 48)
    // Стекло: стенки, дно, плечи, полосы света.
    for (let y = 13; y < 46; y++) {
      const w = half(y), prev = half(y + 1) || 0, x0 = Math.round(C - w), x1 = Math.round(C + w) - 1
      put(l, x0, y, I(T.ice, 11.4)); put(l, x1, y, I(T.ice, 5.6)); put(l, x1 - 1, y, I(T.ice, y > 22 && y < 40 ? 9 : 7))
      if (y > 20 && y < 42 && y !== 36) { put(l, x0 + 2, y, I(T.white, 14)); if (y < 33) put(l, x0 + 3, y, I(T.ice, 13)) }
      if (y > 24 && y < 31) put(l, x1 - 3, y, I(T.ice, 12))
      if (y === 45 || prev < w - 1) for (let x = Math.round(C - w); x < C + w; x++) if (Math.abs(x + 0.5 - C) >= prev - 1 || y === 45) put(l, x, y, I(T.ice, x < C ? 9 : 5))
      if (y < 22) for (const s of [-1, 1]) { const o = half(y - 1) || 9.6; for (let i = o; i < w; i++) put(l, Math.round(C + s * i - (s < 0 ? 0 : 1)), y, I(T.ice, s < 0 ? 12.6 : 7)) }
    }
    // Горлышко с валиком и пробка.
    for (let x = 12; x < 36; x++) for (let y = 10; y < 13; y++) if (!((x === 12 || x === 35) && y !== 11)) put(l, x, y, I(T.ice, 12.6 - (x - 12) * 0.28 - (y - 10) * 2.4))
    for (let x = 15; x < 33; x++) { const q = (x + 0.5 - 24) / 9, dy = Math.sqrt(1 - q * q) * 2; for (let y = Math.round(3.4 - dy); y < 11 + dy * 0.5; y++) { const top = y < 3.4 + dy; put(l, x, y, I(T.fur, (top ? 13 : 10.4) - q * 3 + (hash(x, y * 7) > 0.88 ? -4 : 0) + (noise(x * 0.4, y * 0.5) - 0.5) * 2.4)) } }
    k.back(g, l, 0, 0, 0); g.draw(l)
  }
  return strip(env, 48, ['sparks', 'confetti', 'stars', 'coins', 'snow'].map(jar))
}
