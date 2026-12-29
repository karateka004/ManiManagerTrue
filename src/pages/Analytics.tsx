import { lazy, memo, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BarChart3, Plus } from 'lucide-react'
import { AccountSwitcher } from '../components/AccountSwitcher'
import { CategorySheet } from '../components/analytics/CategorySheet'
import { PeriodBar, PeriodCalendar } from '../components/analytics/PeriodBar'
import { HeroWidget } from '../components/analytics/Hero'
import { KpiGrid } from '../components/analytics/Kpis'
import { InsightsWidget } from '../components/analytics/Insights'
import { CategoriesWidget } from '../components/analytics/Categories'
import { CalendarWidget } from '../components/analytics/Calendar'
import { TrendWidget } from '../components/analytics/Trend'
import { AskWidget, BiggestWidget, RecurringWidget, RhythmWidget } from '../components/analytics/Extras'
import { DaySheet } from '../components/analytics/DaySheet'
import { rgbTriplet, Widget } from '../components/analytics/Glass'
import { useAnT } from '../components/analytics/text'
import { useStore, type Period, type State, type Transaction } from '../store/transactions'
import { selectDataState, selectFeedState, selectOverview, warmPreviousOverview } from '../store/analytics'
import type { Overview } from '../lib/overview'
import { whenIdle } from '../lib/idle'
import { useTabActive } from '../lib/tabActive'
import { isBackendConfigured } from '../lib/api'
import { hapticTap, tg } from '../lib/telegram'
import type { PlanTab } from '../components/home/BudgetBlock'
import '../components/analytics/analytics.css'

// Планирование — та же ленивая шторка, что на Главной и в Профиле (общий чанк).
const PlanningSheet = lazy(() => import('../components/PlanningSheet').then((m) => ({ default: m.PlanningSheet })))

interface Props {
  onEditTx: (t: Transaction) => void
  onAdd: () => void
  onAddIncome: () => void
  onAsk: (q?: string) => void
}

/**
 * Аналитика 2.11 — стеклянные виджеты одной лентой вместо пяти вкладок.
 * Каждый виджет отвечает на один вопрос: сколько (герой и показатели), что
 * заметно (подсказки с действиями), на что (категории), когда (календарь),
 * как меняется (динамика), из чего складывается (ритм, постоянные, крупные).
 * Детали — шторками: карточка категории, день календаря, план бюджета.
 * Период общий с Главной; его вид и стрелки — в шапке.
 *
 * Плавность: в самом нажатии меняется только шапка (название периода). Лента
 * получает данные отложенно (useDeferredValue): React рисует её кусками по
 * ~5 мс между кадрами, расчёт обзора — там же.
 */
export function AnalyticsPage({ onEditTx, onAdd, onAddIncome, onAsk }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const [day, setDay] = useState<number | null>(null)
  const daySeen = useRef(false)
  if (day !== null) daySeen.current = true
  const [plan, setPlan] = useState<{ open: boolean; tab: PlanTab }>({ open: false, tab: 'budget' })
  const planSeen = useRef(false)
  if (plan.open) planSeen.current = true
  const openPlan = useCallback((tab: PlanTab) => setPlan({ open: true, tab }), [])
  const [calendar, setCalendar] = useState(false)
  const openCalendar = useCallback(() => setCalendar(true), [])

  return (
    <>
      <div className="an-page pb-32">
        <Head onCalendar={openCalendar} />
        <FeedHost onCategory={setPicked} onDay={setDay} onPlan={openPlan} onEditTx={onEditTx} onAdd={onAdd} onAddIncome={onAddIncome} onAsk={onAsk} />
      </div>
      {/* Шторки — рядом со страницей, а не в ней: .an-page — свой слой (isolation),
          и лист внутри него ложился под нижнюю панель. */}
      <PeriodCalendar open={calendar} onClose={() => setCalendar(false)} />
      <CategorySheet categoryId={picked} onClose={() => setPicked(null)} onEditTx={onEditTx} />
      {daySeen.current && <DaySheet dayKey={day} onClose={() => setDay(null)} onEditTx={onEditTx} />}
      <Suspense fallback={null}>
        {planSeen.current && <PlanningSheet open={plan.open} initialTab={plan.tab} onClose={() => setPlan((p) => ({ ...p, open: false }))} />}
      </Suspense>
    </>
  )
}

/** Шапка: подписана на стор сама и лентой не перерисовывается. */
const Head = memo(function Head({ onCalendar }: { onCalendar: () => void }) {
  return (
    <>
      <PeriodBar onCalendar={onCalendar} />
      <div className="mt-2">
        <AccountSwitcher />
      </div>
    </>
  )
})

/**
 * Посчитать скрытый виджет. Вместе со стилями рождаются и его анимации
 * (столбики растут) — и отыграли бы за экраном. Поэтому, когда прокрутка
 * подведёт к нему, запускаем их с начала — как без расчёта заранее.
 */
function layoutHidden(widget: HTMLElement) {
  const inner = widget.lastElementChild
  if (!inner) return
  const hidden = inner.checkVisibility?.({ contentVisibilityAuto: true }) === false
  inner.getBoundingClientRect()
  if (!hidden) return
  const fresh = widget.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
  if (fresh.length === 0) return
  const replay = (e: Event) => {
    if ((e as ContentVisibilityAutoStateChangeEvent).skipped) return
    widget.removeEventListener('contentvisibilityautostatechange', replay)
    for (const a of fresh) a.currentTime = 0
  }
  widget.addEventListener('contentvisibilityautostatechange', replay)
}

/**
 * Раскладка виджетов за экраном — заранее. Их (.an-lazy) браузер считает, только
 * когда прокрутка подвела к краю экрана, и раскладка в 15–30 мс (CPU ×4)
 * попадала в середину жеста. Как только данные улеглись, считаем в простое, по
 * одному: чтение рамки внутри скрытого поддерева считает только его, результат
 * браузер помнит — при прокрутке остаётся нарисовать.
 */
function useAhead(shown: Shown, state: State) {
  const active = useTabActive()
  useEffect(() => {
    if (!active) return
    let cancel = () => {}
    const list = [...document.querySelectorAll<HTMLElement>('.an-page .an-lazy')]
    const next = () => {
      const el = list.shift()
      cancel = whenIdle(() => {
        // Раскладка готова — последним считаем прошлый период: назад листают
        // чаще всего.
        if (!el) return warmPreviousOverview(state)
        layoutHidden(el)
        next()
      })
    }
    // Пауза: листают месяцы один за другим — считать нечего, всё сменится.
    const timer = setTimeout(next, 600)
    return () => {
      clearTimeout(timer)
      cancel()
    }
  }, [active, shown, state])
}

interface FeedProps extends Props {
  state: State
  /** Показать всё сразу, без ступеней. */
  whole: boolean
  onCategory: (categoryId: string) => void
  onDay: (dayKey: number) => void
  onPlan: (tab: PlanTab) => void
}

/** Что показывает лента: обзор, период и данные, из которых он посчитан. */
interface Shown {
  o: Overview
  period: Period
  data: State
}

const isEmpty = (o: Overview) => o.spent === 0 && o.income === 0

/**
 * Подписка ленты — здесь, а не в странице: смена периода не трогает шторки.
 *
 * Вкладку открывают, а данные успели измениться, пока она была скрыта (запись
 * или другой месяц на Главной), — догоняем в той же фиксации: первый кадр сразу
 * со свежими числами, без отложенных ступеней. То же, если изменение придёт
 * следом, в том же кадре.
 */
const FeedHost = memo(function FeedHost(props: Omit<FeedProps, 'state' | 'whole'>) {
  const live = useStore(selectFeedState)
  const later = useDeferredValue(live)
  const active = useTabActive()
  const wasActive = useRef(active)
  const opening = useRef(false)
  useLayoutEffect(() => {
    wasActive.current = active
    if (!active) return
    opening.current = true
    const stop = nextFrame(() => (opening.current = false))
    return () => {
      stop()
      opening.current = false
    }
  }, [active])
  const whole = (active && !wasActive.current) || opening.current
  return <Feed {...props} state={whole ? live : later} whole={whole} />
})

/** Следующим кадром; кадры стоят (мини-апп свёрнут) — по таймеру. Возвращает отмену. */
function nextFrame(fn: () => void): () => void {
  const go = () => {
    stop()
    fn()
  }
  const raf = requestAnimationFrame(go)
  const timer = setTimeout(go, 250)
  const stop = () => {
    cancelAnimationFrame(raf)
    clearTimeout(timer)
  }
  return stop
}

/**
 * Одно значение — ступенями: каждая следующая ступень получает его кадром
 * позже предыдущей. Одной фиксацией стили, раскладка и рисование всех виджетов
 * складывались в кадр на ~45 мс (CPU ×4); useDeferredValue на каждый виджет не
 * помогает — внутри отложенной отрисовки он отдаёт новое значение сразу.
 */
function useCascade<T>(now: T, steps: number, whole: boolean): T[] {
  const [shown, setShown] = useState<T[]>(() => Array<T>(steps).fill(now))
  const rest = shown.some((v) => v !== now)
  useLayoutEffect(() => {
    if (whole && rest) setShown(Array<T>(steps).fill(now))
  }, [whole, rest, now, steps])
  useEffect(() => {
    if (whole || !rest) return
    return nextFrame(() =>
      startTransition(() =>
        setShown((list) => {
          const i = list.findIndex((v) => v !== now)
          return i < 0 ? list : list.map((v, k) => (k === i ? now : v))
        }),
      ),
    )
  }, [now, shown, rest, whole])
  return whole ? Array<T>(steps).fill(now) : shown
}

const Feed = memo(function Feed({ state, whole, onCategory, onDay, onPlan, onEditTx, onAdd, onAddIncome, onAsk }: FeedProps) {
  const o = selectOverview(state)
  const hasAny = state.demoMode || state.transactions.length > 0
  const t = useAnT()
  // Сверху вниз, по ступени на кадр: герой, показатели, подсказки, категории,
  // календарь, остальное. Из пустого периода — сразу всё: старого
  // под героем не было.
  const data = selectDataState(state)
  const now = useMemo<Shown>(() => ({ o, period: state.period, data }), [o, state.period, data])
  const [kpi, tips, cats, cal, low] = useCascade(now, 5, whole).map((s) => (isEmpty(s.o) ? now : s))

  useAhead(low, state)

  const empty = isEmpty(o)
  // Вторая краска ауры — главная категория периода: страница окрашена данными.
  const accent = o.categories[0]?.color
  const canAsk = tg.isInTelegram && isBackendConfigured()

  return (
    <>
      <div className="an-aura" aria-hidden style={accent ? ({ '--an-accent': rgbTriplet(accent) } as React.CSSProperties) : undefined} />
      {empty ? (
        <Widget bodyClass="px-6 py-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-500/15 text-brand-600 dark:text-brand-300">
            <BarChart3 size={22} strokeWidth={2.4} />
          </span>
          {/* Записи есть, но не в этом периоде — «запиши первую трату» тут неправда. */}
          <div className="mt-3 text-[17px] font-extrabold text-ink">{t(hasAny ? 'empty.period_title' : 'empty.title')}</div>
          <p className="mx-auto mt-1.5 max-w-[270px] text-[13.5px] leading-snug text-ink-subtle">{t(hasAny ? 'empty.period_text' : 'empty.text')}</p>
          {!hasAny && (
            <button
              type="button"
              data-add-from="empty"
              onClick={() => {
                hapticTap()
                onAdd()
              }}
              className="press-soft mx-auto mt-4 flex items-center gap-1.5 rounded-full bg-brand-500 px-5 py-2.5 text-[14px] font-bold text-white"
            >
              <Plus size={16} strokeWidth={2.8} />
              {t('empty.add')}
            </button>
          )}
        </Widget>
      ) : (
        <>
          <HeroWidget o={o} mode={state.period.mode} />
          <KpiGrid o={kpi.o} />
          <InsightsWidget o={tips.o} mode={tips.period.mode} onCategory={onCategory} onPlan={onPlan} onAddIncome={onAddIncome} />
          <CategoriesWidget o={cats.o} onPick={onCategory} />
          <CalendarWidget data={cal.data} period={cal.period} currency={cal.o.currency} onDay={onDay} />
        </>
      )}
      {hasAny && <TrendWidget data={low.data} />}
      {!empty && (
        <>
          <RhythmWidget o={low.o} />
          <RecurringWidget data={low.data} />
          <BiggestWidget o={low.o} data={low.data} onEditTx={onEditTx} />
          {canAsk && <AskWidget o={low.o} mode={low.period.mode} onAsk={onAsk} />}
        </>
      )}
    </>
  )
})
