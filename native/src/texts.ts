/**
 * Тексты Настроек, которые в приложении из магазина были бы неправдой: напоминания
 * шлёт телефон, а не бот, файл уходит в «Поделиться», а не в чат, облака нет.
 * Словарь раздела регистрируется первым (импорт), эти строки ложатся поверх.
 */
import '../../src/lib/dict/settings'
import { addDict } from '../../src/lib/i18n'

addDict({
  'settings.reminders_hint': {
    ru: 'Телефон напомнит в 20:00, если за день не было ни одной записи. Если не заходишь две недели\u00A0— замолчит.',
    en: 'Your phone reminds you at 8 pm if you logged nothing that day. After two weeks away it goes quiet.',
  },
  'settings.export_done': { ru: 'готово', en: 'done' },
  'settings.about_text': {
    ru: 'Кошель\u00A0— простой трекер расходов и доходов. Записи хранятся только на этом телефоне и никуда не отправляются. Удалишь приложение\u00A0— удалятся и они, поэтому иногда выгружай операции в файл.',
    en: 'Koshel is a simple income and expense tracker. Your entries stay on this phone and are not sent anywhere. Deleting the app deletes them too, so export your transactions to a file now and then.',
  },
})
