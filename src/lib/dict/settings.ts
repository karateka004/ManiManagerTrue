/**
 * Словарь ленивых экранов — Настройки.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/settings'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Общие */
  'common.yes': { ru: 'Да', en: 'Yes' },
  'common.no': { ru: 'Нет', en: 'No' },

  /* Настройки */
  'settings.kicker': { ru: 'Настройки', en: 'Settings' },
  'settings.title': { ru: 'Тонкая настройка', en: 'Fine-tuning' },
  'settings.currency': { ru: 'Валюта', en: 'Currency' },
  'settings.quick_cur': { ru: 'Быстрый выбор валют', en: 'Quick currency picks' },
  'settings.quick_cur_hint': {
    ru: 'Эти три валюты предлагаются при новой записи. Нажми на валюту, чтобы заменить.',
    en: 'These three are offered when adding an entry. Tap a currency to replace it.',
  },
  'settings.language': { ru: 'Язык', en: 'Language' },
  'settings.notifications': { ru: 'Уведомления', en: 'Notifications' },
  'settings.reminders': { ru: 'Напоминания записывать траты', en: 'Reminders to log expenses' },
  'settings.reminders_hint': {
    ru: 'Бот напишет в выбранный час, если за день не было ни одной записи. Если не записываешь несколько дней\u00A0— всё реже, а через месяц перестанет. Выключить можно и в чате с ботом\u00A0— /reminders',
    en: 'The bot texts you at the chosen hour if you logged nothing that day. If you skip several days it writes less often and stops after a month. You can also turn it off in the bot chat\u00A0— /reminders',
  },
  'settings.home_header': { ru: 'Шапка Главной', en: 'Home header' },
  'settings.hh_date': { ru: 'Дата', en: 'Date' },
  'settings.hh_goal': { ru: 'Прогресс к цели', en: 'Goal progress' },
  'settings.hh_pick_goal': { ru: 'Какую цель показывать', en: 'Which goal to show' },
  'settings.hh_no_goals': { ru: 'Сначала добавь цель в Планировании (в профиле)', en: 'Add a goal first in Planning (in profile)' },
  'settings.theme': { ru: 'Тема', en: 'Theme' },
  'settings.theme_auto': { ru: 'Авто', en: 'Auto' },
  'settings.theme_light': { ru: 'Светлая', en: 'Light' },
  'settings.theme_dark': { ru: 'Тёмная', en: 'Dark' },
  'settings.budgets': { ru: 'Лимиты по категориям', en: 'Category limits' },
  'settings.budgets_none': { ru: 'не заданы', en: 'not set' },
  'settings.budget_hint': {
    ru: 'Сколько можно потратить в\u00A0категории за\u00A0месяц. От\u00A080% полоса жёлтая, больше лимита\u00A0— красная, и\u00A0Главная об\u00A0этом предупредит.',
    en: 'How much you can spend in a category per month. The bar turns yellow from 80% and red above the limit, and Home warns you.',
  },
  'settings.custom_categories': { ru: 'Свои категории', en: 'Custom categories' },
  'settings.add_category': { ru: 'Добавить категорию', en: 'Add category' },
  'settings.data': { ru: 'Данные', en: 'Data' },
  'settings.total_ops': { ru: 'Всего записей', en: 'Total entries' },
  'settings.demo': { ru: 'Демо-режим', en: 'Demo mode' },
  'settings.demo_hint': {
    ru: 'Показывает пример данных за 2 года. Твои записи не меняются.',
    en: 'Shows 2 years of sample data. Your entries stay unchanged.',
  },
  'settings.export': { ru: 'Выгрузить записи', en: 'Export entries' },
  'settings.import': { ru: 'Загрузить из файла', en: 'Import from a file' },
  'settings.import_confirm': { ru: 'Добавить {n} {word}', en: 'Add {n} {word}' },
  'settings.import_skipped': { ru: 'не разобрано строк: {n}', en: 'lines skipped: {n}' },
  'settings.import_added': { ru: 'Добавлено: {n}', en: 'Added: {n}' },
  'settings.import_none': { ru: 'В файле ничего не нашлось', en: 'Nothing found in the file' },
  'settings.import_chat': { ru: 'Отправить файл боту', en: 'Send the file to the bot' },
  'remind.denied_settings': { ru: 'Напоминания не включены', en: 'Reminders are off' },
  'settings.reminders_no_access': {
    ru: 'Бот пока не может тебе писать\u00A0— нажми, чтобы разрешить',
    en: 'The bot can’t message you yet\u00A0— tap to allow',
  },
  'settings.import_chat_hint': { ru: 'Пришли .csv прямо в\u00A0чат', en: 'Send a .csv right in the chat' },
  'settings.export_caption': { ru: 'Твои записи: {n}', en: 'Your entries: {n}' },
  'settings.export_blocked': { ru: 'Сначала открой бота', en: 'Open the bot first' },
  'settings.export_failed': { ru: 'Не вышло, попробуй ещё раз', en: 'That didn’t work, try again' },
  'settings.export_done': { ru: 'Отправлено в\u00A0чат', en: 'Sent to the chat' },
  'settings.csv_date': { ru: 'Дата', en: 'Date' },
  'settings.csv_type': { ru: 'Тип', en: 'Type' },
  'settings.csv_category': { ru: 'Категория', en: 'Category' },
  'settings.csv_amount': { ru: 'Сумма', en: 'Amount' },
  'settings.csv_currency': { ru: 'Валюта', en: 'Currency' },
  'settings.csv_note': { ru: 'Заметка', en: 'Note' },
  'settings.csv_tags': { ru: 'Теги', en: 'Tags' },
  'settings.clear_all': { ru: 'Удалить все записи', en: 'Delete all entries' },
  'settings.clear_confirm': {
    ru: 'Удалить все записи? Вернуть их не получится. Бюджет, цели, долги и категории останутся.',
    en: 'Delete all entries? This can’t be undone. Budget, goals, debts and categories will stay.',
  },
  'settings.guide': { ru: 'Гайд по приложению', en: 'App guide' },
  'settings.tour': { ru: 'Пройти обучение', en: 'Take the tour' },

  /* Ассистент: вопросы про свои деньги прямо в приложении */
  'settings.about': { ru: 'О приложении', en: 'About' },
  // Формулировка про хранение обязана быть точной: облачная копия появилась
  // позже, а текст утверждал, что данные никуда не уходят. Теперь появился ещё
  // и разбор сообщения боту — о нём тоже надо сказать прямо, а не умолчать.
  'settings.about_text': {
    ru: 'Кошель\u00A0— простой трекер расходов и доходов в Telegram. Записи хранятся на устройстве, а при запуске внутри Telegram дублируются в облако\u00A0— чтобы не пропасть при смене телефона. Боту можно писать словами: он записывает траты и отвечает на вопросы о деньгах. Для ответов в Google Gemini уходят сам вопрос, последние вопросы разговора и итоги\u00A0— по дням, месяцам и категориям, бюджет, лимиты и цели; список самих операций\u00A0— нет. Скоро в Кошель+\u00A0— голосовые и фото чеков: их Gemini получит целиком.',
    en: 'Koshel is a simple income & expense tracker inside Telegram. Entries live on your device and, when the app runs inside Telegram, are mirrored to the cloud so they survive a change of phone. You can write to the bot in plain words: it records expenses and answers questions about your money. For answers, Google Gemini receives the question itself, your recent questions and your totals\u00A0— by day, month and category, budget, limits and goals; the list of entries itself is not sent. Coming soon with Koshel+: voice messages and receipt photos, which Gemini will receive as is.',
  },
  // Обе строки обязаны оставаться правдой (см. src/lib/clarity.ts): скрываем на
  // устройстве поля ввода, цифры, суммы, заметки, имена, цели и разговор с ассистентом.
  'settings.about_clarity': {
    ru: 'Чтобы делать приложение удобнее, Microsoft Clarity записывает, как им пользуются: нажатия, прокрутку и переходы по экранам. Суммы и цифры, заметки, имена и всё, что ты вводишь, скрыты ещё на устройстве и не уходят. Выключается ниже.',
    en: 'To make the app easier to use, Microsoft Clarity records how it is used: taps, scrolling and screen changes. Amounts and numbers, notes, names and anything you type are hidden on your device and never sent. You can turn it off below.',
  },
  'settings.clarity': { ru: 'Помогать улучшать Кошель', en: 'Help improve Koshel' },
  'settings.clarity_hint': {
    ru: 'Запись нажатий и переходов без сумм, заметок и имён',
    en: 'Records taps and screen changes, without amounts, notes or names',
  },
  'settings.in_telegram': { ru: 'Запущено внутри Telegram:', en: 'Running inside Telegram:' },
  'settings.income_cats': { ru: 'доход', en: 'income' },
  'settings.expense_cats': { ru: 'расход', en: 'expense' },
  'settings.active_limits_sum': { ru: 'Всего на\u00A0месяц:', en: 'Total per month:' },

  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'cur.title_quick': { ru: 'Валюта для быстрого выбора', en: 'Quick-pick currency' },
  'cur.main_hint': {
    ru: 'В ней баланс, бюджет и аналитика',
    en: 'Used for balance, budget and analytics',
  },
})
