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

export const StoreLaneContext = createContext<StoreLane | null>(null)

/** Сколько ждать после изменения: уход шторки и барабаны цифр успевают отыграть. */
const LAG = 700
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
  const now = () => {
    late.delete(lane)
    const s = store.getState()
    listeners.forEach((l) => l(s, s))
  }
  const soon = () => startTransition(() => rerender(store.getState()))
  const lane: StoreLane = {
    ...store,
    subscribe: (l) => {
      listeners.add(l)
      off ??= store.subscribe(() => {
        if (shown) return now()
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

/** Хук стора, который внутри вкладки подписан на её полосу. */
export function withLane<T extends AnyApi>(store: T): T {
  const hook = (selector: (s: unknown) => unknown) => useApi(useContext(StoreLaneContext) ?? store, selector)
  return Object.assign(hook, store) as unknown as T
}
