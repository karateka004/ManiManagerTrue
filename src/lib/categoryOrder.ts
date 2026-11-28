import type { Category, CategoryKind } from '../store/categories'
import { parseDay } from './day'

/** Окно «частых» категорий умного порядка. */
const WINDOW_DAYS = 90
/** Меньше записей — порядок по умолчанию: два случайных кофе не повод двигать сетку. */
const MIN_RECORDS = 5

/** Сколько раз каждая категория этого вида встречалась за последние 90 дней. */
export function categoryUsage(
  transactions: readonly { type: CategoryKind; categoryId: string; date: string }[],
  kind: CategoryKind,
  now = Date.now(),
): Map<string, number> {
  const since = now - WINDOW_DAYS * 864e5
  const out = new Map<string, number>()
  for (const t of transactions) {
    if (t.type !== kind) continue
    const at = parseDay(t.date)
    if (!(at >= since)) continue
    out.set(t.categoryId, (out.get(t.categoryId) ?? 0) + 1)
  }
  return out
}

/**
 * Порядок плиток в шторке записи (2.14). Есть свой порядок (перетаскивали) —
 * он; категории, которых в нём нет (созданные позже), — в конце, как в списке.
 * Нет — «умный»: частые за 90 дней впереди, при равенстве — порядок списка.
 */
export function orderCategories(cats: Category[], order: readonly string[], usage: Map<string, number>): Category[] {
  const pos = new Map<string, number>()
  order.forEach((id, i) => pos.set(id, i))
  if (cats.some((c) => pos.has(c.id))) {
    const idx = (c: Category) => pos.get(c.id) ?? Infinity
    return cats
      .map((c, i) => ({ c, i }))
      .sort((a, b) => idx(a.c) - idx(b.c) || a.i - b.i)
      .map((x) => x.c)
  }
  let total = 0
  for (const n of usage.values()) total += n
  if (total < MIN_RECORDS) return cats
  return cats
    .map((c, i) => ({ c, i, n: usage.get(c.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.c)
}

/**
 * Краска карточки операции цветом категории: градиент цвета, притемнённого к
 * низу, и текст — белый или тёмный, смотря что контрастнее (жёлтый и пастельные
 * доходы с белым текстом не читались).
 */
export function cardPaint(hex: string): { background: string; color: string; dark: boolean } | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const at = (f: number) => `rgb(${rgb.map((v) => Math.round(v * f)).join(' ')})`
  // Контраст считаем по самому светлому месту градиента — там текст.
  const lin = (v: number) => {
    const c = (v * 0.92) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
  const vsWhite = 1.05 / (L + 0.05)
  const vsInk = (L + 0.05) / 0.0574 // #141614
  const dark = vsInk > vsWhite
  return { background: `linear-gradient(140deg, ${at(0.92)}, ${at(0.66)})`, color: dark ? '#141614' : '#FFFFFF', dark }
}
