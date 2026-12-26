import { useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store/transactions'
import { createLane, createLater, StoreLaneContext } from './storeLane'
import { TabActiveContext } from './tabActive'

/**
 * Содержимое вкладки: сообщает ему, открыто оно или ждёт скрытым (useTabActive),
 * и ведёт его подписку на стор (lib/storeLane). Открытие — до отрисовки кадра:
 * всё, что изменилось, пока вкладка была скрыта, на экране сразу новое.
 */
export function TabLane({ active, children }: { active: boolean; children: ReactNode }) {
  const [state, setState] = useState<unknown>(null)
  const [lane] = useState(() => createLane(useStore, setState))
  useLayoutEffect(() => lane.show(active), [lane, active])
  useLayoutEffect(() => lane.drawn(state), [lane, state])
  // Новое значение контекста = «перерисуй скрытую вкладку»: читают её хуки стора.
  const value = useMemo(() => ({ ...lane }), [lane, state])
  return (
    <TabActiveContext.Provider value={active}>
      <StoreLaneContext.Provider value={value}>{children}</StoreLaneContext.Provider>
    </TabActiveContext.Provider>
  )
}

/**
 * Блок с тяжёлым расчётом: на изменение стора перерисовывается следом за
 * остальной вкладкой, своей задачей (lib/storeLane, createLater).
 */
export function LaterLane({ children }: { children: ReactNode }) {
  const parent = useContext(StoreLaneContext)
  const [state, setState] = useState<unknown>(null)
  const [api] = useState(() => createLater(parent ?? useStore, setState))
  const value = useMemo(() => ({ ...api }), [api, state, parent])
  return <StoreLaneContext.Provider value={value}>{children}</StoreLaneContext.Provider>
}
