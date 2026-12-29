/**
 * Словарь ленивых экранов — Планирование: бюджет, лимиты, цели.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/planning'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Планирование (бюджет/лимиты/цели) */
  'plan.title': { ru: 'Планирование', en: 'Planning' },
  'plan.tab_budget': { ru: 'Бюджет', en: 'Budget' },
  'plan.budget_title': { ru: 'Общий месячный бюджет', en: 'Overall monthly budget' },
  'plan.budget_hint': {
    ru: 'Задай, сколько хочешь тратить в месяц. Прогресс считается по расходам текущего месяца.',
    en: 'Set how much you want to spend per month. Progress tracks this month’s expenses.',
  },
  'plan.budget_placeholder': { ru: 'Сумма в месяц', en: 'Amount per month' },
  'plan.limits_hint': {
    ru: 'Сколько можно потратить в\u00A0категории за\u00A0месяц. От\u00A080% полоса жёлтая, больше лимита\u00A0— красная.',
    en: 'How much you can spend in a category per month. The bar turns yellow from 80% and red above the limit.',
  },
  'plan.limits_empty': { ru: 'Категории расходов появятся здесь', en: 'Expense categories will appear here' },
  'plan.limits_covered': { ru: 'Под контролем: {n}', en: 'Under control: {n}' },
  'plan.limits_auto_title': { ru: 'Настроить за один тап', en: 'Set up in one tap' },
  'plan.limits_auto_hint': {
    ru: 'Не нужно ничего придумывать: поставим лимиты по твоим средним тратам за последние месяцы. Потом любой можно поправить вручную.',
    en: 'No need to guess: we’ll set limits from your average spending over recent months. You can adjust any of them later.',
  },
  'plan.limits_auto_apply': { ru: 'Поставить лимиты: {n}', en: 'Set limits: {n}' },
  'plan.limit_over': { ru: 'превышен на {sum}', en: 'over by {sum}' },
  'plan.limit_per_day': { ru: '{sum} в день', en: '{sum} a day' },
  'plan.limit_avg': { ru: 'Обычно {sum} в\u00A0месяц', en: 'Usually {sum} a\u00A0month' },
  'plan.limit_apply': { ru: 'Поставить', en: 'Set' },
  'plan.per_day': { ru: 'Можно в день', en: 'Daily allowance' },
  'plan.days_left': { ru: 'осталось дней: {n}', en: '{n} days left' },
  'plan.forecast': { ru: 'Прогноз месяца', en: 'Month forecast' },
  'plan.allocated': { ru: 'Расписано по лимитам', en: 'Allocated to limits' },
  'plan.allocated_free': { ru: 'Свободно: {sum}', en: 'Unallocated: {sum}' },
  'plan.allocated_over': { ru: 'Лимиты превышают бюджет на {sum}', en: 'Limits exceed the budget by {sum}' },
  'plan.goals_hint': {
    ru: 'Копи на крупные покупки. Добавляй взносы вручную\u00A0— приложение покажет прогресс.',
    en: 'Save up for big purchases. Add contributions manually and watch the progress.',
  },
  'plan.goals_empty': { ru: 'Пока нет целей. Создай первую!', en: 'No goals yet. Create your first!' },
  'plan.goal_new': { ru: 'Новая цель', en: 'New goal' },
  'plan.goal_name_ph': { ru: 'Например, отпуск', en: 'For example, vacation' },
  'plan.goal_target': { ru: 'Сколько накопить', en: 'Target amount' },
  'plan.goal_add': { ru: 'Создать цель', en: 'Create goal' },
  'plan.goal_contribute': { ru: 'Внести', en: 'Add' },
  'plan.goal_contribute_ph': { ru: 'Сумма', en: 'Amount' },
  'plan.goal_done': { ru: 'Цель достигнута', en: 'Goal reached' },
  'plan.goal_delete_confirm': { ru: 'Удалить цель?', en: 'Delete this goal?' },
  'plan.goal_of': { ru: 'из', en: 'of' },
  'plan.goal_sync': { ru: 'Синхронизировать с балансом', en: 'Sync with balance' },
  'plan.goal_sync_hint': {
    ru: 'Накоплено = общий баланс (доходы − расходы). Обновляется само при операциях, без ручных взносов.',
    en: 'Saved = overall balance (income − expenses). Updates automatically with your transactions, no manual contributions.',
  },
  'plan.goal_synced': { ru: 'Синхронизирована с балансом', en: 'Synced with balance' },
})
