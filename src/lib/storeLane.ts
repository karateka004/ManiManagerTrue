import { createContext, startTransition, useContext } from 'react'
import { useStore as useApi, type StoreApi } from 'zustand'
import { whenIdle } from './idle'

/**
 * «Полоса» вкладки: скрытая вкладка узнаёт об изменениях стора в простое и по
 * кусочкам, а не сразу.
 *
 * Соседние вкладки живут отрисованными и скрытыми (App, TabPanel). Подписка на
 * стор у них обычная — и любая запись перерисовывала в той же задаче и
 * невидимое: «Записать» на Главной — Аналитику со всеми виджетами, Профиль и
 * «Прогресс» (больше половины из ~107 мс рендера под CPU ×4), смена месяца в
 * Аналитике — Главную. Здесь меняется только МОМЕНТ уведомления:
 *  - вкладка открыта — сразу, как раньше;
 *  - скрыта — через LAG в простое, по одной вкладке за паузу и переходом
 *    (React режет такую отрисовку на куски по ~5 мс и уступает касанию);
 *  - открыли раньше — догоняем до отрисовки кадра (TabLane, layout effect).
 * Читается всегда настоящий стор (getState), поэтому селекторы с мемо на одно
 * прошлое состояние не мечутся между «старым» и «новым».
 */
type AnyApi = StoreApi<any>
export interface StoreLane extends AnyApi {
  /** Открыта ли вкладка; открывшаяся сразу догоняет стор. */
  show(on: boolean): void
  /** Вкладка отрисована с этим состоянием стора. */
  seen(state: unknown): void
}

export const StoreLaneContext = createContext<AnyApi | null>(null)

/** Сколько ждать после изменения: уход шторки и барабаны цифр успевают отыграть. */
const LAG = 700
/**
 * Поля, от которых зависит почти вся вкладка. Изменились только другие (счётчик
 * задания, монеты) — перерисовывать её целиком незачем: подписки сами найдут
 * те один-два компонента, что их читают.
 */
const HEAVY = ['transactions', 'period', 'account', 'currency', 'demoMode', 'lang', 'budgets', 'monthlyBudget', 'customCategories']
const heavy = (a: any, b: any) => HEAVY.some((k) => a[k] !== b[k])

/** Скрытые вкладки, отставшие от стора: как догнать — сразу или по кусочкам. */
const late = new Map<StoreLane, { now(): void; soon(): void }>()
let planned = false

function plan() {
  if (planned) return
  planned = true
  setTimeout(() => {
    planned = false
    const queue = [...late.values()]
    const next = () => {
      queue.shift()?.soon()
      if (queue.length) whenIdle(next)
    }
    whenIdle(next)
  }, LAG)
}

/** Догнать все скрытые вкладки сейчас: соседа вот-вот покажет палец. */
export function flushLanes() {
  for (const lane of [...late.values()]) lane.now()
}

export function createLane(store: AnyApi, rerender: (state: unknown) => void): StoreLane {
  const listeners = new Set<Parameters<AnyApi['subscribe']>[0]>()
  let shown = true
  let off: (() => void) | null = null
  // Стор, каким он был, когда скрытая вкладка начала отставать.
  let from: unknown = null
  const now = () => {
    late.delete(lane)
    const s = store.getState()
    listeners.forEach((l) => l(s, s))
  }
  const soon = () => {
    const s = store.getState()
    if (!heavy(from, s)) return now()
    startTransition(() => rerender(s))
  }
  const lane: StoreLane = {
    ...store,
    subscribe: (l) => {
      listeners.add(l)
      off ??= store.subscribe((_, prev) => {
        if (shown) return now()
        if (!late.has(lane)) from = prev
        late.set(lane, { now, soon })
        plan()
      })
      return () => {
        listeners.delete(l)
        if (listeners.size) return
        off?.()
        off = null
        late.delete(lane)
      }
    },
    show: (on) => {
      shown = on
      if (on && late.has(lane)) now()
    },
    seen: (state) => {
      if (state === store.getState()) late.delete(lane)
    },
  }
  return lane
}

/**
 * Полоса «следом»: блок открытой вкладки перерисовывается отдельной задачей
 * сразу после той, где стор изменился, — баланс и список на экране раньше, а
 * тяжёлый расчёт блока их не держит.
 */
export function createLater(store: AnyApi, rerender: (state: unknown) => void): AnyApi {
  const listeners = new Set<Parameters<AnyApi['subscribe']>[0]>()
  let off: (() => void) | null = null
  return {
    ...store,
    subscribe: (l) => {
      listeners.add(l)
      off ??= store.subscribe((s, prev) => {
        if (heavy(prev, s)) startTransition(() => rerender(s))
        else listeners.forEach((x) => x(s, prev))
      })
      return () => {
        listeners.delete(l)
        if (listeners.size) return
        off?.()
        off = null
      }
    },
  }
}

/** Хук стора, который внутри вкладки подписан на её полосу. */
export function withLane<T extends AnyApi>(store: T): T {
  const hook = (selector: (s: unknown) => unknown) => useApi(useContext(StoreLaneContext) ?? store, selector)
  return Object.assign(hook, store) as unknown as T
}
