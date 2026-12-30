import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { activeTransactions, periodBounds, selectAllCategories, selectRecurring, txCurrency, useStore, type Period, type State } from '../../store/transactions'
import { selectCalendarMonth, selectYearMap, type CalendarDay } from '../../store/analytics'
import type { YearMap } from '../../lib/insight-lab'
import { getCurrency, type Currency } from '../../lib/currencies'
import { dayjs, formatDay, formatMoney } from '../../lib/format'
import { weekdaysFull, weekdaysShort } from '../../lib/i18n'
import { localDayKey, parseDay } from '../../lib/day'
import { recurringKey } from '../../lib/recurring'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { useBackButton } from '../../lib/useBackButton'
import { useTabActive } from '../../lib/tabActive'
import { MASK, UNMASK } from '../../lib/clarity'
import type { BlockProps } from './block'
import { roundish, says } from './say'
import './when.css'

const useSay = says({
  ru: {
    title: 'Когда',
    expense: 'Траты',
    income: 'Доходы',
    both: 'Траты и доходы',
    net: 'Итог',
    what: 'Что показать',
    month: 'Месяц',
    year: 'Год',
    span: 'Месяц или год',
    average: '{day}: в среднем {sum}',
  },
  en: {
    title: 'When',
    expense: 'Spending',
    income: 'Income',
    both: 'Spending and income',
    net: 'Net',
    what: 'What to show',
    month: 'Month',
    year: 'Year',
    span: 'Month or year',
    average: '{day}: {sum} on average',
  },
})

/* ---------- Что показывать ---------- */

type CalMode = 'expense' | 'income' | 'both' | 'net'
const MODES: CalMode[] = ['expense', 'income', 'both', 'net']
const MODE_KEY = 'koshel:calMode'
function readMode(): CalMode {
  try {
    const v = localStorage.getItem(MODE_KEY) as CalMode
    return MODES.includes(v) ? v : 'expense'
  } catch {
    return 'expense'
  }
}

/** Месяц календаря: где кончается период, но не позже сегодняшнего. */
function monthOfPeriod(period: Period): number {
  const { end } = periodBounds(period)
  const d = new Date(Math.min(+end - 1, Date.now()))
  return +new Date(d.getFullYear(), d.getMonth(), 1)
}

const still = () => document.documentElement.classList.contains('perf-low') || matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Число в клетке ---------- */

// Ширина в обычных буквах: крупный шрифт — то же, что узкий экран. Меряем при загрузке и
// смене размера, не посреди отрисовки (чтение innerWidth раскладывает страницу).
const inChars = () => (typeof window === 'undefined' ? 390 : (window.innerWidth * 16) / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16))
let screen = inChars()
if (typeof window !== 'undefined') window.addEventListener('resize', () => (screen = inChars()))

const plain = new Map<string, Intl.NumberFormat>()
function digits(v: number, currency: Currency, frac: number): string {
  const { locale } = getCurrency(currency)
  const key = locale + frac
  let f = plain.get(key)
  if (!f) plain.set(key, (f = new Intl.NumberFormat(locale, { maximumFractionDigits: frac })))
  return f.format(v)
}

/**
 * Сумма дня в клетке: до 100 000 — целиком и с разрядами («12 850»), дальше тысячами («150к») и
 * миллионами («5,2м»). Узкий экран и знак впереди («Оба», «Итог») переходят на тысячи раньше.
 */
function cellSum(v: number, currency: Currency, lang: string, signed: boolean): string {
  const a = Math.abs(v)
  const cut = screen < 360 ? (signed ? 1_000 : 10_000) : signed ? 10_000 : 100_000
  if (Math.round(a) < cut) return digits(a, currency, a < 10 ? 1 : 0)
  const en = lang === 'en'
  const m = a >= 999_500
  const n = a / (m ? 1_000_000 : 1000)
  return digits(n, currency, n >= (screen < 360 && signed ? 10 : 100) ? 0 : 1) + (m ? (en ? 'M' : 'м') : en ? 'k' : 'к')
}

/* ---------- Ступени тепла ---------- */

/** Верхняя ступень делится надвое (среднее геометрическое): самый дорогой день обязан выделяться и среди дорогих. */
const stepOf = (v: number, steps: readonly number[]) =>
  v <= 0 ? 0 : v <= steps[0] ? 1 : v <= steps[1] ? 2 : v <= steps[2] ? 3 : v < Math.sqrt(steps[2] * steps[3]) ? 4 : 5

/** Доход дня без «Сверить баланс»: корректировка — не заработок, день она не красит. */
const earned = (d: CalendarDay | null | undefined) => (d ? d.income - (d.adjustIncome ?? 0) : 0)
/** Траты дня — так же. Обязательные платежи здесь есть: цвет клетки — про ту же сумму, что на ней написана. */
const spent = (d: CalendarDay | null | undefined) => (d ? d.expense - (d.adjustExpense ?? 0) : 0)

/** Траты года по дням — [месяц][число], тем же счётом, что и клетка месяца. */
function spentByDay(s: State, year: number): number[][] {
  const out = Array.from({ length: 12 }, () => new Array<number>(32).fill(0))
  const cur = s.account ?? s.currency
  const from = +new Date(year, 0, 1)
  const to = +new Date(year + 1, 0, 1)
  for (const t of activeTransactions(s)) {
    if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
    const x = parseDay(t.date)
    if (!(x >= from && x < to)) continue
    const d = new Date(x)
    out[d.getMonth()][d.getDate()] += t.amount
  }
  return out
}

/** Год рисуем, когда в нём есть хотя бы два месяца с тратами. */
const isYear = (map: YearMap) => map.days.filter((m) => m.some((v) => v !== null && v > 0)).length > 1
/** Свои даты длиннее — это уже не месяц: сразу карта года. */
const LONG_SPAN = 62 * 86_400_000

/** Доходы и итог: по четвертям, а пока дней мало — долей самого большого. */
function quartiles(values: number[]): [number, number, number, number] {
  const nz = values.filter((v) => v > 0).sort((a, b) => a - b)
  const max = nz[nz.length - 1] ?? 0
  if (nz.length < 6) return [max / 4, max / 2, max * 0.75, max]
  const q = (p: number) => nz[Math.floor(p * (nz.length - 1))]
  return [q(0.25), q(0.5), q(0.8), max]
}

/** Обязательные платежи месяца: число → цвет категории платежа. Шарик объясняет, почему день горячий. */
function paidDays(s: State, monthStart: number): Map<number, string> {
  const out = new Map<number, string>()
  const recurring = selectRecurring(s)
  if (!recurring.length) return out
  const keys = new Set(recurring.flatMap((r) => r.keys))
  const colors = new Map(selectAllCategories(s).map((c) => [c.id, c.color]))
  const first = new Date(monthStart)
  const next = +new Date(first.getFullYear(), first.getMonth() + 1, 1)
  const cur = s.account ?? s.currency
  const biggest = new Map<number, number>()
  for (const t of activeTransactions(s)) {
    if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
    const x = parseDay(t.date)
    if (!(x >= monthStart && x < next) || !keys.has(recurringKey(t.categoryId, t.amount))) continue
    const d = new Date(x).getDate()
    if ((biggest.get(d) ?? 0) >= t.amount) continue
    biggest.set(d, t.amount)
    out.set(d, colors.get(t.categoryId) ?? '#8A968F')
  }
  return out
}

/* ---------- Блок ---------- */

export const WhenBlock = memo(function WhenBlock({ o, data, period, on }: BlockProps) {
  const say = useSay()
  const monthStart = monthOfPeriod(period)
  const first = new Date(monthStart)
  const map = selectYearMap(data, first.getFullYear())
  const own = useMemo(() => isYear(map), [map])
  // В январе своего года ещё нет: на карте — прошлый, и ступени тепла его же.
  const past = selectYearMap(data, first.getFullYear() - 1)
  const pastFits = useMemo(() => !own && isYear(past), [own, past])
  const wide = pastFits ? past : map
  const { start, end } = periodBounds(period)
  const [mode, setMode] = useState<CalMode>(readMode)
  // Выбор «Месяц / Год» живёт, пока не сменили вид периода: у года и «за всё время» сразу карта года.
  const byDefault = own && (period.mode === 'year' || period.mode === 'all' || +end - +start > LONG_SPAN) ? 'year' : 'month'
  const [chosen, setChosen] = useState<{ of: string; view: 'month' | 'year' }>({ of: period.mode, view: byDefault })
  const hasYear = own || pastFits
  const view = !hasYear ? 'month' : chosen.of === period.mode ? chosen.view : byDefault
  const readRef = useRef<HTMLDivElement>(null)
  const days = selectCalendarMonth(data, monthStart)

  if (!hasYear && !days.some(Boolean)) return null

  const pick = (v: 'month' | 'year') => {
    if (v === view) return
    hapticSelect()
    setChosen({ of: period.mode, view: v })
  }
  // Месяц в шапке вкладки уже назван; у недели, года и своего периода его видно только здесь.
  const monthName = period.mode === 'month' ? say('month') : dayjs(monthStart).format('MMMM').replace(/^./, (c) => c.toUpperCase())

  return (
    <section className="an-block wh" data-an="when">
      <div className="wh-head" ref={readRef}>
        <div className="wh-title">
          <div className="wh-name">
            <h2 className="an-h" {...UNMASK}>
              {say('title')}
            </h2>
            {view === 'month' && <ModeMenu mode={mode} onPick={setMode} />}
          </div>
          {hasYear && (
            <div role="group" aria-label={say('span')} className="wh-views" {...UNMASK}>
              {(['month', 'year'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => pick(v)}>
                  {v === 'month' ? monthName : own ? say('year') : past.year}
                </button>
              ))}
            </div>
          )}
        </div>
        {view === 'year' && (
          <div className="wh-read" aria-hidden {...MASK}>
            <span />
            <span className="tabular" />
          </div>
        )}
      </div>
      {view === 'month' ? (
        <MonthView o={o} data={data} period={period} monthStart={monthStart} days={days} flex={map.days[first.getMonth()]} steps={wide.steps} mode={mode} onDay={on.day} />
      ) : (
        <YearView
          data={data}
          map={wide}
          shown={own && (period.mode === 'month' || period.mode === 'week' || period.mode === 'day') ? first.getMonth() : -1}
          lo={own && period.mode === 'range' ? localDayKey(+start) : -Infinity}
          hi={own && period.mode === 'range' ? localDayKey(+end) : Infinity}
          currency={o.currency}
          headRef={readRef}
          onMonth={(m) => {
            hapticTap()
            setChosen({ of: 'month', view: 'month' })
            on.month(+new Date(wide.year, m, 1))
          }}
        />
      )}
    </section>
  )
})

/* ---------- Меню: траты, доходы, оба, итог ---------- */

function ModeMenu({ mode, onPick }: { mode: CalMode; onPick: (m: CalMode) => void }) {
  const say = useSay()
  const [open, setOpen] = useState(false)
  useBackButton(open, () => setOpen(false), true)
  return (
    <div className="wh-menu" {...UNMASK}>
      <button
        type="button"
        data-an="when-mode"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          hapticSelect()
          setOpen((v) => !v)
        }}
        className="wh-mode press-soft"
      >
        <span className="sr-only">{say('what')}: </span>
        {say(mode)}
        <ChevronDown size={15} strokeWidth={3} aria-hidden className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <button aria-hidden tabIndex={-1} onClick={() => setOpen(false)} data-swipe-ignore className="fixed inset-0 z-40 cursor-default" />
          <div
            role="menu"
            data-swipe-ignore
            className="menu-in absolute left-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-2xl bg-surface-raised p-1 shadow-raised ring-1 ring-black/5 dark:shadow-raised-dark dark:ring-white/10"
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                role="menuitemradio"
                aria-checked={m === mode}
                onClick={() => {
                  hapticSelect()
                  setOpen(false)
                  onPick(m)
                  try {
                    localStorage.setItem(MODE_KEY, m)
                  } catch {
                    /* приватный режим: выбор не запомнится */
                  }
                }}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold ${
                  m === mode ? 'bg-brand-500/15 text-brand-700 dark:text-brand-200' : 'text-ink active:bg-surface-sunken'
                }`}
              >
                {say(m)}
                {m === mode && <Check size={16} strokeWidth={2.6} className="text-brand-600 dark:text-brand-300" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/* ---------- Месяц ---------- */

interface MonthProps extends Pick<BlockProps, 'o' | 'data' | 'period'> {
  monthStart: number
  days: (CalendarDay | null)[]
  /** Гибкие траты месяца по числам: null — день ещё не вели. */
  flex: (number | null)[]
  /** Ступени тепла — от гибких трат года: аренда красит свой день, но шкалу не сдвигает. */
  steps: readonly number[]
  mode: CalMode
  onDay: (dayKey: number) => void
}

function MonthView({ o, data, period, monthStart, days, flex, steps, mode, onDay }: MonthProps) {
  const lang = useStore((s) => s.lang)
  const first = new Date(monthStart)
  const month = first.getMonth()
  const count = new Date(first.getFullYear(), month + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7
  const today = localDayKey(Date.now())
  const { start, end } = periodBounds(period)
  const lo = localDayKey(+start)
  const hi = localDayKey(+end)
  const paid = useMemo(() => paidDays(data, monthStart), [data, monthStart])

  // Траты — ступенями года: спокойный месяц и выглядит спокойным, а не перекрашивается от своих же максимумов.
  const scale = useMemo(
    () => ({
      income: quartiles(days.map(earned)),
      net: quartiles(days.map((d, i) => (d ? Math.abs(earned(d) - (flex[i] ?? 0)) : 0))),
    }),
    [days, flex],
  )

  // Листают месяц — сетка приезжает с той стороны, куда листали.
  const gridRef = useRef<HTMLDivElement>(null)
  const was = useRef(monthStart)
  const active = useTabActive()
  useLayoutEffect(() => {
    const dir = Math.sign(monthStart - was.current)
    was.current = monthStart
    if (!dir || !active || still()) return
    gridRef.current?.animate([{ transform: `translate3d(${dir * 36}px, 0, 0)`, opacity: 0 }, { transform: 'none', opacity: 1 }], {
      duration: 340,
      easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
    })
  }, [monthStart, active])

  // Столбик нажали — виден весь его день недели; сменился месяц — снова все.
  const [col, setCol] = useState<{ of: number; i: number } | null>(null)
  const picked = col?.of === monthStart ? col.i : -1

  const money = (v: number) => formatMoney(Math.round(v), o.currency)
  const sum = (v: number) => cellSum(v, o.currency, lang, mode === 'both' || mode === 'net')

  const look = (d: number, day: CalendarDay | null, ahead: boolean): { heat: string; lines: { text: string; tone?: string }[] } => {
    // «Сверить баланс» — не трата и не доход: в клетке её нет, она видна в карточке дня.
    const inc = earned(day)
    const exp = spent(day)
    if (mode === 'expense') return { heat: ahead ? '' : 'e' + stepOf(exp, steps), lines: exp > 0 ? [{ text: sum(exp) }] : [] }
    if (mode === 'income') return { heat: 'i' + stepOf(inc, scale.income), lines: inc > 0 ? [{ text: sum(inc) }] : [] }
    if (mode === 'net') {
      if (!inc && !exp) return { heat: 'e0', lines: [] }
      const v = inc - exp
      const step = v ? Math.max(1, stepOf(Math.abs(v), scale.net)) : 0
      return { heat: (step && v > 0 ? 'i' : 'e') + step, lines: [{ text: (v > 0 ? '+' : v < 0 ? '−' : '') + sum(v) }] }
    }
    const lines = []
    if (inc > 0) lines.push({ text: '+' + sum(inc), tone: 'an-t-ok' })
    if (exp > 0) lines.push({ text: '−' + sum(exp), tone: 'an-t-up' })
    return { heat: 'e0', lines }
  }

  return (
    <div className="wh-month">
      <WeekBars o={o} shown={mode === 'expense' || mode === 'both'} picked={picked} onPick={(i) => setCol(i === picked ? null : { of: monthStart, i })} />
      <div className="wh-clip">
        <div ref={gridRef} className="wh-grid" data-col={picked >= 0 ? picked : undefined}>
          {Array.from({ length: count }, (_, k) => {
            const d = k + 1
            const key = +new Date(first.getFullYear(), month, d)
            const day = days[d]
            const future = key > today
            // До начала учёта: дня ещё не вели, это не «ноль».
            const before = !future && !day && flex[d] === null
            const outside = key < lo || key >= hi
            const v = look(d, day, future)
            const dot = mode !== 'income' ? paid.get(d) : undefined
            const cls = ['wh-day', v.heat && !(future || before) ? 'wh-' + v.heat : '']
            if (future) cls.push('is-ahead')
            if (before) cls.push('is-before')
            if (outside) cls.push('is-out')
            if (key === today) cls.push('is-today')
            if (v.lines.length > 1) cls.push('is-two')
            if (picked >= 0 && (offset + k) % 7 !== picked) cls.push('is-dim')
            return (
              <button
                key={d}
                type="button"
                data-day={d}
                disabled={!day && (future || before)}
                onClick={() => {
                  hapticTap()
                  onDay(key)
                }}
                className={cls.filter(Boolean).join(' ')}
                style={d === 1 && offset ? { gridColumnStart: offset + 1 } : undefined}
              >
                {/* Для диктора — текстом под маской: атрибуты Clarity пишет как есть. */}
                <span className="sr-only" {...MASK}>
                  {formatDay(key)}
                  {spent(day) > 0 ? ', −' + money(spent(day)) : ''}
                  {earned(day) > 0 ? ', +' + money(earned(day)) : ''}
                </span>
                <span aria-hidden className="wh-num">
                  {d}
                </span>
                {v.lines.map((l, i) => (
                  <span key={i} aria-hidden className={`wh-sum tabular ${l.tone ?? ''}`} {...MASK}>
                    {l.text}
                  </span>
                ))}
                {dot && <i aria-hidden className="wh-paid" style={{ '--c': dot } as CSSProperties} />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Шапка календаря: средний день недели столбиком над своей колонкой. */
function WeekBars({ o, shown, picked, onPick }: { o: BlockProps['o']; shown: boolean; picked: number; onPick: (i: number) => void }) {
  const lang = useStore((s) => s.lang)
  const say = useSay()
  const short = weekdaysShort(lang)
  const full = weekdaysFull(lang)
  const has = shown && o.weekday.length === 7
  const max = Math.max(...o.weekday, 0)
  const top = o.weekday.indexOf(max)
  const lit = picked >= 0 ? picked : top

  // Столбики вырастают, когда календарь впервые показался на экране.
  const ref = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  const played = useRef(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !has || !active || played.current || still()) return
    const io = new IntersectionObserver((list) => {
      if (!list.some((e) => e.isIntersecting)) return
      io.disconnect()
      played.current = true
      el.querySelectorAll<HTMLElement>('.wh-bar i').forEach((bar, i) =>
        bar.animate([{ transform: 'translate3d(0, 100%, 0)' }, { transform: bar.style.transform }], {
          duration: 560,
          delay: i * 35,
          easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
          fill: 'backwards',
        }),
      )
    })
    io.observe(el)
    return () => io.disconnect()
  }, [has, active])

  if (!has || max <= 0)
    return (
      <div className="wh-week" aria-hidden>
        {short.map((w) => (
          <span key={w} className="wh-wd">
            {w}
          </span>
        ))}
      </div>
    )

  return (
    <div className="wh-week" ref={ref}>
      {o.weekday.map((v, i) => {
        const h = Math.max(v / max, 0.04)
        // Среднее до рубля не бывает: «≈ 4 700», и видно, что это не сумма какого-то дня.
        const about = roundish(v) || v
        return (
          <button
            key={i}
            type="button"
            aria-pressed={picked === i}
            onClick={() => {
              hapticSelect()
              onPick(i)
            }}
            className={`wh-col ${i === lit ? 'is-lit' : ''}`}
          >
            <span className="sr-only" {...MASK}>
              {say('average', { day: full[i], sum: '≈\u00A0' + formatMoney(about, o.currency) })}
            </span>
            <span aria-hidden className="wh-bar">
              <i style={{ transform: `translate3d(0, ${((1 - h) * 100).toFixed(1)}%, 0)` }} />
              {i === lit && (
                <b className="tabular" style={{ transform: `translate3d(-50%, ${(-h * 56 - 4).toFixed(1)}px, 0)` }} {...MASK}>
                  ≈&nbsp;{cellSum(about, o.currency, lang, false)}
                </b>
              )}
            </span>
            <span aria-hidden className="wh-wd">
              {short[i]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Год ---------- */

// Клетка карты — отрезок с круглыми концами: контур года умещается в пяти коротких path.
const CELL_W = 10
const CELL_H = 21
const W = 31 * CELL_W
const H = 12 * CELL_H

/** Палец держали меньше и почти не двигали — это нажатие на месяц. */
const TAP_MS = 350
const TAP_PX = 8

function YearView({
  data,
  map,
  shown,
  lo,
  hi,
  currency,
  headRef,
  onMonth,
}: {
  data: State
  map: YearMap
  /** Месяц, который открыт во всей Аналитике; −1 — не месяц. */
  shown: number
  /** Свои даты: дни вне [lo, hi) приглушены. */
  lo: number
  hi: number
  currency: Currency
  headRef: RefObject<HTMLDivElement>
  onMonth: (m: number) => void
}) {
  const sums = useMemo(() => spentByDay(data, map.year), [data, map.year])
  const { paths, faint, dots, filled } = useMemo(() => {
    const paths = ['', '', '', '', '', '']
    const faint = ['', '', '', '', '', '']
    let dots = ''
    const filled: boolean[] = []
    for (let m = 0; m < 12; m++) {
      const len = new Date(map.year, m + 1, 0).getDate()
      let any = false
      for (let d = 1; d <= len; d++) {
        const x = (d - 0.5) * CELL_W
        const y = (m + 0.5) * CELL_H
        if ((map.days[m]?.[d] ?? null) === null) {
          dots += `M${x} ${y}v0`
          continue
        }
        any = true
        const key = +new Date(map.year, m, d)
        const to = key >= lo && key < hi ? paths : faint
        to[stepOf(sums[m][d], map.steps)] += `M${x} ${y - 4.5}v9`
      }
      filled.push(any)
    }
    return { paths, faint, dots, filled }
  }, [map, sums, lo, hi])

  /* Палец по карте: дата и сумма — в строке заголовка, крупно и не под пальцем. */
  const markRef = useRef<HTMLSpanElement>(null)
  const box = useRef({ left: 0, top: 0, width: 1, height: 1 })
  const from = useRef({ x: 0, y: 0, t: 0, moved: false, id: -1 })
  const last = useRef('')
  const hideAt = useRef(0)
  const hide = () => {
    last.current = ''
    headRef.current?.removeAttribute('data-read')
    markRef.current?.removeAttribute('data-on')
  }
  useEffect(
    () => () => {
      clearTimeout(hideAt.current)
      // eslint-disable-next-line react-hooks/exhaustive-deps
      headRef.current?.removeAttribute('data-read')
    },
    [headRef],
  )

  const show = (cx: number, cy: number) => {
    const { left, top, width, height } = box.current
    const m = Math.min(11, Math.max(0, Math.floor(((cy - top) / height) * 12)))
    const row = map.days[m] ?? []
    let d = Math.min(31, Math.max(1, Math.floor(((cx - left) / width) * 31) + 1))
    // Не прожитый или не учтённый день — к ближайшему, за который есть что сказать.
    for (let k = 0; k < 31 && (row[d] ?? null) === null; k++) {
      const a = d - k - 1
      const b = d + k + 1
      if (a >= 1 && (row[a] ?? null) !== null) d = a
      else if (b <= 31 && (row[b] ?? null) !== null) d = b
    }
    if ((row[d] ?? null) === null) return
    const id = m + '.' + d
    if (id === last.current) return
    if (last.current) hapticSelect()
    last.current = id
    const key = +new Date(map.year, m, d)
    const [name, amount] = headRef.current!.querySelectorAll<HTMLElement>('.wh-read > span')
    name.textContent = formatDay(key)
    amount.textContent = formatMoney(Math.round(sums[m][d]), currency)
    const mark = markRef.current!
    mark.style.transform = `translate3d(${(((d - 0.5) * width) / 31).toFixed(1)}px, ${(((m + 0.5) * height) / 12).toFixed(1)}px, 0)`
    headRef.current!.setAttribute('data-read', '')
    mark.setAttribute('data-on', '')
  }

  const rowAt = (cy: number) => Math.min(11, Math.max(0, Math.floor(((cy - box.current.top) / box.current.height) * 12)))
  const down = (e: ReactPointerEvent<HTMLElement>) => {
    clearTimeout(hideAt.current)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* старый движок без захвата */
    }
    const r = e.currentTarget.getBoundingClientRect()
    box.current = { left: r.left, top: r.top, width: r.width, height: r.height }
    from.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, id: e.pointerId }
    show(e.clientX, e.clientY)
  }
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const f = from.current
    if (f.id !== e.pointerId) return
    if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > TAP_PX) f.moved = true
    show(e.clientX, e.clientY)
  }
  const up = (e: ReactPointerEvent<HTMLElement>) => {
    const f = from.current
    if (f.id !== e.pointerId) return
    f.id = -1
    const m = rowAt(f.y)
    if (!f.moved && e.timeStamp - f.t < TAP_MS && filled[m]) {
      hide()
      onMonth(m)
      return
    }
    hideAt.current = window.setTimeout(hide, 1600)
  }
  const cancel = () => {
    from.current.id = -1
    hide()
  }

  /* Карта открывается слева направо, как год: край едет, рисунок стоит. */
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  const opened = useRef(false)
  useLayoutEffect(() => {
    if (opened.current || !active || still()) return
    opened.current = true
    const t: KeyframeAnimationOptions = { duration: 620, easing: 'cubic-bezier(0.3, 0.6, 0.2, 1)' }
    outer.current?.animate([{ transform: 'translate3d(-100%, 0, 0)' }, { transform: 'none' }], t)
    inner.current?.animate([{ transform: 'translate3d(100%, 0, 0)' }, { transform: 'none' }], t)
  }, [active])

  return (
    <div className="wh-year">
      <div className="wh-months" {...UNMASK}>
        {filled.map((any, m) => (
          <button key={m} type="button" disabled={!any} aria-current={m === shown || undefined} onClick={() => onMonth(m)}>
            <span className="sr-only">{dayjs(new Date(map.year, m, 1)).format('MMMM YYYY')}</span>
            <span aria-hidden>{dayjs(new Date(map.year, m, 1)).format('MMM').replace('.', '').slice(0, 3)}</span>
          </button>
        ))}
      </div>
      <div className="wh-map" data-an="when-year" data-swipe-ignore onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} {...MASK}>
        <div className="wh-curtain">
          <div ref={outer} className="wh-curtain-out">
            <div ref={inner}>
              <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
                <path d={dots} className="wh-dots" />
                <g className="wh-faint">{faint.map((d, i) => d && <path key={i} d={d} className={'wh-p' + i} />)}</g>
                {paths.map((d, i) => (
                  <path key={i} d={d} className={'wh-p' + i} />
                ))}
              </svg>
            </div>
          </div>
        </div>
        <span ref={markRef} aria-hidden className="wh-mark" />
      </div>
    </div>
  )
}
