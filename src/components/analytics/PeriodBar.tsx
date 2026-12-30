import { lazy, Suspense, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore, periodLabel, type PeriodMode } from '../../store/transactions'
import { dayjs } from '../../lib/format'
import { useT } from '../../lib/i18n'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { useBackButton } from '../../lib/useBackButton'
import { UNMASK } from '../../lib/clarity'
import { useAnT } from './text'

// Календарь своего периода — тот же ленивый чанк, что у Главной.
const RangeCalendar = lazy(() => import('../RangeCalendar').then((m) => ({ default: m.RangeCalendar })))

const MODES: { id: PeriodMode; label: string }[] = [
  { id: 'day', label: 'period.day' },
  { id: 'week', label: 'period.week' },
  { id: 'month', label: 'period.month' },
  { id: 'year', label: 'period.year' },
  { id: 'all', label: 'common.all_time' },
  { id: 'range', label: 'period.custom' },
]

/**
 * Шапка Аналитики — одна строка: период заголовком («Декабрь 2026 ⌄», касание
 * открывает меню вида периода) и стрелки справа. У завершённого месяца под
 * заголовком — вход в его итоги (`story`). Период общий с Главной.
 */
export function PeriodBar({ onCalendar, story }: { onCalendar: () => void; story?: ReactNode }) {
  const period = useStore((s) => s.period)
  const setPeriodMode = useStore((s) => s.setPeriodMode)
  const shiftPeriod = useStore((s) => s.shiftPeriod)
  const tr = useT()
  const t = useAnT()
  const [menu, setMenu] = useState(false)
  // Куда листали: подпись въезжает с этой стороны.
  const [dir, setDir] = useState(0)
  useBackButton(menu, () => setMenu(false), true)

  const label = period.mode === 'all' ? tr('common.all_time') : periodLabel(period)
  const arrows = period.mode !== 'all' && period.mode !== 'range'
  const isCurrent = arrows && dayjs(period.anchor).isSame(dayjs(), period.mode as dayjs.OpUnitType)

  const shift = (d: -1 | 1) => {
    if (!arrows || (d > 0 && isCurrent)) return
    hapticSelect()
    setDir(d)
    shiftPeriod(d)
  }
  const pick = (id: PeriodMode) => {
    hapticSelect()
    setMenu(false)
    setDir(0)
    if (id === 'range') {
      onCalendar()
      return
    }
    setPeriodMode(id)
  }

  return (
    <div className="relative z-10 pl-5 pr-3 pt-5" data-tour="analytics-head" {...UNMASK}>
      <div className="flex min-h-[40px] items-center justify-between gap-2">
        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => {
              hapticSelect()
              setMenu((v) => !v)
            }}
            aria-expanded={menu}
            aria-haspopup="menu"
            className="press-soft flex min-w-0 items-center gap-1.5 text-left"
          >
            <span className="sr-only">{t('mode')}: </span>
            <span
              key={label}
              data-period
              // Свой период длиннее месяца — мельче и с переносом: год не должен уходить в многоточие.
              className={`text-balance font-extrabold leading-tight tracking-tight text-ink ${label.length > 15 ? 'text-[18px]' : 'text-[21px]'} ${
                dir > 0 ? 'tab-in-r' : dir < 0 ? 'tab-in-l' : ''
              }`}
            >
              {label}
            </span>
            <ChevronDown
              size={18}
              strokeWidth={2.8}
              aria-hidden
              className={`shrink-0 text-ink-subtle transition-transform duration-300 ${menu ? 'rotate-180' : ''}`}
            />
          </button>
          {menu && (
            <>
              {/* Нажатие мимо закрывает меню; пока оно открыто, свайп не листает вкладки. */}
              <button aria-hidden tabIndex={-1} onClick={() => setMenu(false)} data-swipe-ignore className="fixed inset-0 z-40 cursor-default" />
              <div role="menu" data-swipe-ignore className="menu-in absolute -left-2 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl bg-surface-raised p-1 shadow-raised ring-1 ring-black/5 dark:shadow-raised-dark dark:ring-white/10">
                {MODES.map((m) => {
                  const active = period.mode === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => pick(m.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold ${
                        active ? 'bg-brand-500/15 text-brand-700 dark:text-brand-200' : 'text-ink active:bg-surface-sunken'
                      }`}
                    >
                      {tr(m.label)}
                      {active && <Check size={16} strokeWidth={2.6} className="text-brand-600 dark:text-brand-300" />}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
        {arrows && (
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => shift(-1)}
              aria-label={tr('period.prev')}
              className="press-icon flex h-10 w-10 items-center justify-center rounded-full text-ink-muted"
            >
              <ChevronLeft size={23} strokeWidth={2.6} />
            </button>
            <button
              type="button"
              onClick={() => shift(1)}
              disabled={isCurrent}
              aria-label={tr('period.next')}
              className="press-icon flex h-10 w-10 items-center justify-center rounded-full text-ink-muted disabled:opacity-25"
            >
              <ChevronRight size={23} strokeWidth={2.6} />
            </button>
          </div>
        )}
      </div>
      {story}
    </div>
  )
}

/** Календарь своего периода — шторка страницы, а не часть шапки: та лежит в слое ленты. */
export function PeriodCalendar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const period = useStore((s) => s.period)
  const setPeriodMode = useStore((s) => s.setPeriodMode)
  const setRange = useStore((s) => s.setRange)
  const seen = useRef(false)
  if (open) seen.current = true
  if (!seen.current) return null
  return (
    <Suspense fallback={null}>
      <RangeCalendar
        open={open}
        initialStart={period.rangeStart}
        initialEnd={period.rangeEnd}
        onClose={onClose}
        onApply={(start, end) => {
          setRange(start, end)
          onClose()
        }}
        onAllTime={() => {
          hapticTap()
          setPeriodMode('all')
          onClose()
        }}
      />
    </Suspense>
  )
}
