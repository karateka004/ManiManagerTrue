import { memo, useEffect, useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { useStore, selectAnalyticsCurrency } from '../../store/transactions'
import { selectMonthOverview, selectMonths } from '../../store/analytics'
import type { MonthSum } from '../../lib/insight-lab'
import { dayjs, formatMoney } from '../../lib/format'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { useArrive } from './arrive'
import type { BlockProps } from './block'
import { says } from './say'
import { monthShort } from './text'
import './year.css'

const useSay = says({
  ru: {
    title: 'По месяцам',
    year: 'за год',
    left: 'осталось {v}',
    minus: 'в минус {v}',
    mean: 'в среднем уходит {v}',
    spent: 'ушло {v}',
    flow: 'пришло {a}, ушло {b}',
    empty: 'записей нет',
  },
  en: {
    title: 'By month',
    year: 'in a year',
    left: '{v} left',
    minus: '{v} overspent',
    mean: '{v} spent on average',
    spent: '{v} spent',
    flow: '{a} in, {b} out',
    empty: 'nothing logged',
  },
})

const COUNT = 12
/** Высота самого высокого столбика, px. */
const H = 132
/** Сколько держим месяц в заголовке после того, как палец ушёл, мс. */
const HOLD = 1800
/** Ниже этой доли обычного дохода идущий месяц ещё ждёт зарплату: красным его не пугаем. */
const ARRIVED = 0.8

/** Что лежит в столбике: расход, а на нём — остаток или перерасход. Высоты — в деньгах. */
interface Column {
  base: number
  /** Прогноз: сколько ещё добавится к расходу. */
  more: number
  cap: number
  tone: 'ok' | 'up'
  /** Шапка — ещё прогноз. */
  guess: boolean
  /** Перерасход уже есть, а месяц идёт: сколько к нему добавится. */
  over: number
}

function columnOf(m: MonthSum, ahead: number, usual: number): Column {
  const none = { more: 0, cap: 0, tone: 'ok' as const, guess: false, over: 0 }
  if (m.current) {
    const end = Math.max(m.expense, ahead)
    const waiting = m.income < usual * ARRIVED
    if (m.income <= 0 || (waiting && m.income < end)) return { ...none, base: m.expense, more: end - m.expense }
    if (m.income >= end) return { base: m.expense, more: end - m.expense, cap: m.income - end, tone: 'ok', guess: true, over: 0 }
    // Уже потратил больше, чем пришло, — факт; сверх этого — прогноз.
    if (m.expense > m.income) return { base: m.income, more: 0, cap: m.expense - m.income, tone: 'up', guess: false, over: end - m.expense }
    return { base: m.expense, more: m.income - m.expense, cap: end - m.income, tone: 'up', guess: true, over: 0 }
  }
  if (m.income <= 0) return { ...none, base: m.expense }
  return { ...none, base: Math.min(m.income, m.expense), cap: Math.abs(m.income - m.expense), tone: m.income >= m.expense ? 'ok' : 'up' }
}

/**
 * Месяцы матовыми столбиками в одном масштабе: серое — сколько ушло, зелёная шапка —
 * сколько осталось, красная — на сколько вышел за доход. Нет доходов — просто расход.
 * У идущего месяца прозрачное — прогноз. Жирная подпись — месяц, открытый в шапке.
 */
export const YearBlock = memo(function YearBlock({ data, period, on }: BlockProps) {
  const months = selectMonths(data, COUNT)
  if (months.filter((m) => m.income > 0 || m.expense > 0).length < 2) return null
  const here = period.mode === 'month' || period.mode === 'week' || period.mode === 'day' ? +dayjs(period.anchor).startOf('month') : 0
  return <Columns months={months} here={here} data={data} on={on} />
})

function Columns({ months, here, data, on }: { months: MonthSum[]; here: number } & Pick<BlockProps, 'data' | 'on'>) {
  const t = useSay()
  const lang = useStore((s) => s.lang)
  const currency = selectAnalyticsCurrency(data)
  const now = months[months.length - 1]
  const ahead = now.current ? selectMonthOverview(data).projected : 0

  const money = (v: number) => formatMoney(Math.round(v), currency, { compact: Math.abs(v) >= 1e7 })
  const sums = useMemo(() => {
    // Был месяц с тратами без единого дохода — остаток не посчитать: выбросить такой месяц
    // значит приукрасить (и разойтись с героем). Тогда показываем, сколько обычно уходит.
    // Идущий месяц не в счёт: зарплата ещё придёт, а траты его из остатка вычитаем.
    const known = months.some((m) => m.income > 0) && !months.some((m) => !m.current && m.expense > 0 && m.income <= 0)
    const done = months.filter((m) => !m.partial && !m.current && m.expense > 0)
    const usual = done.map((m) => m.income).filter((v) => v > 0).sort((a, b) => a - b)
    const columns = months.map((m) => columnOf(m, ahead, usual[usual.length >> 1] ?? 0))
    return {
      columns,
      k: H / Math.max(1, ...columns.map((c) => c.base + c.more + c.cap + c.over)),
      known,
      left: months.reduce((a, m) => a + m.income - m.expense, 0),
      whole: known && months.length === COUNT,
      mean: done.length ? done.reduce((a, m) => a + m.expense, 0) / done.length : 0,
    }
  }, [months, ahead])
  const { known, left } = sums

  type Tone = 'ok' | 'up' | ''
  /** Итог месяца: осталось, ушёл в минус или (доходов нет, зарплата впереди) просто ушло. */
  const verdict = (m: MonthSum, c: Column): { text: string; tone: Tone } => {
    const d = m.income - m.expense
    if (m.income > 0 && d >= 0) return { text: t('left', { v: money(d) }), tone: 'ok' }
    if (m.income > 0 && c.tone === 'up') return { text: t('minus', { v: money(-d) }), tone: 'up' }
    return { text: m.expense > 0 ? t('spent', { v: money(m.expense) }) : t('empty'), tone: '' }
  }
  const monthName = (m: MonthSum) => {
    const d = dayjs(m.start)
    const s = d.format(d.isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY')
    return s[0].toUpperCase() + s.slice(1)
  }
  const rest: { title: string; right: string; tone: Tone; flow: string } = {
    title: t('title'),
    right: known ? t(left >= 0 ? 'left' : 'minus', { v: money(Math.abs(left)) }) : sums.mean > 0 ? t('mean', { v: money(sums.mean) }) : '',
    tone: known ? (left >= 0 ? 'ok' : 'up') : '',
    flow: '',
  }

  const year = sums.whole && <span className="yr-year">{t('year')}</span>

  const root = useRef<HTMLElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const el = (k: string) => root.current?.querySelector<HTMLElement>(`[data-y="${k}"]`)

  // Палец по месяцам: заголовок и подписи — напрямую в DOM, без отрисовки React.
  const write = (i: number | null) => {
    const m = i === null ? null : months[i]
    const end = m && verdict(m, sums.columns[i!])
    const v = m && end ? { title: monthName(m), right: end.text, tone: end.tone, flow: m.income > 0 ? t('flow', { a: money(m.income), b: money(m.expense) }) : '' } : rest
    for (const k of ['title', 'right', 'flow'] as const) {
      const x = el(k)
      if (x && x.textContent !== v[k]) x.textContent = v[k]
    }
    const right = el('right')
    if (right) right.className = v.tone && 'an-t-' + v.tone
    root.current?.toggleAttribute('data-on', m !== null)
    chart.current?.querySelectorAll('.yr-m').forEach((b, k) => b.toggleAttribute('data-sel', k === i))
  }

  const g = useRef({ i: -1, left: 0, width: 1, x: 0, moved: false, hold: 0, hide: 0, seen: false })
  const show = (i: number) => {
    const s = g.current
    if (i === s.i) return
    if (s.i >= 0) hapticSelect()
    s.i = i
    if (!s.seen) {
      s.seen = true
      useStore.getState().track('visit_charts')
    }
    write(i)
  }
  const hide = () => {
    const s = g.current
    clearTimeout(s.hold)
    clearTimeout(s.hide)
    if (s.i < 0) return
    s.i = -1
    write(null)
  }
  useEffect(() => () => {
    clearTimeout(g.current.hold)
    clearTimeout(g.current.hide)
  }, [])
  const at = (x: number) => Math.min(months.length - 1, Math.max(0, Math.floor(((x - g.current.left) / g.current.width) * months.length)))
  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const s = g.current
      const r = e.currentTarget.getBoundingClientRect()
      Object.assign(s, { left: r.left, width: r.width, x: e.clientX, moved: false })
      clearTimeout(s.hold)
      clearTimeout(s.hide)
      // Чуть подождать: этим касанием могли начать прокрутку страницы.
      s.hold = window.setTimeout(() => show(at(s.x)), 80)
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = g.current
      if (!e.buttons) return
      if (!s.moved) {
        if (Math.abs(e.clientX - s.x) < 6) return
        s.moved = true
        clearTimeout(s.hold)
        if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId)
      }
      show(at(e.clientX))
    },
    onPointerUp: () => {
      clearTimeout(g.current.hold)
      g.current.hide = window.setTimeout(hide, HOLD)
    },
    onPointerCancel: hide,
  }

  useArrive(chart, (box) => {
    box.querySelectorAll('.yr-up').forEach((q, i) =>
      q.animate({ transform: ['translateY(101%)', 'none'] }, { duration: 760, delay: 90 + i * 34, easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)', fill: 'backwards' }),
    )
  })

  return (
    <section ref={root} className="an-block yr" data-an="year">
      <div className="yr-head flex flex-wrap items-baseline justify-between gap-x-3 px-5" {...MASK}>
        <h2 className="an-h min-w-0 !p-0" data-y="title">{rest.title}</h2>
        <div className="text-[15px] font-bold tabular text-ink">
          {/* «За год осталось …», но «… left in a year». */}
          {year && lang !== 'en' && <>{year} </>}
          <span data-y="right" className={rest.tone && 'an-t-' + rest.tone}>{rest.right}</span>
          {year && lang === 'en' && <> {year}</>}
        </div>
      </div>
      <div className="yr-flow tabular" data-y="flow" aria-hidden {...MASK} />
      <div ref={chart} className="yr-row" data-few={months.length <= 6 || undefined} data-swipe-ignore {...handlers}>
        {months.map((m, i) => {
          const c = sums.columns[i]
          const base = c.base * sums.k
          const more = c.more * sums.k
          // Остаток в пару рублей всё же виден: без шапки месяц читался бы как «доходов нет».
          const cap = c.cap > 0 ? Math.max(2.5, c.cap * sums.k) : 0
          const name = monthShort(lang, new Date(m.start).getMonth())
          const top = <Drum at={base + more} h={cap} tone={c.tone} />
          return (
            <button
              key={m.start}
              type="button"
              className="yr-m"
              data-here={m.start === here || undefined}
              data-partial={m.partial || undefined}
              onClick={() => {
                if (g.current.moved) return
                hapticTap()
                on.month(m.start)
              }}
            >
              <span className="yr-box" style={{ '--h': `${H}px` } as CSSProperties}>
                <i className="yr-up">
                  <Drum at={0} h={base} />
                  {!c.guess && top}
                  {(more > 0 || c.over > 0 || c.guess) && (
                    <i className="yr-ghost">
                      <Drum at={base} h={more} />
                      {c.guess && top}
                      <Drum at={base + cap} h={c.over * sums.k} tone="up" />
                    </i>
                  )}
                </i>
              </span>
              <span className="yr-l" aria-hidden>
                <b>{name}</b>
                <b>{name[0].toUpperCase()}</b>
              </span>
              <span className="sr-only" {...MASK}>
                {monthName(m)}: {m.income > 0 ? t('flow', { a: money(m.income), b: money(m.expense) }) + ', ' : ''}
                {verdict(m, c).text}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/** Матовый цилиндр: стоит на высоте `at`, ростом `h`. */
function Drum({ at, h, tone }: { at: number; h: number; tone?: 'ok' | 'up' }) {
  if (h <= 0) return null
  return <i className="yr-drum" data-tone={tone} style={{ bottom: at, height: `calc(${h.toFixed(1)}px + var(--yr-e) / 2)` }} />
}
