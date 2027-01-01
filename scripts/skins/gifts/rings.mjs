/* Рамки 48 × 48 на прозрачном — кольца Магазина и адвента пиксельным языком. Порядок кадров — RINGS в calendar/GiftArt.tsx. */
import { T, strip } from './_kit.mjs'
const IDS = ['icerim', 'tinsel', 'candy', 'garland', 'aurora', 'bronze', 'silver', 'ice', 'stitch', 'gold', 'emerald', 'milled', 'week', 'pulse', 'rainbow', 'neon', 'vortex']
export const W = IDS.length * 48, H = 48
export function scene(env) {
  const { layer, ink: I, put, hash, noise, clamp } = env
  const fr = (v) => v - Math.floor(v)
  /** Кольцо: paint({ v — поперёк 0…1, u — по кругу от верха 0…1, t — объём трубки, x, y }) → краска; r0, r1 — края (число или от u). */
  const ring = (l, paint, r0 = 16.6, r1 = 22.8) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - 24, dy = y + 0.5 - 24, d = Math.hypot(dx, dy), u = fr(Math.atan2(dx, -dy) / (2 * Math.PI)), a = typeof r0 === 'number' ? r0 : r0(u), b = typeof r1 === 'number' ? r1 : r1(u)
      if (d < a || d > b) continue
      const v = (d - a) / (b - a), n = v * 2 - 1, L = -(dx * 0.6 + dy * 0.8) / d
      put(l, x, y, paint({ v, u, x, y, L, t: 7.6 + n * L * 5 + Math.sqrt(Math.max(0, 1 - n * n)) * 2.6 - (Math.abs(n) > 0.8 ? 1.6 : 0) }))
    }
  }
  const spike = (n, s, lo, hi) => (u) => lo + hash(Math.floor(u * n), s) * (hi - lo)
  const R = {
    icerim(l, g, k) {
      const fall = (u) => { const a = Math.min(u, 1 - u); return a > 0.36 ? (Math.abs(fr(u * 26) - 0.5) < 0.3 ? 2.4 * hash(Math.floor(u * 26), 4) + 0.4 : 0) : 0 }
      ring(l, (p) => I(T.ice, clamp(p.t - 1 + (noise(p.x * 0.3, p.y * 0.3) - 0.5) * 4, 1, 13)), 17, (u) => 21.6 + fall(u))
      const s = layer(48, 48)
      ring(s, (p) => I(T.snow, clamp(13.4 - (1 - p.v) * 5 + p.L, 5, 15)), (u) => { const a = Math.min(u, 1 - u); return 20 - (1 - a / 0.3) * 3 - (fr(u * 17) < 0.45 ? 1.6 : 0) + (a > 0.27 ? 9 : 0) }, (u) => 23.2 + Math.sin(u * 60) * 0.6 - (Math.min(u, 1 - u) > 0.2 ? 1 : 0))
      for (let i = 0; i < s.d.length; i++) if (s.d[i]) l.d[i] = s.d[i]
      return () => { k.spark(g, 8, 35, true); k.spark(g, 40, 31) }
    },
    tinsel(l, g, k) {
      ring(l, (p) => I(fr(p.u * 7 + p.v * 0.5) < 0.5 ? T.gold : T.iron, clamp(p.t + 1.6 + (hash(p.x, p.y) - 0.5) * 9, 2, 15)), spike(64, 2, 15, 17.8), spike(76, 1, 21, 24))
      return () => { k.spark(g, 11, 9, true); k.spark(g, 39, 36, true); k.spark(g, 40, 14) }
    },
    candy(l) { ring(l, (p) => (fr(p.u * 9 + p.v * 0.55) < 0.5 ? I(T.red, p.t + 0.4) : I(T.white, p.t + 4.6))) },
    garland(l, g, k) {
      ring(l, (p) => I(T.grn, clamp(p.t - 0.6 + (hash(p.x, p.y * 3) - 0.5) * 8, 1, 14)), spike(58, 3, 15.4, 17.6), spike(70, 5, 20.8, 23.6))
      return () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI, x = 24 + Math.sin(a) * 19.4, y = 24 - Math.cos(a) * 19.4, b = layer(48, 48); k.ball(b, x, y, 2.1, 2.1, [T.red, T.gold, T.ice, T.pink][i % 4], 11, 5, 0); k.back(g, b, 0, 0, 5); g.draw(b); g.dot(Math.round(x) - 1, Math.round(y) - 1, I(T.glow, 15)) } }
    },
    aurora(l, g, k) {
      ring(l, (p) => { const w = 0.34 + Math.sin(p.u * 25) * 0.16 + Math.sin(p.u * 44 + 1) * 0.08; return p.v < w ? I(T.aura, 13.6 - (p.v / w) * 3) : p.v < w + 0.3 ? I(T.aura, 9 - ((p.v - w) / 0.3) * 4) : I(fr(p.u * 3) < 0.4 ? T.vio : T.aura, 2.6 + p.L * 1.4) })
      return () => { k.spark(g, 38, 8, true); k.spark(g, 6, 30) }
    },
    bronze(l) { ring(l, (p) => I(T.fur, p.t * 0.94 - (Math.abs(p.v - 0.5) < 0.1 ? 3 : 0))) },
    silver(l) { ring(l, (p) => I(T.iron, p.t + 2 - (Math.abs(fr(p.u * 24 + Math.abs(p.v - 0.5)) - 0.5) < 0.12 ? 5 : 0))) },
    ice(l, g, k) { ring(l, (p) => { const c = Math.floor(p.u * 15 + p.v * 0.7); return I(T.ice, clamp(5 + hash(c, 8) * 8 + p.L * 2 + (p.v > 0.5 ? 1.6 : -1), 2, 15)) }, 16.8, (u) => 22 + hash(Math.floor(u * 15), 2) * 1.6); return () => { k.spark(g, 10, 12, true); k.spark(g, 37, 38) } },
    stitch(l) { ring(l, (p) => (Math.abs(p.v - 0.5) < 0.17 && fr(p.u * 22) < 0.62 ? I(T.cream, 12 + p.L * 2) : I(T.fur, p.t * 0.62 + (noise(p.x * 0.6, p.y * 0.6) - 0.5) * 2))) },
    gold(l, g, k) { ring(l, (p) => { const q = fr(p.u * 24 + Math.abs(p.v - 0.5) * 1.1); return I(T.gold, clamp(p.t + 1 + (q < 0.18 ? -6 : q < 0.4 ? 3 : 0), 2, 15)) }, 16.6, (u) => 22 + Math.abs(fr(u * 24) - 0.5) * 2.6); return () => k.spark(g, 10, 10, true) },
    emerald(l, g, k) { ring(l, (p) => { const q = fr(p.u * 12 + 0.5), e = q > 0.18 && q < 0.82 && p.v > 0.2 && p.v < 0.8; return e ? I(T.grn, clamp(9 + p.L * 2.4 + (q < 0.5 ? 2.6 : -1.6) - (p.v < 0.4 ? 1.6 : 0), 3, 15)) : I(T.gold, p.t + 1) }); return () => { k.spark(g, 24, 4, true); k.spark(g, 7, 34) } },
    milled(l) { ring(l, (p) => (p.v > 0.66 ? I(T.iron, fr(p.u * 40) < 0.5 ? 12 + p.L * 2 : 4) : p.v > 0.34 ? I(T.iron, 5.6 + p.L * 2.4) : I(T.gold, 9 - p.L * 4))) },
    week(l) { ring(l, (p) => { const q = fr(p.u * 7); return q < 0.07 || q > 0.93 ? I(T.gold, 11 + p.L * 3) : I(T.grn, p.t + 1.4) }) },
    pulse(l, g, k) { ring(l, (p) => { const q = Math.abs(p.v - 0.5); return q < 0.16 ? I(T.aura, 15) : q < 0.32 ? I(T.aura, 11) : I(T.grn, 4 + p.L * 2) }); return () => g.lamp('b', 24, 24, 10, 0.2) },
    rainbow(l) { const M = [T.red, T.oran, T.gold, T.grn, T.ice, T.blue, T.vio, T.pink]; ring(l, (p) => I(M[Math.floor(fr(p.u + p.v * 0.03) * 8) % 8], p.t + 2)) },
    neon(l) { ring(l, (p) => { const q = Math.abs(fr(p.v * 2) - 0.5), a = (p.v < 0.5) === p.u < 0.5; return I(a ? T.pink : T.ice, q < 0.24 ? 14.6 : 7.4) }) },
    vortex(l, g, k) { ring(l, (p) => { const q = fr(p.u * 5 + p.v * 0.9); return I(q < 0.28 ? T.pink : T.vio, clamp(p.t + 2 + (q < 0.28 ? 2 : q < 0.6 ? 1 : -3), 2, 15)) }); return () => { k.spark(g, 37, 9, true); k.spark(g, 9, 37) } },
  }
  return strip(env, 48, IDS.map((id) => (g, k) => { const l = layer(48, 48), after = R[id](l, g, k); k.back(g, l, 0, 0, 0, I(T.dark, 1.4)); g.draw(l); after?.() }))
}
