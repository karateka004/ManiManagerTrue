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
    ru: 'Эти три валюты предлагаются при добавлении операции. Нажми на слот, чтобы заменить.',
    en: 'These three are offered when adding an entry. Tap a slot to replace it.',
  },
  'settings.language': { ru: 'Язык', en: 'Language' },
  'settings.notifications': { ru: 'Уведомления', en: 'Notifications' },
  'settings.reminders': { ru: 'Напоминания записывать траты', en: 'Reminders to log expenses' },
  'settings.reminders_hint': {
    ru: 'Бот напишет в выбранный час, если за день не было ни одной записи. Если не записываешь несколько дней — всё реже, а через месяц перестанет. Выключить можно и в чате с ботом — /reminders',
    en: 'The bot texts you at the chosen hour if you logged nothing that day. If you skip several days it writes less often and stops after a month. You can also turn it off in the bot chat — /reminders',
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
  'settings.budgets': { ru: 'Бюджеты', en: 'Budgets' },
  'settings.budgets_active': { ru: '{n} активн.', en: '{n} active' },
  'settings.budgets_none': { ru: 'не заданы', en: 'not set' },
  'settings.budget_hint': {
    ru: 'Лимит — это месячный ориентир расхода на категорию. При расходе ≥80% появляется жёлтая полоса, при 100%+ — красная и тревожная плашка на главной.',
    en: 'A limit is a monthly spending target per category. At ≥80% a yellow bar appears, at 100%+ a red one plus an alert on Home.',
  },
  'settings.custom_categories': { ru: 'Свои категории', en: 'Custom categories' },
  'settings.cats_count': { ru: '{n} шт.', en: '{n} pcs' },
  'settings.add_category': { ru: 'Добавить категорию', en: 'Add category' },
  'settings.data': { ru: 'Данные', en: 'Data' },
  'settings.total_ops': { ru: 'Всего операций', en: 'Total operations' },
  'settings.demo': { ru: 'Демо-режим', en: 'Demo mode' },
  'settings.demo_hint': {
    ru: 'Показывает пример данных за 2 года. Твои операции не меняются.',
    en: 'Shows 2 years of sample data. Your operations stay unchanged.',
  },
  'settings.export': { ru: 'Выгрузить операции', en: 'Export transactions' },
  'settings.import': { ru: 'Загрузить из файла', en: 'Import from a file' },
  'settings.import_found': { ru: 'нашлось {n} — добавить?', en: 'found {n} — add?' },
  'settings.import_confirm': { ru: 'Добавить операции', en: 'Add the entries' },
  'settings.import_added': { ru: 'добавлено {n}', en: '{n} added' },
  'settings.import_none': { ru: 'ничего не нашлось', en: 'nothing found' },
  'settings.import_chat': { ru: 'Отправить файл боту', en: 'Send the file to the bot' },
  'remind.denied_settings': { ru: 'Напоминания не включены', en: 'Reminders are off' },
  'settings.reminders_no_access': {
    ru: 'Бот пока не может тебе писать — нажми, чтобы разрешить',
    en: 'The bot can’t message you yet — tap to allow',
  },
  'settings.import_chat_hint': { ru: '.csv в чат', en: '.csv to the chat' },
  'settings.export_caption': { ru: 'Твои операции — {n} шт.', en: 'Your transactions — {n} in total' },
  'settings.export_blocked': { ru: 'открой бота', en: 'open the bot' },
  'settings.export_failed': { ru: 'не вышло', en: 'failed' },
  'settings.export_done': { ru: 'отправлено в чат', en: 'sent to chat' },
  'settings.csv_date': { ru: 'Дата', en: 'Date' },
  'settings.csv_type': { ru: 'Тип', en: 'Type' },
  'settings.csv_category': { ru: 'Категория', en: 'Category' },
  'settings.csv_amount': { ru: 'Сумма', en: 'Amount' },
  'settings.csv_currency': { ru: 'Валюта', en: 'Currency' },
  'settings.csv_note': { ru: 'Заметка', en: 'Note' },
  'settings.csv_tags': { ru: 'Теги', en: 'Tags' },
  'settings.clear_all': { ru: 'Очистить всё', en: 'Clear everything' },
  'settings.clear_confirm': {
    ru: 'Удалить все операции? Это действие необратимо.',
    en: 'Delete all operations? This cannot be undone.',
  },
  'settings.guide': { ru: 'Гайд по приложению', en: 'App guide' },
  'settings.tour': { ru: 'Пройти обучение', en: 'Take the tour' },

  /* Ассистент: вопросы про свои деньги прямо в приложении */
  'settings.about': { ru: 'О приложении', en: 'About' },
  // Формулировка про хранение обязана быть точной: облачная копия появилась
  // позже, а текст утверждал, что данные никуда не уходят. Теперь появился ещё
  // и разбор сообщения боту — о нём тоже надо сказать прямо, а не умолчать.
  'settings.about_text': {
    ru: 'Кошель — простой трекер расходов и доходов в Telegram. Операции хранятся на устройстве, а при запуске внутри Telegram дублируются в облако — чтобы не пропасть при смене телефона. Боту можно писать словами: он записывает траты и отвечает на вопросы о деньгах. Для ответов в Google Gemini уходят сам вопрос, последние вопросы разговора и итоги — по дням, месяцам и категориям, бюджет, лимиты и цели; список самих операций — нет. Скоро в Кошель+ — голосовые и фото чеков: их Gemini получит целиком.',
    en: 'Koshel is a simple income & expense tracker inside Telegram. Entries live on your device and, when the app runs inside Telegram, are mirrored to the cloud so they survive a change of phone. You can write to the bot in plain words: it records expenses and answers questions about your money. For answers, Google Gemini receives the question itself, your recent questions and your totals — by day, month and category, budget, limits and goals; the list of entries itself is not sent. Coming soon with Koshel+: voice messages and receipt photos, which Gemini will receive as is.',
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
  'settings.active_limits_sum': { ru: 'Сумма активных лимитов:', en: 'Total active limits:' },

  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'cur.title_quick': { ru: 'Валюта для быстрого выбора', en: 'Quick-pick currency' },
  'cur.main_hint': {
    ru: 'В ней баланс, бюджет и аналитика',
    en: 'Used for balance, budget and analytics',
  },
})
