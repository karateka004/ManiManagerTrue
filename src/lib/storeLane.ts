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
type Listener = (state: any, prev: any) => void
export interface StoreLane extends AnyApi {
  /** Догнать стор сразу; prev — каким он был (полосе «следом» знать, что менялось). */
  now(prev?: unknown): void
  /** Догнать стор по кусочкам. */
  soon(): void
  /** Открыта ли вкладка; открывшаяся сразу догоняет стор. */
  show(on: boolean): void
  /** Вкладка отрисована с этим состоянием стора. */
  drawn(state: unknown): void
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

/** Одна подписка на стор на всю полосу; кому и когда передать — решает onChange. */
function relay(store: AnyApi, onChange: Listener) {
  const listeners = new Set<Listener>()
  let off: (() => void) | null = null
  return {
    listeners,
    tell: (prev: any = store.getState()) => listeners.forEach((l) => l(store.getState(), prev)),
    subscribe: (l: Listener) => {
      listeners.add(l)
      off ??= store.subscribe(onChange)
      return () => {
        listeners.delete(l)
        if (listeners.size) return
        off?.()
        off = null
      }
    },
  }
}

/** Скрытые вкладки, отставшие от стора. */
const late = new Set<StoreLane>()
let planned = false

function plan() {
  if (planned) return
  planned = true
  setTimeout(() => {
    planned = false
    const queue = [...late]
    const next = () => {
      queue.shift()?.soon()
      if (queue.length) whenIdle(next)
    }
    whenIdle(next)
  }, LAG)
}

/** Догнать все скрытые вкладки сейчас: соседа вот-вот покажет палец. */
export const flushLanes = () => [...late].forEach((lane) => lane.now())

export function createLane(store: AnyApi, rerender: (state: unknown) => void): StoreLane {
  let shown = true
  // Состояние стора, которое вкладка уже показывает.
  let seen: unknown = store.getState()
  const { listeners, subscribe, tell } = relay(store, (_, prev) => {
    if (shown) return lane.now(prev)
    late.add(lane)
    plan()
  })
  const lane: StoreLane = {
    ...store,
    subscribe,
    now: (prev) => {
      seen = store.getState()
      late.delete(lane)
      tell(prev)
    },
    soon: () => {
      const s = store.getState()
      if (listeners.size && heavy(seen, s)) startTransition(() => rerender(s))
      else lane.now()
    },
    show: (on) => {
      shown = on
      if (on && late.has(lane)) lane.now()
    },
    drawn: (state) => {
      if (state !== store.getState()) return
      seen = state
      late.delete(lane)
    },
  }
  return lane
}

/**
 * Полоса «следом»: блок открытой вкладки перерисовывается отдельной задачей
 * сразу после той, где стор изменился, — баланс и список на экране раньше, а
 * тяжёлый расчёт блока их не держит. Вкладка догоняет стор при открытии (now без
 * prev) — блок обновляется вместе с ней, сразу.
 */
export function createLater(store: AnyApi, rerender: (state: unknown) => void): AnyApi {
  const { subscribe, tell } = relay(store, (s, prev) =>
    heavy(prev, s) ? startTransition(() => rerender(s)) : tell(),
  )
  return { ...store, subscribe }
}

/** Хук стора, который внутри вкладки подписан на её полосу. */
export function withLane<T extends AnyApi>(store: T): T {
  const hook = (selector: (s: unknown) => unknown) => useApi(useContext(StoreLaneContext) ?? store, selector)
  return Object.assign(hook, store) as unknown as T
}
