/**
 * Ключ операции для отсева повторов: тот же день, сумма, категория и заметка.
 * Отдельный модуль, а не shared/csv: его берут стор и синк (стартовый чанк), и
 * через csv в стартовый чанк приезжал весь разбор таблиц, нужный только Настройкам.
 */
export function dedupeKey(t: { date: string; amount: number; categoryId: string; note?: string }): string {
  return `${t.date}|${Math.round(t.amount * 100)}|${t.categoryId}|${(t.note ?? '').trim().toLowerCase()}`
}
