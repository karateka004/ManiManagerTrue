import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { selectAllCategories, useStore } from '../../store/transactions'
import { selectPurchases } from '../../store/analytics'
import type { Purchase } from '../../lib/insight-lab'
import { getCurrency, type Currency } from '../../lib/currencies'
import { formatDay, formatMoney } from '../../lib/format'
import { useCatName } from '../../lib/i18n'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { useTabActive } from '../../lib/tabActive'
import { MASK } from '../../lib/clarity'
import type { BlockProps } from './block'
import { says } from './say'
import './swarm.css'

const useSay = says({
  ru: {
    half: 'половина дешевле {sum}',
    same: 'обычная\u00A0— {sum}',
    list: 'Списком',
    mln: '\u00A0млн',
  },
  en: {
    half: 'half under {sum}',
    same: 'usually {sum}',
    list: 'As a list',
    mln: 'M',
  },
})

/** «48 покупок», «1 204 покупки». */
function purchases(lang: string, n: number, currency: Currency): string {
  const num = n.toLocaleString(getCurrency(currency).locale)
  if (lang === 'en') return num + '\u00A0' + (n === 1 ? 'purchase' : 'purchases')
  const a = n % 100
  const b = n % 10
  return num + '\u00A0' + (a > 10 && a < 20 ? 'покупок' : b === 1 ? 'покупка' : b > 1 && b < 5 ? 'покупки' : 'покупок')
}

/** Меньше — это не распределение, а несколько точек. */
const MIN = 6
/** Поле вместе с подписями крупных. */
const FIELD = 220
/** Строка подписи над роем. */
const ROW = 19
const PAD = 20
const GAP = 1.2
/** Больше — честная укладка дорожает, точки встают столбиками. */
const PACK_MAX = 700
const LAYERS = 5

const still = () => document.documentElement.classList.contains('perf-low') || matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Расчёт ---------- */

/** Порог для «половина дешевле»: медиана, поднятая до круглого. null — половины нет (все по одной цене). */
function halfUnder(sorted: number[]): { half: boolean; sum: number } {
  const n = sorted.length
  const mid = n >> 1
  const median = n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const step = 10 ** (Math.floor(Math.log10(median)) - 1)
  const below = (m: number) => sorted.filter((v) => v < m).length / n
  let m = Math.ceil(median / step - 1e-9) * step
  for (let i = 0; i < 2 && below(m) < 0.5; i++) m += step
  const share = below(m)
  if (share < 0.5 || share > 0.6) return { half: false, sum: median }
  return { half: true, sum: +m.toFixed(2) }
}

interface Dot {
  p: Purchase
  x: number
  y: number
  r: number
}

/**
 * Рой: каждый кружок стоит на своей сумме и отодвигается от середины ровно настолько, чтобы не
 * задеть соседей. Крупные — первыми, поэтому они в середине, а мелочь облепляет их. По сумме кружок
 * может сдвинуться меньше чем на радиус: рой плотнее, а на глаз место то же. x правится на месте.
 */
function pack(x: Float64Array, r: Float64Array, order: number[], width: number): { y: Float64Array; lo: number; hi: number } {
  const BIN = 10
  const bins: number[][] = Array.from({ length: Math.ceil(width / BIN) + 1 }, () => [])
  const n = x.length
  const y = new Float64Array(n)
  // Запретные отрезки очередного кружка: начала и концы, по возрастанию начал.
  const from = new Float64Array(n)
  const till = new Float64Array(n)
  const shifts = n > 160 ? [0, -0.7, 0.7] : [0, -0.35, 0.35, -0.7, 0.7, -1, 1]
  let rMax = 0
  let lo = 0
  let hi = 0
  for (const i of order) {
    const want = x[i]
    const slack = r[i] * 0.9
    const reach = r[i] + rMax + GAP + slack
    const b0 = Math.max(0, Math.floor((want - reach) / BIN))
    const b1 = Math.min(bins.length - 1, Math.floor((want + reach) / BIN))
    let best = 0
    let cost = Infinity
    for (const off of shifts) {
      const cx = want + off * slack
      let m = 0
      for (let b = b0; b <= b1; b++) {
        const bin = bins[b]
        for (let q = 0; q < bin.length; q++) {
          const j = bin[q]
          const dx = cx - x[j]
          const sum = r[i] + r[j] + GAP
          if (dx >= sum || dx <= -sum) continue
          const h = Math.sqrt(sum * sum - dx * dx)
          const a = y[j] - h
          let k = m++
          for (; k > 0 && from[k - 1] > a; k--) {
            from[k] = from[k - 1]
            till[k] = till[k - 1]
          }
          from[k] = a
          till[k] = y[j] + h
        }
      }
      // Слитые отрезки: если середина внутри одного из них — к ближнему краю.
      let at = 0
      for (let k = 0; k < m; ) {
        const a = from[k]
        let e = till[k]
        for (k++; k < m && from[k] < e; k++) if (till[k] > e) e = till[k]
        if (a < 0 && e > 0) {
          at = -a < e || (-a === e && i % 2 === 0) ? a : e
          break
        }
        if (a >= 0) break
      }
      const c = Math.abs(at) + Math.abs(off * slack) * 0.5
      if (c < cost) {
        cost = c
        best = at
        x[i] = cx
      }
      if (at === 0) break
    }
    y[i] = best
    if (best - r[i] < lo) lo = best - r[i]
    if (best + r[i] > hi) hi = best + r[i]
    if (r[i] > rMax) rMax = r[i]
    bins[Math.min(bins.length - 1, Math.max(0, Math.floor(x[i] / BIN)))].push(i)
  }
  return { y, lo, hi }
}

/** Год и всё время: точки одного размера столбиками от середины вверх и вниз. */
function stack(x: Float64Array, width: number, maxH: number): { x: Float64Array; y: Float64Array; r: number; lo: number; hi: number } {
  const y = new Float64Array(x.length)
  const at = new Float64Array(x.length)
  for (let r = 2.6; ; r -= 0.3) {
    const pitch = 2 * r + 0.8
    const cols = new Array<number>(Math.ceil(width / pitch) + 1).fill(0)
    for (let i = 0; i < x.length; i++) cols[Math.floor(x[i] / pitch)]++
    const tallest = Math.max(...cols)
    const vy = r <= 1 ? Math.min(pitch, maxH / tallest) : pitch
    if (tallest * vy > maxH) continue
    cols.fill(0)
    let lo = 0
    let hi = 0
    for (let i = 0; i < x.length; i++) {
      const c = Math.floor(x[i] / pitch)
      const k = cols[c]++
      at[i] = (c + 0.5) * pitch
      y[i] = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * vy
      lo = Math.min(lo, y[i] - r)
      hi = Math.max(hi, y[i] + r)
    }
    return { x: at, y, r, lo, hi }
  }
}

/**
 * Чьи флажки поставить: самая крупная покупка каждого названия — «Подарки» трижды ничего не говорят.
 * Только крупные (среди верхней пятой части и не мельче четверти самой большой) и только те, к кому сверху свободный путь:
 * древко, упёршееся в чужой кружок, подписало бы его. Самую крупную подписываем всегда.
 */
function flagged(dots: Dot[], order: number[], name: (p: Purchase) => string): Dot[] {
  const seen = new Set<string>()
  const out: Dot[] = []
  for (const i of order.slice(0, Math.max(6, Math.ceil(order.length / 5)))) {
    const d = dots[i]
    if (d.p.tx.amount < dots[order[0]].p.tx.amount / 4) break
    const key = name(d.p).toLocaleLowerCase()
    if (seen.has(key)) continue
    if (out.length && dots.some((o) => o !== d && o.y < d.y && Math.abs(o.x - d.x) < o.r + 1)) continue
    seen.add(key)
    out.push(d)
    if (out.length === 3) break
  }
  return out
}

/** Подпись-флажок: древко идёт от кружка вверх, текст — слева от древка (не влез — справа). */
interface Label {
  text: string
  sum: string
  /** Где текст кончается (у флажка вправо — начинается). */
  at: number
  flip: boolean
  row: number
  /** Древко. */
  x: number
  dot: Dot
}
interface Field {
  dots: Dot[]
  /** По убыванию суммы. */
  top: Dot[]
  height: number
  /** Где кончаются подписи и начинается рой: отметки шкалы текста не режут. */
  from: number
  labels: Label[]
  ticks: { x: number; text: string }[]
  half: { x: number; text: string }
}

const FONT = (weight: number) => weight + ' 12.5px "Manrope Variable"'
let ruler: CanvasRenderingContext2D | null = null
function textWidth(s: string, font: string): number {
  ruler ??= document.createElement('canvas').getContext('2d')
  if (!ruler) return s.length * 7.5
  ruler.font = font
  return ruler.measureText(s).width
}

function tickValues(lo: number, hi: number): number[] {
  const within = (muls: number[]) => {
    const out: number[] = []
    for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)); e++)
      for (const m of muls) {
        const v = m * 10 ** e
        if (v >= lo * 0.999 && v <= hi * 1.001) out.push(+v.toPrecision(3))
      }
    return out
  }
  const tens = within([1])
  if (tens.length > 4) return tens.filter((_, i) => (tens.length - 1 - i) % 2 === 0)
  if (tens.length >= 3) return tens
  const halves = within([1, 3])
  return halves.length >= 3 ? halves : within([1, 2, 5])
}

function layout(list: Purchase[], width: number, half: number, name: (p: Purchase) => string, currency: Currency, mln: string): Field {
  const n = list.length
  const amounts = list.map((p) => p.tx.amount)
  let hi = Math.max(...amounts)
  // Одна копейка не растягивает ленту на пустые разряды.
  let lo = Math.max(Math.min(...amounts), hi / 1e5)
  if (hi / lo < 5) {
    const c = Math.sqrt(hi * lo)
    lo = c / Math.sqrt(5)
    hi = c * Math.sqrt(5)
  }
  const max = Math.max(...amounts)
  const order = amounts.map((_, i) => i).sort((a, b) => amounts[b] - amounts[a])
  const maxH = FIELD - 3 * ROW - 6
  const xs = new Float64Array(n)
  const rs = new Float64Array(n)
  const least = n < 60 ? 3.6 : n < 160 ? 2.8 : 2.1
  const span = Math.log(hi / lo)
  let left = PAD + 5
  let right = PAD + 5
  const xOf = (v: number) => left + (Math.log(Math.min(hi, Math.max(lo, v)) / lo) / span) * (width - left - right)

  let dots: Dot[]
  let loY: number
  let hiY: number
  if (n > PACK_MAX) {
    amounts.forEach((v, i) => (xs[i] = xOf(v)))
    const s = stack(xs, width, maxH)
    dots = list.map((p, i) => ({ p, x: s.x[i], y: s.y[i], r: s.r }))
    loY = s.lo
    hiY = s.hi
  } else {
    // Площадь кружка — сумма покупки: весь цвет на поле и есть все траты. Размер — какой влезет.
    let R = Math.min(30, width * 0.08)
    let min = least
    const size = () => {
      right = PAD + R
      left = PAD + Math.max(min, R * Math.sqrt(lo / max))
      amounts.forEach((v, i) => {
        xs[i] = xOf(v)
        rs[i] = Math.max(min, R * Math.sqrt(v / max))
      })
    }
    size()
    const WIN = 26
    const load = new Float64Array(Math.ceil(width / WIN) + 1)
    // Первая прикидка — по самому людному месту: дальше хватает одной-двух укладок.
    for (let i = 0; i < n; i++) load[Math.floor(xs[i] / WIN)] += (Math.PI * (rs[i] + 0.6) ** 2) / 0.6 / WIN
    const peak = Math.max(...load)
    if (peak > maxH) {
      R *= Math.sqrt(maxH / peak)
      size()
    }
    let placed = pack(xs, rs, order, width)
    for (let k = 0; k < 8 && placed.hi - placed.lo > maxH; k++) {
      const by = Math.max(0.72, Math.sqrt(maxH / (placed.hi - placed.lo)) * 0.98)
      R *= by
      min = Math.max(1.2, min * by)
      size()
      placed = pack(xs, rs, order, width)
    }
    dots = list.map((p, i) => ({ p, x: xs[i], y: placed.y[i], r: rs[i] }))
    loY = placed.lo
    hiY = placed.hi
  }
  const top = order.slice(0, 5).map((i) => dots[i])
  // Рой симметричен: самую крупную загораживают сверху, а снизу нет — переворачиваем.
  const blocked = (d: Dot, up: 1 | -1) => dots.some((o) => o !== d && o.y * up < d.y * up && Math.abs(o.x - d.x) < o.r + 1)
  if (blocked(top[0], 1) && !blocked(top[0], -1)) {
    for (const d of dots) d.y = -d.y
    ;[loY, hiY] = [-hiY, -loY]
  }

  /* До трёх крупных с разными названиями — флажками. Правый кружок поднимает свой выше: его древко проходит справа от чужих подписей. */
  const labels: Label[] = []
  const used: { row: number; from: number; to: number; x: number }[] = []
  for (const dot of flagged(dots, order, name).sort((a, b) => b.x - a.x)) {
    const full = name(dot.p)
    const text = full.length > 17 ? full.slice(0, 16).trimEnd() + '…' : full
    const sum = formatMoney(dot.p.tx.amount >= 1000 ? Math.round(dot.p.tx.amount) : dot.p.tx.amount, currency)
    const w = Math.ceil(textWidth(text, FONT(700)) + 5 + textWidth(sum, FONT(800))) + 4
    // Два соседних древка не должны сливаться в одно толстое.
    const pole = used.reduce((x, u) => (Math.abs(x - u.x) < 5 ? u.x - 5 : x), dot.x)
    const left = pole - 7 - w >= PAD ? pole - 7 - w : pole + 7
    if (left + w > width - 8) continue
    // Строка свободна, а древко не режет подписи ниже.
    const row = [0, 1, 2].find((r) => used.every((u) => (u.row === r ? left + w + 12 < u.from || left > u.to + 12 : u.row < r || pole < u.from - 3 || pole > u.to + 3)))
    if (row === undefined) continue
    used.push({ row, from: left, to: left + w, x: pole })
    labels.push({ text, sum, at: left < pole ? pole - 7 : left, flip: left > pole, row, x: pole, dot })
  }
  const rows = labels.length ? Math.max(...labels.map((l) => l.row)) + 1 : 0
  const cy = rows * ROW + (rows ? 6 : 0) - loY
  const height = Math.ceil(cy + hiY)
  for (const d of dots) d.y += cy

  // Порог из заголовка — на той же шкале, вместо ближней круглой отметки.
  const locale = getCurrency(currency).locale
  const text = (v: number) => (v >= 1e6 ? (v / 1e6).toLocaleString(locale, { maximumFractionDigits: 2 }) + mln : v.toLocaleString(locale, { maximumFractionDigits: 2 }))
  const mid = { x: xOf(half), text: text(half) }
  const ticks = tickValues(lo, hi)
    .map((v) => ({ x: xOf(v), text: text(v) }))
    .filter((t, i, all) => (i === 0 || t.x - all[i - 1].x > 44) && Math.abs(t.x - mid.x) > 46)
  return { dots, top, height, from: rows * ROW, labels, ticks, half: mid }
}

/* ---------- Рисунок ---------- */

const rgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '')
  const v = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h.slice(0, 6), 16)
  return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : [138, 150, 143]
}
/** k > 0 — к белому, k < 0 — к чёрному. */
const mix = (hex: string, k: number) => {
  const to = k > 0 ? 255 : 0
  return `rgb(${rgb(hex)
    .map((c) => Math.round(c + (to - c) * Math.abs(k)))
    .join(' ')})`
}

/** Матовый шар: свет сверху слева, тень снизу. Мелкому хватает ровного цвета. */
function ball(ctx: CanvasRenderingContext2D, d: Dot, dark: boolean) {
  const base = dark ? 0 : -0.1
  ctx.beginPath()
  ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
  if (d.r < 4.5) ctx.fillStyle = mix(d.p.color, base)
  else {
    const g = ctx.createRadialGradient(d.x - d.r * 0.35, d.y - d.r * 0.45, d.r * 0.08, d.x - d.r * 0.1, d.y - d.r * 0.15, d.r * 1.18)
    g.addColorStop(0, mix(d.p.color, 0.3 + base))
    g.addColorStop(0.5, mix(d.p.color, base || 0.001))
    g.addColorStop(1, mix(d.p.color, -0.3))
    ctx.fillStyle = g
  }
  ctx.fill()
}

function paint(canvas: HTMLCanvasElement, dots: Dot[], w: number, h: number) {
  const k = Math.min(3, window.devicePixelRatio || 1)
  canvas.width = Math.round(w * k)
  canvas.height = Math.round(h * k)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(k, k)
  const dark = document.documentElement.classList.contains('dark')
  for (const d of dots) ball(ctx, d, dark)
}

/* ---------- Блок ---------- */

let seenWidth = typeof screen === 'undefined' ? 390 : screen.width || 390

export const SwarmBlock = memo(function SwarmBlock({ o, data, on }: BlockProps) {
  const list = selectPurchases(data)
  const sorted = useMemo(() => list.map((p) => p.tx.amount).filter((v) => v > 0).sort((a, b) => a - b), [list])
  if (sorted.length < MIN) return null
  return <Swarm o={o} data={data} on={on} list={sorted.length === list.length ? list : list.filter((p) => p.tx.amount > 0)} sorted={sorted} />
})

function Swarm({ o, data, on, list, sorted }: Pick<BlockProps, 'o' | 'data' | 'on'> & { list: Purchase[]; sorted: number[] }) {
  const say = useSay()
  const lang = useStore((s) => s.lang)
  const catName = useCatName()
  const names = useMemo(() => new Map(selectAllCategories(data).map((c) => [c.id, c.name])), [data])
  const name = (p: Purchase) => p.tx.note?.trim() || catName(p.tx.categoryId, names.get(p.tx.categoryId) ?? p.tx.categoryId)

  /* Ширина — сначала по экрану (почти всегда верна), дальше по ResizeObserver: замер при
     монтировании раскладывал бы всю вкладку, а она монтируется скрытой. */
  const boxRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(seenWidth)
  useEffect(() => {
    const el = boxRef.current!
    const ro = new ResizeObserver((e) => {
      const w = Math.round(e[0].contentRect.width)
      // Скрытая вкладка отдаёт ноль — прежняя ширина ещё пригодится.
      if (w > 0) setWidth((seenWidth = w))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const { half, sum } = useMemo(() => halfUnder(sorted), [sorted])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const f = useMemo(() => (width ? layout(list, width, sum, name, o.currency, say('mln')) : null), [list, width, sum, o.currency, lang])

  /* Рисунок: один слой в покое. Чёткость — по devicePixelRatio, смена темы — перерисовка. */
  const layers = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  useLayoutEffect(() => {
    if (!f || !active) return
    const base = layers.current!.children[0] as HTMLCanvasElement
    paint(base, f.dots, width, f.height)
    let dark = document.documentElement.classList.contains('dark')
    const mo = new MutationObserver(() => {
      const now = document.documentElement.classList.contains('dark')
      if (now !== dark) paint(base, f.dots, width, f.height)
      dark = now
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [f, width, active])

  /* Точки осыпаются на места, когда поле впервые показалось: пять слоёв едут друг за другом, JS в кадрах нет. */
  const played = useRef(false)
  useEffect(() => {
    const root = layers.current
    if (!f || !active || played.current || !root || still()) return
    const canvases = [...root.children] as HTMLCanvasElement[]
    let alive = true
    const rest = () => {
      if (!alive) return
      paint(canvases[0], f.dots, width, f.height)
      canvases.slice(1).forEach((c) => (c.width = c.height = 0))
    }
    const io = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return
      io.disconnect()
      played.current = true
      const order = [...f.dots].sort((a, b) => a.x - b.x)
      const groups: Dot[][] = Array.from({ length: LAYERS }, () => [])
      // Волна от мелких к крупным, но рваная: соседи падают не строем.
      order.forEach((d, i) => groups[Math.min(LAYERS - 1, Math.max(0, Math.floor((i / order.length) * LAYERS + ((i * 7) % 5) / 2 - 1)))].push(d))
      let last: Animation | null = null
      groups.forEach((g, i) => {
        paint(canvases[i], g, width, f.height)
        last = canvases[i].animate(
          [
            { transform: 'translate3d(0, -70px, 0)', opacity: 0 },
            { opacity: 1, offset: 0.5 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 460, delay: i * 70, easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)', fill: 'backwards' },
        )
      })
      last!.finished.then(rest, rest)
    })
    io.observe(root)
    return () => {
      alive = false
      io.disconnect()
      canvases.slice(1).forEach((c) => (c.width = c.height = 0))
    }
  }, [f, width, active])

  /* Палец: ближайшая точка растёт, над ней — что это; отпустил — открыл. Пишем прямо в DOM. */
  const pick = useRef<HTMLSpanElement>(null)
  const tip = useRef<HTMLDivElement>(null)
  const area = useRef({ left: 0, top: 0, id: -1 })
  const held = useRef<Dot | null>(null)
  const drop = () => {
    held.current = null
    boxRef.current?.removeAttribute('data-on')
  }
  const aim = (cx: number, cy: number) => {
    if (!f) return
    const x = cx - area.current.left
    const y = cy - area.current.top
    // Увёл далеко вверх или вниз — передумал.
    if (y < -70 || y > f.height + 70) return drop()
    let best: Dot | null = null
    let far = held.current ? Infinity : 32
    for (const d of f.dots) {
      const k = Math.hypot(d.x - x, d.y - y) - d.r
      if (k < far) {
        far = k
        best = d
      }
    }
    if (!best || best === held.current) return
    if (held.current) hapticSelect()
    held.current = best
    const r = Math.max(13, best.r * 1.3)
    const dot = pick.current!
    dot.style.width = dot.style.height = `${(2 * r).toFixed(1)}px`
    dot.style.transform = `translate(${(best.x - r).toFixed(1)}px, ${(best.y - r).toFixed(1)}px)`
    dot.style.setProperty('--c', best.p.color)
    const t = tip.current!
    t.children[0].textContent = name(best.p)
    t.children[1].textContent = formatMoney(best.p.tx.amount, o.currency)
    t.children[2].textContent = formatDay(best.p.day)
    const above = Math.min(best.y - r - 10, Math.max(y - 40, -20))
    t.style.transform = `translate(min(max(12px, ${best.x.toFixed(1)}px - 50%), ${width - 12}px - 100%), calc(${above.toFixed(1)}px - 100%))`
    boxRef.current!.setAttribute('data-on', '')
  }
  const down = (e: ReactPointerEvent<HTMLElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* старый движок без захвата */
    }
    const b = e.currentTarget.getBoundingClientRect()
    area.current = { left: b.left, top: b.top, id: e.pointerId }
    held.current = null
    aim(e.clientX, e.clientY)
  }
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    if (area.current.id === e.pointerId) aim(e.clientX, e.clientY)
  }
  const up = (e: ReactPointerEvent<HTMLElement>) => {
    if (area.current.id !== e.pointerId) return
    area.current.id = -1
    const d = held.current
    drop()
    if (!d) return
    hapticTap()
    on.edit(d.p.tx)
  }
  const cancel = () => {
    area.current.id = -1
    drop()
  }

  const [open, setOpen] = useState(false)

  return (
    <section className="an-block sw" data-an="swarm">
      <h2 className="an-h text-balance" {...MASK}>
        {purchases(lang, list.length, o.currency)},
        <br />
        {say(half ? 'half' : 'same', { sum: formatMoney(sum, o.currency, { compact: sum >= 1e6 }) })}
      </h2>
      <div ref={boxRef} className="sw-box" {...MASK}>
        <div
          className="sw-field"
          data-swipe-ignore
          aria-hidden
          style={{ height: f?.height ?? FIELD }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
        >
          {f?.ticks.map((t) => <i key={t.text} className="sw-line" style={{ left: t.x, top: f.from }} />)}
          {f && <i className="sw-line is-half" style={{ left: f.half.x, top: f.from }} />}
          <div ref={layers} className="sw-layers">
            {Array.from({ length: LAYERS }, (_, i) => (
              <canvas key={i} width={0} height={0} />
            ))}
          </div>
          {/* Древко — поверх роя и до верхнего края своего кружка: видно, чей флажок. */}
          {f?.labels.map((l) => (
            <i key={l.dot.p.tx.id} className="sw-lead" style={{ left: l.x, top: l.row * ROW + 3, height: Math.max(0, l.dot.y - l.dot.r + 1 - l.row * ROW - 3) }} />
          ))}
          {f?.labels.map((l) => (
            <span key={l.dot.p.tx.id} className={'sw-label' + (l.flip ? ' is-flip' : '')} style={{ left: l.at, top: l.row * ROW }}>
              {l.text} <b>{l.sum}</b>
            </span>
          ))}
          <span ref={pick} className="sw-pick" />
          <div ref={tip} className="sw-tip">
            <div />
            <b className="tabular" />
            <span />
          </div>
        </div>
        <div className="sw-axis tabular" aria-hidden>
          {f?.ticks.map((t) => (
            <span key={t.text} style={{ left: t.x }}>
              {t.text}
            </span>
          ))}
          {f && (
            <span className="is-half" style={{ left: f.half.x }}>
              {f.half.text}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          hapticSelect()
          setOpen((v) => !v)
        }}
        className="sw-more press-soft"
      >
        {say('list')}
        <ChevronDown size={16} strokeWidth={2.8} aria-hidden className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && f && (
        <div className="sw-list tab-enter">
          {f.top.map((d) => (
            <button
              key={d.p.tx.id}
              type="button"
              onClick={() => {
                hapticTap()
                on.edit(d.p.tx)
              }}
              {...MASK}
            >
              <i style={{ background: d.p.color }} />
              <span className="sw-name">
                {name(d.p)}
                <small>{formatDay(d.p.day)}</small>
              </span>
              <b className="tabular">{formatMoney(d.p.tx.amount, o.currency)}</b>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
