import { lazy, memo, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { AccountSwitcher } from '../components/AccountSwitcher'
import { CategorySheet } from '../components/analytics/CategorySheet'
import { PeriodBar, PeriodCalendar } from '../components/analytics/PeriodBar'
import type { BlockActions } from '../components/analytics/block'
import { RaceBlock } from '../components/analytics/Race'
import { FindsBlock } from '../components/analytics/Finds'
import { OrbsBlock } from '../components/analytics/Orbs'
import { WhenBlock } from '../components/analytics/When'
import { SwarmBlock } from '../components/analytics/Swarm'
import { YearBlock } from '../components/analytics/Year'
import { PaymentsBlock } from '../components/analytics/Payments'
import { WhatIfBlock } from '../components/analytics/WhatIf'
import { AskBlock } from '../components/analytics/Ask'
import { DaySheet } from '../components/analytics/DaySheet'
import { useAnT } from '../components/analytics/text'
import { useStore, type Period, type State, type Transaction } from '../store/transactions'
import { selectDataState, selectFeedState, selectMonthStory, selectOverview, warmPreviousOverview } from '../store/analytics'
import type { Overview } from '../lib/overview'
import { dayjs } from '../lib/format'
import { whenIdle } from '../lib/idle'
import { useTabActive } from '../lib/tabActive'
import { isBackendConfigured } from '../lib/api'
import { hapticTap, tg } from '../lib/telegram'
import type { PlanTab } from '../components/home/BudgetBlock'
import '../components/analytics/analytics.css'

// Планирование — та же ленивая шторка, что на Главной и в Профиле (общий чанк).
const PlanningSheet = lazy(() => import('../components/PlanningSheet').then((m) => ({ default: m.PlanningSheet })))

// История месяца — полноэкранная, нужна редко.
const MonthStory = lazy(() => import('../components/analytics/MonthStory').then((m) => ({ default: m.MonthStory })))

interface Props {
  onEditTx: (t: Transaction) => void
  onAdd: () => void
  onAddIncome: () => void
  onAsk: (q?: string) => void
}

/**
 * Аналитика 3 (docs/analytics-3.md) — лента, где на каждый вопрос отвечает
 * рисунок: гонка с прошлым месяцем, находки, категории шарами, календарь,
 * покупки точками, год стаканами, платежи на ленте месяца, «а если». Блоки
 * лежат прямо на фоне, детали — шторками. Период общий с Главной.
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
  const [calendar, setCalendar] = useState(false)
  const openCalendar = useCallback(() => setCalendar(true), [])
  const [story, setStory] = useState<{ start: number; from?: { x: number; y: number } } | null>(null)
  // История вырастает из места касания; точку помним сами — её чанк ленивый, событие к его приходу уже прошло.
  const openStory = useCallback((start: number) => {
    const e = window.event
    setStory({ start, from: e instanceof MouseEvent && e.detail > 0 ? { x: e.clientX, y: e.clientY } : undefined })
  }, [])

  // Действия блоков — один объект на всю жизнь страницы: свежие обработчики App берём из ref.
  const props = useRef({ onEditTx, onAdd, onAddIncome, onAsk })
  props.current = { onEditTx, onAdd, onAddIncome, onAsk }
  const on = useMemo<BlockActions>(
    () => ({
      category: setPicked,
      plan: (tab) => setPlan({ open: true, tab }),
      day: setDay,
      edit: (t) => props.current.onEditTx(t),
      add: () => props.current.onAdd(),
      addIncome: () => props.current.onAddIncome(),
      ask: (q) => props.current.onAsk(q),
      month: (start) => {
        const s = useStore.getState()
        if (s.period.mode !== 'month') s.setPeriodMode('month')
        s.shiftPeriod(dayjs(start).diff(dayjs(useStore.getState().period.anchor).startOf('month'), 'month'))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      },
    }),
    [],
  )

  return (
    <>
      <div className="an-page pb-32">
        <Head onCalendar={openCalendar} />
        <FeedHost on={on} onStory={openStory} />
      </div>
      {/* Шторки — рядом со страницей, а не в ней: .an-page — свой слой (isolation),
          и лист внутри него ложился под нижнюю панель. */}
      <PeriodCalendar open={calendar} onClose={() => setCalendar(false)} />
      <CategorySheet categoryId={picked} onClose={() => setPicked(null)} onEditTx={onEditTx} onPlan={on.plan} />
      {daySeen.current && <DaySheet dayKey={day} onClose={() => setDay(null)} onEditTx={onEditTx} />}
      <Suspense fallback={null}>
        {planSeen.current && <PlanningSheet open={plan.open} initialTab={plan.tab} onClose={() => setPlan((p) => ({ ...p, open: false }))} />}
        {story !== null && <MonthStory monthStart={story.start} from={story.from} onClose={() => setStory(null)} />}
      </Suspense>
    </>
  )
}

/** Первые дни месяца, пока лента зовёт в итоги прошлого. */
const STORY_DAYS = 10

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

/** Чьи итоги предложить: открытого завершённого месяца, а в первые дни нового — прошлого. */
function storyOf(state: State): number | null {
  if (state.period.mode !== 'month') return null
  const m = dayjs(state.period.anchor).startOf('month')
  const now = dayjs()
  const start = m.isBefore(now, 'month') ? +m : now.date() <= STORY_DAYS ? +m.subtract(1, 'month') : 0
  return start > 0 && selectMonthStory(state, start) !== null ? start : null
}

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

interface FeedProps {
  on: BlockActions
  onStory: (monthStart: number) => void
  state: State
  /** Показать всё сразу, без ступеней. */
  whole: boolean
}

/** Что показывает лента: обзор, период и данные, из которых он посчитан. */
interface Shown {
  o: Overview
  period: Period
  data: State
  /** Месяц, итоги которого зовём посмотреть. */
  story: number | null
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
const FeedHost = memo(function FeedHost({ on, onStory }: { on: BlockActions; onStory: (monthStart: number) => void }) {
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
  return <Feed on={on} onStory={onStory} state={whole ? live : later} whole={whole} />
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

const Feed = memo(function Feed({ state, whole, on, onStory }: FeedProps) {
  const o = selectOverview(state)
  const hasAny = state.demoMode || state.transactions.length > 0
  const t = useAnT()
  // Сверху вниз, по ступени на кадр: герой, находки, шары, календарь, покупки, остальное.
  // Из пустого периода — сразу всё: старого под героем не было.
  const data = selectDataState(state)
  const now = useMemo<Shown>(() => ({ o, period: state.period, data, story: storyOf(state) }), [o, state.period, data])
  const [finds, orbs, when, swarm, low] = useCascade(now, 5, whole).map((s) => (isEmpty(s.o) ? now : s))

  useAhead(low, state)

  const empty = isEmpty(o)
  // Вторая краска ауры — главная категория периода: страница окрашена данными.
  const accent = o.categories[0]?.color
  const canAsk = tg.isInTelegram && isBackendConfigured()
  // Прошлое не планируют: у завершённого периода «Платежей» и «А если» нет.
  const going = !low.o.complete

  return (
    <>
      <div className="an-aura" aria-hidden style={accent ? ({ '--an-accent': rgbTriplet(accent) } as React.CSSProperties) : undefined} />
      {empty ? (
        <>
          <div className="px-8 pb-10 pt-24 text-center">
            {/* Записи есть, но не в этом периоде — «запиши первую трату» тут неправда. */}
            <div className="text-[24px] font-extrabold leading-tight tracking-tight text-ink">{t(hasAny ? 'empty.period_title' : 'empty.title')}</div>
            {!hasAny && <p className="mx-auto mt-3 max-w-[280px] text-[15px] leading-snug text-ink-muted">{t('empty.text')}</p>}
            <button
              type="button"
              data-add-from="empty"
              onClick={() => {
                hapticTap()
                on.add()
              }}
              className="press-soft mx-auto mt-6 flex items-center gap-1.5 rounded-full bg-brand-500 px-6 py-3 text-[15px] font-bold text-white"
            >
              <Plus size={17} strokeWidth={2.8} />
              {t('empty.add')}
            </button>
          </div>
          {/* 1 января трат ещё нет, а итоги декабря уже есть. */}
          {now.story !== null && <FindsBlock {...now} on={on} onStory={onStory} />}
        </>
      ) : (
        <>
          <RaceBlock {...now} on={on} />
          <FindsBlock {...finds} on={on} onStory={onStory} />
          <OrbsBlock {...orbs} on={on} />
          <Below>
            <WhenBlock {...when} on={on} />
          </Below>
          <Below>
            <SwarmBlock {...swarm} on={on} />
          </Below>
        </>
      )}
      {hasAny && (
        <Below>
          <YearBlock {...low} on={on} />
        </Below>
      )}
      {!empty && (
        <>
          {going && (
            <>
              <Below>
                <PaymentsBlock {...low} on={on} />
              </Below>
              <Below>
                <WhatIfBlock {...low} on={on} />
              </Below>
            </>
          )}
          {canAsk && <AskBlock {...low} on={on} />}
        </>
      )}
    </>
  )
})

/** Блок ниже первого экрана: пока он далеко, браузер его не считает (.an-lazy). */
function Below({ children }: { children: React.ReactNode }) {
  return <div className="an-lazy">{children}</div>
}

/** «#4db6ac» → «77 182 172»: цвет главной категории для ауры. */
function rgbTriplet(hex: string): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16)
  return Number.isFinite(n) ? `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}` : '111 168 220'
}
