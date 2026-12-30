import type { CSSProperties, ReactNode } from 'react'
import type { Find } from '../../lib/insight-lab'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'

/**
 * Рисунки находок. Одна мастерская на всю серию: матовый предмет стоит на
 * бесшовном фоне, свет сверху слева, тень ложится вправо. Цветов в кадре мало —
 * тона самой карточки, сливочный и один золотой; поэтому разные предметы
 * смотрятся одной съёмкой. Количество, высота, площадь и доля — всегда из данных.
 *
 * Каждая движущаяся часть — свой слой (`Sp`, HTML с картинкой внутри): transform у
 * кусков SVG композитор не ведёт.
 */

/** Поле рисунка, px: ширина карточки и её высота. */
export const CARD_H = 272

/* ---------- Тона ---------- */

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

function toLch(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16) || 0
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => linear(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360]
}

function rgbOf(L: number, C: number, H: number): number[] {
  const a = C * Math.cos((H * Math.PI) / 180)
  const b = C * Math.sin((H * Math.PI) / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}

/** Цвет по светлоте, насыщенности и тону; не помещается в экран — бледнеет, а не сереет. */
function tone(L: number, C: number, H: number): string {
  let rgb = rgbOf(L, C, H)
  while (C > 0.004 && rgb.some((v) => v < -0.002 || v > 1.002)) rgb = rgbOf(L, (C -= 0.004), H)
  return '#' + rgb.map((v) => Math.round(gamma(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')
}

const luma = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * linear(((n >> 16) & 255) / 255) + 0.7152 * linear(((n >> 8) & 255) / 255) + 0.0722 * linear((n & 255) / 255)
}

export interface Tones {
  /** Фон под текстом: белый на нём — от 4,6 : 1. */
  ink: string
  /** Пятно света за предметом, глубина угла, тени. */
  glow: string
  deep: string
  dark: string
  /** Для предметов: средний, светлый и почти белый того же семейства. */
  mid: string
  pale: string
  lit: string
  /** Сливочный предмет в тени — с отсветом фона. */
  shade: string
}

const cache = new Map<string, Tones>()

/** Семейство тонов карточки из одного цвета. */
export function tones(hex: string): Tones {
  const hit = cache.get(hex)
  if (hit) return hit
  let [, c, h] = toLch(hex)
  const grey = c < 0.03
  if (grey) h = 265
  // Тёмный оранжевый — бурый, тёмный жёлтый — хаки: уводим их в терракоту и янтарь.
  if (h > 30 && h < 118) h = h < 72 ? 30 + (h - 30) * 0.52 : 51.8 + (h - 72) * 0.16
  c = grey ? 0.028 : Math.min(0.2, Math.max(0.13, c * 1.25))
  let L = 0.66
  while (L > 0.3 && 1.05 / (luma(tone(L, c, h)) + 0.05) < 4.65) L -= 0.005
  const warm = h > 250 || h < 70 ? 1 : -1
  const t: Tones = {
    ink: tone(L, c, h),
    glow: tone(L + 0.16, c * 0.95, h + 14 * warm),
    deep: tone(L - 0.13, c * 0.92, h - 12 * warm),
    dark: tone(L - 0.27, c * 0.6, h - 14 * warm),
    mid: tone(L + 0.03, c * 1.05, h),
    pale: tone(0.84, c * 0.5, h + 10 * warm),
    lit: tone(0.945, 0.028, 78),
    shade: tone(0.76, 0.06, h + 8 * warm),
  }
  cache.set(hex, t)
  return t
}

/* ---------- Краски: общие градиенты карточки ---------- */

const stops = (...s: [number, string, number?][]) =>
  s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')
const across = (id: string, ...s: [number, string, number?][]) => `<linearGradient id="${id}">${stops(...s)}</linearGradient>`
const down = (id: string, ...s: [number, string, number?][]) => `<linearGradient id="${id}" x2=".25" y2="1">${stops(...s)}</linearGradient>`
const ball = (id: string, ...s: [number, string, number?][]) => `<radialGradient id="${id}" cx=".34" cy=".26" r=".82">${stops(...s)}</radialGradient>`

function paints(t: Tones): string {
  return (
    across('$c', [0, '#EFDFCB'], [0.2, '#FFFAF1'], [0.55, '#F6E7D4'], [1, t.shade]) +
    down('$cd', [0, '#FFFAF1'], [0.5, '#F6E7D4'], [1, t.shade]) +
    across('$m', [0, t.mid], [0.24, t.glow], [0.6, t.mid], [1, t.deep]) +
    down('$md', [0, t.glow], [0.45, t.mid], [1, t.deep]) +
    across('$d', [0, t.deep], [0.24, t.mid], [0.55, t.deep], [1, t.dark]) +
    down('$dd', [0, t.deep], [1, t.dark]) +
    across('$g', [0, '#F0A83A'], [0.24, '#FFDC8A'], [0.6, '#F6B64A'], [1, '#C97A22']) +
    down('$gd', [0, '#FFE09A'], [0.45, '#F8BC4F'], [1, '#CF8226']) +
    ball('$gb', [0, '#FFE9B4'], [0.4, '#F9C35C'], [1, '#C97A22']) +
    ball('$cb', [0, '#FFFCF6'], [0.45, '#F5E6D3'], [1, t.shade]) +
    ball('$mb', [0, t.pale], [0.42, t.glow], [1, t.deep]) +
    ball('$db', [0, t.mid], [0.45, t.deep], [1, t.dark]) +
    `<radialGradient id="$s">${stops([0, t.dark, 0.62], [0.45, t.dark, 0.34], [1, t.dark, 0])}</radialGradient>`
  )
}

/* ---------- Предметы ---------- */

interface Thing {
  w: number
  h: number
  /** Разметка; `$` — приставка id карточки. */
  art: (t: Tones) => string
  /** Он же в стопке, если складывается иначе. */
  pile?: (t: Tones) => string
}

const shadow = (cx: number, cy: number, rx: number, ry = rx * 0.24) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#$s)"/>`
const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}"${more ? ' ' + more : ''}/>`
const u = (id: string) => `url(#$${id})`

const THINGS = {
  /** Стакан кофе с крышкой. */
  cup: {
    w: 46,
    h: 62,
    art: (t) =>
      shadow(30, 58, 27, 6) +
      p('M7.5 13H38.5L35 55Q34.7 58.8 31 59.5Q23 60.8 15 59.5Q11.3 58.8 11 55Z', u('c')) +
      p('M8.7 27.5Q23 31 37.3 27.5L35.9 45Q23 48.7 10.1 45Z', u('m')) +
      p('M5 11.6Q5 9 7.6 9H38.4Q41 9 41 11.6V13.6Q41 16.4 38 16.8Q23 18.7 8 16.8Q5 16.4 5 13.6Z', u('d')) +
      p('M8.4 9L9.9 4.8Q10.5 3.1 12.4 2.8Q23 1.3 33.6 2.8Q35.5 3.1 36.1 4.8L37.6 9Z', u('d')) +
      p('M12.6 4.2Q23 2.7 33.4 4.2Q23 6 12.6 4.2Z', t.glow, 'opacity=".55"'),
    // В стопке — без крышек: вложенные стаканы видны белыми краями.
    pile: (t) =>
      p('M7.5 13H38.5L35 55Q34.7 58.8 31 59.5Q23 60.8 15 59.5Q11.3 58.8 11 55Z', u('c')) +
      p('M8.7 27.5Q23 31 37.3 27.5L35.9 45Q23 48.7 10.1 45Z', u('m')) +
      p('M6 11.8Q6 9.8 8 9.8H38Q40 9.8 40 11.8Q40 13.8 38 14.2Q23 16.4 8 14.2Q6 13.8 6 11.8Z', u('c'), `stroke="${t.shade}" stroke-width=".9"`),
  },
  /** Миска: обед, кафе. */
  bowl: {
    w: 62,
    h: 48,
    art: (t) =>
      shadow(37, 44, 27, 6) +
      `<path d="M37 13L57 -5" stroke="${t.deep}" stroke-width="3" stroke-linecap="round"/><path d="M42 14L62 -1" stroke="${t.dark}" stroke-width="3" stroke-linecap="round"/>` +
      p('M4 15Q5.5 36 22 42.5H40Q56.5 36 58 15Z', u('c')) +
      p('M21 41H41L40 45.5Q31 47 22 45.5Z', u('c')) +
      `<ellipse cx="31" cy="15" rx="27" ry="7.6" fill="#FFF8EC"/><ellipse cx="31" cy="15.6" rx="23.4" ry="5.7" fill="${u('m')}"/>` +
      `<ellipse cx="24" cy="14.6" rx="6.6" ry="3.2" fill="#FFF6E6"/><ellipse cx="24.4" cy="14.4" rx="3" ry="1.6" fill="#F6B64A"/>` +
      p('M34 17Q38 11.5 44 14.5Q40 18.5 34 17Z', '#7DB46C') +
      p('M6.6 24Q31 31 55.4 24L54.4 27.4Q31 34 7.6 27.4Z', t.mid, 'opacity=".75"'),
    pile: (t) =>
      p('M4 15A27 7.6 0 0 0 58 15Q56.5 36 40 42.5H22Q5.5 36 4 15Z', u('c')) +
      p('M21 41H41L40 45.5Q31 47 22 45.5Z', u('c')) +
      `<path d="M5 17.8A26.4 7.6 0 0 0 57 17.8" fill="none" stroke="${t.shade}" stroke-width="1.8"/><path d="M4 15A27 7.6 0 0 0 58 15" fill="none" stroke="#FFF8EC" stroke-width="2.6" stroke-linecap="round"/>` +
      p('M6.6 24Q31 31 55.4 24L54.4 27.4Q31 34 7.6 27.4Z', t.mid, 'opacity=".75"'),
  },
  /** Крафтовый пакет с продуктами. */
  bag: {
    w: 48,
    h: 66,
    art: (t) =>
      shadow(30, 62, 26, 6) +
      `<g transform="rotate(16 30 24)"><rect x="24.5" y="-1" width="11" height="34" rx="5.5" fill="url(#$g)"/><path d="M26 6.5l7.6-2.4M26 13l7.6-2.4M26 19.500l7.6-2.4" stroke="#A8601A" stroke-width="1.7" stroke-linecap="round" opacity=".7"/></g>` +
      p('M9 27Q3 15 9.5 7Q17.5 13 16.5 27Z', '#5C9A5B') +
      p('M13 28Q11 14 19.5 6.500Q26 16 21.5 28Z', '#8CC47C') +
      p('M5 25L13.5 21H43.500L35 25Z', '#8A5A2C') +
      p('M35 25L43.5 21L44 57.500L36 62Z', '#B27B43') +
      p('M5 25L8.7 27.600L12.5 25L16.2 27.600L20 25L23.7 27.600L27.5 25L31.2 27.600L35 25L36 62H6.300Z', '#E3B27A') +
      p('M5 25L8.7 27.600L12.5 25L13 62H6.300Z', '#F1C992') +
      p('M35 25L39.5 30L36 62Z', '#9A6733', 'opacity=".5"') +
      `<rect x="14.5" y="39" width="16" height="11" rx="3" fill="${t.mid}"/><path d="M18 43H27M18 46.300H24" stroke="#FFF6E6" stroke-width="1.5" stroke-linecap="round"/>`,
  },
  /** Пакет с ручками: любая покупка. */
  buy: {
    w: 50,
    h: 64,
    art: (t) =>
      shadow(31, 60, 27, 6) +
      `<path d="M18 21C18 3 35 3 35 20" stroke="${t.dark}" stroke-width="2.6" fill="none"/>` +
      p('M37 23L45.5 19.500L46 55.500L38 60Z', t.shade) +
      p('M37 23L41.6 28L38 60Z', t.deep, 'opacity=".28"') +
      p('M4 23H37L38 60H5.500Z', u('cd')) +
      p('M4.5 38H37.500L37.9 47H4.900Z', u('m')) +
      `<path d="M12.5 25.500C12.5 5 29 5 29 25.5" stroke="${t.deep}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`,
  },
  /** Такси — в лоб, как в пробке. */
  taxi: {
    w: 58,
    h: 48,
    art: (t) => car(t, u('gd'), '#C97A22') + `<rect x="21" y=".5" width="16" height="7" rx="2.6" fill="#FFFAF1"/><path d="M24 4h2.500v2H24zM29 4h2.500v2H29zM26.5 2H29v2h-2.500zM31.5 2H34v2h-2.500z" fill="${t.dark}"/>`,
  },
  car: { w: 58, h: 48, art: (t) => car(t, u('cd'), t.shade) },
  /** Вагон метро. */
  metro: {
    w: 46,
    h: 60,
    art: (t) =>
      shadow(29, 56, 26, 6) +
      p('M10 50H36L38 57H8Z', t.dark) +
      p('M4 17Q4 5.5 14.5 3.600Q23 2.2 31.5 3.600Q42 5.5 42 17V47Q42 53 36 53H10Q4 53 4 47Z', u('c')) +
      p('M8 17.500Q8 10.5 14.5 10H31.500Q38 10.5 38 17.500V26Q38 29 35 29H11Q8 29 8 26Z', t.dark) +
      p('M10 17.500Q10.2 12 15 12H20L13 27H11.600Q10 27 10 25.400Z', t.mid, 'opacity=".5"') +
      p('M22.1 10H23.900V29H22.100Z', '#F6E7D4') +
      p('M4 33.500H42V40H4Z', u('m')) +
      `<circle cx="11.5" cy="46" r="3.3" fill="#FFDC8A"/><circle cx="34.5" cy="46" r="3.3" fill="#FFDC8A"/><rect x="17" y="44.5" width="12" height="3" rx="1.5" fill="${t.dark}" opacity=".5"/>`,
  },
  /** Канистра: заправка. */
  fuel: {
    w: 46,
    h: 60,
    art: (t) =>
      shadow(30, 56, 25, 6) +
      `<path d="M13 15V9.500Q13 6 16.5 6H27.500Q31 6 31 9.500V15" stroke="${t.deep}" stroke-width="4.4" fill="none"/><rect x="32.5" y="4" width="8" height="12" rx="2.4" fill="${u('g')}"/>` +
      p('M4 21Q4 14 11 14H35Q42 14 42 21V50Q42 57 35 57H11Q4 57 4 50Z', u('c')) +
      `<path d="M12 23L34 48M34 23L12 48" stroke="${t.shade}" stroke-width="6" stroke-linecap="round"/><path d="M11.4 22.400L33.4 47.400M33.4 22.400L11.4 47.4" stroke="${t.mid}" stroke-width="4" stroke-linecap="round"/>`,
  },
  /** Баночка таблеток. */
  pills: {
    w: 40,
    h: 60,
    art: (t) =>
      shadow(25, 56, 22, 5.5) +
      p('M4 21Q4 15 9 15H31Q36 15 36 21V51Q36 56.5 31 57Q20 58.5 9 57Q4 56.5 4 51Z', u('g')) +
      p('M4 25Q20 28 36 25V46Q20 49 4 46Z', u('c')) +
      `<path d="M20 30.500V43M13.750 36.750H26.250" stroke="${t.mid}" stroke-width="4.6" stroke-linecap="round"/>` +
      p('M5.5 6.500Q5.5 3.5 8.5 3.200Q20 2 31.5 3.200Q34.5 3.5 34.5 6.500V14Q34.5 16.5 32 16.800Q20 18.2 8 16.800Q5.5 16.5 5.5 14Z', u('d')) +
      `<path d="M11 6V14M16 6.400V14.400M21 6.400V14.400M26 6.200V14.2" stroke="${t.dark}" stroke-width="1.3" opacity=".55" stroke-linecap="round"/>`,
  },
  /** Ведро попкорна: кино и прочие вечера. */
  pop: {
    w: 48,
    h: 64,
    art: (t) =>
      shadow(30, 60, 26, 6) +
      [[13, 17, 7], [35, 17, 7], [24, 18, 8], [18, 10, 7], [30, 10, 7], [24, 6, 6]]
        .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${u(i % 3 === 2 ? 'gb' : 'cb')}"/>`)
        .join('') +
      p('M5 20Q24 25 43 20L37.5 58Q24 62 10.5 58Z', u('c')) +
      p('M13.5 22.100Q17 22.7 19 22.800L20 60.200Q17.5 60 15.2 59.400ZM29 22.800Q32 22.6 34.5 22.100L32.8 59.400Q30 60 28 60.200Z', u('m')) +
      p('M5 20L6 26.500Q8.2 27.2 9.6 27.400L8.5 20.900Q6.5 20.5 5 20ZM43 20L42 26.500Q40 27.2 38.4 27.400L39.5 20.900Q41.5 20.5 43 20Z', t.mid),
  },
  /** Кружка пива. */
  beer: {
    w: 52,
    h: 60,
    art: (t) =>
      shadow(29, 56, 24, 6) +
      `<path d="M35 23H40Q46.5 23 46.5 30V38Q46.5 45 40 45H35" stroke="#F6E7D4" stroke-width="5" fill="none"/><path d="M36 45H40Q46.5 45 46.5 38" stroke="${t.shade}" stroke-width="5" fill="none"/>` +
      p('M4 16H37V51Q37 57 31 57H10Q4 57 4 51Z', u('g')) +
      `<path d="M12 27V48M20.5 27V48M29 27V48" stroke="#B8691A" stroke-width="3" stroke-linecap="round" opacity=".4"/>` +
      `<circle cx="9" cy="14" r="7" fill="${u('cb')}"/><circle cx="32" cy="14" r="7" fill="${u('cb')}"/><circle cx="20" cy="11.5" r="9.5" fill="${u('cb')}"/><path d="M4 14H37V20Q34 24 31 20Q28 17 25 21Q21.5 27 18 21Q15 17 12 20Q8 24 4 20Z" fill="#FBF0E0"/>`,
  },
  /** Коробка с бантом. */
  gift: {
    w: 50,
    h: 58,
    art: (t) =>
      shadow(31, 54, 26, 6) +
      p('M37 25L45 21.500V48.500L37 54Z', t.shade) +
      p('M5 25H37V54H5Z', u('cd')) +
      p('M17.5 25H25V54H17.500Z', u('m')) +
      p('M3 18H39V27H3Z', '#FFFAF1') +
      p('M39 18L47 14.500V23L39 27Z', t.shade) +
      p('M3 18L11 14.500H47L39 18Z', '#FFFFFF') +
      p('M17.5 18H25V27H17.500ZM17.5 18L25.5 14.500H33L25 18Z', t.mid) +
      p('M24 14.500C10 15 8 3.5 15 3.500C21 3.5 24 9 24 14.500ZM26 14.500C40 15 42 3.5 35 3.500C29 3.5 26 9 26 14.500Z', u('md')) +
      `<rect x="21.5" y="10.5" width="7" height="6" rx="2" fill="${t.deep}"/>`,
  },
  /** Гантель. */
  bell: {
    w: 70,
    h: 58,
    art: (t) =>
      shadow(38, 52, 31, 6) +
      `<g transform="rotate(-16 35 29)"><rect x="18" y="24" width="34" height="11" rx="3" fill="${u('g')}"/>` +
      `<path d="M31 24V35M35 24V35M39 24V35" stroke="${t.dark}" stroke-width="1.4" opacity=".45"/>` +
      `<rect x="0" y="17" width="10" height="25" rx="4" fill="${u('c')}"/><rect x="60" y="17" width="10" height="25" rx="4" fill="${u('c')}"/>` +
      `<rect x="8" y="8" width="18" height="43" rx="6" fill="${u('d')}"/><rect x="44" y="8" width="18" height="43" rx="6" fill="${u('d')}"/>` +
      `<path d="M13 14V44M49 14V44" stroke="${t.glow}" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>`,
  },
  /** Телефон. */
  phone: {
    w: 38,
    h: 62,
    art: (t) =>
      shadow(24, 58, 21, 5) +
      `<rect x="6" y="3" width="30" height="56" rx="7" fill="${t.shade}"/><rect x="3" y="2" width="30" height="57" rx="7" fill="#FFFAF1"/><rect x="5.6" y="4.6" width="24.8" height="51.8" rx="4.8" fill="${u('dd')}"/>` +
      p('M5.6 40Q14 32 21 36T30.4 31V51.600A4.8 4.8 0 0 1 25.6 56.400H10.400A4.8 4.8 0 0 1 5.6 51.600Z', u('md')) +
      `<rect x="14" y="7" width="8" height="2.6" rx="1.3" fill="${t.dark}"/><circle cx="18" cy="22" r="6" fill="${u('gb')}"/>`,
  },
  /** Дом. */
  home: {
    w: 58,
    h: 58,
    art: (t) =>
      shadow(36, 54, 29, 6) +
      p('M38 28L52 24.500V48.500L38 54Z', t.shade) +
      p('M6 28L22 11L38 28V54H6Z', u('cd')) +
      p('M22 8L37.5 4.500L56 24.500L40 29Z', u('md')) +
      p('M22 8L40 29L36.5 30.500L22 14L7.5 30.500L4 28Z', t.deep) +
      p('M17 54V40.500Q17 37.5 20 37.500H24Q27 37.5 27 40.500V54Z', u('d')) +
      `<rect x="42" y="33" width="6" height="8" rx="1" fill="#FFDC8A"/><circle cx="22" cy="26" r="3.6" fill="#FFDC8A"/>`,
  },
  /** Пачка сигарет. */
  smoke: {
    w: 40,
    h: 62,
    art: (t) =>
      shadow(25, 58, 22, 5.5) +
      [8, 14.5, 21].map((x, i) => `<rect x="${x}" y="${[7, 2, 8][i]}" width="6" height="20" rx="1.4" fill="${u('g')}"/>`).join('') +
      p('M31 19L37 16V54L31 58Z', t.shade) +
      p('M4 19L10 16H37L31 19Z', '#8A5A2C', 'opacity=".5"') +
      p('M4 19H31V58H4Z', u('cd')) +
      p('M4 19H31V34L17.5 41L4 34Z', u('m')),
  },
} satisfies Record<string, Thing>

function car(t: Tones, body: string, edge: string): string {
  return (
    shadow(34, 44, 32, 6) +
    `<rect x="7" y="36" width="10" height="10" rx="3" fill="${t.dark}"/><rect x="41" y="36" width="10" height="10" rx="3" fill="${t.dark}"/>` +
    p('M12.5 23L17.4 10.500Q18.6 7 22.5 7H35.500Q39.4 7 40.6 10.500L45.5 23Z', body) +
    p('M16 22L20 12Q20.7 10.2 22.6 10.200H35.400Q37.3 10.2 38 12L42 22Z', t.dark) +
    p('M18.3 21L21.6 12.800Q22 11.8 23 11.800H28L23 21Z', t.mid, 'opacity=".55"') +
    p('M3 30Q3 21.5 12 21H46Q55 21.5 55 30V36Q55 40.5 50.5 40.500H7.500Q3 40.5 3 36Z', body) +
    p('M3 34H55V36Q55 40.5 50.5 40.500H7.500Q3 40.5 3 36Z', edge, 'opacity=".55"') +
    `<ellipse cx="11.5" cy="29" rx="5" ry="3.6" fill="#FFFDF7"/><ellipse cx="46.5" cy="29" rx="5" ry="3.6" fill="#FFFDF7"/><rect x="21" y="28.5" width="16" height="4.6" rx="2.3" fill="${t.dark}" opacity=".75"/>`
  )
}

export type ThingId = keyof typeof THINGS

/** Начало слова: `\b` не видит кириллицу, а «транспорт» — не «спорт». */
const word = (list: string) => new RegExp(`(?:^|[^a-zа-яё])(?:${list})`, 'i')
const BY_WORD: [RegExp, ThingId][] = [
  [word('коф|капуч|латт|раф|американо|флэт|какао|чай|матч|coffee|latte|espresso|cappu|tea(?![a-z])|starbucks'), 'cup'],
  [word('такси|taxi|uber|bolt|яндекс.?go|indrive|убер|cab(?![a-z])'), 'taxi'],
  [word('метро(?!п)|автобус|трамва|электрич|маршрут|проезд|поезд|subway|metro(?![a-z])|bus(?![a-z])|train(?!i)|tram'), 'metro'],
  [word('бенз|заправ|азс|топлив|лукойл|газпром|fuel|petrol|gas(?![a-z])'), 'fuel'],
  [word('сигар|стик|вейп|кальян|табак|cigar|smok|vape'), 'smoke'],
  [word('пив|бар(?![а-яё])|паб(?![а-яё])|вин[оа](?![а-яё])|коктейл|beer|pub(?![a-z])|bar(?![a-z])|wine'), 'beer'],
  [word('кино|сериал|театр|концерт|cinema|movie|theat'), 'pop'],
  [word('апте|лекарств|таблет|витамин|pharm|pills|vitamin'), 'pills'],
  [word('обед|ланч|столов|суш|рамен|пицц|шаур|бургер|ужин|завтрак|перекус|lunch|dinner|sushi|pizza|burger'), 'bowl'],
  [word('продукт|пят[её]роч|магнит|перекр[её]ст|рынок|супермаркет|лента|ашан|вкусвилл|хлеб|grocer|market|bread'), 'bag'],
  [word('подар|цвет|букет|gift|present|flower'), 'gift'],
  [word('спорт|трениров|фитнес|зал(?![а-яё])|бассейн|gym|fitness|sport|pool'), 'bell'],
]
const BY_CATEGORY: Record<string, ThingId> = {
  food: 'bag',
  cafe: 'bowl',
  transport: 'metro',
  car: 'car',
  home: 'home',
  health: 'pills',
  clothes: 'buy',
  fun: 'pop',
  gift: 'gift',
  sport: 'bell',
  phone: 'phone',
}

/** Предмет по слову заметки, затем по категории; незнакомое — пакет с покупкой. */
export function thingOf(categoryId: string, title = '', name = ''): ThingId {
  for (const text of [title, name]) if (text) for (const [re, id] of BY_WORD) if (re.test(text)) return id
  return BY_CATEGORY[categoryId] ?? 'buy'
}

/* ---------- Слои ---------- */

type Motion = 'hop' | 'rise' | 'land' | 'rock' | 'lamp' | 'print' | 'flip' | 'stone' | 'sun' | 'bite' | 'float' | 'swell'

function Sp({
  x,
  y,
  w,
  h,
  box,
  m,
  i = 0,
  art,
  origin,
  className = '',
  style,
  children,
}: {
  x: number
  y: number
  w: number
  h: number
  /** viewBox, если отличается от размера. */
  box?: [number, number]
  m?: Motion
  /** Очередь: которым по счёту оживает. */
  i?: number
  art?: string
  origin?: string
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <div className={'fa ' + className} data-m={m} data-i={i} style={{ left: x, top: y, width: w, height: h, transformOrigin: origin, ...style }}>
      {art && <svg viewBox={`0 0 ${box?.[0] ?? w} ${box?.[1] ?? h}`} dangerouslySetInnerHTML={{ __html: art }} />}
      {children}
    </div>
  )
}

const r1 = (v: number) => Math.round(v * 10) / 10

/* ---------- Оттиски: один предмет много раз ---------- */

/** Поле вокруг предмета в оттиске: тень, ручки и палочки выходят за его рамку. */
const EDGE = 16

const prints = new WeakMap<Tones, Map<string, string>>()

/**
 * Предмет картинкой. Полсотни стаканов через `<use>` — полсотни копий всей разметки
 * (карточка года доходила до 2500 элементов); картинка рисуется той же векторной,
 * а копия стоит один элемент. `top` — сколько места добавить сверху.
 */
function print(t: Tones, key: string, w: number, h: number, body: () => string, top = 0, edge = EDGE): string {
  let all = prints.get(t)
  if (!all) prints.set(t, (all = new Map()))
  let url = all.get(key)
  if (url) return url
  const art = body()
  // Из красок — только нужные.
  const used = paints(t).replace(/<(\w+)Gradient id="\$(\w+)".*?<\/\1Gradient>/g, (g, _, id: string) => (art.includes(`#$${id})`) ? g : ''))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w + edge * 2}" height="${h + edge * 2 + top}" viewBox="${-edge} ${-edge - top} ${w + edge * 2} ${h + edge * 2 + top}">${used}${art}</svg>`
  all.set(key, (url = 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/\$/g, ''))))
  return url
}

/** Оттиск предмета w × h в масштабе s: рамка предмета — от (x, y). */
function Print({ src, x = 0, y = 0, w, h, s, top = 0, edge = EDGE, turn }: { src: string; x?: number; y?: number; w: number; h: number; s: number; top?: number; edge?: number; turn?: number }) {
  return (
    <img
      className="find-print"
      src={src}
      alt=""
      decoding="sync"
      style={{
        left: r2(x - edge * s),
        top: r2(y - (edge + top) * s),
        width: r2((w + edge * 2) * s),
        height: r2((h + edge * 2 + top) * s),
        transform: turn === undefined ? undefined : `rotate(${turn}deg)`,
      }}
    />
  )
}
const r2 = (v: number) => Math.round(v * 100) / 100

const thingPrint = (thing: ThingId, t: Tones, ghosted?: 'clear' | 'faded') => {
  const { w, h, art } = THINGS[thing] as Thing
  return print(t, thing + (ghosted ?? ''), w, h, () => (ghosted === 'clear' ? ghost(art(t)) : ghosted ? faded(art(t), t) : art(t)))
}

/** Коробка в косой проекции: лицо, верх (самый светлый) и бок (самый тёмный). */
function block(x: number, y: number, w: number, h: number, d: number, face: string, top: string, side: string): string {
  const e = d * 0.5
  const j = 'stroke-width="3" stroke-linejoin="round"'
  return (
    p(`M${x + w - 1.5} ${y + 1.5}L${x + w + d - 1.5} ${y - e + 1.5}V${y + h - e - 1.5}L${x + w - 1.5} ${y + h - 1.5}Z`, side, `stroke="${side}" ${j}`) +
    p(`M${x + 1.5} ${y + 1.5}L${x + d + 1.5} ${y - e + 1.5}H${x + w + d - 1.5}L${x + w - 1.5} ${y + 1.5}Z`, top, `stroke="${top}" ${j}`) +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${face}"/>`
  )
}

/* ---------- Толпа предметов ---------- */

interface Spot {
  x: number
  y: number
  s: number
}

/**
 * Расставить n предметов рядами: дальние выше и чуть меньше, ряды — в шахматном
 * порядке. Годятся только ровные расклады: все ряды равны (сдвиг на полшага) или
 * чередуются через один — 14 = 5 + 4 + 5.
 */
function crowd(n: number, w: number, h: number, W: number, top: number, bottom: number, cap = 1.95): Spot[] {
  const room = W - 30
  let best = { s: 0, count: [n] }
  for (let rows = 1; rows <= Math.min(5, n); rows++) {
    const base = Math.floor(n / rows)
    const extra = n - base * rows
    const odd = [...Array(rows).keys()].filter((r) => r % 2 === 1)
    const even = [...Array(rows).keys()].filter((r) => r % 2 === 0)
    // Полных рядов — через один: либо нечётные, либо чётные.
    const wide = extra === 0 ? [] : extra === odd.length ? odd : extra === even.length ? even : null
    if (!wide) continue
    const count = [...Array(rows).keys()].map((r) => base + (wide.includes(r) ? 1 : 0))
    const cols = Math.max(...count) + (rows > 1 && !extra ? 0.5 : 0)
    if (rows > 1 && cols < rows) continue
    const s = Math.min(room / (cols * w * 1.07), (bottom - top) / (h * (1 + 0.62 * (rows - 1))), cap)
    if (s > best.s + 0.02) best = { s, count }
  }
  const { s, count } = best
  const rows = count.length
  const even = rows > 1 && count[0] === count[1]
  const stepY = h * s * 0.62
  const height = h * s + stepY * (rows - 1)
  const floor = bottom - Math.max(0, bottom - top - height) * 0.32
  const out: Spot[] = []
  count.forEach((c, r) => {
    const back = rows - 1 - r
    const step = w * s * 1.07 * (1 - back * 0.025)
    const shift = even ? (back % 2 ? -step / 4 : step / 4) : 0
    for (let i = 0; i < c; i++) out.push({ x: r1(W / 2 - 3 + shift + (i - (c - 1) / 2) * step), y: r1(floor - back * stepY), s: s * (1 - back * 0.04) })
  })
  return out
}

function One({ thing, spot, i, t, ghost, m = 'hop' }: { thing: ThingId; spot: Spot; i: number; t: Tones; ghost?: 'clear' | 'faded'; m?: Motion | null }) {
  const { w, h } = THINGS[thing]
  return (
    <div
      className={'fa' + (ghost === 'clear' ? ' is-ghost' : '')}
      data-m={m ?? undefined}
      data-i={i}
      style={{ left: r1(spot.x - (w * spot.s) / 2), top: r1(spot.y - h * spot.s), width: r1(w * spot.s), height: r1(h * spot.s) }}
    >
      <Print src={thingPrint(thing, t, ghost)} w={w} h={h} s={spot.s} />
    </div>
  )
}

/** Больше двух дюжин стаканов или мисок — стопками по десять (много — по 25, 50, 100): высота последней — остаток. */
function Piles({ n, thing, t, W }: { n: number; thing: ThingId; t: Tones; W: number }) {
  const { w, h, art, pile } = THINGS[thing] as Thing
  const unit = [10, 25, 50, 100, 250, 1000].find((v) => n / v <= 15) ?? 1000
  const layers = 10
  const piles = Math.ceil(n / unit)
  const lift = Math.min(7, 0.11 * h)
  const spots = crowd(piles, w, h + lift * (layers - 1), W, 100, 256)
  return (
    <>
      {spots.map((s, i) => {
        const full = i < piles - 1 ? layers : Math.max(1, Math.round(((n - unit * (piles - 1)) / unit) * layers))
        const top = Math.ceil(lift * (full - 1))
        // Стопка — один оттиск: у пола одна тень, внутри — предметы без тени.
        const src = print(
          t,
          `${thing}×${full}`,
          w,
          h,
          () =>
            (art(t).match(SHADOW)?.[0] ?? '') +
            `<g transform="translate(0 ${r1(-lift * (full - 1))})">${art(t).replace(SHADOW, '')}</g>` +
            (full > 1 ? `<defs><g id="$p">${pile!(t)}</g></defs>` : '') +
            Array.from({ length: full - 1 }, (_, k) => `<use href="#$p" y="${r1(-lift * (full - 2 - k))}"/>`).join(''),
          top,
        )
        return (
          <div
            key={i}
            className="fa"
            data-m="hop"
            data-i={i * 3}
            style={{ left: r1(s.x - (w * s.s) / 2), top: r1(s.y - h * s.s), width: r1(w * s.s), height: r1(h * s.s) }}
          >
            <Print src={src} w={w} h={h} s={s.s} top={top} />
          </div>
        )
      })}
    </>
  )
}

/** Штук на карточке больше не разглядеть: дальше один предмет — за несколько раз. */
const MAX_CROWD = 60

/**
 * Такси и пакеты в стопку не сложишь — толпа до края: ряды в шахматном порядке,
 * задний добирает остаток. Ряд — один слой: полсотни анимаций карточке не нужны.
 */
function Throng({ n: times, thing, t, W }: { n: number; thing: ThingId; t: Tones; W: number }) {
  const { w, h } = THINGS[thing]
  const n = Math.round(times / Math.ceil(times / MAX_CROWD))
  const top = 104
  const bottom = 257
  let best = { s: 0, rows: 1, cols: n }
  for (let rows = 3; rows <= 10; rows++) {
    const cols = Math.ceil(n / rows)
    const rest = n - cols * (rows - 1)
    if (rest < cols * 0.28) continue
    const s = Math.min((W - 26) / ((cols + 0.5) * w * 1.05), (bottom - top) / (h * (1 + 0.5 * (rows - 1))))
    if (s > best.s * 1.06) best = { s, rows, cols }
  }
  const { s, rows, cols } = best
  const step = w * s * 1.05
  // Плоское (машины) расставляем просторнее, чтобы толпа заняла свою высоту.
  const lift = Math.min(h * s * 0.72, (bottom - top - h * s) / (rows - 1))
  const floor = bottom - Math.max(0, bottom - top - h * s - lift * (rows - 1)) * 0.32
  const src = thingPrint(thing, t)
  return (
    <>
      {Array.from({ length: rows }, (_, r) => {
        const back = rows - 1 - r
        const c = r ? cols : n - cols * (rows - 1)
        const x0 = W / 2 - 2 + (back % 2 ? -step / 4 : step / 4) - (step * (c - 1)) / 2 - (w * s) / 2
        return (
          <div key={r} className="fa" data-m="hop" data-i={r * 3} style={{ left: 0, top: r1(floor - back * lift - h * s), width: W, height: r1(h * s) }}>
            {Array.from({ length: c }, (_, i) => (
              <Print key={i} src={src} x={r1(x0 + i * step)} w={w} h={h} s={s} />
            ))}
          </div>
        )
      })}
    </>
  )
}

/* ---------- Сцены ---------- */

export interface ArtProps {
  f: Find
  t: Tones
  id: string
  /** Ширина карточки. */
  W: number
  /** Предмет категории. */
  thing: ThingId
  /** Подписи из данных — уже строками на языке человека. */
  label: {
    /** Три ступени: сумма и период. */
    steps?: { sum: string; when: string }[]
    /** Цена дня по знакам. */
    price?: string
    /** Покупка на бирке. */
    tag?: { name: string; sum: string }
    /** Прирост чека. */
    grow?: string
    /** Знак валюты. */
    sign?: string
  }
  /** Сетка дней: сколько всего, сколько прожито, начало периода. */
  days?: { total: number; passed: number; start: number }
}

/** Тень предмета — первый эллипс рисунка. */
const SHADOW = /<ellipse [^>]*\$s\)"\/>/

/** До стольких предметов рисуем поштучно, дальше — стопками. */
const MAX_SINGLE = 24

/** Силуэт предмета без тени и красок: каким он был раньше. */
const ghost = (art: string) =>
  art
    .replace(SHADOW, '')
    .replace(/(fill|stroke)="(?!none)[^"]*"/g, '$1="#fff"')
    .replace(/ (stroke-)?opacity="[^"]*"/g, '')

/** Светлая краска предмета: градиенты кремовые и золотые, цвета — по яркости. */
const isPale = (v: string) => {
  if (v.startsWith('url(')) return /\$(c|cd|g|cb|gb|gd)\)/.test(v)
  const [r, g, b] = v.match(/^#(..)(..)(..)$/)?.slice(1).map((x) => parseInt(x, 16)) ?? [0, 0, 0]
  return r * 0.3 + g * 0.59 + b * 0.11 > 165
}

/** Прежние визиты: тот же предмет в два приглушённых тона — узнаётся, но отступает. */
const faded = (art: string, t: Tones) =>
  art
    .replace(SHADOW, '')
    .replace(/(fill|stroke)="(?!none)([^"]*)"/g, (_, k: string, v: string) => `${k}="${isPale(v) ? t.shade : t.ink}"`)
    .replace(/ (stroke-)?opacity="[^"]*"/g, '')

export function FindArt(a: ArtProps) {
  const scene = draw(a)
  return (
    <div className="find-art" aria-hidden>
      {/* Привычки и спад — одни оттиски, краски у них внутри. */}
      {a.f.kind !== 'habit' && a.f.kind !== 'drop' && (
        <svg className="find-defs" width="0" height="0">
          <defs dangerouslySetInnerHTML={{ __html: paints(a.t).replace(/\$/g, a.id) }} />
        </svg>
      )}
      {scene}
    </div>
  )
}

function draw(a: ArtProps): ReactNode {
  const { f, t, id, W, thing, label } = a
  const X = W / 2
  const at = (s: string) => s.replace(/\$/g, id)
  switch (f.kind) {
    case 'habit': {
      const n = f.habit.count
      if (n > MAX_SINGLE) return 'pile' in THINGS[thing] ? <Piles n={n} thing={thing} t={t} W={W} /> : <Throng n={n} thing={thing} t={t} W={W} />
      return crowd(n, THINGS[thing].w, THINGS[thing].h, W, 104, 256).map((s, i) => <One key={i} thing={thing} spot={s} i={i} t={t} />)
    }

    case 'weekend': {
      // Качели в равновесии: выходной против стопки будней той же высоты. Последний будень — неполный.
      // Почти целый будень — целый: тонкая стружка сверху спорила бы со словами «как два будня».
      const near = Math.round(f.ratio)
      const ratio = Math.min(12, Math.max(1, Math.abs(f.ratio - near) < 0.12 ? near : f.ratio))
      const H = 92
      const one = H / ratio
      const parts = Math.ceil(ratio - 0.04)
      const deck = 226
      const bw = 66
      return (
        <>
          <Sp x={X - 60} y={248} w={150} h={22} art={at(`<ellipse cx="75" cy="10" rx="75" ry="10" fill="url(#$s)"/>`)} />
          <Sp x={X - 21} y={deck + 5} w={44} h={30} art={at(p('M22 0C34 0 44 14 44 28Q22 33 0 28C0 14 10 0 22 0Z', u('cb')))} />
          <div className="fa" data-m="rock" style={{ left: 0, top: 0, width: W, height: CARD_H, transformOrigin: `${X}px ${deck + 6}px` }}>
            <Sp x={X - 108} y={deck - 7} w={222} h={18} art={at(block(0, 6, 212, 7, 9, u('dd'), t.mid, t.dark))} />
            <Sp
              x={X - 95}
              y={deck - 1 - H}
              w={bw + 14}
              h={H}
              m="land"
              i={0}
              art={at(block(0, 0, bw, H, 12, u('gd'), '#FFEFC4', '#BE7420') + `<circle cx="${bw / 2}" cy="${H / 2}" r="15" fill="#FFF3D2"/><path d="${rays(bw / 2, H / 2, 19.5, 25.5, 8)}" stroke="#FFF3D2" stroke-width="4" stroke-linecap="round"/>`)}
            />
            {Array.from({ length: parts }, (_, i) => {
              const part = Math.min(1, ratio - i)
              const h = one * part
              return (
                <Sp
                  key={i}
                  x={X + 22}
                  y={r1(deck - 1 - one * i - h)}
                  w={bw + 14}
                  h={r1(h)}
                  m="land"
                  i={i + 2}
                  art={at(block(0, 1, bw, Math.max(3, r1(h - 1.5)), 12, u('cd'), '#FFFFFF', t.shade))}
                />
              )
            })}
          </div>
        </>
      )
    }

    case 'trend': {
      const steps = f.values.slice(-3)
      const max = Math.max(...steps)
      const sw = (W - 34) / 3
      const { w, h } = THINGS[thing]
      const k = Math.min(1.12, (sw - 10) / w)
      const top = (v: number) => (v / max) * 104
      return (
        <>
          {steps.map((v, i) => {
            const y = r1(CARD_H - 4 - top(v))
            const bh = CARD_H - y + 20
            return (
              <Sp
                key={i}
                x={r1(12 + sw * i)}
                y={y}
                w={r1(sw)}
                h={r1(bh)}
                m="rise"
                i={i * 2}
                style={{ zIndex: 3 - i }}
                art={at(block(0, 0, r1(sw - 1), r1(bh), 14, i === 2 ? u('cd') : u('md'), i === 2 ? '#FFFFFF' : t.pale, i === 2 ? t.shade : t.deep))}
              >
                <span className="find-step" style={{ left: i ? 14 : 0, color: i === 2 ? t.dark : undefined }}>
                  <b>{label.steps?.[i]?.sum}</b>
                  {label.steps?.[i]?.when}
                </span>
                {i === 2 && (
                  <div className="fa" data-m="land" data-i={7} style={{ left: r1((sw - w * k) / 2 + 5), top: r1(-h * k - 1), width: r1(w * k), height: r1(h * k) }}>
                    <Print src={thingPrint(thing, t)} w={w} h={h} s={k} />
                  </div>
                )}
              </Sp>
            )
          })}
        </>
      )
    }

    case 'often': {
      const [was, now] = f.count
      if (f.byCount > f.byPrice && now > was) {
        // Прежние визиты — вдалеке и бледные, прибавка — впереди, крупно. Много — один предмет за несколько раз.
        const per = Math.ceil(now / MAX_SINGLE)
        const old = Math.max(1, Math.round(was / per))
        const { w, h } = THINGS[thing]
        const front = crowd(Math.max(1, Math.round(now / per) - old), w, h, W, 140, 257)
        const line = Math.min(...front.map((s) => s.y - h * s.s))
        const back = crowd(old, w, h, W, Math.max(98, line - 46), line + 9, front[0].s * 0.66)
        return (
          <>
            {back.map((s, i) => (
              <One key={i} thing={thing} spot={s} i={0} t={t} ghost="faded" m={null} />
            ))}
            {front.map((s, i) => (
              <One key={old + i} thing={thing} spot={s} i={i} t={t} />
            ))}
          </>
        )
      }
      // Чек вырос: длина ленты — чек, выделенный верх — прирост.
      const [a0, a1] = f.check
      const L = 106
      const grown = r1(L * Math.max(0, 1 - a0 / a1))
      const x = W - 122
      const pw = 74
      const zig = Array.from({ length: 9 }, (_, i) => `L${r1(((i + 1) * pw) / 9)} ${i % 2 ? 0 : 5}`).join('')
      return (
        <>
          <Sp x={x - 36} y={244} w={166} h={24} art={at(`<ellipse cx="83" cy="11" rx="83" ry="11" fill="url(#$s)"/>`)} />
          <div className="fa find-slot" style={{ left: x - 6, top: 214 - L - 8, width: pw + 20, height: L + 12 }}>
            <Sp
              x={6}
              y={8}
              w={pw}
              h={L + 6}
              m="print"
              art={at(
                p(`M0 0${zig}V${L + 6}H0Z`, u('c')) +
                  p(`M0 0${zig}V${grown + 5}H0Z`, u('g')) +
                  Array.from({ length: Math.floor((L - grown - 14) / 11) }, (_, i) => `<path d="M10 ${r1(grown + 19 + i * 11)}H${[44, 34, 50, 38, 46, 30, 42, 36][i % 8]}M56 ${r1(grown + 19 + i * 11)}H64" stroke="${t.shade}" stroke-width="3.5" stroke-linecap="round"/>`).join('') +
                  `<path d="M0 ${grown + 5}H${pw}" stroke="${t.dark}" stroke-width="1.6" stroke-dasharray="4 4" opacity=".6"/>`,
              )}
            >
              <span className="find-grow" style={{ height: Math.max(20, grown + 5), color: t.dark }}>
                {label.grow}
              </span>
            </Sp>
          </div>
          <Sp
            x={x - 14}
            y={204}
            w={114}
            h={56}
            art={at(
              block(0, 10, 100, 44, 12, u('dd'), t.mid, t.dark) +
                `<rect x="10" y="4.5" width="86" height="4" rx="2" fill="${t.dark}"/>` +
                `<rect x="10" y="19" width="36" height="25" rx="4" fill="${t.glow}"/><path d="M16 27H34M16 35H28" stroke="#FFF6E6" stroke-width="3.5" stroke-linecap="round"/>` +
                [0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${55 + c * 12.5}" y="${19 + r * 9.3}" width="9" height="6.5" rx="2" fill="${r === 2 && c === 2 ? '#F8BC4F' : t.pale}"/>`).join('')).join(''),
            )}
          />
        </>
      )
    }

    case 'half':
      return <Lamps a={a} keys={f.keys} />

    case 'fixed_day':
      return <Clock a={a} />

    case 'one_off': {
      const R = 74
      const cx = X - 25
      const cy = CARD_H - R - 20
      const bite = biteOf(R, Math.min(0.62, Math.max(0.03, f.share / 100)))
      const S = R * 2 + 16
      return (
        <>
          <Sp x={cx - 52} y={cy + R - 10} w={160} h={26} art={at(`<ellipse cx="80" cy="13" rx="80" ry="13" fill="url(#$s)"/>`)} />
          <Sp
            x={cx - R}
            y={cy - R}
            w={S}
            h={S}
            m="bite"
            origin={`${R}px ${R * 2}px`}
            art={at(
              `<clipPath id="$k"><path d="${bite.path}"/></clipPath>` +
                `<path d="${bite.path}" transform="translate(9 3)" fill="#A9621A"/><path d="${bite.path}" transform="translate(5 1.6)" fill="#BE7420"/>` +
                `<path d="${bite.path}" fill="url(#$gd)"/>` +
                `<g clip-path="url(#$k)" fill="none"><circle cx="${R}" cy="${R}" r="${R * 0.8}" stroke="#D08A2C" stroke-width="3.5"/><circle cx="${R + 1.5}" cy="${R + 1.5}" r="${R * 0.8}" stroke="#FFEBB8" stroke-width="2" opacity=".8"/>` +
                (/^[^<&]{1,3}$/.test(label.sign ?? '')
                  ? ['#FFEDBF', '#C27A22'].map((c, i) => `<text x="${R - 2 - i * 1.5}" y="${R - i * 1.5}" dy=".36em" text-anchor="middle" font-size="${label.sign!.length > 1 ? 40 : 74}" font-weight="800" fill="${c}">${label.sign}</text>`).join('')
                  : '') +
                '</g>' +
                `<path d="${bite.edge}" fill="none" stroke="#FFF0C6" stroke-width="3" stroke-linejoin="round" opacity=".9"/>`,
            )}
          />
          {bite.crumbs.map(([x, y, r], i) => (
            <Sp key={i} x={r1(cx - R + x - r)} y={r1(cy - R + y - r)} w={r * 2} h={r * 2} m="float" i={i} art={at(`<circle cx="${r}" cy="${r}" r="${r}" fill="url(#$gb)"/>`)} />
          ))}
          <span className="find-tag" style={{ color: t.dark }}>
            <i style={{ background: t.deep }} />
            <span>
              {label.tag?.name && <em>{label.tag.name}</em>}
              {label.tag?.sum}
            </span>
          </span>
        </>
      )
    }

    case 'small':
      return <Heap n={f.count} a={a} />

    case 'no_spend':
      return <Cairn n={f.days} a={a} />

    case 'drop': {
      // Обычный размер — прозрачный, нынешний — внутри него: площади относятся как суммы.
      const { w, h } = THINGS[thing]
      const big = Math.min(150 / h, 150 / w)
      const small = big * Math.sqrt(Math.max(0, f.amount / f.usual))
      return (
        <>
          <One thing={thing} spot={{ x: X, y: 256, s: big }} i={0} t={t} ghost="clear" m={null} />
          {small > 0.12 && <One thing={thing} spot={{ x: X, y: 256, s: small }} i={0} t={t} m="swell" />}
        </>
      )
    }

    case 'no_income':
      return <Purse a={a} />
  }
}

const rays = (cx: number, cy: number, r0: number, r: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const q = (i / n) * Math.PI * 2
    return `M${r1(cx + Math.cos(q) * r0)} ${r1(cy + Math.sin(q) * r0)}L${r1(cx + Math.cos(q) * r)} ${r1(cy + Math.sin(q) * r)}`
  }).join('')

/** Монета с укусом: площадь укуса — доля покупки. Точка укуса — справа сверху. */
function biteOf(R: number, share: number) {
  const dir = -Math.PI * 0.16
  const want = share * Math.PI * R * R
  // Круг радиуса r с центром на краю монеты: площадь пересечения растёт вместе с r.
  const lens = (r: number) => {
    const d = R * 1.02
    const a = Math.acos(Math.min(1, Math.max(-1, (d * d + r * r - R * R) / (2 * d * r))))
    const b = Math.acos(Math.min(1, Math.max(-1, (d * d + R * R - r * r) / (2 * d * R))))
    return r * r * (a - Math.sin(2 * a) / 2) + R * R * (b - Math.sin(2 * b) / 2)
  }
  let lo = 2
  let hi = R * 1.9
  for (let i = 0; i < 40; i++) lens((lo + hi) / 2) < want ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2)
  const r = lo
  const d = R * 1.02
  const bx = R + Math.cos(dir) * d
  const by = R + Math.sin(dir) * d
  const half = Math.acos(Math.min(1, Math.max(-1, (d * d + R * R - r * r) / (2 * d * R))))
  const pt = (q: number) => [r1(R + Math.cos(q) * R), r1(R + Math.sin(q) * R)] as const
  const p1 = pt(dir + half)
  const p2 = pt(dir - half)
  // Следы зубов: край укуса — несколько выпуклых внутрь дуг.
  const a1 = Math.atan2(p2[1] - by, p2[0] - bx)
  let a2 = Math.atan2(p1[1] - by, p1[0] - bx)
  while (a2 > a1) a2 -= Math.PI * 2
  const teeth = Math.max(3, Math.min(6, Math.round((r * (a1 - a2)) / 26)))
  const chord = 2 * r * Math.sin((a1 - a2) / teeth / 2)
  let edge = ''
  for (let i = 1; i <= teeth; i++) {
    const q = a1 + ((a2 - a1) * i) / teeth
    const [x, y] = i === teeth ? p1 : [r1(bx + Math.cos(q) * r), r1(by + Math.sin(q) * r)]
    edge += `A${r1(chord * 0.56)} ${r1(chord * 0.56)} 0 0 0 ${x} ${y}`
  }
  const crumbs: [number, number, number][] = [
    [bx + 6, by - 10, 4.5],
    [bx + 22, by + 4, 3],
    [bx + 14, by - 26, 2.5],
    [bx - 6, by - 24, 2],
  ]
  return { path: `M${p1[0]} ${p1[1]}A${R} ${R} 0 1 1 ${p2[0]} ${p2[1]}${edge}Z`, edge: `M${p2[0]} ${p2[1]}${edge}`, crumbs }
}

/** Дни периода огоньками: горят те, на которые пришлась половина денег. */
function Lamps({ a, keys }: { a: ArtProps; keys: number[] }) {
  const { t, id, W, days } = a
  const at = (s: string) => s.replace(/\$/g, id)
  const start = days?.start ?? Math.min(...keys)
  const total = days?.total ?? 30
  const passed = days?.passed ?? total
  const day = (k: number) => Math.round((k - start) / 864e5)
  const lit = new Map(keys.map((k) => [day(k), k]))
  const from = (new Date(start).getDay() + 6) % 7
  const cols = total <= 7 ? total : 7
  const spots: { x: number; y: number; i: number }[] = []
  const rows = Math.ceil((total + (total <= 7 ? 0 : from)) / cols)
  const cw = (W - 30) / cols
  const ch = Math.min(cw, 152 / rows)
  const size = Math.min(cw * 0.76, ch * 0.84, 34)
  const y0 = 258 - ch * rows + (total <= 7 ? -36 : 0)
  for (let i = 0; i < total; i++) {
    const cell = i + (total <= 7 ? 0 : from)
    spots.push({ x: 15 + cw * ((cell % cols) + 0.5), y: y0 + ch * (Math.floor(cell / cols) + 0.5), i })
  }
  const off = spots.filter((s) => !lit.has(s.i))
  const on = spots.filter((s) => lit.has(s.i))
  const r = size / 2
  return (
    <>
      <Sp
        x={0}
        y={0}
        w={W}
        h={CARD_H}
        art={at(
          off
            .map((s) =>
              s.i < passed
                ? `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r1(r * 0.86)}" fill="url(#$db)"/>`
                : `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="${r1(r * 0.8)}" fill="none" stroke="${t.mid}" stroke-width="1.5" opacity=".7"/>`,
            )
            .join(''),
        )}
      />
      {on.map((s, i) => (
        <Sp key={s.i} x={r1(s.x - r * 2.4)} y={r1(s.y - r * 2.4)} w={r1(r * 4.8)} h={r1(r * 4.8)} m="lamp" i={i} className="find-lamp">
          <i style={{ width: r1(r * 2.24), height: r1(r * 2.24), fontSize: Math.max(11.5, r1(r * 0.98)) }}>{size >= 17 ? new Date(lit.get(s.i)!).getDate() : ''}</i>
        </Sp>
      ))}
    </>
  )
}

/** Перекидные часы на рассвете показывают не время, а цену дня. */
function Clock({ a }: { a: ArtProps }) {
  const { id, W, label } = a
  const at = (s: string) => s.replace(/\$/g, id)
  const chars = [...(label.price ?? '')]
  const gap = (c: string) => /\s/.test(c)
  const digit = (c: string) => /\d/.test(c)
  // «1 087 ₽» → карточки цифр, узкие промежутки между тысячами, знак валюты одной карточкой.
  const cells: { c: string; k: 'digit' | 'gap' | 'dot' | 'sign' }[] = []
  for (const c of chars) {
    if (digit(c)) cells.push({ c, k: 'digit' })
    else if (gap(c)) cells.push({ c, k: 'gap' })
    else if (/[.,]/.test(c)) cells.push({ c, k: 'dot' })
    else if (cells[cells.length - 1]?.k === 'sign') cells[cells.length - 1].c += c
    else cells.push({ c, k: 'sign' })
  }
  const units = cells.reduce((s, c) => s + (c.k === 'gap' ? 0.22 : c.k === 'dot' ? 0.3 : 1), 0)
  const width = 206
  const cw = Math.min(36, (width - 28 - 3 * (cells.length - 1)) / units)
  const ch = Math.min(58, Math.max(40, cw * 1.62))
  const X = W / 2
  const top = 226 - 82
  let n = 0
  return (
    <>
      <Sp x={X - 74} y={114} w={148} h={148} m="sun" art={at(`<circle cx="74" cy="74" r="74" fill="url(#$gb)"/>`)} />
      <Sp x={-60} y={226} w={W + 120} h={52} style={{ background: 'linear-gradient(#5B2A63, #3A1B4E)' }} />
      <Sp x={X - 104} y={228} w={228} h={20} art={at(`<ellipse cx="114" cy="8" rx="114" ry="10" fill="#1E0F33" opacity=".5"/>`)} />
      <Sp
        x={X - 103}
        y={top}
        w={218}
        h={92}
        art={at(
          `<rect x="22" y="80" width="18" height="9" rx="3" fill="#3A1B4E"/><rect x="166" y="80" width="18" height="9" rx="3" fill="#3A1B4E"/>` +
            `<rect x="6" y="0" width="206" height="82" rx="20" fill="#C79A86"/><rect x="0" y="0" width="206" height="83" rx="20" fill="url(#$cd)"/><rect x="8" y="8" width="190" height="67" rx="13" fill="#2A1638"/>`,
        )}
      >
        <span className="find-clock">
          {cells.map((c, i) => {
            if (c.k === 'gap') return <i key={i} style={{ width: cw * 0.22 }} />
            if (c.k === 'dot')
              return (
                <i key={i} className="is-dot" style={{ width: cw * 0.3 }}>
                  {c.c}
                </i>
              )
            return (
              <b key={i} data-m="flip" data-i={n++} style={{ width: cw, height: ch, fontSize: r1(c.k === 'sign' && c.c.length > 1 ? cw * 0.5 : Math.min(36, cw * 1.16)) }}>
                {c.c}
              </b>
            )
          })}
        </span>
      </Sp>
    </>
  )
}

/** Горка мелочи: монет ровно столько, сколько покупок (очень много — одна за несколько). */
function Heap({ n, a }: { n: number; a: ArtProps }) {
  const { id, W, t } = a
  const at = (s: string) => s.replace(/\$/g, id)
  const count = n > 150 ? Math.round(n / Math.ceil(n / 150)) : n
  let base = 1
  while ((base * (base + 1)) / 2 < count) base++
  const rows: number[] = []
  let left = count
  for (let b = base; left > 0; b--) {
    rows.push(Math.min(b, left))
    left -= b
  }
  const d = Math.min(40, (W - 36) / base, 150 / (1 + 0.87 * (rows.length - 1)))
  const metal = ['g', 'c', 'k', 'g', 'k', 'c', 'g', 'g', 'k', 'c', 'k']
  const prints: Record<string, string> = {
    g: print(t, 'coin-g', 20, 20, () => coin('url(#$gd)', '#B96F1F', '#FFEDBE'), 0, 0),
    c: print(t, 'coin-c', 20, 20, () => coin('url(#$cd)', t.shade, '#FFFFFF'), 0, 0),
    k: print(t, 'coin-k', 20, 20, () => down('$kd', [0, '#F0A070'], [0.5, '#D9774A'], [1, '#A34B2A']) + coin('url(#$kd)', '#8C3F22', '#F7B48C'), 0, 0),
  }
  let seen = 0
  return (
    <>
      <Sp x={W / 2 - (base * d) / 2 - 6} y={244} w={base * d + 34} h={24} art={at(`<ellipse cx="${(base * d + 34) / 2}" cy="11" rx="${(base * d + 34) / 2}" ry="11" fill="url(#$s)"/>`)} />
      {rows.map((c, r) => {
        const y = 256 - d - r * d * 0.87
        // Неполный верхний ряд стоит в лунках нижнего, ближе к середине.
        const slot = (base - r - c) >> 1
        const x = W / 2 - (base * d) / 2 + (r * d) / 2 + slot * d
        return (
          <Sp key={r} x={r1(x)} y={r1(y)} w={r1(c * d)} h={r1(d)} m="land" i={r}>
            {Array.from({ length: c }, (_, i) => {
              const k = metal[(seen++ * 7 + r * 3) % metal.length]
              return <Print key={i} src={prints[k]} x={r1(i * d)} w={20} h={20} s={d / 20} edge={0} turn={((seen * 47) % 60) - 30} />
            })}
          </Sp>
        )
      })}
    </>
  )
}
const coin = (face: string, edge: string, shine: string) =>
  `<circle cx="10" cy="10" r="9.8" fill="${edge}"/><circle cx="9.7" cy="9.6" r="9.2" fill="${face}"/><circle cx="9.9" cy="9.9" r="6.3" fill="none" stroke="${edge}" stroke-width="1" opacity=".55"/><path d="M3.2 7.200A7.2 7.2 0 0 1 8.6 2.5" stroke="${shine}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".9"/>`

/** Тихая вода и пирамидка из камней: камень — день без трат. */
function Cairn({ n, a }: { n: number; a: ArtProps }) {
  const { id, W, t } = a
  const at = (s: string) => s.replace(/\$/g, id)
  const piles = Math.min(4, Math.ceil(n / 8))
  const per = Math.ceil(n / piles)
  const col = (W - 20) / piles
  const fills = ['cb', 'mb', 'gb', 'cb', 'db', 'mb', 'cb', 'gb']
  const out: ReactNode[] = []
  let k = 0
  for (let q = 0; q < piles; q++) {
    const c = Math.min(per, n - per * q)
    const cx = 10 + col * (q + 0.5)
    const full = Math.min(col * 0.86, 128)
    const h = Math.min(40, 146 / (per * 0.9))
    out.push(
      <Sp
        key={'w' + q}
        x={cx - full * 0.85}
        y={226}
        w={full * 1.7}
        h={40}
        box={[170, 40]}
        art={at(
          `<ellipse cx="85" cy="20" rx="84" ry="16" fill="none" stroke="${t.pale}" stroke-width="1.5" opacity=".28"/><ellipse cx="85" cy="20" rx="66" ry="11.5" fill="none" stroke="${t.pale}" stroke-width="1.8" opacity=".45"/><ellipse cx="88" cy="20" rx="54" ry="9" fill="url(#$s)"/>`,
        )}
      />,
    )
    let y = 252
    for (let i = 0; i < c; i++) {
      const w = full * (1 - (i / Math.max(4, per + 1)) * 0.72) * (i % 2 ? 0.9 : 1)
      const hh = h * (i === 0 ? 1.1 : 1 - i * 0.02)
      y -= hh * 0.9
      const dx = [0, 5, -4, 3, -5, 4, -2, 3][i % 8] * (w / 90)
      const s = i % 2 ? 1 : -1
      // Галька: неровный овал, у каждого камня свой наклон.
      out.push(
        <Sp
          key={q + '-' + i}
          x={r1(cx - w / 2 + dx)}
          y={r1(y)}
          w={r1(w)}
          h={r1(hh)}
          m="stone"
          i={k++}
          style={{ zIndex: i }}
          art={at(
            p(
              s > 0
                ? `M${r1(w * 0.02)} ${r1(hh * 0.55)}C${r1(w * 0.02)} ${r1(hh * 0.12)} ${r1(w * 0.3)} 0 ${r1(w * 0.56)} 0C${r1(w * 0.86)} 0 ${w} ${r1(hh * 0.3)} ${w} ${r1(hh * 0.58)}C${w} ${r1(hh * 0.9)} ${r1(w * 0.78)} ${hh} ${r1(w * 0.48)} ${hh}C${r1(w * 0.18)} ${hh} ${r1(w * 0.02)} ${r1(hh * 0.9)} ${r1(w * 0.02)} ${r1(hh * 0.55)}Z`
                : `M0 ${r1(hh * 0.6)}C0 ${r1(hh * 0.26)} ${r1(w * 0.18)} ${r1(hh * 0.02)} ${r1(w * 0.46)} 0C${r1(w * 0.76)} 0 ${r1(w * 0.99)} ${r1(hh * 0.16)} ${r1(w * 0.99)} ${r1(hh * 0.54)}C${r1(w * 0.99)} ${r1(hh * 0.88)} ${r1(w * 0.8)} ${hh} ${r1(w * 0.52)} ${hh}C${r1(w * 0.2)} ${hh} 0 ${r1(hh * 0.94)} 0 ${r1(hh * 0.6)}Z`,
              u(fills[(i + q * 3) % fills.length]),
            ),
          )}
        />,
      )
    }
  }
  return <>{out}</>
}

/** Пустой кошель и место для монеты: доход ещё не записан. */
function Purse({ a }: { a: ArtProps }) {
  const { id, W, t } = a
  const at = (s: string) => s.replace(/\$/g, id)
  const X = W / 2
  return (
    <>
      <Sp x={X - 78} y={240} w={180} h={28} art={at(`<ellipse cx="90" cy="13" rx="90" ry="13" fill="url(#$s)"/>`)} />
      <Sp
        x={X - 76}
        y={150}
        w={156}
        h={106}
        art={at(
          `<ellipse cx="76" cy="24" rx="58" ry="17" fill="${t.dark}"/><path d="M18 24C18 2 134 2 134 24" fill="none" stroke="url(#$g)" stroke-width="7" stroke-linecap="round"/>` +
            p('M17 25C-12 52 -4 104 30 105H122C156 104 164 52 135 25Q76 58 17 25Z', u('cd')) +
            `<path d="M40 48Q36 74 44 96M76 53V99M112 48Q116 74 108 96" stroke="${t.shade}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>` +
            `<path d="M17 25Q76 60 135 25" fill="none" stroke="url(#$g)" stroke-width="8" stroke-linecap="round"/><circle cx="70" cy="3" r="7" fill="url(#$gb)"/><circle cx="83" cy="41" r="7.5" fill="url(#$gb)"/>`,
        )}
      />
      <Sp
        x={X - 25}
        y={96}
        w={50}
        h={50}
        m="float"
        art={`<circle cx="25" cy="25" r="22.5" fill="#fff" fill-opacity=".14" stroke="#FFF6E6" stroke-width="3" stroke-dasharray="7.2 6.938" stroke-linecap="round"/><path d="M25 16V34M16 25H34" stroke="#FFF6E6" stroke-width="4.5" stroke-linecap="round"/>`}
      />
    </>
  )
}

/* ---------- Движение ---------- */

const EASE = 'cubic-bezier(.22,.8,.32,1)'
const FALL = 'cubic-bezier(.5,0,.9,.6)'
type Frames = [Keyframe[], ms: number, step: number]

/**
 * `in` — собирается с нуля (карточка только что появилась вместе с блоком), `wake` —
 * оживает с места: её край уже был виден рядом, и пропадать ей нельзя.
 */
const MOVES: Record<Motion, { in: Frames; wake: Frames }> = {
  hop: {
    in: [[{ transform: 'translateY(-34px)', opacity: 0, easing: FALL }, { transform: 'none', opacity: 1, offset: 0.45 }, { transform: 'scale(1.06,.9)', offset: 0.6, easing: EASE }, { transform: 'none' }], 420, 42],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'scale(1.06,.9)', offset: 0.2, easing: EASE }, { transform: 'translateY(-11px)', offset: 0.5, easing: FALL }, { transform: 'scale(1.04,.94)', offset: 0.8, easing: EASE }, { transform: 'none' }], 440, 38],
  },
  rise: {
    in: [[{ transform: 'translateY(100%)', easing: EASE }, { transform: 'none' }], 560, 70],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'translateY(26px)', offset: 0.3, easing: EASE }, { transform: 'none' }], 620, 60],
  },
  land: {
    in: [[{ transform: 'translateY(-70px)', opacity: 0, easing: FALL }, { transform: 'none', opacity: 1, offset: 0.62 }, { transform: 'scale(1.03,.94)', offset: 0.74, easing: EASE }, { transform: 'none' }], 420, 70],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'translateY(-9px)', offset: 0.4, easing: FALL }, { transform: 'scale(1.02,.95)', offset: 0.75, easing: EASE }, { transform: 'none' }], 420, 60],
  },
  rock: {
    in: [[{ transform: 'rotate(0)', offset: 0 }, { transform: 'rotate(0)', offset: 0.2, easing: EASE }, { transform: 'rotate(-7deg)', offset: 0.4, easing: 'ease-in-out' }, { transform: 'rotate(4deg)', offset: 0.68, easing: 'ease-in-out' }, { transform: 'rotate(-1.6deg)', offset: 0.85, easing: 'ease-in-out' }, { transform: 'rotate(0)' }], 1250, 0],
    wake: [[{ transform: 'none', easing: 'ease-in-out' }, { transform: 'rotate(-6deg)', offset: 0.28, easing: 'ease-in-out' }, { transform: 'rotate(4deg)', offset: 0.58, easing: 'ease-in-out' }, { transform: 'rotate(-1.6deg)', offset: 0.82, easing: 'ease-in-out' }, { transform: 'none' }], 1100, 0],
  },
  lamp: {
    in: [[{ transform: 'scale(.4)', opacity: 0, easing: EASE }, { transform: 'scale(1.14)', opacity: 1, offset: 0.6, easing: EASE }, { transform: 'none' }], 460, 110],
    wake: [[{ transform: 'none', opacity: 1 }, { transform: 'scale(.72)', opacity: 0.25, offset: 0.3, easing: EASE }, { transform: 'scale(1.14)', opacity: 1, offset: 0.7, easing: EASE }, { transform: 'none' }], 560, 100],
  },
  print: {
    in: [[{ transform: 'translateY(100%)', easing: 'cubic-bezier(.3,.3,.3,1)' }, { transform: 'none' }], 780, 0],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'translateY(34%)', offset: 0.3, easing: 'cubic-bezier(.3,.3,.3,1)' }, { transform: 'none' }], 860, 0],
  },
  flip: {
    in: [[{ transform: 'perspective(160px) rotateX(-92deg)', easing: EASE }, { transform: 'perspective(160px) rotateX(14deg)', offset: 0.7, easing: EASE }, { transform: 'none' }], 440, 85],
    wake: [[{ transform: 'none', easing: FALL }, { transform: 'perspective(160px) rotateX(88deg)', offset: 0.4 }, { transform: 'perspective(160px) rotateX(-88deg)', offset: 0.41, easing: EASE }, { transform: 'none' }], 520, 80],
  },
  stone: {
    in: [[{ transform: 'translateY(-46px)', opacity: 0, easing: FALL }, { transform: 'none', opacity: 1, offset: 0.5 }, { transform: 'rotate(1.6deg)', offset: 0.68, easing: EASE }, { transform: 'none' }], 480, 85],
    wake: [[{ transform: 'none', easing: 'ease-in-out' }, { transform: 'translateX(-3px) rotate(-2deg)', offset: 0.35, easing: 'ease-in-out' }, { transform: 'translateX(2px) rotate(1.4deg)', offset: 0.7, easing: 'ease-in-out' }, { transform: 'none' }], 760, 40],
  },
  sun: {
    in: [[{ transform: 'translateY(76px)', easing: EASE }, { transform: 'none' }], 1000, 0],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'translateY(40px)', offset: 0.25, easing: EASE }, { transform: 'none' }], 1100, 0],
  },
  bite: {
    in: [[{ transform: 'translateX(-60px) rotate(-38deg)', opacity: 0, easing: EASE }, { transform: 'rotate(5deg)', opacity: 1, offset: 0.62, easing: 'ease-in-out' }, { transform: 'none' }], 760, 0],
    wake: [[{ transform: 'none', easing: 'ease-in-out' }, { transform: 'rotate(-9deg)', offset: 0.32, easing: 'ease-in-out' }, { transform: 'rotate(4deg)', offset: 0.7, easing: 'ease-in-out' }, { transform: 'none' }], 760, 0],
  },
  float: {
    in: [[{ transform: 'translateY(16px) scale(.5)', opacity: 0, easing: EASE }, { transform: 'none' }], 520, 60],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'translateY(9px) scale(.92)', offset: 0.3, easing: EASE }, { transform: 'translateY(-4px)', offset: 0.7, easing: EASE }, { transform: 'none' }], 700, 50],
  },
  swell: {
    in: [[{ transform: 'scale(1.5)', opacity: 0, easing: EASE }, { transform: 'scale(.94)', opacity: 1, offset: 0.7, easing: EASE }, { transform: 'none' }], 620, 0],
    wake: [[{ transform: 'none', easing: EASE }, { transform: 'scale(1.18)', offset: 0.35, easing: EASE }, { transform: 'scale(.95)', offset: 0.75, easing: EASE }, { transform: 'none' }], 620, 0],
  },
}

/** Один раз оживить рисунок карточки. Конечный вид уже стоит в DOM: анимация снимается и ничего не оставляет. */
export function playArt(card: Element, how: 'in' | 'wake') {
  if (reducedMotion() || isLowEnd()) return
  const parts = [...card.querySelectorAll<HTMLElement>('[data-m]')]
  const last = Math.max(1, ...parts.map((el) => (Number(el.dataset.i) || 0)))
  for (const el of parts) {
    const [frames, duration, step] = MOVES[el.dataset.m as Motion][how]
    // Длинная очередь — чаще: всё вместе не дольше секунды с небольшим.
    el.animate(frames, { duration, delay: (Number(el.dataset.i) || 0) * Math.min(step, 640 / last), fill: 'backwards' })
  }
}
