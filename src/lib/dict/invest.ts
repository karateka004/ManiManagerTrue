/**
 * Словарь ленивых экранов — Активы и сбережения (вкладка Планирования; её чанк делят с «Долгами»).
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/invest'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Инвестиции и сбережения */
  'inv.hint': {
    ru: 'Здесь живут твои накопления: вклады, акции, крипта, подушка. На доходы и расходы они не влияют\u00A0— это отдельная витрина капитала.',
    en: 'Your savings live here: deposits, stocks, crypto, cash cushion. They don’t affect income or expenses\u00A0— it’s a separate view of your capital.',
  },
  'inv.total': { ru: 'Всего накоплено', en: 'Total saved' },
  'inv.yearly': { ru: 'Доход за год', en: 'Yearly income' },
  'inv.add': { ru: 'Добавить актив', en: 'Add asset' },
  'inv.name_ph': { ru: 'Например, вклад', en: 'For example, deposit' },
  'inv.amount_ph': { ru: 'Сумма', en: 'Amount' },
  'inv.rate_ph': { ru: '% в\u00A0год', en: '% a year' },
  'inv.per_year': { ru: 'годовых', en: 'a year' },
  'inv.year_short': { ru: 'год', en: 'yr' },
  'inv.delete_confirm': { ru: 'Удалить актив?', en: 'Delete this asset?' },
  'inv.edit': { ru: 'Изменить тип и валюту', en: 'Change type and currency' },
  'inv.crypto_hint': {
    ru: 'Курсов криптовалют в приложении нет\u00A0— запиши примерную стоимость в\u00A0валюте, которую выберешь ниже. Обновить её можно в\u00A0любой момент.',
    en: 'The app has no crypto rates\u00A0— record an estimated value in the currency you pick below. You can update it any time.',
  },
  'inv.kind_deposit': { ru: 'Вклад', en: 'Deposit' },
  'inv.kind_stocks': { ru: 'Акции', en: 'Stocks' },
  'inv.kind_crypto': { ru: 'Крипта', en: 'Crypto' },
  'inv.kind_cash': { ru: 'Подушка', en: 'Cushion' },
  'inv.kind_other': { ru: 'Другое', en: 'Other' },
  'inv.calc': { ru: 'Калькулятор доходности', en: 'Yield calculator' },
  'inv.calc_hint': { ru: 'Сколько накопится с\u00A0процентами', en: 'How much it grows with interest' },
  'inv.calc_open': { ru: 'Открыть', en: 'Open' },
  'inv.calc_hide': { ru: 'Скрыть', en: 'Hide' },
  'inv.calc_amount': { ru: 'Начальная сумма', en: 'Initial amount' },
  'inv.calc_monthly': { ru: 'Пополнение в месяц', en: 'Monthly top-up' },
  'inv.calc_rate': { ru: 'Ставка, годовых', en: 'Rate, a year' },
  'inv.calc_years': { ru: 'Срок', en: 'Term' },
  'inv.calc_result': { ru: 'Накопится за {n} {years}', en: 'In {n} {years}' },
  'inv.avg_rate': { ru: 'в\u00A0среднем {rate}%', en: '{rate}% on average' },
  'inv.calc_invested': { ru: 'Вложено', en: 'Invested' },
  'inv.calc_profit': { ru: 'Доход', en: 'Profit' },
  'inv.calc_apy': {
    ru: 'Проценты прибавляются каждый месяц, поэтому выходит {apy}% в\u00A0год.',
    en: 'Interest is added every month, so it comes to {apy}% a year.',
  },
})
