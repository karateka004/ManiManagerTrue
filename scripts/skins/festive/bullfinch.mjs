/* Снегирь на краю карты уровня: толстый, с веточкой рябины в клюве. Свет слева сверху. */
export const W = 32, H = 24
const RED = ['#6e1620', '#98212a', '#c93a30', '#e85a3c', '#fb8556']
const INK = ['#0e1119', '#1a1f2b', '#2c3444', '#47536a']
const GREY = ['#39455a', '#56657d', '#7d8ea6', '#a9b8ca']
const inE = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
export function scene() {
  return {
    '': (set) => {
      const tone = (x, y, cx, cy, r, ramp) => {
        const n = ((cx - x) * 0.55 + (cy - y) * 0.85) / r
        return ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((n + 1) / 2 * ramp.length)))]
      }
      // Хвост — вправо вниз.
      for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) set(22 + i, 14 + Math.round(i * 0.55) + k, INK[k === 0 ? 2 : k === 1 ? 1 : 0])
      // Тело и голова.
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const body = inE(x, y, 15, 13.5, 9.2, 8.3) <= 1, head = inE(x, y, 10.5, 8, 6.3, 6.2) <= 1
        if (!body && !head) continue
        let c = tone(x, y, 13, 13, 9, RED)
        if (x > 15.5 && y < 11 + (x - 15) * 0.35) c = GREY[y < 7 || x > 22 ? 3 : 2] // спина
        if (x + y > 33) c = y > 18 ? '#d9dee8' : c // светлое подхвостье
        if (head && y < 6.8 + (x - 9) * 0.1 && x < 17) c = tone(x, y, 11, 6, 6, INK)
        set(x, y, c)
      }
      // Чёрное у клюва.
      for (const [x, y] of [[4, 7], [5, 7], [4, 8], [5, 8], [6, 7], [5, 9], [6, 8]]) set(x, y, INK[1])
      // Крыло: серая спина, белая полоса, чёрные перья.
      for (let y = 7; y < 20; y++) for (let x = 13; x < 27; x++) {
        const u = (x - 19) * 0.88 + (y - 12.5) * 0.47, v = -(x - 19) * 0.47 + (y - 12.5) * 0.88
        if ((u / 7) ** 2 + (v / 4.1) ** 2 > 1) continue
        let c = GREY[v < -1.8 ? 3 : v < 0 ? 2 : v < 1.6 ? 1 : 0]
        if (u > 0.2 && u < 2) c = v < 1.4 ? '#f4f1e8' : '#c3c9d6'
        if (u >= 2) c = INK[v < -1 ? 3 : v < 1 ? 2 : 1]
        set(x, y, c)
      }
      // Глаз с бликом, клюв.
      set(8, 7, '#05070c'); set(9, 7, '#05070c'); set(8, 8, '#05070c'); set(9, 8, '#05070c'); set(8, 7, '#ffffff')
      for (const [x, y, c] of [[3, 8, '#3a4150'], [2, 9, '#4d5566'], [3, 9, '#23262d'], [4, 9, '#23262d'], [3, 10, '#15181f']]) set(x, y, c)
      // Рябина.
      for (const [x, y] of [[1, 9], [1, 10], [2, 10], [3, 11], [0, 11], [2, 11], [2, 12], [2, 13], [2, 14]]) set(x, y, '#7a5630')
      for (const [x, y] of [[0, 12], [3, 12], [1, 15]]) { set(x, y, '#ff6a4a'); set(x + 1, y, '#d12f2f'); set(x, y + 1, '#d12f2f'); set(x + 1, y + 1, '#8f1a26') }
      // Лапки.
      for (const x of [12, 17]) { set(x, 22, '#a07a5c'); set(x - 1, 23, '#7d5d45'); set(x, 23, '#a07a5c'); set(x + 1, 23, '#7d5d45') }
    },
  }
}
