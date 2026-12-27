/**
 * Неделя «Прогресса»: с понедельника, по местным дням. Дни — строками
 * 'YYYY-MM-DD': какой сейчас местный день, решает вызывающий (приложение — часы
 * телефона, воркер — пояс человека), поэтому пояса и перевод часов сюда не
 * попадают: арифметика идёт по календарю в UTC.
 */
import { WEEK_FROM } from './xp'
import { createdAtOf, isImportedId } from './stamp'

const DAY = 86_400_000
const utc = (day: string): number => Date.parse(day + 'T00:00:00Z')

/** Соседний день: addDays('2027-01-31', 1) → '2027-02-01'. */
export const addDays = (day: string, n: number): string => new Date(utc(day) + n * DAY).toISOString().slice(0, 10)

/** Понедельник недели, в которую попадает день. */
export function mondayOf(day: string): string {
  return addDays(day, -((new Date(utc(day)).getUTCDay() + 6) % 7))
}

/** Номер недели по её понедельнику: 0 — неделя WEEK_FROM, раньше — отрицательный. */
export const weekIndex = (monday: string): number => Math.round((utc(monday) - utc(WEEK_FROM)) / (7 * DAY))

/* ---------- Счёт записей и очки (рейтинг «Неделя») ----------
   Здесь сутки — НОМЕРОМ даты календаря (0 — 1 января 1970 года): в цикле по всем
   операциям это дешевле строк. Номер одинаков для любого пояса: 18 января в Москве
   и в Нью-Йорке — одно число. Чьи это сутки, решает `dayOf`: приложение — часы
   телефона (deviceDay), воркер — пояс человека (writeLocalDay). */

/** Сутки момента по часам устройства. */
export function deviceDay(ms: number): number {
  const d = new Date(ms)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY)
}

/** Номер недели по номеру суток: как weekIndex — 0 у недели WEEK_FROM, раньше отрицательный. */
export const weekNo = (day: number): number => Math.floor((day - utc(WEEK_FROM) / DAY) / 7)

/** Понедельник недели — номером суток. */
export const weekStart = (no: number): number => utc(WEEK_FROM) / DAY + no * 7

/** Понедельник недели строкой: weekKey(0) → '2027-01-18'. */
export const weekKey = (no: number): string => addDays(WEEK_FROM, no * 7)

/** Какая неделя идёт «сейчас». */
export const weekNow = (dayOf: (ms: number) => number = deviceDay, now = Date.now()): number => weekNo(dayOf(now))

/** Очки одного дня: 5 за то, что день записан, и по одному за первые пять записей. */
export const DAY_POINTS_MAX = 10
export const WEEK_POINTS_MAX = 7 * DAY_POINTS_MAX
export const dayPoints = (records: number): number => (records > 0 ? 5 + Math.min(records, 5) : 0)

/** Очки недели по числу записей в её днях. */
export const weekPoints = (counts: readonly number[]): number => counts.reduce((s, n) => s + dayPoints(n), 0)

export interface WeekRecordLike {
  id?: unknown
  adjust?: unknown
}

/**
 * Момент, в который операцию записали, — если она идёт в счёт недели. Не идут
 * (null): импорт файлом, «Сверить баланс» и id не нашего формата. Записи бота идут.
 */
export function recordedAt(t: WeekRecordLike | null | undefined, now = Date.now()): number | null {
  if (!t || t.adjust === true || typeof t.id !== 'string' || isImportedId(t.id)) return null
  return createdAtOf(t.id, now)
}

/** Сколько записей создано в каждый день недели `no`, с понедельника. */
export function weekCounts(
  transactions: readonly (WeekRecordLike | null | undefined)[],
  no: number,
  dayOf: (ms: number) => number = deviceDay,
  now = Date.now(),
): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0]
  const start = weekStart(no)
  for (const t of transactions) {
    const at = recordedAt(t, now)
    if (at === null) continue
    const i = dayOf(at) - start
    if (i >= 0 && i < 7) out[i]++
  }
  return out
}
