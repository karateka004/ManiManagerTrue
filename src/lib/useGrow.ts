import { useEffect, useState } from 'react'

/** Пока едет шторка, список не растёт: новая порция — это раскладка посреди выезда. */
export const AFTER_SHEET = 520

/**
 * Длинный список — порциями: сразу `first` строк (экран с запасом), остальные —
 * по `step` в простое. Раньше шторка раскладывала всё содержимое в одном кадре
 * («Обновления» — 1 300 элементов, 150–200 мс под CPU ×4) и начинала выезд с рывка.
 *
 * `key` сменился (новый запрос поиска) — снова с первой порции; `delay` — сколько
 * подождать перед первой добавкой. Возвращает, сколько строк рисовать сейчас.
 */
export function useGrow(total: number, first: number, step: number, { key, delay = 0 }: { key?: unknown; delay?: number } = {}): number {
  const [s, setS] = useState({ key, n: first })
  // При отрисовке, а не эффектом: иначе новый запрос сначала рисовал бы длинный список.
  if (s.key !== key) setS({ key, n: first })
  const n = s.key === key ? s.n : first
  const more = n < total

  useEffect(() => {
    if (!more) return
    const grow = () => setS((p) => (p.key === key ? { key, n: p.n + step } : p))
    let idle = 0
    // На iOS requestIdleCallback нет — короткая пауза между порциями.
    const wait = () => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(grow, { timeout: 300 })
      else timer = window.setTimeout(grow, 40)
    }
    let timer = window.setTimeout(wait, n === first ? delay : 0)
    return () => {
      clearTimeout(timer)
      if (idle) window.cancelIdleCallback?.(idle)
    }
  }, [more, n, key, first, step, delay])

  return Math.min(n, total)
}
