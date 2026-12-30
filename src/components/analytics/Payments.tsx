import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronRight, Repeat, X } from 'lucide-react'
import { useStore, selectAnalyticsCurrency, selectFixedMonth, selectRecurring, type State } from '../../store/transactions'
import type { Recurring } from '../../lib/recurring'
import { formatDay, formatMoney } from '../../lib/format'
import { useCatName } from '../../lib/i18n'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { MASK } from '../../lib/clarity'
import { CategoryIcon } from '../icons/CategoryIcon'
import { BottomSheet } from '../ui/BottomSheet'
import { useArrive } from './arrive'
import type { BlockProps } from './block'
import { says } from './say'
import './payments.css'

const useSay = says({
  ru: {
    title: 'Платежи',
    left: 'ещё {v}',
    all: '{v} в\u00A0месяц',
    open: 'Все платежи',
    sheet: 'Регулярные платежи',
    due: 'пора записать',
    manual: 'отмечен тобой',
    remove: 'Убрать из регулярных',
    gone: 'Больше не регулярный',
    restore: 'Вернуть',
    hint: 'Нет нужного платежа? Открой трату и\u00A0нажми\u00A0{icon}\u00A0— будет здесь каждый месяц.',
    month: 'в\u00A0месяц',
    year: 'за год',
  },
  en: {
    title: 'Payments',
    left: '{v} to go',
    all: '{v} a\u00A0month',
    open: 'All payments',
    sheet: 'Regular payments',
    due: 'time to log it',
    manual: 'added by you',
    remove: 'Remove from monthly',
    gone: 'No longer regular',
    restore: 'Restore',
    hint: 'Missing a payment? Open the expense and tap\u00A0{icon}\u00A0— it will show here every month.',
    month: 'a\u00A0month',
    year: 'a\u00A0year',
  },
})

/** Шар: площадь — сумма; меньше MIN цвет уже не читается. */
const BIG = 48
const MIN = 15
/** Подпись: строк, промежуток между соседними, самая широкая. */
const ROWS = 3
const GAP = 9
const WIDEST = 104

/** До сотни копейки важны («ещё 0,99 €»), дальше только шумят. */
const neat = (v: number) => (Math.abs(v) < 100 ? Math.round(v * 100) / 100 : Math.round(v))

type Kind = 'paid' | 'due' | 'ahead'
interface Ball {
  r: Recurring
  kind: Kind
  /** Число месяца. */
  day: number
  title: string
  amount: number
  d: number
  x: number
  /** Высота центра над полкой. */
  y: number
}
interface Label {
  ball: Ball
  sub: string
  left: number
  width: number
  row: number
}

/**
 * Платежи месяца на полке от 1-го до последнего числа: шар лежит на своём дне, соседние —
 * горкой. Оплаченные погашены, просроченные обведены, впереди — яркие. Блок всегда про
 * текущий месяц. Полный список, итог за год и отметки ⟳ — в шторке.
 */
export const PaymentsBlock = memo(function PaymentsBlock({ data }: BlockProps) {
  const all = selectRecurring(data)
  const [open, setOpen] = useState(false)
  // Сняли последний платёж — блока нет; «Вернуть» не должен открыть шторку сам.
  useEffect(() => {
    if (all.length === 0) setOpen(false)
  }, [all.length])
  if (all.length === 0) return null
  return (
    <>
      <section
        className="an-block pay"
        data-an="payments"
        onClick={() => {
          hapticTap()
          setOpen(true)
        }}
      >
        <Head data={data} all={all} />
        {/* Всё оплачено — ленте рассказывать нечего, хватит строки. */}
        {selectFixedMonth(data).pending > 0 && <Shelf data={data} />}
      </section>
      {createPortal(<PaymentsSheet open={open} onClose={() => setOpen(false)} data={data} all={all} />, document.body)}
    </>
  )
})

/** Ширина строки 12 px 700: оценка по буквам — мерить DOM ради подписи незачем. */
const wide = (s: string) => {
  let w = 0
  for (const c of s) w += /[\s.,ilI1()«»'’\u00A0]/.test(c) ? 4.4 : /[шщжюмфыШЩЖЮМФЫmwMW@%]/.test(c) ? 10 : /[A-ZА-ЯЁ]/.test(c) ? 8.6 : 7.1
  return Math.ceil(w)
}

/** Насколько шар вправе скатиться со своего дня, px (день — около 11). */
const ROLL = 13

/**
 * Горка: крупные ложатся на полку первыми; следующий опускается, пока не коснётся соседа,
 * и может скатиться с него на пару шагов в сторону — туда, где ниже.
 */
function pile(balls: Ball[], width: number) {
  const put: Ball[] = []
  const r = (b: Ball) => b.d / 2 + (b.kind === 'due' ? 5 : 0)
  for (const b of [...balls].sort((p, q) => q.d - p.d)) {
    let best = { cost: Infinity, x: b.x, y: 0 }
    for (let dx = -ROLL; dx <= ROLL; dx++) {
      const x = b.x + dx
      if (x < b.d / 2 || x > width - b.d / 2) continue
      const near = put.map((o) => ({ o, s: r(b) + r(o) + 1.5, d: x - o.x })).filter((n) => Math.abs(n.d) < n.s)
      const at = [b.d / 2, ...near.map((n) => n.o.y + Math.sqrt(n.s * n.s - n.d * n.d))]
      const y = Math.min(...at.filter((y) => y >= b.d / 2 && near.every((n) => Math.hypot(n.d, y - n.o.y) >= n.s - 0.1)))
      const cost = y + Math.abs(dx) * 0.9
      if (cost < best.cost) best = { cost, x, y }
    }
    b.x = best.x
    b.y = best.y
    put.push(b)
  }
}

/** Где подпись стоит относительно шара (доля ширины слева от него) — в каком порядке пробуем. */
const LEAN = [
  [0.5, 0.3, 0.7, 0.12, 0.88],
  [0.88, 0.7, 0.5, 0.3, 0.12],
  [0.12, 0.3, 0.5, 0.7, 0.88],
  [0.7, 0.88, 0.5, 0.3, 0.12],
  [0.3, 0.12, 0.5, 0.7, 0.88],
]

/**
 * Подписи: каждая — в первую строку, где не задевает ни соседа, ни чужую ножку. Удачность
 * зависит от того, кто выбирал место первым, — раскладываем несколькими способами и берём
 * ту, где подписано больше и строк меньше.
 */
function place(balls: Ball[], width: number, sub: (b: Ball) => string): Label[] {
  const rank: Record<Kind, number> = { due: 0, ahead: 1, paid: 2 }
  const orders = [[...balls].sort((a, b) => rank[a.kind] - rank[b.kind] || b.amount - a.amount), [...balls].sort((a, b) => a.x - b.x), [...balls].sort((a, b) => b.x - a.x)]
  let best: Label[] = []
  let score = -Infinity
  for (const order of orders)
    for (const lean of LEAN) {
      const out = lay(order, width, sub, lean)
      const got = out.reduce((a, l) => a + (l.ball.kind === 'paid' ? 6 : l.ball.kind === 'due' ? 18 : 8 + (l.ball.d / BIG) * 6) - l.row * 2.5 - Math.abs((l.ball.x - l.left) / l.width - 0.5), 0) - Math.max(0, ...out.map((l) => l.row)) * 3
      if (got > score) {
        score = got
        best = out
      }
    }
  return best
}

function lay(order: Ball[], width: number, sub: (b: Ball) => string, lean: number[]): Label[] {
  const out: Label[] = []
  for (const ball of order) {
    const text = sub(ball)
    const w = Math.min(WIDEST, Math.max(wide(ball.title), wide(text)) + 2)
    const free = (left: number, row: number) =>
      out.every((l) => {
        if (l.row === row) return left + w + GAP <= l.left || l.left + l.width + GAP <= left
        // Ножка нижней подписи проходит сквозь верхние строки.
        const [leg, from, to] = l.row > row ? [l.ball.x, left, left + w] : [ball.x, l.left, l.left + l.width]
        return leg < from - 4 || leg > to + 4
      })
    search: for (let row = 0; row < ROWS; row++)
      for (const k of lean) {
        const left = Math.min(width - w, Math.max(0, ball.x - w * k))
        if (!free(left, row)) continue
        out.push({ ball, sub: text, left, width: w, row })
        break search
      }
  }
  return out
}

/** Строка блока. Нажатие ловит вся секция, кнопка — для клавиатуры и диктора. */
function Head({ data, all }: { data: State; all: Recurring[] }) {
  const t = useSay()
  const { pending } = selectFixedMonth(data)
  const v = formatMoney(neat(pending > 0 ? pending : all.reduce((a, r) => a + r.amount, 0)), selectAnalyticsCurrency(data))
  return (
    <div className="-my-2 flex min-h-11 items-baseline justify-between gap-3 px-5">
      <h2 className="an-h !p-0">{t('title')}</h2>
      <button type="button" className="press -mr-1.5 flex min-h-11 min-w-0 items-center gap-0.5 text-[15px] font-bold tabular text-ink">
        <span className="truncate" {...MASK}>{t(pending > 0 ? 'left' : 'all', { v })}</span>
        <ChevronRight size={18} strokeWidth={2.6} aria-hidden className="shrink-0 text-ink-subtle" />
        <span className="sr-only">{t('open')}</span>
      </button>
    </div>
  )
}

function Shelf({ data }: { data: State }) {
  const t = useSay()
  const lang = useStore((s) => s.lang)
  const catName = useCatName()
  const currency = selectAnalyticsCurrency(data)
  const month = selectFixedMonth(data)
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(350)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || !window.ResizeObserver) return
    const ro = new ResizeObserver((e) => {
      const w = Math.round(e[0].contentRect.width)
      if (w > 0) setWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const now = new Date()
  const today = now.getDate()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const money = (v: number) => formatMoney(neat(v), currency)
  const x = (day: number) => ((day - 0.5) / days) * width

  const { balls, labels } = useMemo(() => {
    const top = Math.max(1, ...month.items.map((i) => i.paid ?? i.r.amount))
    const start = +new Date(now.getFullYear(), now.getMonth(), 1)
    const balls: Ball[] = month.items.map((i) => {
      const r = i.r as Recurring
      const amount = i.paid ?? r.amount
      const at = i.paid !== undefined ? i.paidAt ?? r.nextDay : r.nextDay
      const day = at < start ? 1 : Math.min(days, new Date(at).getDate())
      return {
        r,
        kind: i.paid !== undefined ? 'paid' : r.due ? 'due' : 'ahead',
        day,
        title: r.title || catName(r.categoryId, r.name),
        amount,
        d: Math.max(MIN, Math.round(BIG * Math.sqrt(amount / top))),
        x: 0,
        y: 0,
      }
    })
    for (const b of balls) b.x = Math.min(width - b.d / 2, Math.max(b.d / 2, x(b.day)))
    pile(balls, width)
    const labels = place(balls, width, (b) => (b.kind === 'due' ? t('due') : money(b.amount)))
    return { balls, labels }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, width, today, lang])

  const height = Math.max(BIG, ...balls.map((b) => b.y + b.d / 2))
  const rows = Math.max(0, ...labels.map((l) => l.row + 1))
  // Числа на полке: сегодня — всегда, дни платежей — где не сливаются.
  const dates: { day: number; left: number }[] = [{ day: today, left: x(today) }]
  for (const b of [...balls].sort((p, q) => (p.kind === 'paid' ? 1 : 0) - (q.kind === 'paid' ? 1 : 0)))
    if (dates.every((d) => Math.abs(d.left - x(b.day)) >= (d.day === today ? 25 : 19))) dates.push({ day: b.day, left: x(b.day) })
  for (const day of [1, days]) if (dates.every((d) => Math.abs(d.left - x(day)) >= 24)) dates.push({ day, left: x(day) })

  useArrive(box, (el) => {
    // Падают слева направо, по дням, и один раз чуть подпрыгивают.
    const fall = 'cubic-bezier(0.5, 0, 0.85, 0.85)'
    const rise = 'cubic-bezier(0.15, 0.15, 0.5, 1)'
    el.querySelectorAll<HTMLElement>('.pay-ball').forEach((b) =>
      b.animate(
        [
          { transform: 'translateY(-46px)', opacity: 0, easing: fall },
          { opacity: 1, offset: 0.3 },
          { transform: 'none', offset: 0.6, easing: rise },
          { transform: 'translateY(-5px)', offset: 0.8, easing: fall },
          { transform: 'none' },
        ],
        { duration: 560, delay: 60 + (parseFloat(b.style.left) / width) * 380, fill: 'backwards' },
      ),
    )
  })

  return (
    <div ref={box} className="pay-box" aria-hidden style={{ height: height + 34 + rows * 36 }}>
      <div className="pay-shelf" style={{ top: height }}>
        <i style={{ width: `${((today - 0.5) / days) * 100}%` }} />
      </div>
      {balls.map((b) => (
        <span
          key={b.r.id}
          className="pay-ball"
          data-kind={b.kind}
          style={{ width: b.d, height: b.d, left: b.x - b.d / 2, top: height - b.y - b.d / 2, '--pay-c': b.r.color } as CSSProperties}
        >
          {b.kind === 'paid' ? b.d >= 20 && <Check size={Math.min(22, b.d * 0.5)} strokeWidth={3.4} /> : b.d >= 24 && <CategoryIcon id={b.r.icon} size={Math.min(22, b.d * 0.46)} />}
        </span>
      ))}
      {dates.map((d) => (
        <span key={d.day} className="pay-date" data-today={d.day === today || undefined} style={{ top: height + 7, transform: `translateX(${Math.min(width - (d.day === today ? 13 : 7), Math.max(d.day === today ? 13 : 4, d.left))}px) translateX(-50%)` }}>
          {d.day}
        </span>
      ))}
      {labels.map((l) => {
        const top = height + 32 + l.row * 36
        return (
          <span key={l.ball.r.id}>
            {l.row > 0 && <i className="pay-leg" style={{ left: l.ball.x, top: height + 26, height: top - height - 27 }} />}
            <span className="pay-label" data-kind={l.ball.kind} data-side={l.left <= 1 ? 'start' : l.left + l.width >= width - 1 ? 'end' : undefined} style={{ left: l.left, top, width: l.width }} {...MASK}>
              <b>{l.ball.title}</b>
              <span>{l.sub}</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}

/** Все регулярные: что, когда следующий раз, сколько в месяц и за год; отмеченные руками — с «×». */
function PaymentsSheet({ open, onClose, data, all }: { open: boolean; onClose: () => void; data: State; all: Recurring[] }) {
  const t = useSay()
  const catName = useCatName()
  const currency = selectAnalyticsCurrency(data)
  const monthly = all.reduce((a, r) => a + r.amount, 0)
  const rows = [...all].sort((a, b) => Number(b.due) - Number(a.due) || a.nextDay - b.nextDay || b.amount - a.amount)
  const hint = t('hint').split('{icon}')

  const remove = (id: string) => {
    const st = useStore.getState()
    const was = st.recurringManual.find((m) => m.id === id)
    if (!was) return
    hapticSelect()
    st.removeManualRecurring(id)
    showToast({ icon: 'undo', text: t('gone'), duration: 5000, action: { label: t('restore'), run: () => useStore.getState().restoreManualRecurring(was) } })
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={t('sheet')} maxHeight="86vh">
      <section className="px-5 pb-2" data-an="payments-sheet">
        <div className="flex flex-wrap gap-x-8 gap-y-2 pb-3 pt-1" {...MASK}>
          {([['month', monthly], ['year', monthly * 12]] as const).map(([k, v]) => (
            <div key={k} className="text-[22px] font-extrabold leading-tight tracking-tight tabular text-ink">
              {formatMoney(neat(v), currency)}
              <span className="block text-[14px] font-semibold tracking-normal text-ink-muted">{t(k)}</span>
            </div>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-3 border-t border-hairline py-3">
            <span className="pay-ball pay-row" style={{ '--pay-c': r.color } as CSSProperties}>
              <CategoryIcon id={r.icon} size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 text-[15px] font-bold leading-snug text-ink" {...MASK}>
                {r.title || catName(r.categoryId, r.name)}
              </div>
              <div className={`text-[13px] ${r.due ? 'font-semibold text-expense-deep dark:text-expense' : 'text-ink-subtle'}`}>
                {r.due ? t('due') : formatDay(r.nextDay).replace(' ', '\u00A0')}
                {r.manual && <span className="font-normal text-ink-subtle">, {t('manual')}</span>}
              </div>
            </div>
            <span className="shrink-0 text-[15px] font-extrabold tabular text-ink" {...MASK}>
              {formatMoney(r.amount, r.currency)}
            </span>
            {r.manualId && (
              <button
                type="button"
                onClick={() => remove(r.manualId!)}
                aria-label={t('remove')}
                data-rec-remove
                className="press-icon -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-subtle"
              >
                <X size={14} strokeWidth={2.4} />
              </button>
            )}
          </div>
        ))}
        {!data.demoMode && !all.some((r) => r.manual) && (
          <p className="text-pretty border-t border-hairline py-3 text-[13px] leading-snug text-ink-muted">
            {hint[0]}
            {/* Тот же знак, что на кнопке в правке траты. */}
            <Repeat size={14} strokeWidth={2.2} aria-hidden className="inline align-[-2px] text-ink" />
            {hint[1]}
          </p>
        )}
      </section>
    </BottomSheet>
  )
}
