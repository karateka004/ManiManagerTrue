import { DAY_MS } from './day'

/** Границы месяцев для итогов прошедшего месяца (MonthlyRecap) — крошечный модуль стартового чанка. */

/** Ключ месяца «ГГГГ-ММ» — им помечаем, за какой месяц итоги уже показаны. */
export function monthKey(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Начало месяца, предшествующего дате (локальная полночь). */
export function previousMonthStart(now: number): number {
  const d = new Date(now)
  return +new Date(d.getFullYear(), d.getMonth() - 1, 1)
}

/** Сколько дней прошло с начала текущего месяца — итоги показываем недолго. */
export function daysIntoMonth(now: number): number {
  const d = new Date(now)
  return Math.round((+d - +new Date(d.getFullYear(), d.getMonth(), 1)) / DAY_MS)
}
