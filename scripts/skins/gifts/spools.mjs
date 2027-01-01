/* Катушки палитр 48 × 48 на прозрачном: та же катушка, что на полке Магазина (goods/_spool.glsl), и так же богаче с редкостью.
   Порядок кадров — ACCENTS в components/advent/calendar/GiftArt.tsx. Краски нити — из самих палитр. */
import { ACCENT_PALETTES, getReward } from '../../../src/lib/rewards.ts'
import { EXTRA, T, strip } from './_kit.mjs'
const IDS = ['frost', 'cranberry', 'mint', 'ocean', 'lagoon', 'grape', 'sunset', 'gold', 'rose', 'graphite']
export const W = IDS.length * 48, H = 48
const hex = (c) => '#' + c.split(' ').map((v) => (+v).toString(16).padStart(2, '0')).join('')
const ramp = (p) => ({ ramp: [900, 800, 700, 600, 500, 400, 300, 200].map((n) => hex(p[n])), glow: false })
export function scene(env) {
  const { layer, ink: I, put, at, noise, clamp } = env
  const CX = 22, RX = 17.5, RY = 4.6, HF = 7
  const disk = (l, cy, tier) => {
    for (let x = Math.ceil(CX - RX); x <= CX + RX; x++) {
      const q = (x + 0.5 - CX) / RX, dy = RY * Math.sqrt(Math.max(0, 1 - q * q)), a = Math.asin(clamp(q, -1, 1)) * 3.2
      for (let y = Math.round(cy - dy); y < Math.round(cy + dy); y++) {
        const u = (y + 0.5 - cy) / RY, r = Math.hypot(q, u), g = Math.atan2(u, q)
        const edge = r > 0.86
        let v
        if (tier === 3) v = I(T.gold, edge ? 12.6 - q * 3 : Math.abs((((g / Math.PI) * 5 + 20) % 1) - 0.5) < 0.2 ? 5.4 : 10.4 - q * 3)
        else if (tier === 2) v = edge ? I(T.gold, 12.4 - q * 3.4) : I(T.red, 3.6 - q * 1.2 + (Math.sin(r * 15) > 0.3 ? -1.2 : 0.6))
        else v = I(T.fur, (tier ? 10 : 11.6) - q * 1.8 + (Math.sin(r * 17) > 0.35 ? -2.4 : 0.6) + (edge ? 1.4 : 0))
        if (tier === 3 && r < 0.42) v = r < 0.3 ? I(T.ruby, 9 - q * 12 - u * 6) : I(T.gold, 14 - q * 6)
        else if (tier && tier < 3 && r < 0.42) v = r < 0.24 ? I(T.brown, 1) : I(T.gold, 11.6 - q * 9 - u * 4)
        else if (!tier && r < 0.3) v = I(T.brown, u < 0 ? 2 : 5)
        put(l, x, y, v)
      }
      const y0 = Math.round(cy + dy)
      for (let j = 0; j < HF; j++) {
        const lit = -q * 4.2 - (q > 0.7 ? 2 : 0) + (q < -0.86 ? -2 : 0), end = (j === 0 ? 2.2 : 0) - (j === HF - 1 ? 3.6 : 0)
        let v = I(T.fur, (tier ? 7.6 : 9.4) + lit + end + (noise(x * 0.1, j * 0.9 + cy) - 0.5) * 3)
        if (!tier && j === 3) v = I(T.fur, 5.4 + lit)
        if (tier === 1 && (j === 2 || j === 3)) v = I(T.gold, 11.4 + lit * 1.2 - (j - 2) * 3)
        else if (tier === 1 && (j === 1 || j === 4)) v = I(T.fur, 4 + lit)
        else if (tier === 2) { const p = ((Math.round(a * 4.4) % 6) + 6) % 6, c = Math.abs(p - 3) + Math.abs(j - 3) === 2 || (p === 0 && j === 3); v = I(T.gold, (j === 0 ? 13 : j === HF - 1 ? 4.4 : c ? 4.2 : 10) + lit) }
        else if (tier === 3) { const p = (((Math.round(a * 4.6 + j * 0.8) % 4) + 4) % 4); v = I(T.gold, (j === 0 ? 14 : j === HF - 1 ? 4.6 : j === 1 || j === HF - 2 ? 6.4 : p === 0 ? 4 : p === 1 ? 13.4 : 10) + lit) }
        put(l, x, y0 + j, v)
      }
    }
  }
  const draw = (id, n) => (g, k) => {
    const pal = getReward('accent_' + id), tier = { common: 0, rare: 1, epic: 2, legendary: 3 }[pal.rarity], M = EXTRA + n
    const l = layer(48, 48)
    disk(l, 34, tier)
    // Нить: витки чуть наискось, слева свет.
    for (let x = CX - 14; x < CX + 14; x++) {
      const q = (x + 0.5 - CX) / 14, sag = Math.sqrt(Math.max(0, 1 - q * q)) * 3.4
      for (let y = 10; y < 34 + sag; y++) {
        const w = (((y - Math.round(sag + q * 1.1)) % 3) + 3) % 3
        put(l, x, y, I(M, clamp((w === 0 ? 11.4 : w === 1 ? 8.6 : 5) - q * 2.8 - (Math.abs(q) > 0.86 ? 2.4 : 0) + (q > -0.56 && q < -0.28 && w < 2 ? (tier === 3 ? 4.4 : 2.4) : 0) - (y < 19 ? (19 - y) * 0.55 : 0) + (q > 0.6 && w === 0 && tier === 3 ? 2 : 0), 0.5, 15)))
      }
    }
    // Хвостик через щёчку, завитком на полке.
    const tail = [[30, 34], [31, 34], [32, 34], [33, 34], [34, 35], [35, 35], [36, 36], [37, 37], [37, 38], [38, 39], [38, 40], [38, 41], [39, 42], [39, 43], [40, 44], [41, 44], [42, 44], [43, 43], [44, 42]]
    for (const [x, y] of tail) { put(l, x, y, I(M, 12.4)); put(l, x, y + 1, I(M, 8)); if (x > 36 && x < 40) put(l, x - 1, y, I(M, 9)) }
    for (const [x, y] of tail) if (at(l, x, y + 2) && x < 38) put(l, x, y + 2, (at(l, x, y + 2) & 0xff00) | Math.max(1, (at(l, x, y + 2) & 255) - 50))
    const d = layer(48, 48); disk(d, 6.5, tier)
    for (let i = 0; i < d.d.length; i++) if (d.d[i]) l.d[i] = d.d[i]
    k.back(g, l, 0, 0, 0, I(T.dark, 1)); g.draw(l)
    if (tier === 3) { k.spark(g, 9, 4, true); k.spark(g, 35, 11) }
  }
  return strip(env, 48, IDS.map(draw), IDS.map((id) => ramp(ACCENT_PALETTES['accent_' + id])))
}
