/* Созвездие «Кошель»: мешочек из звёзд (узлы — rankscene/art, PURSE), в нём большая синяя звезда-самоцвет. a — половина узлов вспыхивает. */
export const W = 80
export const H = 92
export function scene({ layer, ink: K, put, ell, line, poly, sprite, hash, clamp, common }) {
  const T = { link: 12, star: 13, gem: 14 }
  const mats = [
    ...common({ sky: ['#000000'], snow: ['#ffffff'] }),
    { ramp: ['#3a5cb4', '#5f86dc', '#8fb0f5'], glow: true },
    { ramp: ['#7e9cf0', '#b9ccff', '#fff3d3', '#ffffff'], glow: true },
    { ramp: ['#1d3a9c', '#2c56c4', '#4479e4', '#6ea0fa', '#a4c8ff', '#deecff', '#ffffff'], glow: true },
  ]
  const N = [[28, 9], [49, 18], [70, 9], [59, 32], [83, 55], [88, 84], [69, 108], [29, 108], [10, 84], [15, 55], [39, 32]].map(([x, y]) => [Math.round(x * 0.72 + 5), Math.round(y * 0.72 + 5)])
  const l = layer(W, H)
  const dash = (a, b) => { const n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); for (let i = 3; i < n - 2; i++) if (i % 5 < 4) put(l, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, K(T.link, i % 5 < 3 ? 9 : 4)) }
  N.forEach((p, i) => dash(p, N[(i + 1) % N.length])); dash(N[3], N[10])
  // Самоцвет: пятиконечная, грани свет/тень.
  const SX = 40, SY = 57, P = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 7.2 : 16; return [SX + Math.cos(a) * r, SY + Math.sin(a) * r] })
  for (let i = 0; i < 10; i++) { const a = P[i], b = P[(i + 1) % 10], lit = i % 2 === 0 ? 5 : 11, side = (a[0] + b[0]) / 2 - SX + ((a[1] + b[1]) / 2 - SY); poly(l, [[SX, SY], a, b], (x, y) => K(T.gem, clamp(lit - side * 0.16 + (hash(x, y) - 0.5) * 1.2, 0.5, 15))) }
  for (const [x, y] of [[SX - 3, SY - 5], [SX - 4, SY - 4], [SX - 3, SY - 4]]) put(l, x, y, K(T.gem, 15))
  const star = (g, x, y, big) => {
    const s = big ? ['...y...', '...y...', '..yYy..', 'yyYWYyy', '..yYy..', '...y...', '...y...'] : ['.y.', 'yWy', '.y.']
    g.draw(sprite(s, { y: K(T.star, 6), Y: K(T.star, 10), W: K(T.star, 15) }), x - (big ? 3 : 1), y - (big ? 3 : 1))
  }
  const paint = (g, on) => { g.paints(mats, { a: '#fff', b: '#fff' }); g.draw(l); N.forEach(([x, y], i) => star(g, x, y, (i % 2 === 0) !== !!on)) }
  return { base: (g) => paint(g, 0), a: { kind: 'free', draw: (g) => paint(g, 1) } }
}
