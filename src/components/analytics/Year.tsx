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
    mean: 'в среднем {v}',
    spent: 'ушло {v}',
    came: 'пришло {v}',
    empty: 'записей нет',
  },
  en: {
    title: 'By month',
    year: 'in a year',
    left: '{v} left',
    minus: '{v} overspent',
    mean: '{v} on average',
    spent: '{v} out',
    came: '{v} in',
    empty: 'nothing logged',
  },
})

const COUNT = 12
/** Высота самого высокого стакана, px. */
const H = 136
/** Сколько держим месяц в заголовке после того, как палец ушёл, мс. */
const HOLD = 1800

/**
 * Месяцы стаканами в одном масштабе: стенки — доход, жидкость — расход, просвет —
 * осталось. Перелилось через край — потратил больше, чем пришло. Нет доходов —
 * нет и стенок. Идущий месяц бледнее, над ним — уровень, к которому он идёт.
 */
export const YearBlock = memo(function YearBlock({ data, on }: BlockProps) {
  const months = selectMonths(data, COUNT)
  if (months.filter((m) => m.income > 0 || m.expense > 0).length < 2) return null
  return <Glasses months={months} data={data} on={on} />
})

function Glasses({ months, data, on }: { months: MonthSum[] } & Pick<BlockProps, 'data' | 'on'>) {
  const t = useSay()
  const lang = useStore((s) => s.lang)
  const currency = selectAnalyticsCurrency(data)
  const now = months[months.length - 1]
  const ahead = now.current ? selectMonthOverview(data).projected : 0

  const money = (v: number) => formatMoney(Math.round(v), currency, { compact: Math.abs(v) >= 1e7 })
  const sums = useMemo(() => {
    const top = Math.max(1, ahead, ...months.map((m) => Math.max(m.income, m.expense)))
    // Месяц без записанных доходов — не «минус»: в остаток идут только те, где они есть.
    const full = months.filter((m) => m.income > 0)
    const done = months.filter((m) => !m.partial && !m.current && m.expense > 0)
    return {
      k: H / top,
      income: full.reduce((a, m) => a + m.income, 0),
      expense: full.reduce((a, m) => a + m.expense, 0),
      whole: full.length === COUNT,
      mean: done.length ? done.reduce((a, m) => a + m.expense, 0) / done.length : 0,
    }
  }, [months, ahead])
  const left = sums.income - sums.expense
  const any = sums.income > 0

  /** Правая часть заголовка: осталось, ушло в минус или (без доходов) просто ушло. */
  const verdict = (m: MonthSum) => (m.income > 0 ? t(m.income >= m.expense ? 'left' : 'minus', { v: money(Math.abs(m.income - m.expense)) }) : m.expense > 0 ? t('spent', { v: money(m.expense) }) : t('empty'))
  const monthName = (m: MonthSum) => {
    const d = dayjs(m.start)
    const s = d.format(d.isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY')
    return s[0].toUpperCase() + s.slice(1)
  }
  const rest = {
    title: t('title'),
    right: any ? t(left >= 0 ? 'left' : 'minus', { v: money(Math.abs(left)) }) : sums.mean > 0 ? t('mean', { v: money(sums.mean) }) : '',
    bad: any && left < 0,
    came: t('came', { v: money(sums.income) }),
    spent: t('spent', { v: money(sums.expense) }),
  }

  const year = sums.whole && <span className="yr-year text-ink-subtle">{t('year')}</span>

  const root = useRef<HTMLElement>(null)
  const chart = useRef<HTMLDivElement>(null)
  const el = (k: string) => root.current?.querySelector<HTMLElement>(`[data-y="${k}"]`)

  // Палец по месяцам: заголовок и подписи — напрямую в DOM, без отрисовки React.
  const write = (i: number | null) => {
    const m = i === null ? null : months[i]
    const v = m
      ? { title: monthName(m), right: verdict(m), bad: m.income > 0 && m.expense > m.income, came: t('came', { v: money(m.income) }), spent: t('spent', { v: money(m.expense) }) }
      : rest
    for (const k of ['title', 'right', 'came', 'spent'] as const) {
      const x = el(k)
      if (x && x.textContent !== v[k]) x.textContent = v[k]
    }
    el('right')?.classList.toggle('an-t-up', v.bad)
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
    box.querySelectorAll('.yr-liq').forEach((q, i) =>
      q.animate({ transform: ['translateY(101%)', 'none'] }, { duration: 760, delay: 90 + i * 34, easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)', fill: 'backwards' }),
    )
  })

  return (
    <section ref={root} className="an-block yr" data-an="year">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-5" {...MASK}>
        <h2 className="an-h !p-0" data-y="title">{rest.title}</h2>
        <div className="text-[15px] font-bold tabular text-ink">
          {/* «За год осталось …», но «… left in a year». */}
          {year && lang !== 'en' && <>{year} </>}
          <span data-y="right" className={rest.bad ? 'an-t-up' : ''}>{rest.right}</span>
          {year && lang === 'en' && <> {year}</>}
        </div>
      </div>
      {any && (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 px-5 text-[14px] font-semibold tabular text-ink-muted" {...MASK}>
          <span className="flex items-center gap-1.5">
            <i className="yr-key" data-k="wall" />
            <span data-y="came">{rest.came}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <i className="yr-key" data-k="liq" />
            <span data-y="spent">{rest.spent}</span>
          </span>
        </div>
      )}
      <div ref={chart} className="yr-row" data-few={months.length <= 6 || undefined} data-swipe-ignore {...handlers}>
        {months.map((m) => {
          const wall = m.income * sums.k
          const level = m.expense * sums.k
          const ghost = m.current && ahead > m.expense ? ahead * sums.k : 0
          const name = monthShort(lang, new Date(m.start).getMonth())
          return (
            <button
              key={m.start}
              type="button"
              className="yr-m"
              data-current={m.current || undefined}
              data-partial={m.partial || undefined}
              data-over={(m.income > 0 && m.expense > m.income) || undefined}
              onClick={() => {
                if (g.current.moved) return
                hapticTap()
                on.month(m.start)
              }}
            >
              <span className="yr-glass" style={{ height: H + 12, '--rim': `${wall}px` } as CSSProperties}>
                {m.income > 0 && <i className="yr-wall" style={{ height: wall }} />}
                {ghost > 0 && <i className="yr-ghost" data-up={(m.income > 0 && ahead > m.income) || undefined} style={{ height: ghost }} />}
                <i className="yr-clip">{m.expense > 0 && <i className="yr-liq" style={{ height: Math.max(3, level) }} />}</i>
                {m.income > 0 && <i className="yr-lip" style={{ bottom: wall }} />}
              </span>
              <span className="yr-l" aria-hidden>
                <b>{name}</b>
                <b>{name[0].toUpperCase()}</b>
              </span>
              <span className="sr-only" {...MASK}>
                {monthName(m)}: {m.income > 0 ? t('came', { v: money(m.income) }) + ', ' : ''}
                {t('spent', { v: money(m.expense) })}, {verdict(m)}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
