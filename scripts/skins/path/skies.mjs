/* Небо мест «Пути»: полоса 16×200 точек на место, переход сеткой. Верх — ровно TOP (соседний силуэт залит им же), низ — зарево у горизонта. */
import { TOP } from './_kit.mjs'
export const many = true
const STOPS = {
  galaxy: [TOP.galaxy, '#120f2c', '#1b1642', '#281e57', '#3a2a72', '#51398c'],
  stars: [TOP.stars, '#18296e', '#1c3580', '#224392', '#2f56a8', '#4a70bd'],
  sun: [TOP.sun, '#5a2c30', '#6c372d', '#80472a', '#a2602e', '#c98238'],
  moon: [TOP.moon, '#103842', '#14454f', '#1a535f', '#24677a', '#357f92'],
  summit: [TOP.summit, '#1e4070', '#2a4e83', '#3a5e97', '#5a72ac', '#8585bb'],
  trail: [TOP.trail, '#472b6a', '#5a3573', '#71427a', '#935680', '#c07688'],
}
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export function scenes() {
  return Object.fromEntries(Object.entries(STOPS).map(([id, c]) => ['sky-' + id, {
    W: 16, H: 200,
    draw(set) {
      const rgb = c.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
      const N = 20 // ступеней
      const tone = (q) => { const p = (q / N) * (rgb.length - 1), i = Math.min(rgb.length - 2, Math.floor(p)), k = p - i; return '#' + rgb[i].map((v, j) => Math.round(v + (rgb[i + 1][j] - v) * k).toString(16).padStart(2, '0')).join('') }
      for (let y = 0; y < 200; y++) for (let x = 0; x < 16; x++) {
        const p = Math.max(0, (y - 10) / 189) ** 1.15 * N, f = p - Math.floor(p)
        set(x, y, tone(Math.min(N, Math.floor(p) + (f > 0.3 + (B[(y & 3) * 4 + (x & 3)] / 16) * 0.7 ? 1 : 0))))
      }
    },
  }]))
}
