/**
 * Рисунки полёта на Луну (flight.ts): город и старт, ракета, облака, Луна. Свет
 * один — слева сверху; дальнее светлее и беднее, ближнее темнее и подробнее. Облака и дым —
 * карты ТОНА (0 — тень, 1 — кромка на свету): цвет даёт палитра в шейдере, поэтому одно
 * облако бывает закатным, ночным и подсвеченным пламенем.
 */
import { CRATERS, MARIA, RAYS_OF, SMALL } from '../rewards/moonMap'
import type { Painter } from './art'

type C = CanvasRenderingContext2D
const TAU = Math.PI * 2

export function rng(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const grey = (v: number) => {
  const n = Math.round(Math.max(0, Math.min(1, v)) * 255)
  return `rgb(${n},${n},${n})`
}
export function dot(c: C, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
export function shape(c: C, fill: string, d: string) {
  c.fillStyle = fill
  c.fill(new Path2D(d))
}
export function line(c: C, ink: string, w: number, d: string) {
  c.strokeStyle = ink
  c.lineWidth = w
  c.stroke(new Path2D(d))
}

/* ---------- Ракета ---------- */

export const CREAM = '#FFF1DD'
const SEAM = '#D9BFB0'
export const CORAL = '#E8553F'
export const GOLD = '#F5B64C'
export const INK = '#3A2352'

/**
 * Развёртка корпуса: x — полный оборот, y — от носа до сопла. Окно (отдельный
 * рисунок) — на x = 0; на обороте — монета «К», по бокам — имя.
 */
export const skin =
  (name: string): Painter =>
  (c, w, h) => {
    const y = (v: number) => v * h
    const band = (a: number, b: number, ink: string) => {
      c.fillStyle = ink
      c.fillRect(0, y(a), w, y(b - a))
    }
    band(0, 1, CREAM)
    // Нос: коралл, золотой пояс.
    band(0, 0.172, CORAL)
    band(0.172, 0.184, GOLD)
    band(0.184, 0.19, '#B87A25')
    // Листы обшивки: швы и заклёпки.
    c.fillStyle = SEAM
    for (const v of [0.255, 0.445, 0.545]) c.fillRect(0, y(v), w, 2)
    for (let i = 0; i < 8; i++) c.fillRect((w * (i + 0.5)) / 8, y(0.19), 1.6, y(0.4))
    for (const v of [0.2, 0.249, 0.263, 0.439, 0.453, 0.539, 0.553])
      for (let i = 0; i < 48; i++) dot(c, (w * (i + 0.5)) / 48, y(v), 1.7, '#C8A79C')
    // Клетчатый пояс.
    band(0.585, 0.633, '#fff')
    const n = 24
    c.fillStyle = INK
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) c.fillRect((w * i) / n, y(0.585 + j * 0.024), w / n + 0.5, y(0.024))
    band(0.633, 0.641, GOLD)
    // Стык ступеней.
    band(0.655, 0.672, INK)
    c.fillStyle = '#6B4A86'
    for (let i = 0; i < 32; i++) c.fillRect((w * i) / 32, y(0.655), w / 64, y(0.017))
    // Первая ступень: коралловые полосы, пояс, решётка у сопла.
    c.fillStyle = CORAL
    for (let i = 0; i < 4; i++) c.fillRect((w * (i + 0.5)) / 4 - w * 0.045, y(0.672), w * 0.09, y(0.2))
    c.fillStyle = SEAM
    c.fillRect(0, y(0.77), w, 2)
    for (let i = 0; i < 48; i++) dot(c, (w * (i + 0.5)) / 48, y(0.763), 1.7, '#C8A79C')
    band(0.868, 0.88, GOLD)
    band(0.88, 0.962, CORAL)
    band(0.962, 0.975, GOLD)
    band(0.975, 1, INK)
    // Имя вдоль корпуса, слева и справа от окна.
    c.fillStyle = CORAL
    c.font = `800 ${h * 0.052}px Manrope, system-ui, sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const u of [0.25, 0.75]) {
      c.save()
      c.translate(w * u, y(0.385))
      c.rotate(-Math.PI / 2)
      c.fillText(name, 0, 0, h * 0.34)
      c.restore()
    }
    // Монета «К» — на обороте. Развёртка шире длины: круг рисуем с поправкой на обхват.
    c.save()
    c.translate(w * 0.5, y(0.36))
    c.scale(w / (TAU * 0.118 * h), 1)
    const r = h * 0.072
    dot(c, 0, 0, r, '#B87A25')
    dot(c, 0, 0, r * 0.94, '#FFD27A')
    dot(c, 0, 0, r * 0.74, GOLD)
    c.lineCap = c.lineJoin = 'round'
    c.strokeStyle = '#7A4704'
    c.lineWidth = r * 0.2
    c.stroke(new Path2D(`M${-r * 0.26} ${-r * 0.38}V${r * 0.38}M${r * 0.3} ${-r * 0.38}L${-r * 0.24} ${r * 0.04}L${r * 0.32} ${r * 0.38}`))
    c.restore()
  }

/** Стабилизатор сбоку: слева — корпус, вправо — перо. Поле 100×150. */
export const fin: Painter = (c, w, h) => {
  c.scale(w / 100, h / 150)
  shape(c, '#E8553F', 'M0 0C34 14 68 48 84 92L96 150C78 132 52 122 0 122z')
  shape(c, '#FF8060', 'M0 0C34 14 68 48 84 92L87 106C66 66 38 32 0 16z')
  shape(c, '#B8353A', 'M0 122C52 122 78 132 96 150L93 136C76 116 44 100 0 98z')
  shape(c, GOLD, 'M84 92L96 150C92 146 88 142 83 139L73 74C78 80 81 86 84 92z')
  shape(c, '#FFD98A', 'M84 92L87 106L78 86L73 74C78 80 81 86 84 92z')
  line(c, '#8E2A33', 1.4, 'M0 60C24 64 48 78 66 100')
}

/** Сопло: колокол с рёбрами. Поле 100×64. */
export const bell: Painter = (c, w, h) => {
  c.scale(w / 100, h / 64)
  shape(c, '#2A1B40', 'M30 0H70L74 12C78 32 88 48 94 60Q50 70 6 60C12 48 22 32 26 12z')
  shape(c, '#4B3568', 'M30 0H48L45 12C42 32 36 50 33 64Q18 63 6 60C12 48 22 32 26 12z')
  shape(c, '#7C62A0', 'M30 0H36L33 12C28 32 20 48 15 61.800L6 60C12 48 22 32 26 12z')
  for (const [y, l] of [[14, 25], [28, 21], [42, 14]] as const) line(c, '#1B1032', 2.4, `M${l} ${y}Q50 ${y + 7} ${100 - l} ${y}`)
  shape(c, '#F08A4B', 'M6 60Q50 70 94 60L92 55Q50 64 8 55z')
}

/** Морда кота в поле 100×100 — в окне ракеты и в шлеме скафандра. */
export function face(c: C, eyes: 'open' | 'joy' | 'shut' | 'up') {
  const fur = '#2A1D45'
  const lit = '#4A3672'
  shape(c, fur, 'M27 34L30 17Q31 14 34 16.500L45 27zM73 34L70 17Q69 14 66 16.500L55 27z')
  shape(c, '#E88C8A', 'M31 29L33 21L39 27zM69 29L67 21L61 27z')
  shape(c, fur, 'M50 24C68 24 77 35 77 48C77 62 66 71 50 71S23 62 23 48C23 35 32 24 50 24z')
  shape(c, lit, 'M50 24C32 24 23 35 23 48C23 55 26 61 31 65C27 50 32 34 56 24.300z')
  shape(c, '#F6E7DC', 'M50 52C58 52 64 56 64 61C64 67 58 70.500 50 70.500S36 67 36 61C36 56 42 52 50 52z')
  if (eyes === 'open' || eyes === 'up') {
    const [dx, dy] = eyes === 'up' ? [1.4, -2.6] : [0.4, 0.4]
    for (const x of [37.5, 62.5]) {
      dot(c, x, 46, 7.4, '#FFE9A8')
      dot(c, x + dx, 46 + dy, 5, '#241A4A')
      dot(c, x - 1.7, 44 + Math.min(0, dy / 2), 2, '#fff')
    }
  } else {
    c.lineCap = 'round'
    line(c, '#FFE9A8', 2.8, eyes === 'joy' ? 'M31 48Q37.500 40 44 48M56 48Q62.500 40 69 48' : 'M31 46Q37.500 50.500 44 46M56 46Q62.500 50.500 69 46')
  }
  shape(c, '#E88C8A', 'M46.500 54.500H53.500Q54 57 50 59Q46 57 46.500 54.500z')
  c.lineCap = 'round'
  line(c, '#6B4A86', 1.5, 'M50 59V61.500M50 61.500Q46.500 65 43 62.500M50 61.500Q53.500 65 57 62.500')
  line(c, '#CDB4C4', 1.1, 'M33 58L20 55.500M33 61.500L21 63M67 58L80 55.500M67 61.500L79 63')
}

/** Окно с пилотом. Поле 100×100; кадры — глаза открыты, прищур, моргание; `afar` — для мелкой ракеты. */
export const pilot =
  (eyes: 'open' | 'joy' | 'shut' | 'afar' | 'none'): Painter =>
  (c, w) => {
    c.scale(w / 100, w / 100)
    if (eyes === 'afar') {
      dot(c, 50, 50, 48, GOLD)
      dot(c, 50, 50, 33, '#241A4A')
      shape(c, '#FFE9A8', 'M30 44a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM54 44a8 8 0 1 0 16 0a8 8 0 1 0-16 0z')
      return
    }
    dot(c, 51, 52.5, 47, '#8C5A2E')
    dot(c, 50, 50, 47, GOLD)
    c.save()
    c.beginPath()
    c.arc(50, 50, 47, 0, TAU)
    c.clip()
    shape(c, '#FFD98A', 'M-4 60C-4 20 24-4 62-4L56 4C26 6 6 28 5 58z')
    c.restore()
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU
      dot(c, 50 + Math.cos(a) * 42.4, 50 + Math.sin(a) * 42.4, 2.2, '#8C5A2E')
    }
    dot(c, 50, 50, 37.5, '#8C5A2E')
    dot(c, 50, 50, 35.5, '#241A4A')
    c.save()
    c.beginPath()
    c.arc(50, 50, 35.5, 0, TAU)
    c.clip()
    // Кабина: свет приборов.
    dot(c, 50, 74, 34, '#33286A')
    for (const [x, y, k] of [[22, 40, '#5FD0B0'], [27, 34, '#F5B64C'], [77, 40, '#E8553F']] as const) dot(c, x, y, 1.7, k)
    if (eyes === 'none') {
      // Пилот вышел: пустое кресло.
      shape(c, '#6B4A86', 'M34 96V56Q34 44 50 44T66 56V96z')
      shape(c, '#8C6BB0', 'M34 96V56Q34 44 50 44V96z')
    } else {
    // Скафандр: ворот, плечи.
    shape(c, '#F6E7DC', 'M12 96C14 78 30 71 50 71S86 78 88 96z')
    shape(c, '#CDB4C4', 'M60 72C80 76 87 84 88 96H66C68 86 66 78 60 72z')
    shape(c, CORAL, 'M44 74h12l-2 22h-8z')
    face(c, eyes)
    }
    // Стекло: два блика наискосок.
    c.globalAlpha = 0.2
    shape(c, '#fff', 'M10 46L48 6H64L12 66zM16 76L76 14H82L22 82z')
    c.restore()
  }

/* ---------- Старт ---------- */

/** Ферма обслуживания: секции через одну, раскосы, площадки, лестница. Поле 100×440. */
export const tower: Painter = (c, w, h) => {
  c.scale(w / 100, h / 440)
  const n = 9
  const H = 400 / n
  const L = 30
  const R = 74
  c.lineCap = 'round'
  // Мачта с огнём.
  shape(c, INK, 'M50 8h4v36h-4z')
  for (let i = 0; i < n; i++) {
    const y = 40 + i * H
    const [a, b] = i % 2 ? ['#F2DFD6', '#B79AB4'] : ['#D9523F', '#93304A']
    // Дальние раскосы темнее ближних.
    line(c, '#4A2A5C', 3, `M${L + 4} ${y}L${R - 4} ${y + H}M${R - 4} ${y}L${L + 4} ${y + H}`)
    line(c, i % 2 ? '#A587A8' : '#7C2A48', 3.4, `M${L} ${y}L${R} ${y + H}`)
    line(c, b, 3.4, `M${R} ${y}L${L} ${y + H}`)
    shape(c, a, `M${L - 4} ${y}h8v${H + 0.5}h-8z`)
    shape(c, b, `M${R - 4} ${y}h8v${H + 0.5}h-8z`)
    shape(c, i % 2 ? '#fff' : '#FF8A66', `M${L - 4} ${y}h2.600v${H + 0.5}h-2.600z`)
  }
  for (let i = 0; i <= n; i += 1) {
    const y = 40 + i * H
    const wide = i % 3 === 0
    shape(c, '#3A2352', `M${wide ? 18 : 25} ${y - 2}H${wide ? 86 : 79}v5H${wide ? 18 : 25}z`)
    shape(c, '#6B4A86', `M${wide ? 18 : 25} ${y - 2}H${wide ? 86 : 79}v1.600H${wide ? 18 : 25}z`)
    if (wide && i) {
      line(c, '#6B4A86', 1.3, `M19 ${y - 14}H85M19 ${y - 8}H85`)
      for (let x = 19; x <= 85; x += 11) line(c, '#6B4A86', 1.3, `M${x} ${y - 14}V${y}`)
      dot(c, 23, y - 5, 2.6, '#FFD27A')
    }
  }
  // Лестница и кабель.
  line(c, '#3A2352', 1.6, 'M47 44V438M57 44V438')
  for (let y = 48; y < 438; y += 7) line(c, '#3A2352', 1.3, `M47 ${y}H57`)
  line(c, '#1B1032', 2.6, 'M66 60C70 140 62 240 67 330S64 420 66 440')
}

/** Рукав обслуживания: коробчатая ферма, на конце — захват. Поле 120×34, ось справа. */
export const arm: Painter = (c, w, h) => {
  c.scale(w / 120, h / 34)
  c.lineCap = 'round'
  for (let x = 14; x < 112; x += 14) line(c, '#93304A', 2.6, `M${x} 9L${x + 14} 25M${x + 14} 9L${x} 25`)
  shape(c, '#FF8A66', 'M10 5H120V10H10z')
  shape(c, '#93304A', 'M10 23H120V29H10z')
  shape(c, '#D9523F', 'M10 23H120V25H10z')
  shape(c, '#3A2352', 'M2 1H13V33H2Q-2 17 2 1z')
  shape(c, '#6B4A86', 'M2 1H6Q2 17 6 33H2Q-2 17 2 1z')
  dot(c, 17, 7.5, 2.4, '#FFD27A')
}

/** Крыша-площадка: настил в перспективе, разметка, парапет, стена с окнами. Верх настила — y = 24. */
export const pad: Painter = (c, w, h) => {
  const m = w / 2
  const r = rng(9)
  const T = 24
  const D = 62
  shape(c, '#1B1032', `M0 ${T + D}H${w}V${h}H0z`)
  // Стена: пилястры, окна с рамами, часть горит.
  for (let x = -20, i = 0; x < w; x += 58, i++) {
    shape(c, i % 2 ? '#22143D' : '#1F1238', `M${x} ${T + D}h58V${h}h-58z`)
    shape(c, '#2F1D52', `M${x} ${T + D}h5V${h}h-5z`)
    for (let y = T + D + 26; y < h; y += 46) {
      const lit = r() < 0.42
      shape(c, '#120A24', `M${x + 16} ${y}h27v28h-27z`)
      if (lit) {
        shape(c, '#FFC868', `M${x + 18} ${y + 2}h23v24h-23z`)
        shape(c, '#FFE3A6', `M${x + 18} ${y + 2}h11v11h-11z`)
        if (r() < 0.4) shape(c, '#7A4704', `M${x + 31} ${y + 26}v-9a4 4 0 1 1 6 0v9z`)
      } else shape(c, '#2B1B4C', `M${x + 18} ${y + 2}h23v24h-23z`)
      line(c, '#120A24', 2, `M${x + 29.5} ${y + 2}v24M${x + 18} ${y + 13}h23`)
    }
  }
  // Настил.
  shape(c, '#4A3272', `M${w * 0.06} ${T}H${w * 0.94}L${w} ${T + D}H0z`)
  shape(c, '#5B4087', `M${w * 0.06} ${T}H${w * 0.5}L${w * 0.44} ${T + D}H0z`)
  c.save()
  c.clip(new Path2D(`M${w * 0.06} ${T}H${w * 0.94}L${w} ${T + D}H0z`))
  for (let i = -8; i <= 8; i++) line(c, '#3E2963', 1.4, `M${m + i * w * 0.055} ${T}L${m + i * w * 0.066} ${T + D}`)
  for (const k of [0.3, 0.64]) line(c, '#3E2963', 1.4, `M0 ${T + D * k}H${w}`)
  const ring = (rx: number, lw: number, ink: string) => {
    c.strokeStyle = ink
    c.lineWidth = lw
    c.beginPath()
    c.ellipse(m, T + D * 0.46, rx, rx * 0.21, 0, 0, TAU)
    c.stroke()
  }
  c.fillStyle = '#2A1848'
  c.beginPath()
  c.ellipse(m, T + D * 0.46, 118, 25, 0, 0, TAU)
  c.fill()
  ring(118, 4, GOLD)
  ring(98, 1.6, '#8C6BB0')
  c.restore()
  // Кромка: жёлто-чёрная полоса, свет по ребру.
  shape(c, '#120A24', `M0 ${T + D}H${w}v13H0z`)
  c.save()
  c.clip(new Path2D(`M0 ${T + D + 2}H${w}v8H0z`))
  for (let x = -20; x < w + 20; x += 22) shape(c, '#E9A93F', `M${x} ${T + D + 12}l9-12h10l-9 12z`)
  c.restore()
  shape(c, '#8C6BB0', `M0 ${T + D - 1.5}H${w}v2.500H0z`)
  // Опоры стартового стола.
  for (const s of [-1, 1]) {
    shape(c, s < 0 ? '#6B4A86' : '#2A1848', `M${m + s * 30} ${T + 34}L${m + s * 62} ${T + 34}L${m + s * 40} ${T - 6}L${m + s * 28} ${T - 6}z`)
    shape(c, s < 0 ? '#8C6BB0' : '#4A3272', `M${m + s * 62} ${T + 34}L${m + s * 40} ${T - 6}L${m + s * 37} ${T - 6}L${m + s * 56} ${T + 34}z`)
  }
  shape(c, '#2A1848', `M${m - 46} ${T - 12}H${m + 46}v9H${m - 46}z`)
  shape(c, '#8C6BB0', `M${m - 46} ${T - 12}H${m + 46}v2.600H${m - 46}z`)
}

/* ---------- Облака и дым: карты тона ---------- */

/** Клуб с мягкой лепкой: у света (слева сверху) край светлый, тень уходит вправо вниз. Зерно и ступени добавит шейдер. */
export function puff(c: C, x: number, y: number, r: number, hi: number, lo: number) {
  const g = c.createRadialGradient(x - r * 0.42, y - r * 0.5, r * 0.08, x - r * 0.42, y - r * 0.5, r * 1.62)
  g.addColorStop(0, grey(hi))
  g.addColorStop(0.42, grey(hi * 0.72 + lo * 0.28))
  g.addColorStop(1, grey(lo))
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
/** Клуб с мелкими по краю — чтобы гряда не читалась ровными шарами. */
export function tuft(c: C, r: () => number, x: number, y: number, s: number, hi: number, lo: number) {
  puff(c, x, y, s, hi, lo)
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI * (0.05 + r() * 0.95)
    const k = s * (0.34 + r() * 0.3)
    puff(c, x + Math.cos(a) * s * 0.68, y + Math.sin(a) * s * 0.6, k, hi, lo + (hi - lo) * 0.34)
  }
}

/** Дым и брызги облака: гроздь клубов. */
export const wisp =
  (seed: number): Painter =>
  (c, w) => {
    const r = rng(seed)
    const m = w / 2
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + r()
      puff(c, m + Math.cos(a) * m * 0.42, m + Math.sin(a) * m * 0.42, m * (0.3 + r() * 0.2), 0.8, 0.16)
    }
    puff(c, m - m * 0.06, m - m * 0.08, m * 0.56, 0.98, 0.3)
  }

/** Кучевое облако: купол из клубов, дно почти ровное, с округлыми краями. */
export const cumulus =
  (seed: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
    const base = h * 0.84
    c.save()
    c.clip(new Path2D(`M${-w} ${-h}H${w * 2}V${base - h * 0.12}H${w * 0.985}Q${w * 0.97} ${base} ${w * 0.84} ${base}Q${w * 0.5} ${base + h * 0.035} ${w * 0.16} ${base}Q${w * 0.03} ${base} ${w * 0.015} ${base - h * 0.12}H${-w}z`))
    for (let j = 0; j < 5; j++) {
      const n = 4 + j * 2
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5 + (r() - 0.5) * 0.6) / n
        const dome = Math.pow(Math.sin(Math.PI * u), 0.8) * (0.72 + 0.28 * Math.sin(u * 8 + seed))
        const s = h * (0.085 + 0.13 * dome) * (0.7 + r() * 0.6)
        const k = j / 4
        tuft(c, r, w * (0.17 + u * 0.66), base - s * 0.5 - dome * h * 0.5 * (1 - k * 0.92), s, 1 - k * 0.3, 0.42 - k * 0.26)
      }
    }
    c.globalCompositeOperation = 'source-atop'
    const g = c.createLinearGradient(0, base - h * 0.2, 0, base)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,.7)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.restore()
  }

/** Гряда моря облаков: клубы в ряд, к низу гуще и темнее. */
export const ridge =
  (seed: number, size: number): Painter =>
  (c, w, h) => {
    const r = rng(seed)
      const top = size * 1.8
    c.fillStyle = grey(0.12)
    c.fillRect(0, top + size, w, h)
    for (let j = 0; j < 6; j++) {
      const y = top + (j * j * 0.17 + j * 0.44) * size
      if (y - size * 1.6 > h) break
      for (let x = -size * r(); x < w + size; ) {
        const s = size * (0.3 + Math.pow(r(), 1.5) * 0.85) * (1 + j * 0.1)
        tuft(c, r, x, y + (r() - 0.5) * size * 0.6, s, 0.98 - j * 0.12, 0.34 - j * 0.05)
        x += s * (0.9 + r() * 0.55)
      }
    }
  }

/** Толща, сквозь которую проходит ракета: вершины на свету, дно тёмное. */
export const bank: Painter = (c, w, h) => {
  const r = rng(21)
  const a = w * 0.2
  c.fillStyle = grey(0.4)
  c.fillRect(0, a * 1.9, w, h - a * 3.4)
  for (let y = a * 1.6; y < h - a * 1.35; y += a * 0.42) {
    const k = (y - a) / (h - a * 2)
    for (let x = -a * r(); x < w + a; ) {
      const s = a * (0.3 + Math.pow(r(), 1.4) * 0.85)
      tuft(c, r, x, y + (r() - 0.5) * a * 0.5, s, 0.98 - k * 0.42, 0.4 - k * 0.3)
      x += s * (0.95 + r() * 0.6)
    }
  }
}

/* ---------- Небо и Луна ---------- */

/** Звёзды и Млечный Путь наискосок. */
export const heaven: Painter = (c, w, h) => {
  const r = rng(2)
  for (let i = 0; i < 1300; i++) {
    const far = i > 210
    const g = (r() + r() + r() - 1.5) * 0.3
    const u = r()
    const s = far ? 0.4 + r() * 0.65 : 0.8 + Math.pow(r(), 6) * 1.9
    c.globalAlpha = far ? 0.14 + r() * 0.4 : 0.35 + r() * 0.65
    c.fillStyle = r() > 0.78 ? '#FFE3B8' : r() > 0.6 ? '#A9DFE2' : '#fff'
    c.beginPath()
    c.arc(w * u, far ? h * (0.6 - u * 0.5 + g) : h * r(), s, 0, TAU)
    c.fill()
  }
  c.globalAlpha = 1
}

/** Луна: карта — та же, что у крупного знака ранга (rewards/moonMap), плюс зерно и совсем мелкие кратеры. */
export const moon: Painter = (c, w) => {
  const R = (w / 2) * 0.985
  const r = rng(12)
  c.translate(w / 2, w / 2)
  c.scale(R / 22, R / 22)
  c.translate(-24, -24)
  c.beginPath()
  c.arc(24, 24, 22, 0, TAU)
  c.clip()
  c.fillStyle = '#E9EEF2'
  c.fillRect(0, 0, 48, 48)
  shape(c, '#DCE4EA', MARIA)
  shape(c, '#F8FAFC', RAYS_OF)
  const crater = (x: number, y: number, s: number) => {
    dot(c, x + s * 0.12, y + s * 0.14, s * 1.15, '#F8FAFC')
    dot(c, x, y, s, '#A5B3C0')
    dot(c, x + s * 0.17, y + s * 0.2, s * 0.8, '#C7D1DA')
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU
    const d = Math.sqrt(0.2 + r() * 0.8) * 21.4
    crater(24 + Math.cos(a) * d, 24 + Math.sin(a) * d, 0.12 + r() * 0.2)
  }
  for (const k of SMALL) crater(...k)
  for (const k of CRATERS) crater(...k)
  // Серп тени справа, край — зерном.
  shape(c, '#AEBCC9', 'M31.5 3.300A22 22 0 0 1 31.5 44.700A25 25 0 0 0 31.5 3.300z')
  c.fillStyle = '#AEBCC9'
  for (let i = 0; i < 900; i++) {
    const a = (r() - 0.5) * 1.9
    const d = 25 - Math.pow(r(), 2.2) * 3.4
    c.fillRect(16.4 + Math.cos(a) * d, 24 + Math.sin(a) * d, 0.22, 0.22)
  }
}

/** Сигнальный огонь: лампа и ровный ореол. */
export const lamp: Painter = (c, w) => {
  const m = w / 2
  dot(c, m, m, m, 'rgb(255 106 77/.16)')
  dot(c, m, m, m * 0.62, 'rgb(255 138 92/.3)')
  dot(c, m, m, m * 0.3, '#FF6A4D')
  dot(c, m - m * 0.06, m - m * 0.07, m * 0.16, '#FFE3C2')
}

/** Ровный кружок: след второй ступени. */
export const disc: Painter = (c, w) => dot(c, w / 2, w / 2, w / 2 - 0.5, '#fff')

/** Луч прожектора: бьёт снизу вверх и тает. */
export const beam: Painter = (c, w, h) => {
  const g = c.createLinearGradient(0, h, 0, 0)
  g.addColorStop(0, 'rgb(255 214 190/.34)')
  g.addColorStop(1, 'rgb(255 214 190/0)')
  c.fillStyle = g
  c.fill(new Path2D(`M${w * 0.47} ${h}H${w * 0.53}L${w * 0.92} 0H${w * 0.08}z`))
  c.fill(new Path2D(`M${w * 0.485} ${h}H${w * 0.515}L${w * 0.7} 0H${w * 0.3}z`))
}
