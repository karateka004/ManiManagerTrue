import type { Period, State, Transaction } from '../../store/transactions'
import type { Overview } from '../../lib/overview'
import type { PlanTab } from '../home/BudgetBlock'

/** Что блок Аналитики умеет открыть. Объект один на всю жизнь страницы: в deps и memo его класть можно. */
export interface BlockActions {
  /** Карточка категории. */
  category: (categoryId: string) => void
  /** Планирование: бюджет, лимиты, цели. */
  plan: (tab: PlanTab) => void
  /** Шторка дня (локальная полночь). */
  day: (dayKey: number) => void
  /** Запись — на правку. */
  edit: (t: Transaction) => void
  add: () => void
  addIncome: () => void
  /** Вопрос ассистенту. */
  ask: (q: string) => void
  /** Показать этот месяц во всей Аналитике (начало месяца, локальная полночь). */
  month: (monthStart: number) => void
}

/** Входные данные любого блока ленты: обзор периода, снимок стора, сам период. */
export interface BlockProps {
  o: Overview
  data: State
  period: Period
  on: BlockActions
}

/** Первые два дня месяца или года: разница с прошлым периодом — случай, а не вывод. */
export const isEarly = (o: Overview): boolean => !o.complete && o.daysTotal > 7 && o.daysPassed < 3
