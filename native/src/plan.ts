/** Когда напомнить: чистый расчёт, без плагина (тест — test/plan.mjs). */
export const REMIND_HOUR = 20
export const REMIND_DAYS = 14

/**
 * Вечера на две недели вперёд. Сегодня — только если ещё не записывали и час не
 * прошёл. Дальше двух недель не планируем: не открывал столько — не надоедаем
 * (у iOS к тому же потолок 64 отложенных уведомления).
 */
export function reminderTimes(now: Date, recordedToday: boolean): Date[] {
  const out: Date[] = []
  for (let i = 0; i < REMIND_DAYS; i++) {
    // День — через конструктор, не «+24 часа»: в день перевода часов сутки другие.
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMIND_HOUR)
    if (i === 0 && (recordedToday || at <= now)) continue
    out.push(at)
  }
  return out
}
