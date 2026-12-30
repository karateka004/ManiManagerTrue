/**
 * Итоги месяца и года картинкой для истории Telegram (ленивый модуль).
 *
 * На картинке — только счёт и доли: записи, дни, серия, уровень, проценты
 * категорий. Денежных сумм нет: это публичная история, и правило проекта то же,
 * что у рейтинга. Рисунок — вечерний городок катсцены (rankscene/art): кот на крыше
 * смотрит на монету. Рисуем на canvas 1080×1920, держимся подальше от краёв —
 * сверху Telegram кладёт шапку, снизу поле ответа.
 */
import type { Transaction } from '../store/transactions'
import type { Category } from '../store/categories'
import { parseDay } from './day'
import { BOT_USERNAME, isBackendConfigured } from './api'
import { openStory } from './openStory'
import { canShareToStory } from './telegram'
import * as art from '../components/rankscene/art'

export interface StoryData {
  title: string
  subtitle: string
  stats: { n: string; label: string }[]
  shareTitle: string
  shares: { name: string; color: string; pct: number }[]
  footer: string
}

type Lang = 'ru' | 'en'
const MONTHS = {
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
const T = {
  ru: {
    month: (m: string) => `Мой ${m}`,
    year: (y: number) => `Мой ${y}`,
    sub: 'итоги в Кошеле',
    records: ['запись', 'записи', 'записей'],
    days: ['день с\u00A0учётом', 'дня с\u00A0учётом', 'дней с\u00A0учётом'],
    free: ['день без\u00A0трат', 'дня без\u00A0трат', 'дней без\u00A0трат'],
    streak: 'рекорд серии',
    level: 'уровень',
    where: 'Куда уходили деньги',
    other: 'Остальное',
    footer: 'Веду бюджет в Кошеле',
  },
  en: {
    month: (m: string) => `My ${m}`,
    year: (y: number) => `My ${y}`,
    sub: 'a look back with Koshel',
    records: ['entry', 'entries', 'entries'],
    days: ['day tracked', 'days tracked', 'days tracked'],
    free: ['no-spend day', 'no-spend days', 'no-spend days'],
    streak: 'best streak',
    level: 'level',
    where: 'Where the money went',
    other: 'Other',
    footer: 'I budget with Koshel',
  },
}

interface Source {
  transactions: Transaction[]
  categories: Category[]
  currency: string
  lang: Lang
  bestStreak: number
  level: number
  catName: (id: string, fallback: string) => string
}

/**
 * Данные карточки за отрезок [from, to). Доли — по расходам в основной валюте
 * (разные валюты не складываются), без корректировок баланса. null — записей мало.
 */
function build(src: Source, from: number, to: number, title: string, monthly: boolean): StoryData | null {
  const t = T[src.lang]
  const days = new Set<number>()
  const spendDays = new Set<number>()
  const byCat = new Map<string, number>()
  let records = 0
  let total = 0
  let first = Infinity
  for (const tx of src.transactions) {
    if (tx.adjust) continue
    const d = parseDay(tx.date)
    if (d < first) first = d
    if (!(d >= from && d < to)) continue
    records++
    days.add(d)
    if (tx.type !== 'expense') continue
    spendDays.add(d)
    if ((tx.currency ?? src.currency) !== src.currency) continue
    byCat.set(tx.categoryId, (byCat.get(tx.categoryId) ?? 0) + tx.amount)
    total += tx.amount
  }
  if (records < 5) return null
  const fmt = (n: number) => n.toLocaleString(src.lang === 'en' ? 'en-US' : 'ru-RU')
  const sorted = [...byCat].sort((a, b) => b[1] - a[1])
  const shares = sorted.slice(0, 3).map(([id, sum]) => {
    const c = src.categories.find((x) => x.id === id)
    return { name: src.catName(id, c?.name ?? id), color: c?.color ?? '#8A968F', pct: total > 0 ? Math.round((sum / total) * 100) : 0 }
  })
  const rest = 100 - shares.reduce((a, s) => a + s.pct, 0)
  if (sorted.length > 3 && rest > 0) shares.push({ name: t.other, color: '#43347A', pct: rest })
  // Дни до начала учёта — не «без трат»: пришёл 20-го, и считаем с 20-го.
  const span = Math.round((Math.min(to, Date.now()) - Math.max(from, first)) / 864e5)
  const rules = new Intl.PluralRules(src.lang)
  const count = (n: number, [one, few, many]: string[]) => {
    const form = rules.select(n)
    return { n: fmt(n), label: form === 'one' ? one : form === 'few' ? few : many }
  }
  const stats = [
    count(records, t.records),
    count(days.size, t.days),
    monthly ? count(Math.max(0, span - spendDays.size), t.free) : { n: fmt(src.bestStreak), label: t.streak },
    { n: String(src.level), label: t.level },
  ]
  return { title, subtitle: t.sub, stats, shareTitle: t.where, shares: shares.filter((s) => s.pct > 0), footer: t.footer }
}

/** Итоги месяца, начинающегося в `monthStart` (местная полночь первого числа). */
export function monthStory(src: Source, monthStart: number): StoryData | null {
  const d = new Date(monthStart)
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime()
  return build(src, monthStart, to, T[src.lang].month(MONTHS[src.lang][d.getMonth()]), true)
}

/** Итоги года (идущего — по сегодня). */
export function yearStory(src: Source, year: number): StoryData | null {
  return build(src, new Date(year, 0, 1).getTime(), new Date(year + 1, 0, 1).getTime(), T[src.lang].year(year), false)
}

const W = 1080
const H = 1920
const FONT = '"Manrope Variable", Manrope, system-ui, sans-serif'
const INK = '#120A24'

/** Текст, ужатый по ширине: длинное название не вылезает за край. */
function fitText(c: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, min = 0.55): number {
  let s = size
  for (; s > size * min; s -= 2) {
    c.font = `${weight} ${s}px ${FONT}`
    if (c.measureText(text).width <= maxW) break
  }
  return s
}

function ellipsize(c: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (c.measureText(text).width <= maxW) return text
  let s = text
  while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1)
  return s + '…'
}

/** Нарисовать карточку. Возвращает JPEG. */
export async function renderStory(data: StoryData): Promise<Blob> {
  try {
    await Promise.all([document.fonts.load(`800 100px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)])
  } catch {
    /* системный шрифт — тоже картинка */
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')!
  /** Слой катсцены — на своё место, вдвое крупнее. */
  const put = (paint: art.Painter, x: number, y: number, w: number, h: number) => {
    c.save()
    c.translate(x, y)
    c.scale(2, 2)
    paint(c, w, h)
    c.restore()
  }
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }

  // Вечер над городком: та же палитра, что внизу «Пути» и в катсцене.
  const sky = c.createLinearGradient(0, 0, 0, 1440)
  ;['#1F1445', '#3F2A70', '#7A4A80', '#E09A7C'].forEach((color, i) => sky.addColorStop([0, 0.45, 0.78, 1][i], color))
  c.fillStyle = sky
  c.fillRect(0, 0, W, H)
  put(art.stars(7, 90, 2), 0, 0, W / 2, 420)
  // Монета вместо луны: лучи и плоский круг — за ней.
  const mx = 896
  const my = 256
  c.fillStyle = 'rgba(255,255,255,.045)'
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    c.moveTo(mx, my)
    c.arc(mx, my, 1500, ((i - 0.25) / 8) * Math.PI, ((i + 0.25) / 8) * Math.PI)
  }
  c.fill()
  c.fillStyle = 'rgba(255,255,255,.08)'
  c.beginPath()
  c.arc(mx, my, 144, 0, Math.PI * 2)
  c.fill()
  put(art.coinFace, mx - 90, my - 90, 90, 90)

  put(art.roofs({ seed: 4, top: 40, jitter: 22, width: [22, 32], tones: ['#8A5C92', '#764C84', '#67407A', '#67407A'], lit: 0.2, win: 4 }), 0, 1210, W / 2, 380)
  put(art.roofs({ seed: 11, top: 52, jitter: 24, width: [40, 52], tones: ['#A57AA0', '#6F4B7E', '#8C3F56', '#D9776A'], lit: 0.4, win: 7 }), 0, 1262, W / 2, 380)
  put(art.roofs({ seed: 31, top: 70, jitter: 18, width: [80, 96], tones: ['#3A2560', '#271745', '#1B1032', '#4C3177'], lit: 0.36, win: 11, cat: [INK, '#33204F'] }), 0, 1300, W / 2, 380)

  const PAD = 84
  const text = (s: string, x: number, y: number, weight: number, size: number, color: string) => {
    c.font = `${weight} ${size}px ${FONT}`
    c.fillStyle = color
    c.fillText(s, x, y)
  }
  text(data.subtitle, PAD, 306, 700, 44, '#FFD27A')
  text(data.title, PAD, 462, 800, fitText(c, data.title, 800, 150, W - PAD * 2), '#fff')

  // Счёт — одной доской, две строки по два.
  const BW = W - PAD * 2
  box(PAD + 14, 520 + 14, BW, 364, 40, 'rgba(11,10,26,.28)')
  box(PAD, 520, BW, 364, 40, '#2A1B55')
  c.fillStyle = 'rgba(255,255,255,.1)'
  c.fillRect(PAD + 40, 701, BW - 80, 3)
  data.stats.slice(0, 4).forEach((s, i) => {
    const x = PAD + 44 + (i % 2) * (BW / 2)
    const y = 520 + Math.floor(i / 2) * 182
    text(s.n, x, y + 100, 800, fitText(c, s.n, 800, 96, BW / 2 - 72), i === 0 ? '#FFD27A' : '#fff')
    text(s.label, x, y + 148, 600, fitText(c, s.label, 600, 36, BW / 2 - 72), 'rgba(255,255,255,.75)')
  })

  // Доли — одной полосой, подписи под ней в два столбца.
  if (data.shares.length) {
    text(data.shareTitle, PAD, 962, 800, 44, '#fff')
    const total = data.shares.reduce((a, s) => a + s.pct, 0)
    const room = BW - 6 * (data.shares.length - 1)
    let x = PAD
    c.save()
    c.beginPath()
    c.roundRect(PAD, 990, BW, 52, 16)
    c.clip()
    data.shares.forEach((s) => {
      const w = (room * s.pct) / total
      c.fillStyle = s.color
      c.fillRect(x, 990, w, 52)
      c.fillStyle = 'rgba(0,0,0,.16)'
      c.fillRect(x, 1026, w, 16)
      x += w + 6
    })
    c.restore()
    data.shares.forEach((s, i) => {
      const lx = PAD + (i % 2) * (BW / 2 + 16)
      const ly = 1102 + Math.floor(i / 2) * 58
      box(lx, ly - 27, 28, 28, 9, s.color)
      const pct = `${s.pct}\u00A0%`
      c.font = `800 40px ${FONT}`
      const pw = c.measureText(pct).width
      const room = BW / 2 - 76 - pw
      const size = fitText(c, s.name, 600, 40, room, 0.8)
      const name = ellipsize(c, s.name, room)
      text(name, lx + 44, ly, 600, size, '#fff')
      const nw = c.measureText(name).width
      text(pct, lx + 58 + nw, ly, 800, 40, '#fff')
    })
  }

  // Подпись — на тёмных крышах, выше поля ответа Telegram.
  c.fillStyle = INK
  c.fill(new Path2D(`M0 1462C300 1424 620 1476 ${W} 1448V${H}H0z`))
  c.textAlign = 'center'
  text(data.footer, W / 2, 1524, 800, 46, '#fff')
  text(`@${BOT_USERNAME}`, W / 2, 1576, 600, 38, 'rgba(255,255,255,.75)')

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/jpeg', 0.9),
  )
}

/**
 * Нарисовать, отдать воркеру (адрес на час) и открыть редактор историй.
 * false — не получилось (сеть, старый клиент): вызывающий скажет тостом.
 */
export async function shareStory(data: StoryData, lang: Lang): Promise<boolean> {
  if (!canShareToStory() || !isBackendConfigured()) return false
  try {
    return await openStory(await renderStory(data), `${data.title}\u00A0— ${lang === 'en' ? 'tracked in Koshel' : 'веду бюджет в Кошеле'}`, lang === 'en' ? 'Open Koshel' : 'Открыть Кошель')
  } catch {
    return false
  }
}
