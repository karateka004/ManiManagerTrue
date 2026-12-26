import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../store/transactions'
import { createLane, StoreLaneContext } from './storeLane'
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
  useLayoutEffect(() => lane.seen(state), [lane, state])
  // Новое значение контекста = «перерисуй скрытую вкладку»: читают её хуки стора.
  const value = useMemo(() => ({ ...lane }), [lane, state])
  return (
    <TabActiveContext.Provider value={active}>
      <StoreLaneContext.Provider value={value}>{children}</StoreLaneContext.Provider>
    </TabActiveContext.Provider>
  )
}
