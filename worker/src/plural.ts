/**
 * Склонение после числа: «1 день», «3 дня», «5 дней».
 *
 * Отдельный модуль без зависимостей. Склонение нужно и выжимке (facts.ts), и
 * напоминаниям (reminders.ts), а выжимка через context.ts сама зависит от
 * напоминаний: оттуда берётся пояс человека (reminderClock). Живи склонение в
 * facts.ts, вышел бы цикл импортов context → reminders → facts → context.
 */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  const form = a > 10 && a < 20 ? forms[2] : b === 1 ? forms[0] : b >= 2 && b <= 4 ? forms[1] : forms[2]
  return `${n} ${form}`
}
