/**
 * Итоги месяца и года картинкой для истории Telegram (ленивый модуль).
 *
 * На картинке — только счёт и доли: записи, дни, серия, уровень, проценты
 * категорий. Денежных сумм нет: это публичная история, и правило проекта то же,
 * что у рейтинга. Рисуем на canvas 1080×1920, держимся подальше от краёв —
 * сверху Telegram кладёт шапку, снизу поле ответа.
 */
import type { Transaction } from '../store/transactions'
import type { Category } from '../store/categories'
import { parseDay } from './day'
import { BOT_USERNAME, WORKER_URL, isBackendConfigured } from './api'
import { canShareToStory, tg } from './telegram'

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
    records: 'записей',
    days: 'дней с учётом',
    free: 'дней без трат',
    streak: 'рекорд серии',
    level: 'уровень',
    where: 'Куда уходили деньги',
    other: 'Остальное',
    footer: 'Веду бюджет в Кошеле',
  },
  en: {
    month: (m: string) => `My ${m}`,
    year: (y: number) => `My ${y}`,
    sub: 'recap in Koshel',
    records: 'entries',
    days: 'days tracked',
    free: 'no-spend days',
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
  for (const tx of src.transactions) {
    if (tx.adjust) continue
    const d = parseDay(tx.date)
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
  if (sorted.length > 3 && rest > 0) shares.push({ name: t.other, color: '#6B736E', pct: rest })
  const span = Math.round((Math.min(to, Date.now()) - from) / 864e5)
  const stats = [
    { n: fmt(records), label: t.records },
    { n: fmt(days.size), label: t.days },
    monthly ? { n: fmt(Math.max(0, span - spendDays.size)), label: t.free } : { n: fmt(src.bestStreak), label: t.streak },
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

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

/** Текст, ужатый по ширине: длинное название не вылезает за край. */
function fitText(c: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number): number {
  let s = size
  for (; s > size * 0.55; s -= 2) {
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
  const accent = data.shares[0]?.color ?? '#3CA37B'

  // Фон: тёмный, зелёное свечение сверху и цвет главной категории снизу.
  c.fillStyle = '#0E0F0E'
  c.fillRect(0, 0, W, H)
  const glow = (x: number, y: number, r: number, color: string, a: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.globalAlpha = a
    c.fillStyle = g
    c.fillRect(0, 0, W, H)
    c.globalAlpha = 1
  }
  glow(140, 260, 900, '#3CA37B', 0.42)
  glow(980, 1500, 860, accent, 0.3)

  const PAD = 84
  // Марка.
  c.fillStyle = '#3CA37B'
  c.beginPath()
  c.arc(PAD + 34, 250, 34, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#fff'
  roundRect(c, PAD + 16, 236, 36, 28, 7)
  c.fill()
  c.fillStyle = '#3CA37B'
  c.beginPath()
  c.arc(PAD + 43, 250, 5, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = 'rgba(255,255,255,0.92)'
  c.font = `800 44px ${FONT}`
  c.textBaseline = 'middle'
  c.fillText(data.footer.includes('Koshel') ? 'Koshel' : 'Кошель', PAD + 88, 252)

  // Заголовок.
  c.textBaseline = 'alphabetic'
  c.fillStyle = '#fff'
  const ts = fitText(c, data.title, 800, 150, W - PAD * 2)
  c.font = `800 ${ts}px ${FONT}`
  c.fillText(data.title, PAD, 460)
  c.fillStyle = 'rgba(255,255,255,0.6)'
  c.font = `600 46px ${FONT}`
  c.fillText(data.subtitle, PAD + 4, 530)

  // Плитки 2×2.
  const gap = 28
  const tw = (W - PAD * 2 - gap) / 2
  const th = 206
  data.stats.slice(0, 4).forEach((s, i) => {
    const x = PAD + (i % 2) * (tw + gap)
    const y = 610 + Math.floor(i / 2) * (th + gap)
    c.fillStyle = 'rgba(255,255,255,0.08)'
    roundRect(c, x, y, tw, th, 44)
    c.fill()
    c.strokeStyle = 'rgba(255,255,255,0.1)'
    c.lineWidth = 2
    c.stroke()
    c.fillStyle = '#fff'
    const ns = fitText(c, s.n, 800, 104, tw - 72)
    c.font = `800 ${ns}px ${FONT}`
    c.fillText(s.n, x + 36, y + 116)
    c.fillStyle = 'rgba(255,255,255,0.62)'
    c.font = `600 38px ${FONT}`
    c.fillText(ellipsize(c, s.label, tw - 72), x + 36, y + 168)
  })

  // Доли категорий.
  let y = 610 + 2 * th + gap + 92
  if (data.shares.length) {
    c.fillStyle = 'rgba(255,255,255,0.62)'
    c.font = `700 40px ${FONT}`
    c.fillText(data.shareTitle, PAD, y)
    y += 54
    const max = Math.max(...data.shares.map((s) => s.pct), 1)
    for (const s of data.shares) {
      c.font = `700 44px ${FONT}`
      c.fillStyle = '#fff'
      const pct = `${s.pct}%`
      const pw = c.measureText(pct).width
      c.fillText(ellipsize(c, s.name, W - PAD * 2 - pw - 40), PAD, y + 40)
      c.fillStyle = 'rgba(255,255,255,0.8)'
      c.fillText(pct, W - PAD - pw, y + 40)
      c.fillStyle = 'rgba(255,255,255,0.1)'
      roundRect(c, PAD, y + 62, W - PAD * 2, 16, 8)
      c.fill()
      c.fillStyle = s.color
      roundRect(c, PAD, y + 62, Math.max(16, ((W - PAD * 2) * s.pct) / max), 16, 8)
      c.fill()
      y += 106
    }
  }

  // Подпись внизу — выше поля ответа Telegram.
  const fy = H - 280
  c.font = `800 44px ${FONT}`
  const fw = c.measureText(data.footer).width + 96
  c.fillStyle = '#3CA37B'
  roundRect(c, PAD, fy, fw, 96, 48)
  c.fill()
  c.fillStyle = '#fff'
  c.textBaseline = 'middle'
  c.fillText(data.footer, PAD + 48, fy + 50)
  c.fillStyle = 'rgba(255,255,255,0.55)'
  c.font = `600 38px ${FONT}`
  c.fillText(`@${BOT_USERNAME}`, PAD + 6, fy + 150)

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/jpeg', 0.9),
  )
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/**
 * Нарисовать, отдать воркеру (адрес на час) и открыть редактор историй.
 * false — не получилось (сеть, старый клиент): вызывающий скажет тостом.
 */
export async function shareStory(data: StoryData, lang: Lang): Promise<boolean> {
  if (!canShareToStory() || !isBackendConfigured()) return false
  try {
    const image = await toBase64(await renderStory(data))
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 20_000)
    const res = await fetch(`${WORKER_URL}/story`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: tg.initData, image }),
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer))
    const body = (await res.json().catch(() => null)) as { ok?: boolean; url?: string } | null
    if (!res.ok || !body?.ok || typeof body.url !== 'string' || !body.url.startsWith('https://')) return false
    const link = `https://t.me/${BOT_USERNAME}?startapp=story`
    tg.webApp!.shareToStory!(body.url, {
      text: `${data.title} — ${lang === 'en' ? 'tracked in Koshel' : 'веду бюджет в Кошеле'} ${link}`,
      widget_link: { url: link, name: lang === 'en' ? 'Open Koshel' : 'Открыть Кошель' },
    })
    return true
  } catch {
    return false
  }
}
