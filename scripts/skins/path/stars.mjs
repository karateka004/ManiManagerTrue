/* «Созвездие»: ночные холмы, обсерватория с открытым куполом, рядом кот у телескопа, костёрок светлячков над травой.
   a — вторая фаза огней и светлячков. b — тонкая дымка над долиной (едет вбок). c — как base, ближний слой синий: праздник уровня и карточка титула. */
import { W, X, TOP, tools } from './_kit.mjs'
export { W }
export const H = 108
export function scene(k) {
  const { layer, rect, line, put, sprite, ell, pine, noise, hash, clamp, smooth, seeded, M, common } = k
  const { K, per, near, nearRamp, hill, ridge, wisp } = tools(k)
  const T = { far: 12, mid: 13, hill: 14, near: 15, dome: 16, wall: 17, warm: 18, mist: 19, brass: 20, beam: 21 }
  const set = (nr) => [
    ...common({ sky: ['#15215f'], snow: ['#7f9fe0'], wood: ['#120f2e', '#241b44', '#40305e', '#67507c', '#957a98', '#c8abb4'], pine: ['#0b1038', '#101745', '#172052', '#212c64', '#303d7c', '#4a5a9c'] }),
    { ramp: ['#2c4a9c', '#3457a8', '#4167b3', '#5379be', '#6b8fca', '#8aaad8'], take: 0.5 },
    { ramp: ['#1f3484', '#263e90', '#304b9c', '#3e5caa', '#5273ba', '#6d8ecb'], take: 0.6 },
    { ramp: ['#121c56', '#182464', '#202f74', '#2b3d86', '#3a4f9a', '#5068b0', '#7289c6'] },
    { ramp: nr },
    { ramp: ['#1c2458', '#33407c', '#5565a4', '#8394c6', '#b8c6e4', '#e6ecf8', '#ffffff'] },
    { ramp: ['#1a1c4c', '#2a2e66', '#434a86', '#656ea6', '#929cc6', '#c6cee4'] },
    { ramp: ['#8a2f2a', '#cf5a26', '#f58c2e', '#ffb94a', '#ffdb78', '#fff2b4', '#fffdec'], glow: true },
    { ramp: ['#3c5cae', '#4f71be', '#6989ce', '#8da8de'], take: 0.4 },
    { ramp: ['#3c2030', '#704030', '#ac6e34', '#e2a548', '#ffdc86'] },
    { ramp: ['#2a478f', '#3e62ae', '#5d84cc'], glow: true },
  ]
  const lights = { a: '#ffb054', b: '#9cc4ff' }
  const far = ridge([[36, 22, 2, 5], [104, 29, 1.7, 9], [180, 21, 2, 13], [246, 27, 1.8, 17], [300, 20, 2.2, 23], [364, 28, 1.7, 29], [432, 20, 2, 33], [488, 26, 1.8, 39]], T.far, 72, { depth: 0.6, mist: 4 })
  const mtop = per((x) => 70 + Math.sin(x * 0.026 + 2) * 5 + (noise(x * 0.05, 22) - 0.5) * 8)
  const mid = hill(T.mid, (x) => mtop(x) - [0, 1.2, 2.8, 1.2][(x + ((noise(x * 0.11, 4) * 4) | 0)) & 3], { t0: 6, fall: 0.12, rim: 4, sd: 7 })
  const top = per((x) => 86 + Math.sin(x * 0.021 + 3) * 3 + (noise(x * 0.045, 15) - 0.5) * 5 - smooth(X + 132, X + 192, x) * smooth(X + 262, X + 226, x) * 25)
  const slope = hill(T.hill, top, { t0: 7, fall: 0.15, rim: 6, sd: 3 })
  /* Обсерватория: башня, купол с щелью, труба телескопа, крыльцо. */
  const OX = X + 207, OB = 62
  const obs = layer(W, H)
  rect(obs, OX - 15, OB - 15, 31, 19, K(T.wall, 9))
  for (let y = OB - 15; y < OB + 4; y++) for (let x = OX - 15; x < OX + 16; x++) { const u = (x - OX) / 15.5; put(obs, x, y, K(T.wall, clamp(11.5 - (u + 1) * 4.2 - ((y - OB) % 4 === 0 ? 1.5 : 0) + ((x + (((y - OB) >> 2) & 1) * 3) % 6 === 0 ? -1 : 0), 1, 15))) }
  rect(obs, OX - 17, OB - 17, 35, 2, K(T.dome, 8)); rect(obs, OX - 17, OB - 17, 20, 1, K(T.dome, 13))
  ell(obs, OX + 0.5, OB - 17, 16, 17, (x, y, dx, dy) => { if (dy > 0) return 0; const rib = Math.abs(((Math.asin(clamp(dx / Math.sqrt(1 - dy * dy), -1, 1)) * 5.2) % 1)) < 0.12; return K(T.dome, clamp(10.5 - dx * 6 - dy * 2 - (rib ? 2.4 : 0) + (dx * dx + dy * dy > 0.86 && dx < 0.2 ? 2.4 : 0), 1, 15)) })
  for (let j = 0; j < 17; j++) { const cx = OX + 3 + j * 0.42; rect(obs, Math.round(cx), OB - 18 - j, 6, 1, K(M.dark, 1)) } // щель
  for (let j = 0; j < 19; j++) { const cx = OX + 4 + j * 0.72, cy = OB - 20 - j * 0.95; rect(obs, Math.round(cx), Math.round(cy), 4, 2, K(T.brass, j > 15 ? 14 : 8)); put(obs, Math.round(cx), Math.round(cy), K(T.brass, 13)) }
  for (const x of [-11, 6]) { rect(obs, OX + x, OB - 10, 4, 6, K(T.warm, 11)); rect(obs, OX + x, OB - 10, 2, 3, K(T.warm, 14)); rect(obs, OX + x + 2, OB - 10, 1, 6, K(M.wood, 3)) }
  rect(obs, OX - 3, OB - 8, 6, 12, K(M.wood, 4)); rect(obs, OX - 3, OB - 8, 1, 12, K(M.wood, 10)); put(obs, OX + 1, OB - 2, K(T.brass, 14))
  /* Тропинка со ступенями */
  const way = layer(W, H)
  for (let j = 0; j < 36; j++) { const q = j / 36, cx = OX - q * 26 + Math.sin(q * 7) * 4, w = 1.4 + q * 4; for (let x = Math.round(cx - w); x <= cx + w; x++) put(way, x, OB + 4 + j, K(T.wall, clamp(10.5 - q * 3 - (j % 3 === 2 ? 3 : 0) + (hash(x, j) - 0.5) * 2, 1, 15))) }
  /* Кот у своего телескопа */
  const scope = layer(W, H)
  const SX = X + 160, SB = Math.round(top(X + 160)) + 4
  line(scope, SX, SB, SX + 4, SB - 9, K(M.wood, 9)); line(scope, SX + 8, SB, SX + 4, SB - 9, K(M.wood, 6)); line(scope, SX + 4, SB + 1, SX + 4, SB - 9, K(M.wood, 4))
  for (let j = 0; j < 15; j++) { const x = SX - 2 + j, y = SB - 7 - j * 0.7; rect(scope, x, Math.round(y), 2, j > 9 ? 4 : 3, K(T.brass, 7 + (j > 12 ? 5 : 0))); put(scope, x, Math.round(y), K(T.brass, 13)) }
  const cat = sprite(['.O....O.', '.oO..Oo.', '.oOOOOo.', 'doOoOOo.', 'dooOOoo.', '.SsssS..', 'dooOOoo.', 'doOOOOoo', 'dooOOooo', 'ddooOooo', '.ddooodd'], { O: K(M.cat, 10), o: K(M.cat, 7), d: K(M.cat, 4), s: K(M.scarf, 10), S: K(M.scarf, 6) })
  const nearTop = per((x) => 95 + Math.sin(x * 0.03) * 2.4 + (noise(x * 0.07, 29) - 0.5) * 3)
  const edge = near(T.near, nearTop, 0.5)
  const firs = layer(W, H)
  for (const [x, y, h, s] of [[X + 4, 94, 22, 2], [X + 16, 97, 15, 3], [X + 250, 97, 30, 5], [X + 239, 95, 19, 6], [X + 122, 97, 13, 8], [X + 112, 97, 18, 9], [X - 30, 95, 24, 10], [X - 44, 96, 15, 11], [X - 120, 95, 27, 12], [X - 134, 96, 18, 13], [X - 200, 96, 21, 14]]) pine(firs, x, y, h, s, M.pine, T.mid, 0.3)
  const flies = []; { const r = seeded(17); for (let i = 0; i < 26; i++) flies.push([X + 108 + r() * 150, 74 + r() * 20, i % 2]) ; for (let i = 0; i < 12; i++) flies.push([r() * X, 80 + r() * 14, i % 2]) }
  const paint = (nr) => (g, on) => {
    g.paints(set(nr), lights)
    g.draw(far); g.draw(mid); g.draw(slope); g.lamp('b', OX, 50, 48, 0.35); g.draw(way)
    g.draw(obs); for (const x of [-9, 8]) g.lamp('a', OX + x, OB - 6, on ? 14 : 11, on ? 0.9 : 0.65); g.lamp('a', OX, OB + 6, on ? 20 : 16, on ? 0.7 : 0.5, 0.5)
    g.draw(scope); g.draw(cat, SX - 11, SB - 10)
    g.draw(firs)
    for (const [x, y, q] of flies) if (q === on) { g.dot(x, y, K(T.warm, 13)); g.lamp('a', x, y, 4, 0.6) }
    g.draw(edge)
  }
  const main = paint(nearRamp(TOP.sun, '#5e3038', '#8a4c46', '#c8875c')), own = paint(nearRamp('#121a4e', '#1c2866', '#30418a', '#6f88cc'))
  return {
    base: (g) => main(g, 0),
    a: { kind: 'diff', draw: (g) => main(g, 1) },
    b: { kind: 'free', draw: (g) => { g.paints(set(nearRamp(TOP.sun, '#5e3038', '#8a4c46', '#c8875c')), lights); for (const [x, y, l, h, s] of [[X + 90, 78, 40, 3, 3], [X + 236, 74, 22, 3, 8], [X + 10, 74, 26, 3, 12], [X - 90, 78, 36, 3, 17], [X - 180, 75, 30, 3, 22]]) wisp(g, x, y, l, h, s, T.mist, 9) } },
    c: { kind: 'free', draw: (g) => own(g, 0) },
  }
}
