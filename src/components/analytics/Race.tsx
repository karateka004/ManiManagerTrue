import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { selectBridge, selectMonths, selectRace } from '../../store/analytics'
import { selectAllCategories, useStore, type Period } from '../../store/transactions'
import type { Overview } from '../../lib/overview'
import type { Bridge, BridgeStep, MonthSum, Race } from '../../lib/insight-lab'
import type { Lang } from '../../lib/i18n'
import { DAY_MS, daysBetween, localDayKey } from '../../lib/day'
import { dayjs, formatDay, formatMoney, type Currency } from '../../lib/format'
import { categoryName } from '../../lib/categoryNames'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { useTabActive } from '../../lib/tabActive'
import { AnimatedMoney } from '../ui/Odometer'
import type { BlockProps } from './block'
import { roundish, says } from './say'
import { monthIn, monthShort } from './text'
import './race.css'

/**
 * Герой Аналитики — «Гонка»: сколько потрачено, лучше это прошлого раза или хуже и почему.
 *
 * Картинка — накопление против прошлого периода: просвет между линиями и есть
 * разница. Палец по графику не открывает подсказку: крупное число само
 * становится суммой к этому дню, строка под ним — датой и разницей.
 */

type Tone = 'up' | 'ok' | 'ink'

/** В квадратных скобках — то, что красится в цвет вывода. */
const useSay = says({
  ru: {
    more: 'Потрачено [на {sum} больше], чем {prev}',
    less: 'Потрачено [на {sum} меньше], чем {prev}',
    same: 'Потрачено почти столько же, сколько {prev}',
    why: 'в\u00A0основном {what}',
    why_wait: '{what} не\u00A0в\u00A0счёт: платёж ещё впереди',
    why_early: '{what} не\u00A0в\u00A0счёт: в\u00A0этот раз раньше',
    and: '{a} и\u00A0{b}',
    plain: 'Потрачено {when}',
    per_day: 'в\u00A0среднем {sum} в\u00A0день',
    none_yet: 'Пока ничего не потрачено',
    none: 'Ничего не потрачено',
    none_prev: '{prev} было {sum}',
    over: 'Потрачено [на {sum} больше бюджета]',
    over_more: 'Дороже, чем {prev}',
    over_less: 'Дешевле, чем {prev}',
    over_why: '{than}: {what}',
    over_more_by: 'На {sum} больше, чем {prev}',
    over_less_by: 'На {sum} меньше, чем {prev}',
    pace: 'Потрачено {pct}\u00A0% бюджета, [к\u00A0концу месяца не\u00A0хватит ≈\u00A0{sum}]',
    logged: 'Из них {sum} записано наперёд',
    logged_in: 'наперёд записано {sum}',
    mixed: 'Потрачено в\u00A0разных валютах, выбери счёт',
    today_was: 'Потрачено сегодня, вчера было {sum}',
    today_none: 'Потрачено сегодня, вчера\u00A0— ничего',
    today: 'Потрачено сегодня',
    day_was: 'Потрачено {day}, накануне было {sum}',
    day_none: 'Потрачено {day}, накануне\u00A0— ничего',
    in_year: 'в\u00A0{year} году',
    by_day: 'к\u00A0{day}',
    by_year: 'год\u00A0назад',
    by_week: 'к\u00A0{day}',
    last_week: 'на\u00A0прошлой неделе',
    week_before: 'неделей раньше',
    range_before: 'до\u00A0этого',
    of_week: 'предыдущей недели',
    of_year: '{year} года',
    since: 'с\u00A0{day}',
    from_to: 'с\u00A0{a} по\u00A0{b}',
    at_more: 'на {sum} больше {of}',
    at_less: 'на {sum} меньше {of}',
    at_more_before: 'на {sum} больше, чем до\u00A0этого',
    at_less_before: 'на {sum} меньше, чем до\u00A0этого',
    at_same: 'столько\u00A0же',
    at_aside: '{what}\u00A0не\u00A0в\u00A0счёт',
    at_day: 'за\u00A0день {sum}',
    at_month: 'за\u00A0месяц {sum}',
    at_free: 'без трат',
    at_pace: 'если так пойдёт дальше',
    line_week: 'прошлая неделя',
    line_week_before: 'неделей раньше',
    line_before: 'до этого',
    budget: 'бюджет {sum}',
    came: 'Пришло',
    stays: 'Останется',
    stayed: 'Осталось',
    minus: 'В\u00A0минус',
    add_income: 'Записать доход',
    to_end: 'К концу периода около {sum}',
  },
  en: {
    more: 'Spent [{sum} more] than {prev}',
    less: 'Spent [{sum} less] than {prev}',
    same: 'Spent about the same as {prev}',
    why: 'mostly {what}',
    why_wait: 'not counting {what}, still to be paid',
    why_early: 'not counting {what}, paid earlier this time',
    and: '{a} and\u00A0{b}',
    plain: 'Spent {when}',
    per_day: 'averaging {sum} a\u00A0day',
    none_yet: 'Nothing spent yet',
    none: 'Nothing spent',
    none_prev: 'it was {sum} {prev}',
    over: '[{sum} over budget]',
    over_more: 'More than {prev}',
    over_less: 'Less than {prev}',
    over_why: '{than}: {what}',
    over_more_by: '{sum} more than {prev}',
    over_less_by: '{sum} less than {prev}',
    pace: 'Spent {pct}% of the budget, [on track to go over by ≈\u00A0{sum}]',
    logged: 'Including {sum} logged ahead',
    logged_in: 'with {sum} logged ahead',
    mixed: 'Spent in several currencies, pick an account',
    today_was: 'Spent today, compared with {sum} yesterday',
    today_none: 'Spent today, nothing yesterday',
    today: 'Spent today',
    day_was: 'Spent on {day}, compared with {sum} the day before',
    day_none: 'Spent on {day}, nothing the day before',
    in_year: 'in\u00A0{year}',
    by_day: 'at this point in\u00A0{month}',
    by_year: 'at this point last\u00A0year',
    by_week: 'at this point last\u00A0week',
    last_week: 'last\u00A0week',
    week_before: 'the week before',
    range_before: 'in the period before',
    of_week: 'the week before',
    of_year: 'in\u00A0{year}',
    since: 'since {day}',
    from_to: 'from {a} to\u00A0{b}',
    at_more: '{sum} more than {of}',
    at_less: '{sum} less than {of}',
    at_more_before: '{sum} more than before',
    at_less_before: '{sum} less than before',
    at_same: 'the same amount',
    at_aside: 'not counting {what}',
    at_day: '{sum} that day',
    at_month: '{sum} that month',
    at_free: 'nothing spent',
    at_pace: 'at this pace',
    line_week: 'last week',
    line_week_before: 'week before',
    line_before: 'period before',
    budget: 'budget {sum}',
    came: 'Income',
    stays: 'Should be left',
    stayed: 'Left over',
    minus: 'Short by',
    add_income: 'Add income',
    to_end: 'About {sum} by the end of the period',
  },
})
type Say = ReturnType<typeof useSay>

/** Разница ниже этой доли прошлого — «почти столько же»: 200 ₽ из 74 000 — не вывод. */
const SAME = 0.02

const NBSP = '\u00A0'
/** Сумма без знака валюты — для подписей на графике. */
const bare = (v: number, c: Currency) => {
  const s = formatMoney(v, c, { compact: v >= 10_000_000 })
  return s.slice(0, s.lastIndexOf(NBSP))
}

/** Факт — до рубля: 92 855 − 90 000 на экране обязано дать 2 855. Мелочь — с копейками. */
const exact = (v: number) => {
  const a = Math.abs(v)
  return a >= 100 ? Math.round(a) : Math.round(a * 100) / 100
}
/** Прогноз — три значащие цифры, но не меньше уже потраченного: «≈ 1 390 000» при 1 391 000 — нелепость. */
const guessed = (v: number, spent: number) => {
  const r = roundish(v)
  return r >= spent ? r : r + 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v) || 1)) - 2)
}
/** Сколько выйдет к концу периода — одно на весь блок: из него же «останется» и «не хватит». */
const endOf = (o: Overview) => guessed(o.projected, o.spent)
/** Прогноз по паре дней учёта — гадание: у новичка без прошлого периода его нет совсем. */
const foresees = (o: Overview, race: Race | null) => o.forecast.length > 0 && (!race || race.prev !== null || o.daysTracked >= 7)

const still = () => reducedMotion() || isLowEnd()

/* ---------- Что рисуем ---------- */

/** Накопление шагами: день, а у истории длиннее 400 дней — месяц. */
interface Model {
  unit: 'day' | 'month'
  /** Шагов на всей шкале. */
  n: number
  start: number
  /** Первый шаг, с которого идёт учёт: раньше линии нет. */
  from: number
  fact: number[]
  ahead: number[]
  low: number[]
  high: number[]
  prev: number[] | null
  budget: number
  /** Период идёт: на линии стоит точка «сегодня». */
  open: boolean
}

const dayAt = (start: number, i: number) => {
  const d = new Date(start)
  d.setDate(d.getDate() + i)
  return +d
}
const monthAt = (start: number, i: number) => {
  const d = new Date(start)
  return +new Date(d.getFullYear(), d.getMonth() + i, 1)
}

function cumulate(xs: number[], from = 0): number[] {
  let s = from
  return xs.map((v) => (s += v))
}

function modelOf(o: Overview, race: Race | null, period: Period, months: MonthSum[] | null): Model | null {
  if (period.mode === 'day' || o.mixedCurrency) return null
  const none = { ahead: [], low: [], high: [], prev: null, budget: 0, open: false }
  if (race) {
    const from = Math.max(0, o.daysPassed - o.daysTracked)
    // Один прожитый день без прошлого — точка, а не дорога.
    if (race.fact.length < 1 || (!race.prev && (race.fact.length - from < 2 || race.fact[race.fact.length - 1] <= 0))) return null
    const days = race.days - from
    const seen = foresees(o, race)
    const line = {
      unit: 'day' as const, fact: race.fact, prev: race.prev, budget: race.budget, open: !race.complete,
      ahead: seen ? race.ahead : [], low: seen ? race.low : [], high: seen ? race.high : [],
    }
    // Сравнивать не с чем: шкала — с первого дня учёта, а не с пустых двух третей экрана.
    // Нет и прогноза — она кончается завтрашним днём.
    if (!race.prev && from < race.fact.length) {
      const fact = race.fact.slice(from)
      return { ...line, n: seen || race.complete ? days : Math.min(days, fact.length + 1), start: dayAt(race.start, from), from: 0, fact }
    }
    return { ...line, n: race.days, start: race.start, from: Math.min(from, race.fact.length - 1) }
  }
  // «За всё время»: сравнивать не с чем, но дорога до сегодняшней суммы видна.
  if (o.daily.length > 2) {
    return { ...none, unit: 'day', n: o.daily.length, start: o.startKey, from: 0, fact: cumulate(o.daily) }
  }
  if (months && months.length > 2) {
    return { ...none, unit: 'month', n: months.length, start: months[0].start, from: 0, fact: cumulate(months.map((m) => m.expense)) }
  }
  return null
}

/* ---------- Геометрия ---------- */

/** Высота картинки; ноль стоит выше края — под ним тает заливка и живёт ось. */
const H = 236
const ZERO = 208
const TOP = 26
/** Больше шагов — линия почти по пикселю на день: сглаживать нечего, да и строка пути длинная. */
const DENSE = 124

type Pt = readonly [number, number]
interface Curve {
  /** Точки пути без «M» — чтобы сшивать линии в область. */
  d: string
  /** Тот же путь справа налево. */
  back: string
  x0: number
  x1: number
  at: (x: number) => number
}

const f1 = (v: number) => (Math.round(v * 10) / 10).toString()

/** Монотонная кубика (Фритш — Карлсон): накопление не проваливается между днями. */
function curveOf(pts: Pt[]): Curve {
  const n = pts.length
  const m = new Array<number>(n).fill(0)
  const dense = n > DENSE
  if (!dense && n > 1) {
    const s = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0] || 1))
    m[0] = s[0]
    m[n - 1] = s[n - 2]
    for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 / (1 / s[i - 1] + 1 / s[i])
  }
  const draw = (rev: boolean) => {
    const at = (i: number) => pts[rev ? n - 1 - i : i]
    let d = `${f1(at(0)[0])} ${f1(at(0)[1])}`
    for (let i = 0; i < n - 1; i++) {
      const p = at(i)
      const q = at(i + 1)
      if (dense) {
        d += `L${f1(q[0])} ${f1(q[1])}`
        continue
      }
      const h = (q[0] - p[0]) / 3
      const mp = m[rev ? n - 1 - i : i]
      const mq = m[rev ? n - 2 - i : i + 1]
      d += `C${f1(p[0] + h)} ${f1(p[1] + mp * h)} ${f1(q[0] - h)} ${f1(q[1] - mq * h)} ${f1(q[0])} ${f1(q[1])}`
    }
    return d
  }
  return {
    d: draw(false),
    back: draw(true),
    x0: pts[0][0],
    x1: pts[n - 1][0],
    at: (x) => {
      if (n < 2 || x <= pts[0][0]) return pts[0][1]
      if (x >= pts[n - 1][0]) return pts[n - 1][1]
      let a = 0
      let b = n - 1
      while (b - a > 1) {
        const k = (a + b) >> 1
        if (pts[k][0] <= x) a = k
        else b = k
      }
      const w = pts[b][0] - pts[a][0]
      const t = (x - pts[a][0]) / w
      if (dense) return pts[a][1] + (pts[b][1] - pts[a][1]) * t
      const u = 1 - t
      const c1 = pts[a][1] + (m[a] * w) / 3
      const c2 = pts[b][1] - (m[b] * w) / 3
      return u * u * u * pts[a][1] + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * pts[b][1]
    },
  }
}

interface Label {
  key: 'budget' | 'prev' | 'ahead'
  text: string
  x: number
  y: number
}
interface Tick {
  text: string
  x: number
}

interface Plot {
  model: Model
  W: number
  X: (i: number) => number
  Y: (v: number) => number
  /** Обратно: сколько денег на этой высоте. */
  V: (y: number) => number
  fact: Curve
  prev: Curve | null
  ahead: Curve | null
  low: Curve | null
  high: Curve | null
  budgetY: number | null
  tone: Tone
  /** Где кончается прожитое. */
  end: Pt
  labels: Label[]
  ticks: Tick[]
}

function plotOf(model: Model, W: number, tone: Tone, names: { prev: string; budget: string; ahead: string }, ticks: Tick[], zoom: number): Plot {
  const { n, fact, prev, ahead, low, high, from } = model
  const last = <T,>(a: T[]) => a[a.length - 1]
  const lived = Math.max(last(fact), prev ? last(prev) : 0, ahead.length ? last(ahead) : 0, ahead.length ? Math.min(last(high), last(ahead) * 1.3) : 0, 1)
  // Бюджет втрое выше всего остального придавил бы линии к полу: он не рисуется,
  // да и вопроса «уложусь ли» там нет.
  const showBudget = model.budget > 0 && model.budget <= lived * 2.4
  const top = Math.max(lived, showBudget ? model.budget : 0)
  const X = (i: number) => ((i + 1) / n) * W
  const Y = (v: number) => ZERO - (v / top) * (ZERO - TOP)
  const V = (y: number) => ((ZERO - y) / (ZERO - TOP)) * top
  const pts = (a: number[], at = 0, zero = true): Pt[] => [
    ...(zero ? [[X(at - 1), Y(0)] as Pt] : []),
    ...a.map((v, i) => [X(at + i), Y(v)] as Pt),
  ]
  const now = fact.length - 1
  const c = {
    fact: curveOf(pts(fact.slice(from), from)),
    prev: prev ? curveOf(pts(prev)) : null,
    ahead: ahead.length > 1 ? curveOf(pts(ahead, now, false)) : null,
    low: ahead.length > 1 && low.length === ahead.length ? curveOf(pts(low, now, false)) : null,
    high: ahead.length > 1 && high.length === ahead.length ? curveOf(pts(high.map((v) => Math.min(v, top * 1.1)), now, false)) : null,
  }
  const end: Pt = [X(now), Y(fact[now])]
  const budgetY = showBudget ? Y(model.budget) : null
  const labels = place({ ...c, W, end, open: model.open, budgetY, axis: ticks.length > 0 }, names, zoom)
  return { model, W, X, Y, V, ...c, budgetY, tone, end, labels, ticks }
}

/* ---------- Подписи: место, где они ничего не задевают ---------- */

/** Ширина строки 11,5 px / 700 с запасом: мерить текст — лишняя раскладка. */
const inkOf = (s: string) => {
  let w = 0
  for (const ch of s) w += ch === NBSP || ch === ' ' || ch === ',' || ch === '.' ? 3.4 : ch >= '0' && ch <= '9' ? 7.1 : 7.3
  return w + 2
}

type Scene = Pick<Plot, 'fact' | 'prev' | 'ahead' | 'low' | 'high' | 'W' | 'end' | 'budgetY'> & { open: boolean; axis: boolean }

function place(s: Scene, names: { prev: string; budget: string; ahead: string }, zoom: number): Label[] {
  const { W } = s
  const placed: { x0: number; x1: number; y0: number; y1: number }[] = []
  const out: Label[] = []
  const GAP = 5
  const LABEL_H = 14 * zoom
  const widthOf = (text: string) => inkOf(text) * zoom

  const span = (c: Curve | null, x0: number, x1: number): [number, number] | null => {
    if (!c || x1 < c.x0 || x0 > c.x1) return null
    let lo = Infinity
    let hi = -Infinity
    for (let x = Math.max(x0, c.x0); ; x += 3) {
      const y = c.at(Math.min(x, x1, c.x1))
      if (y < lo) lo = y
      if (y > hi) hi = y
      if (x >= Math.min(x1, c.x1)) break
    }
    return [lo, hi]
  }

  /** Цена места: сто и больше — задевает линию или соседа, такое место не берём. */
  const cost = (x0: number, y0: number, w: number) => {
    const x1 = x0 + w
    const y1 = y0 + LABEL_H
    if (x0 < 12 || x1 > W - 12 || y0 < 0 || y1 > (s.axis ? H - 22 : H - 6)) return 1000
    let sum = 0
    const crosses = (r: [number, number] | null) => r !== null && r[1] > y0 - GAP && r[0] < y1 + GAP
    if (crosses(span(s.fact, x0 - 3, x1 + 3))) sum += 100
    if (crosses(span(s.prev, x0 - 3, x1 + 3))) sum += 100
    if (s.budgetY !== null && s.budgetY > y0 - 3 && s.budgetY < y1 + 3) sum += 100
    const hi = span(s.high, x0, x1)
    const lo = span(s.low, x0, x1)
    if (hi && lo && lo[1] > y0 - 2 && hi[0] < y1 + 2) sum += 100
    if (s.open) {
      const dx = Math.max(x0 - s.end[0], s.end[0] - x1, 0)
      const dy = Math.max(y0 - s.end[1], s.end[1] - y1, 0)
      if (dx * dx + dy * dy < 17 * 17) sum += 100
    }
    for (const b of placed) if (x0 < b.x1 + 8 && x1 > b.x0 - 8 && y0 < b.y1 + 2 && y1 > b.y0 - 2) sum += 100
    // Внутри просвета текст читается хуже, чем на чистом фоне.
    const a = span(s.fact, x0, x1)
    const p = span(s.prev, x0, x1)
    if (a && p && Math.min(a[0], p[0]) < y1 && Math.max(a[1], p[1]) > y0) sum += 12
    return sum
  }

  const put = (key: Label['key'], text: string, spots: { x: number; y: number; bias: number }[]) => {
    const w = widthOf(text)
    let best: { x: number; y: number } | null = null
    let low = 100
    for (const p of spots) {
      const c = cost(p.x, p.y, w) + p.bias
      if (c < low) {
        low = c
        best = p
      }
    }
    if (!best) return
    placed.push({ x0: best.x, x1: best.x + w, y0: best.y, y1: best.y + LABEL_H })
    out.push({ key, text, x: best.x, y: best.y })
  }

  if (s.budgetY !== null) {
    const w = widthOf(names.budget)
    const xs = [20, W - 20 - w, (W - w) / 2, W * 0.3, W * 0.62 - w / 2]
    put('budget', names.budget, xs.flatMap((x, i) => [
      { x, y: s.budgetY! - 6 - LABEL_H, bias: i * 4 },
      { x, y: s.budgetY! + 6, bias: i * 4 + 2 },
    ]))
  }
  if (s.ahead && s.high && s.low) {
    const w = widthOf(names.ahead)
    const spots = [0, 1, 2, 3].flatMap((k) => {
      const x = W - 20 - w - k * 14
      const hi = span(s.high, x - 3, x + w + 3)
      const lo = span(s.low, x - 3, x + w + 3)
      return [
        ...(hi ? [{ x, y: hi[0] - 6 - LABEL_H, bias: k * 3 }] : []),
        ...(lo ? [{ x, y: lo[1] + 6, bias: k * 3 + 6 }] : []),
      ]
    })
    put('ahead', names.ahead, spots)
  }
  if (s.prev) {
    const w = widthOf(names.prev)
    const spots: { x: number; y: number; bias: number }[] = []
    for (let x = W - 20 - w, k = 0; x > 16; x -= 12, k++) {
      const r = span(s.prev, x - 3, x + w + 3)
      if (!r) continue
      // На крутом участке подпись отходит от своей линии — такое место хуже.
      const slope = (r[1] - r[0]) * 0.6
      spots.push({ x, y: r[1] + 7, bias: k * 2 + slope }, { x, y: r[0] - 7 - LABEL_H, bias: k * 2 + slope + 3 })
    }
    put('prev', names.prev, spots)
  }
  return out
}

/** Ось: у недели — дни, у года и длинных отрезков — месяцы. У месяца её нет: день называет палец. */
function ticksOf(model: Model, W: number, lang: Lang, mode: Period['mode']): Tick[] {
  const { n, start, unit } = model
  const mid = (a: number, b: number) => ((a + b) / 2 / n) * W
  if (unit === 'day' && n <= 7) {
    return Array.from({ length: n }, (_, i) => ({ text: lang === 'en' ? dayjs(dayAt(start, i)).format('ddd') : dayjs(dayAt(start, i)).format('dd').toLowerCase(), x: mid(i, i + 1) }))
  }
  if (unit === 'day' && n <= 92 && mode !== 'year') {
    if (mode === 'month') return []
    const step = Math.ceil(n / 4)
    return [0, 1, 2, 3].map((k) => k * step + Math.floor(step / 2)).filter((i) => i < n).map((i) => {
      const d = new Date(dayAt(start, i))
      const m = monthShort(lang, d.getMonth()).toLowerCase()
      return { text: lang === 'en' ? `${monthShort(lang, d.getMonth())} ${d.getDate()}` : `${d.getDate()} ${m}`, x: Math.min(W - 28, Math.max(28, mid(i, i + 1))) }
    })
  }
  // Месяцы: клетка каждого — от первого числа до первого следующего.
  const cells: { m: number; y: number; a: number; b: number }[] = []
  for (let i = 0; ; i++) {
    const key = monthAt(start, i)
    const a = unit === 'month' ? i : Math.max(0, daysBetween(start, key))
    const b = unit === 'month' ? i + 1 : daysBetween(start, monthAt(start, i + 1))
    if (a >= n) break
    const d = new Date(key)
    cells.push({ m: d.getMonth(), y: d.getFullYear(), a, b: Math.min(n, b) })
  }
  const text = (m: number) => (lang === 'en' ? monthShort(lang, m) : monthShort(lang, m).toLowerCase())
  const room = W / cells.length
  if (room >= 11) {
    const step = Math.ceil(29 / room)
    return cells
      .filter((_, i) => i % step === 0)
      .map((c) => ({ text: text(c.m), x: Math.min(W - 16, Math.max(16, mid(c.a, c.b))) }))
      // Неполный месяц на краю сжимает клетку: соседние названия не должны слипнуться.
      .filter((c, i, all) => i === 0 || c.x - all[i - 1].x > 27)
  }
  return cells.filter((c) => c.m === 0).map((c) => ({ text: String(c.y), x: Math.min(W - 20, Math.max(20, (c.a / n) * W)) }))
}

/* ---------- Вывод ---------- */

interface Verdict {
  /** Предложение; [в скобках] — цветом. */
  text: string
  tone: Tone
  /** Второе предложение — с новой строки. */
  more?: string
  tap?: 'budget'
}

/** «ноября», «прошлой недели», «2025 года» — с чем сравниваем, в родительном. */
function ofPrev(o: Overview, race: Race, mode: Period['mode'], lang: Lang, t: Say): string {
  const at = race.prevStart ?? o.startKey
  if (mode === 'month') return lang === 'en' ? 'in' + NBSP + dayjs(at).format('MMMM') : dayjs(at).format('D MMMM').split(' ')[1]
  if (mode === 'week') return t('of_week')
  return t('of_year', { year: new Date(at).getFullYear() })
}

function whenOf(o: Overview, mode: Period['mode'], lang: Lang, t: Say): string {
  const first = dayAt(o.startKey, Math.max(0, o.daysPassed - o.daysTracked))
  const last = dayAt(o.startKey, Math.max(0, o.daysPassed - 1))
  const d = new Date(first)
  if (mode === 'all') return t('since', { day: dayjs(first).format(lang === 'en' ? 'MMMM\u00A0D, YYYY' : 'D\u00A0MMMM YYYY') + (lang === 'en' ? '' : ' года') })
  const whole = o.complete && first === o.startKey
  if (whole && mode === 'month') return (lang === 'en' ? 'in\u00A0' : 'в\u00A0') + monthIn(lang, d.getMonth())
  if (whole && mode === 'year') return t('in_year', { year: d.getFullYear() })
  if (first === last) return (lang === 'en' ? 'on ' : '') + formatDay(first).replace(' ', NBSP)
  const same = new Date(last).getMonth() === d.getMonth()
  if (lang === 'en') return t('from_to', { a: dayjs(first).format('MMMM\u00A0D'), b: dayjs(last).format(same ? 'D' : 'MMMM\u00A0D') })
  return t('from_to', { a: dayjs(first).format(same ? 'D' : 'D\u00A0MMMM'), b: dayjs(last).format('D\u00A0MMMM') })
}

/** Первые два дня месяца: разница с прошлым — случай, а не вывод. */
const isEarly = (o: Overview) => !o.complete && o.daysTotal > 7 && o.daysPassed < 3

/**
 * Платёж, вынесенный из сравнения: аренда 3-го вместо 28-го (shift > 0) или ещё не
 * записанная (shift < 0). Самый крупный; мелкий сдвиг словами не объясняем.
 */
function heldOf(bridge: Bridge | null, prev: number): BridgeStep | undefined {
  if (!bridge || Math.abs(bridge.shifted ?? 0) <= prev * SAME) return undefined
  return bridge.steps.reduce<BridgeStep | undefined>((a, s) => (s.shift && Math.abs(s.shift) > Math.abs(a?.shift ?? 0) ? s : a), undefined)
}

/**
 * Сколько в разнице дня `i` от сдвига платежа. Сегодня — ровно столько, сколько вычел
 * вывод. На остальных днях крупный платёж видно по ступеньке на линиях: он в разнице
 * между своим днём сейчас и своим днём тогда. Ступенек такого размера несколько или
 * сдвинулось сразу несколько платежей — чьи они, не угадываем: null, без сравнения.
 */
function shiftsOf(m: Model, bridge: Bridge | null): (i: number) => number | null {
  const total = bridge?.shifted ?? 0
  if (!total || !m.prev) return () => 0
  const now = m.fact.length - 1
  const parts = bridge!.steps.map((s) => s.shift ?? 0).filter((v) => Math.abs(v) > m.prev![now] * SAME)
  if (!parts.length) return (i) => (i === now ? total : 0)
  const early = parts[0] > 0
  // Платёж мог подорожать или подешеветь на четверть — это всё ещё он.
  const size = Math.min(...parts.map(Math.abs)) * 0.74
  const jumps = (xs: number[]) => xs.flatMap((v, i) => (v - (i > 0 ? xs[i - 1] : 0) >= size ? [i] : []))
  const ours = jumps([...m.fact, ...m.ahead.slice(1)])
  const theirs = jumps(m.prev)
  const mine = ours.filter((i) => i <= now === early)
  const his = theirs.filter((i) => i > now === early)
  const [open, close] = early ? [mine, his] : [his, mine]
  const sure = parts.length === 1 && open.length === 1 && (close.length === 1 || (!early && !close.length))
  const first = Math.min(ours[0] ?? Infinity, theirs[0] ?? Infinity)
  return (i) => {
    if (i === now) return total
    if (sure) return i >= open[0] && i < (close[0] ?? Infinity) ? parts[0] : 0
    return i < first ? 0 : null
  }
}

function verdictOf(o: Overview, race: Race | null, bridge: Bridge | null, period: Period, lang: Lang, t: Say, nameOf: (id: string) => string): Verdict {
  const mode = period.mode
  const money = (v: number) => formatMoney(exact(v), o.currency)
  if (o.mixedCurrency) return { text: t('mixed'), tone: 'ink' }

  // День — сам по себе: один день дороже другого — ещё не вывод о жизни.
  if (mode === 'day') {
    const today = localDayKey(Date.now()) === o.startKey
    if (o.spent <= 0) return { text: t(today ? 'none_yet' : 'none'), tone: 'ink' }
    const was = o.prevSpentFull
    const day = formatDay(o.startKey).replace(' ', NBSP)
    if (was === null) return { text: today ? t('today') : t('plain', { when: (lang === 'en' ? 'on ' : '') + day }), tone: 'ink' }
    if (today) return { text: was > 0 ? t('today_was', { sum: money(was) }) : t('today_none'), tone: 'ink' }
    return { text: was > 0 ? t('day_was', { day, sum: money(was) }) : t('day_none', { day }), tone: 'ink' }
  }

  const now = o.complete ? o.spent : o.spentToDate
  const prev = o.prevSpent !== null && o.prevSpent > 0 && race?.prev && !isEarly(o) ? o.prevSpent : null
  // Период идёт — сравнение «к тому же дню», и это сказано словами: «на 7 800 больше,
  // чем на прошлой неделе» во вторник было бы неправдой, вся неделя вышла дороже.
  const prevName = () => {
    const at = race?.prevStart ?? o.startKey - DAY_MS
    if (!o.complete) {
      const d = new Date(dayAt(at, o.daysPassed - 1))
      if (mode === 'month') {
        // 31-е против ноября: сравниваем со всем ноябрём.
        if (d.getMonth() !== new Date(at).getMonth()) d.setDate(0)
        return t('by_day', { day: formatDay(+d).replace(' ', NBSP), month: monthIn(lang, d.getMonth()) })
      }
      if (mode === 'week') return t('by_week', { day: lang === 'en' ? dayjs(+d).format('dddd') : LAST_DAY_RU[d.getDay()] })
      if (mode === 'year') return t('by_year')
    }
    if (mode === 'month') return (lang === 'en' ? 'in\u00A0' : 'в\u00A0') + monthIn(lang, new Date(at).getMonth())
    if (mode === 'week') return t(o.endKey <= localDayKey(Date.now()) ? 'week_before' : 'last_week')
    if (mode === 'year') return t('in_year', { year: new Date(at).getFullYear() })
    return t('range_before')
  }

  if (o.spent <= 0) {
    const text = t(o.complete ? 'none' : 'none_yet')
    return { text: prev !== null && !o.complete ? `${text}, ${t('none_prev', { prev: prevName(), sum: money(prev) })}` : text, tone: 'ink' }
  }

  /** Причина — из моста изменений: одна-две категории или ничего, если размазано. */
  // Регулярный платёж сдвинулся (ещё не записан или записан раньше прошлого раза) —
  // это календарь, а не экономия и не перерасход: в разницу он не идёт.
  const shift = prev === null ? 0 : bridge?.shifted ?? 0
  const diff = prev === null ? 0 : now - prev - shift
  const shifted = prev === null ? undefined : heldOf(bridge, prev)
  const drivers = (bridge?.drivers ?? []).map((id) => bridge!.steps.find((s) => s.categoryId === id)!).filter(Boolean)
  let why = ''
  let what = ''
  if (shifted) why = t(shifted.shift! < 0 ? 'why_wait' : 'why_early', { what: nameOf(shifted.categoryId) })
  else if (drivers.length && prev !== null) {
    what = drivers.length > 1 ? t('and', { a: nameOf(drivers[0].categoryId), b: nameOf(drivers[1].categoryId) }) : nameOf(drivers[0].categoryId)
    why = t('why', { what })
  }
  const same = prev !== null && Math.abs(diff) < prev * SAME

  // Записанное наперёд входит в крупную сумму, а сравнение — по сегодня: без
  // этой строки они спорили бы.
  const logged = o.complete ? 0 : o.spent - o.spentToDate
  const tail = logged > 0.5 ? `, ${t('logged_in', { sum: money(logged) })}` : ''

  if (o.budget > 0 && mode === 'month') {
    if (o.spent > o.budget) {
      const than =
        prev === null || same ? ''
        : what ? t('over_why', { than: t(diff > 0 ? 'over_more' : 'over_less', { prev: prevName() }), what })
        : why ? `${t(diff > 0 ? 'over_more' : 'over_less', { prev: prevName() })}, ${why}`
        : t(diff > 0 ? 'over_more_by' : 'over_less_by', { prev: prevName(), sum: money(diff) })
      return {
        text: t('over', { sum: money(o.spent - o.budget) }),
        tone: 'up',
        more: (tail && t('logged', { sum: money(logged) })) || than || undefined,
        tap: 'budget',
      }
    }
    if (foresees(o, race) && o.projected > o.budget * 1.02) {
      return {
        text: t('pace', { pct: Math.round((o.spent / o.budget) * 100), sum: money(endOf(o) - o.budget) }),
        tone: 'up',
        tap: 'budget',
      }
    }
  }

  if (prev === null) {
    const when = t('plain', { when: whenOf(o, mode, lang, t) })
    const avg = o.daysTracked > 1 ? t('per_day', { sum: money(o.spentToDate / o.daysTracked) }) : ''
    return { text: when + (tail || (avg && `, ${avg}`)), tone: 'ink' }
  }
  if (same) return { text: t('same', { prev: prevName() }) + (tail || (shifted ? `, ${why}` : '')), tone: 'ink' }
  return {
    text: t(diff > 0 ? 'more' : 'less', { sum: money(diff), prev: prevName() }) + (tail || (why && `, ${why}`)),
    tone: diff > 0 ? 'up' : 'ok',
  }
}

/** «к прошлому вторнику» — с воскресенья, как Date.getDay(). */
const LAST_DAY_RU = ['прошлому воскресенью', 'прошлому понедельнику', 'прошлому вторнику', 'прошлой среде', 'прошлому четвергу', 'прошлой пятнице', 'прошлой субботе']

const TONE_TEXT: Record<Tone, string> = { up: 'an-t-up', ok: 'an-t-ok', ink: '' }

function paint(text: string, tone: Tone): ReactNode {
  // Скобки в тексте вывода — первые и только у цветного: дальше они могут быть в
  // названии категории («Кофе [вкусный]»), это уже не разметка.
  const m = tone === 'ink' ? null : /^(.*?)\[(.+?)\](.*)$/.exec(text)
  if (!m) return text
  return (
    <>
      {m[1]}
      <span className={TONE_TEXT[tone]}>{m[2]}</span>
      {m[3]}
    </>
  )
}

/** Обрезка по видимым знакам: «👨‍👩‍👧» — один знак, половины эмодзи не бывает. */
function shorten(s: string, max: number): string {
  if (s.length <= max) return s
  const Seg = (Intl as unknown as { Segmenter?: new () => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter
  const chars = Seg ? Array.from(new Seg().segment(s), (x) => x.segment) : Array.from(s)
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : s
}

/* ---------- Блок ---------- */

export const RaceBlock = memo(function RaceBlock({ o, data, period, on }: BlockProps) {
  const lang = useStore((s) => s.lang)
  const t = useSay()
  const mode = period.mode

  const race = selectRace(data)
  const bridge = race?.prev ? selectBridge(data) : null
  // История длиннее 400 дней по дням не разбита — у неё линия идёт по месяцам.
  const months = mode === 'all' && o.daily.length === 0 ? selectMonths(data, 240) : null
  const model = useMemo(() => modelOf(o, race, period, months), [o, race, period, months])

  const nameOf = useCallback(
    (id: string) => {
      const c = selectAllCategories(data).find((x) => x.id === id)
      const name = categoryName(lang, id, c?.name ?? id)
      const short = shorten(name, 18)
      // Свои категории назвал человек — регистр не трогаем.
      return (c?.custom ? short : short.toLowerCase()).replace(/ /g, NBSP)
    },
    [data, lang],
  )
  const say = useMemo(() => verdictOf(o, race, bridge, period, lang, t, nameOf), [o, race, bridge, period, lang, t, nameOf])

  const held = race?.prev && o.prevSpent ? heldOf(bridge, o.prevSpent) : undefined

  const root = useRef<HTMLElement>(null)
  const sum = useRef<HTMLDivElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  const approx = useRef<HTMLSpanElement>(null)
  const line = useRef<HTMLDivElement>(null)

  // Самая длинная строка, которую покажет число: по ней — размер букв. Меняться
  // под пальцем он не должен.
  const widest = useMemo(() => {
    const rest = emsOf(formatMoney(o.spent, o.currency))
    const run = model?.ahead.length ? emsOf(formatMoney(endOf(o), o.currency)) + 0.62 : 0
    return Math.max(rest, run)
  }, [o, model])

  // Крупный шрифт в системе (Android) увеличивает и пиксели: число тогда ужимаем до
  // ширины экрана, а подписям графика даём больше места.
  const [zoom, setZoom] = useState(1)
  const fit = useRef(1)
  const ems = emsOf(formatMoney(o.spent, o.currency))
  useEffect(() => {
    const el = root.current!
    const ro = new ResizeObserver(() => {
      const w = sum.current?.offsetWidth ?? 0
      const wide = el.offsetWidth
      if (!w || !wide) return
      const full = w / fit.current
      const z = full / (ems * Math.min(56, (wide - 40) / widest))
      const next = Math.min(1, (wide - 40) / (full * (widest / ems)))
      if (Math.abs(next - fit.current) > 0.01) {
        fit.current = next
        el.style.setProperty('--fit', next.toFixed(3))
      }
      setZoom(z > 1.1 ? Math.round(z * 20) / 20 : 1)
    })
    ro.observe(sum.current!)
    return () => ro.disconnect()
  }, [ems, widest])

  /** Запись в «живой» слой: число, вывод. React его не перерисовывает. */
  const live = useMemo(
    () => ({
      open: (yes: boolean) => root.current?.toggleAttribute('data-live', yes),
      money: (v: number, guess: boolean) => {
        if (!num.current || !approx.current) return
        const s = formatMoney(guess ? v : exact(v), o.currency)
        const whole = s.slice(0, s.lastIndexOf(NBSP))
        if (num.current.textContent !== whole) num.current.textContent = whole
        approx.current.hidden = !guess
      },
      say: (head: string, rest: string, tone: Tone, aside = '') => {
        const el = line.current
        if (!el) return
        const [a, b, c] = el.children as unknown as HTMLElement[]
        a.textContent = rest ? head + ', ' : head
        b.textContent = rest
        b.className = TONE_TEXT[tone]
        c.textContent = aside && ', ' + aside
      },
    }),
    [o.currency],
  )

  const body = (
    <>
      {paint(say.text, say.tone)}
      {say.tap && <ChevronRight className="race-go" size={17} strokeWidth={2.8} aria-hidden />}
      {say.more && <span className="race-more">{say.more}</span>}
    </>
  )

  return (
    <section ref={root} className="race" data-tour="spent" {...MASK}>
      <div className="race-num" style={{ '--w': widest.toFixed(2) } as React.CSSProperties}>
        <div ref={sum} className="race-rest">
          <AnimatedMoney value={o.spent} currency={o.currency} />
        </div>
        <div className="race-live money" aria-hidden>
          <span ref={approx} className="race-approx" hidden>
            ≈
          </span>
          <span ref={num} />
          <span className="money-sym">{symbolOf(o.currency)}</span>
        </div>
      </div>

      <div className="race-say">
        {say.tap ? (
          <button
            type="button"
            className="race-rest race-tap"
            onClick={() => {
              hapticTap()
              on.plan('budget')
            }}
          >
            <span className="race-body">{body}</span>
          </button>
        ) : (
          <p className="race-rest">{body}</p>
        )}
        <div ref={line} className="race-live" aria-hidden>
          <span />
          <span />
          <span />
        </div>
      </div>

      {model && <Chart o={o} tone={say.tone} zoom={zoom} model={model} race={race} bridge={bridge} aside={held ? nameOf(held.categoryId) : ''} mode={mode} lang={lang} t={t} live={live} />}

      {!o.mixedCurrency && <Flow o={o} race={race} mode={mode} t={t} onAddIncome={on.addIncome} />}
    </section>
  )
})

const symbolOf = (c: Currency) => {
  const s = formatMoney(1, c)
  return s.slice(s.lastIndexOf(NBSP) + 1)
}

const EM_DIGIT = 0.585
const EM_SPACE = 0.2
const EM_FRAC = 1.02
const EM_SIGN = 0.38

/** Ширина суммы в «em» крупного числа — вместо замера: цифры моноширинные. */
function emsOf(money: string): number {
  const cut = money.lastIndexOf(NBSP)
  const num = money.slice(0, cut)
  const frac = /[.,]\d{2}$/.exec(num)
  const whole = frac ? num.slice(0, frac.index) : num
  let w = 0
  for (const ch of whole) w += ch >= '0' && ch <= '9' ? EM_DIGIT : EM_SPACE
  if (frac) w += EM_FRAC
  return w + 0.09 + EM_SIGN * (money.length - cut - 1)
}

/** Пришло и осталось. Доходов нет — предложение записать, а не «0 ₽». */
function Flow({ o, race, mode, t, onAddIncome }: { o: Overview; race: Race | null; mode: Period['mode']; t: Say; onAddIncome: () => void }) {
  if (o.income <= 0) {
    if (mode === 'day') return null
    return (
      <div className="race-flow">
        <button
          type="button"
          className="race-add"
          onClick={() => {
            hapticTap()
            onAddIncome()
          }}
        >
          <Plus size={17} strokeWidth={2.8} aria-hidden />
          {t('add_income')}
        </button>
      </div>
    )
  }
  // null — доход пришёл ещё не весь: «в минус» в день аванса было бы неправдой.
  // «Всё время» и последний день, в котором ждать уже нечего, — факт.
  const guess = !o.complete && mode !== 'all' && o.projected - o.spent > 0.5
  const left = o.leftProjected === null || (o.forecast.length > 0 && !foresees(o, race)) ? null : guess ? o.income - endOf(o) : o.leftProjected
  const sum = left === null ? '' : formatMoney(guess ? exact(left) : Math.abs(left), o.currency)
  return (
    <div className="race-flow">
      <div>
        <span>{t('came')}</span>
        {formatMoney(o.income, o.currency)}
      </div>
      {left !== null && (
        <div className={left < 0 ? 'an-t-up' : undefined}>
          <span>{t(left < 0 ? 'minus' : guess ? 'stays' : 'stayed')}</span>
          {guess ? `≈${NBSP}${sum}` : sum}
        </div>
      )}
    </div>
  )
}

/* ---------- График ---------- */

interface Live {
  open: (yes: boolean) => void
  money: (v: number, guess: boolean) => void
  say: (head: string, rest: string, tone: Tone, aside?: string) => void
}

const EASE_OPEN = [0.3, 0, 0.15, 1] as const
const OPEN_MS = 1150
const css = (e: readonly number[]) => `cubic-bezier(${e.join(',')})`

/** Значение той же кривой, что ведёт композитор, — чтобы число бежало вместе с линией. */
function bezier([x1, y1, x2, y2]: readonly [number, number, number, number]) {
  const f = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3
  return (x: number) => {
    let a = 0
    let b = 1
    for (let i = 0; i < 18; i++) {
      const k = (a + b) / 2
      if (f(x1, x2, k) < x) a = k
      else b = k
    }
    return f(y1, y2, (a + b) / 2)
  }
}
const opening = bezier(EASE_OPEN)
/** Когда шторка дойдёт до доли ширины `p`, мс. */
const openedAt = (p: number) => {
  let a = 0
  let b = 1
  for (let i = 0; i < 16; i++) {
    const k = (a + b) / 2
    if (opening(k) < p) a = k
    else b = k
  }
  return a * OPEN_MS
}

const move = (x: number, y: number) => `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`

let uid = 0

const Chart = memo(function Chart({ o, tone, zoom, model, race, bridge, aside, mode, lang, t, live }: { o: Overview; tone: Tone; zoom: number; model: Model; race: Race | null; bridge: Bridge | null; aside: string; mode: Period['mode']; lang: Lang; t: Say; live: Live }) {
  const active = useTabActive()
  const track = useStore((s) => s.track)
  // Ширину экрана узнаём у самого блока; до первого замера — ширина устройства.
  const [W, setW] = useState(() => screen.width || 390)

  const plot = useMemo(() => {
    const start = race?.prevStart ?? 0
    const prev =
      mode === 'month' ? dayjs(start).format('MMMM')
      : mode === 'week' ? t(o.endKey <= localDayKey(Date.now()) ? 'line_week_before' : 'line_week')
      : mode === 'year' ? String(new Date(start).getFullYear())
      : t('line_before')
    return plotOf(
      model,
      W,
      tone,
      { prev, budget: t('budget', { sum: bare(model.budget, o.currency) }), ahead: `≈${NBSP}${bare(endOf(o), o.currency)}` },
      ticksOf(model, W / zoom, lang, mode).map((x) => ({ ...x, x: x.x * zoom })),
      zoom,
    )
  }, [model, W, zoom, tone, mode, lang, race, o, t])

  // Смена периода: прежняя картинка гаснет, растягиваясь к новой, новая — из
  // высоты прежней. Конец линии при этом один и тот же — выглядит перетеканием.
  const [layers, setLayers] = useState<{ id: number; plot: Plot }[]>(() => [{ id: ++uid, plot }])
  if (layers[0].plot !== plot) {
    setLayers(layers[0].plot.model === model ? [{ id: layers[0].id, plot }] : [{ id: ++uid, plot }, layers[0]])
  }

  const box = useRef<HTMLDivElement>(null)
  const curtain = useRef<HTMLDivElement>(null)
  // В последний день периода «сегодня» — самый край: точка ушла бы за экран наполовину.
  const dotAt = (x: number, c: Curve) => {
    const inside = Math.max(9, Math.min(plot.W - 9, x))
    return move(inside, c.at(inside))
  }
  const rest = dotAt(plot.end[0], plot.fact)
  const inner = useRef<HTMLDivElement>(null)
  const notes = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const ghost = useRef<HTMLSpanElement>(null)
  const stem = useRef<HTMLSpanElement>(null)
  const veil = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width)
      if (w > 0) setW(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* ---------- Движение ---------- */

  const run = useRef<{ stop: () => void } | null>(null)

  /** Число бежит по высоте линии, пока `x(доля времени)` едет; кончилось — слой покоя. */
  const count = (ms: number, x: (u: number) => number, p: Plot, anims: Animation[]) => {
    let frame = 0
    const t0 = performance.now()
    const total = p.model.fact[p.model.fact.length - 1]
    const finish = () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      live.open(false)
      run.current = null
    }
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / ms)
      const at = x(u)
      if (u >= 1) return finish()
      const guess = at > p.end[0] + 0.5 && p.ahead !== null
      const c = guess ? p.ahead! : p.fact
      live.money(guess ? guessed(p.V(c.at(at)), total) : at >= p.end[0] ? total : Math.max(0, p.V(c.at(at))), guess)
      frame = requestAnimationFrame(step)
    }
    // Свёрнутый мини-апп кадров не рисует — конец наступит всё равно.
    const timer = setTimeout(finish, ms + 200)
    frame = requestAnimationFrame(step)
    run.current = {
      stop: () => {
        cancelAnimationFrame(frame)
        clearTimeout(timer)
        anims.forEach((a) => a.cancel())
        run.current = null
      },
    }
  }

  // Первый показ: шторка открывает картинку слева направо, число едет по линии.
  const played = useRef(false)
  useLayoutEffect(() => {
    if (!active || played.current) return
    played.current = true
    if (still() || !curtain.current || !inner.current) return
    const opts = { duration: OPEN_MS, easing: css(EASE_OPEN) }
    const anims = [
      curtain.current.animate({ transform: ['translate3d(-100%,0,0)', 'none'] }, opts),
      inner.current.animate({ transform: ['translate3d(100%,0,0)', 'none'] }, opts),
    ]
    if (notes.current) anims.push(notes.current.animate({ opacity: [0, 1] }, { duration: 360, delay: OPEN_MS * 0.55, easing: 'ease-out', fill: 'backwards' }))
    const near = dot.current?.firstElementChild
    if (near && model.open) {
      anims.push(near.animate({ transform: ['scale(0)', 'scale(1.18)', 'scale(1)'] }, { duration: 420, delay: Math.max(0, openedAt(plot.end[0] / plot.W) - 20), easing: 'cubic-bezier(.3,0,.2,1)', fill: 'backwards' }))
    }
    live.money(0, false)
    root(box.current)?.setAttribute('data-live', 'run')
    count(OPEN_MS, (u) => Math.min(plot.end[0], opening(u) * plot.W), plot, anims)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  // Смена периода.
  const shown = useRef(layers[0].id)
  useLayoutEffect(() => {
    if (shown.current === layers[0].id) return
    shown.current = layers[0].id
    run.current?.stop()
    release(true)
    if (dot.current) dot.current.style.transition = ''
    const old = layers[1]
    if (!old) return
    const el = inner.current
    const drop = () => setLayers((l) => (l.length > 1 && l[0].id === shown.current ? l.slice(0, 1) : l))
    if (!active || still() || !el) return drop()
    const h = (p: Plot) => Math.max(14, ZERO - p.end[1])
    const k = Math.min(1.5, Math.max(0.66, h(old.plot) / h(layers[0].plot)))
    const opts = { duration: 460, easing: 'cubic-bezier(.3,0,.12,1)' }
    const fade = { duration: 300, easing: 'ease', fill: 'forwards' as const }
    const [fresh, gone] = el.children
    fresh.animate({ transform: [`scaleY(${k})`, 'none'] }, opts)
    gone.animate({ transform: ['none', `scaleY(${1 / k})`] }, { ...opts, fill: 'forwards' })
    for (const pair of [el.children, notes.current?.children]) {
      pair?.[0]?.animate({ opacity: [0, 1] }, { ...fade, fill: 'none' })
      pair?.[1]?.animate({ opacity: [1, 0] }, fade)
    }
    const timer = setTimeout(drop, 470)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers])

  /* ---------- Палец ---------- */

  const at = useRef(-1)
  const left = useRef(0)
  const hold = useRef<{ x: number; timer: number } | null>(null)
  const seen = useRef(false)
  const back = useRef(0)
  useEffect(
    () => () => {
      // Остановили на полпути — сумма обязана остаться настоящей, а не «0».
      run.current?.stop()
      live.open(false)
      clearTimeout(back.current)
      if (hold.current) clearTimeout(hold.current.timer)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const { fact, ahead, prev, n, from } = model
  const now = fact.length - 1
  const shiftAt = useMemo(() => shiftsOf(model, bridge), [model, bridge])
  const valueAt = (i: number) => (i <= now ? fact[i] : ahead.length ? ahead[Math.min(ahead.length - 1, i - now)] : fact[now])
  /** Дальше прожитого без прогноза показывать нечего. */
  const max = ahead.length ? n - 1 : now

  const show = (i: number) => {
    if (i === at.current || !dot.current) return
    const was = at.current
    at.current = i
    const key = model.unit === 'month' ? monthAt(model.start, i) : dayAt(model.start, i)
    // У года день — пиксель: отклик на каждом слился бы в гул, поэтому по месяцам.
    if (was >= 0 && (n <= 62 || model.unit === 'month' || new Date(key).getMonth() !== new Date(dayAt(model.start, was)).getMonth())) hapticSelect()

    const guess = i > now
    // Прогноз круглый сразу: разница под числом считается из того, что на экране.
    const raw = valueAt(i)
    const v = !guess ? raw : i === n - 1 ? endOf(o) : guessed(raw, fact[now])
    const p = prev ? prev[Math.min(prev.length - 1, i)] : null
    // У самого края точка наполовину ушла бы за экран.
    const x = Math.max(9, Math.min(plot.W - 9, plot.X(i)))
    const y = x === plot.X(i) ? plot.Y(raw) : (guess ? plot.ahead! : plot.fact).at(x)
    // Сдвинутый платёж — не рост и не экономия: вычитаем, как вывод; не знаем чей — не сравниваем.
    const off = p === null ? 0 : shiftAt(i)
    const diff = p === null || off === null ? 0 : v - p - off
    const mark: Tone = p === null ? tone : Math.abs(diff) <= p * SAME ? 'ink' : diff > 0 ? 'up' : 'ok'
    dot.current.style.transform = move(x, y)
    dot.current.dataset.tone = mark
    dot.current.toggleAttribute('data-guess', guess)
    veil.current!.style.transform = move(x, 0)
    if (p !== null) {
      const py = x === plot.X(i) ? plot.Y(p) : plot.prev!.at(x)
      ghost.current!.style.transform = move(x, py)
      stem.current!.style.transform = `${move(x, Math.min(y, py))} scaleY(${(Math.abs(py - y) / 100).toFixed(3)})`
      stem.current!.dataset.tone = mark
    }

    live.money(v, guess)
    const money = (s: number) => (guess ? `≈${NBSP}` : '') + formatMoney(guess ? roundish(Math.abs(s)) : exact(s), o.currency)
    const all = mode === 'all'
    const head =
      model.unit === 'month' ? dayjs(key).format('MMMM YYYY')
      : (all && lang !== 'en' ? dayjs(key).format('D MMMM YYYY') : all ? dayjs(key).format('MMMM D, YYYY') : formatDay(key)).replace(/ /g, NBSP)
    let rest: string
    if (p !== null && off !== null && race) {
      const sum = money(diff)
      if (Math.abs(diff) < 1) rest = t('at_same')
      else if (mode === 'range') rest = t(diff > 0 ? 'at_more_before' : 'at_less_before', { sum })
      else rest = t(diff > 0 ? 'at_more' : 'at_less', { sum, of: ofPrev(o, race, mode, lang, t) })
    } else if (guess) rest = t('at_pace')
    else {
      const own = fact[i] - (i > 0 ? fact[i - 1] : 0)
      rest = own > 0 ? t(model.unit === 'month' ? 'at_month' : 'at_day', { sum: formatMoney(exact(own), o.currency) }) : t('at_free')
    }
    live.say(model.unit === 'month' ? head[0].toUpperCase() + head.slice(1) : head, rest, p === null ? 'ink' : mark, off && aside ? t('at_aside', { what: aside }) : '')
  }

  const indexAt = (x: number) => Math.max(from, Math.min(max, Math.round(((x - left.current) / plot.W) * n) - 1))

  const begin = (x: number) => {
    clearTimeout(back.current)
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
    run.current?.stop()
    at.current = -1
    dot.current!.style.transition = ''
    const b = box.current!
    show(indexAt(x))
    b.setAttribute('data-on', '')
    root(b)?.setAttribute('data-live', '')
    if (!seen.current) {
      seen.current = true
      track('visit_charts')
    }
  }

  /** Отпустил: точка едет по линии обратно к «сегодня», число — вместе с ней. */
  function release(now_ = false) {
    clearTimeout(back.current)
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
    const b = box.current
    const el = dot.current
    const i = at.current
    if (!b || !el) return
    b.removeAttribute('data-on')
    if (i < 0) {
      if (now_) live.open(false)
      return
    }
    at.current = -1
    // Переход при смене периода — свой; здесь точку ведёт готовая анимация.
    el.style.transition = 'none'
    el.style.transform = rest
    el.dataset.tone = tone
    el.removeAttribute('data-guess')
    if (now_ || still()) return live.open(false)
    const x0 = plot.X(i)
    const x1 = plot.end[0]
    const ms = 260 + Math.min(260, Math.abs(x1 - x0) * 1.1)
    const ease = (u: number) => 1 - (1 - u) ** 3
    const c = x0 > x1 && plot.ahead ? plot.ahead : plot.fact
    const frames = Array.from({ length: 19 }, (_, k) => {
      const x = x0 + (x1 - x0) * ease(k / 18)
      return { transform: dotAt(x, c) }
    })
    root(b)?.setAttribute('data-live', 'run')
    count(ms, (u) => x0 + (x1 - x0) * ease(u), plot, [el.animate(frames, { duration: ms })])
  }

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const x = e.clientX
      left.current = e.currentTarget.getBoundingClientRect().left
      if (e.pointerType === 'mouse') return begin(x)
      // Палец мог лечь ради прокрутки страницы: ждём движения вбок или паузы,
      // иначе число дёргалось бы при каждой прокрутке мимо графика.
      hold.current = { x, timer: window.setTimeout(() => begin(x), 120) }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (hold.current) {
        if (Math.abs(e.clientX - hold.current.x) > 4) begin(e.clientX)
        return
      }
      if (at.current >= 0) return show(indexAt(e.clientX))
      // Компьютер: числа идут за курсором и без нажатия.
      if (e.pointerType === 'mouse' && !run.current) {
        left.current = e.currentTarget.getBoundingClientRect().left
        begin(e.clientX)
      }
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      if (hold.current) {
        // Короткое касание: показать день и вернуться.
        begin(e.clientX)
        back.current = window.setTimeout(() => release(), 1100)
      } else if (e.pointerType !== 'mouse') release()
    },
    onPointerCancel: () => release(),
    onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') release()
    },
  }

  return (
    <div ref={box} className="race-box" data-prev={prev ? '' : undefined} data-swipe-ignore {...handlers}>
      <span className="sr-only">{ahead.length > 0 && t('to_end', { sum: formatMoney(endOf(o), o.currency) })}</span>
      <div ref={curtain} className="race-curtain" aria-hidden>
        <div ref={inner} className="race-inner">
          {layers.map((l) => (
            <Lines key={l.id} id={l.id} plot={l.plot} />
          ))}
        </div>
      </div>
      <div ref={notes} className="race-notes" aria-hidden>
        {layers.map((l) => (
          <Notes key={l.id} plot={l.plot} />
        ))}
      </div>
      <div className="race-hand" aria-hidden>
        <span ref={veil} className="race-veil" />
        <span ref={stem} className="race-stem" />
        <span ref={ghost} className="race-ghost" />
      </div>
      {/* Место точки в покое — «сегодня»; палец и возврат пишут transform сами. */}
      <div ref={dot} className="race-dot" style={{ transform: rest }} data-tone={tone} data-open={model.open || undefined} aria-hidden>
        <i />
      </div>
    </div>
  )
})

const root = (el: HTMLElement | null) => el?.closest<HTMLElement>('.race') ?? null

/** Картинка целиком: после первой отрисовки не меняется, двигают её слой. */
const Lines = memo(function Lines({ id, plot: p }: { id: number; plot: Plot }) {
  const k = 'race' + id
  const { W } = p
  const [ex, ey] = p.end
  const color = `var(--race-${p.tone})`
  return (
    <svg className="race-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fill="none">
      <defs>
        <linearGradient id={k + 'a'} gradientUnits="userSpaceOnUse" x1="0" y1={ey} x2="0" y2={H}>
          <stop offset="0" stopColor={color} stopOpacity=".24" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={k + 'f'} gradientUnits="userSpaceOnUse" x1={ex} y1="0" x2={W} y2="0">
          <stop offset="0" stopColor={color} stopOpacity=".4" />
          <stop offset="1" stopColor={color} stopOpacity=".1" />
        </linearGradient>
        <linearGradient id={k + 'l'} gradientUnits="userSpaceOnUse" x1={p.fact.x0} y1="0" x2={ex} y2="0">
          <stop offset=".3" stopColor="var(--race-ink)" />
          <stop offset="1" stopColor={color} />
        </linearGradient>
        {p.prev && (
          <>
            <clipPath id={k + 'u'}>
              <path d={`M0 0L0 ${ZERO}L${p.prev.d}L${W} 0Z`} />
            </clipPath>
            <clipPath id={k + 'd'}>
              <path d={`M0 ${H}L0 ${ZERO}L${p.prev.d}L${W} ${H}Z`} />
            </clipPath>
          </>
        )}
      </defs>
      <path d={`M${p.fact.d}L${ex} ${H}L${p.fact.x0} ${H}Z`} fill={`url(#${k}a)`} />
      {p.prev && <Gap k={k} fact={p.fact} prev={p.prev} />}
      {p.high && p.low && <path d={`M${p.high.d}L${p.low.back}Z`} fill={`url(#${k}f)`} />}
      {/* Середина веера: у новичка разброса ещё нет, и без неё прогноз пропадал бы. */}
      {p.ahead && <path d={`M${p.ahead.d}`} stroke={`url(#${k}f)`} strokeWidth="2.5" strokeLinecap="round" />}
      {p.budgetY !== null && <path d={`M0 ${p.budgetY}H${W}`} stroke="var(--an-line)" strokeWidth="2" strokeDasharray="0.1 6" strokeLinecap="round" />}
      {p.prev && <path d={`M${p.prev.d}`} stroke="var(--an-ghost)" strokeWidth="2.5" strokeLinecap="round" />}
      <path d={`M${p.fact.d}`} stroke={`url(#${k}l)`} strokeWidth={p.model.n > DENSE ? 3.5 : 4.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
})

/** Подписи — отдельно от линий: шторка не режет их по буквам, а растяжение не плющит. */
const Notes = memo(function Notes({ plot: p }: { plot: Plot }) {
  return (
    <div className="race-layer">
      {p.labels.map((l) => (
        <span key={l.key} className="race-label" data-key={l.key} data-tone={p.tone} style={{ left: l.x, top: l.y }}>
          {l.text}
        </span>
      ))}
      {p.ticks.map((x) => (
        <span key={x.x} className="race-label race-tick" style={{ left: x.x }}>
          {x.text}
        </span>
      ))}
    </div>
  )
})

/** Просвет: одна область между линиями, а цвет — по ту или эту сторону прошлого периода. */
function Gap({ k, fact, prev }: { k: string; fact: Curve; prev: Curve }) {
  // Под нашей линией, но над прошлой, — дороже; над нашей, но под прошлой, — дешевле.
  return (
    <>
      <path d={`M${fact.d}L${fact.x1} ${H}L${fact.x0} ${H}Z`} clipPath={`url(#${k}u)`} fill="var(--race-up)" fillOpacity=".36" />
      <path d={`M${fact.d}L${fact.x1} 0L${fact.x0} 0Z`} clipPath={`url(#${k}d)`} fill="var(--race-ok)" fillOpacity=".36" />
    </>
  )
}
