/**
 * Словарь ленивых экранов — Шторка записи, поиск, редактор и иконки категорий, валюты, выбор периода.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/entry'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Общие */
  'common.clear': { ru: 'Очистить', en: 'Clear' },

  /* Поиск по операциям */
  'search.placeholder': { ru: 'Кофе, #отпуск, 500', en: 'Coffee, #trip, 500' },
  'search.hint': { ru: 'Ищем по всей истории\u00A0— не только за выбранный период', en: 'Searches your whole history, not just the selected period' },
  'search.empty': { ru: 'Ничего не найдено', en: 'Nothing found' },
  'search.found': { ru: 'Найдено: {n}', en: 'Found: {n}' },
  'search.capped': { ru: 'показаны первые {n}', en: 'showing first {n}' },
  'common.done': { ru: 'Готово', en: 'Done' },

  /* Доход/расход в единственном числе (вкладки, кнопки) */
  'common.income_one': { ru: 'Доход', en: 'Income' },
  'common.expense_one': { ru: 'Расход', en: 'Expense' },
  'common.apply': { ru: 'Применить', en: 'Apply' },

  /* Обзор — первый сегмент Аналитики */
  'cat.half_year': { ru: 'Полгода', en: 'Last six months' },
  'cat.in_period': { ru: 'Записи за период', en: 'Entries in this period' },
  'cat.more': { ru: 'Показать ещё, осталось {n}', en: 'Show more, {n} left' },
  'cat.empty': { ru: 'В этом периоде записей нет', en: 'No entries in this period' },

  /* Добавление операции */
  'add.frequent': { ru: 'Повторить', en: 'Repeat' },
  'add.note_ph': { ru: 'Заметка (необязательно)', en: 'Note (optional)' },
  'add.today': { ru: 'Сегодня', en: 'Today' },
  'add.yesterday': { ru: 'Вчера', en: 'Yesterday' },
  'add.pick_date': { ru: 'Выбрать дату', en: 'Pick date' },
  'add.tag_ph': { ru: '+ тег', en: '+ tag' },
  'add.tag_add': { ru: '+ добавить тег', en: '+ add tag' },
  'add.create': { ru: 'Создать', en: 'Create' },
  'add.repeat_on': { ru: 'Сделать регулярным платежом', en: 'Make it a regular payment' },
  'add.repeat_off': { ru: 'Больше не регулярный', en: 'Not a regular payment' },
  'add.repeat_done': { ru: 'Регулярный платёж', en: 'Regular payment' },
  'add.repeat_day': { ru: 'Каждый месяц {d}-го числа напомню записать', en: 'I’ll remind you on day {d} of each month' },
  'add.repeat_gone': { ru: 'Больше не регулярный', en: 'No longer regular' },
  'add.save_income': { ru: 'Записать доход', en: 'Save income' },
  'add.show_keypad': { ru: 'Показать клавиатуру', en: 'Show keypad' },
  'add.pick_category': { ru: 'Выбери категорию\u00A0— и можно сохранять', en: 'Pick a category to save' },
  'add.category': { ru: 'Категория', en: 'Category' },
  'add.pick_short': { ru: 'Выбери категорию', en: 'Pick a category' },
  'add.note_card': { ru: 'Добавить заметку', en: 'Add a note' },
  'add.tag': { ru: 'Теги', en: 'Tags' },
  'add.calc': { ru: 'Калькулятор', en: 'Calculator' },
  'add.reorder': { ru: 'Перетащи плитку на новое место', en: 'Drag a tile to move it' },
  'add.reorder_hint': { ru: 'Зажми категорию, чтобы поменять порядок', en: 'Hold a category to reorder' },

  /* Уведомления внизу экрана */
  'toast.saved': { ru: 'Записано', en: 'Saved' },
  'toast.saved_edit': { ru: 'Изменено', en: 'Updated' },
  'toast.undo': { ru: 'Отменить', en: 'Undo' },

  /* Редактор категорий */
  'cat.edit': { ru: 'Категория', en: 'Category' },
  'cat.new': { ru: 'Новая категория', en: 'New category' },
  'cat.untitled': { ru: 'Без названия', en: 'Untitled' },
  'cat.name_ph': { ru: 'Название категории', en: 'Category name' },
  'cat.color': { ru: 'Цвет', en: 'Color' },
  'cat.icon': { ru: 'Иконка', en: 'Icon' },
  'cat.create': { ru: 'Создать категорию', en: 'Create category' },
  'cat.delete': { ru: 'Удалить категорию', en: 'Delete category' },
  'cat.delete_confirm': {
    ru: 'Удалить категорию «{name}»? Записи в ней останутся.',
    en: 'Delete category “{name}”? Its entries will stay.',
  },

  /* Переключатель периода */
  'period.pick': { ru: 'Выбор периода', en: 'Select period' },
  'period.pick_end': { ru: 'С {date}\u00A0— выбери конец', en: 'From {date}\u00A0— pick the end' },
  'period.pick_start': { ru: 'Выбери начало периода', en: 'Pick the start of the period' },
  'period.reset': { ru: 'Сбросить выбор', en: 'Reset selection' },

  /* Группы иконок в пикере категорий */
  'icons.g_popular': { ru: 'Популярные', en: 'Popular' },
  'icons.g_food': { ru: 'Еда и напитки', en: 'Food & drinks' },
  'icons.g_transport': { ru: 'Транспорт и поездки', en: 'Transport & travel' },
  'icons.g_home': { ru: 'Дом и быт', en: 'Home & utilities' },
  'icons.g_health': { ru: 'Здоровье и спорт', en: 'Health & sport' },
  'icons.g_fun': { ru: 'Досуг', en: 'Leisure' },
  'icons.g_family': { ru: 'Семья и питомцы', en: 'Family & pets' },
  'icons.g_money': { ru: 'Деньги и работа', en: 'Money & work' },
  'icons.g_other': { ru: 'Разное', en: 'Other' },

  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'cur.title': { ru: 'Валюта', en: 'Currency' },
  'cur.title_tx': { ru: 'Валюта записи', en: 'Entry currency' },
  'cur.search': { ru: 'Страна, валюта или код', en: 'Country, currency or code' },
  'cur.popular': { ru: 'Часто выбирают', en: 'Popular' },
  'cur.all': { ru: 'Все валюты', en: 'All currencies' },
  'cur.region': { ru: 'По твоему региону', en: 'Based on your region' },
  'cur.selected': { ru: 'Выбрана', en: 'Selected' },
  'cur.clear': { ru: 'Очистить', en: 'Clear' },
  'cur.empty': { ru: 'Не нашли «{q}»', en: 'Nothing for “{q}”' },
  'cur.empty_hint': {
    ru: 'Попробуй код валюты\u00A0— например, GEL\u00A0— или название страны',
    en: 'Try a currency code like GEL or a country name',
  },
  'cur.other': { ru: 'Другая валюта', en: 'Other currency' },
  'cur.relabel_title': { ru: '{n} {ops}\u00A0— в\u00A0{from}', en: '{n} {ops} in\u00A0{from}' },
  'cur.relabel_text': {
    ru: 'Если на самом деле они в\u00A0{to}, перенесём. Суммы останутся теми же\u00A0— поменяется только валюта, у целей и активов тоже.',
    en: 'If they’re actually in\u00A0{to}, we’ll move them. Amounts stay the same\u00A0— only the currency changes, for goals and assets too.',
  },
  'cur.relabel_do': { ru: 'Перенести в\u00A0{to}', en: 'Move to\u00A0{to}' },
  'cur.relabel_keep': { ru: 'Оставить в\u00A0{from}', en: 'Keep in\u00A0{from}' },
  'cur.relabel_done': { ru: 'Перенесли в\u00A0{to}: {n} {ops}', en: 'Moved to\u00A0{to}: {n} {ops}' },
  'cur.relabel_title_other': { ru: 'Цели и активы\u00A0— в\u00A0{from}', en: 'Goals and assets in\u00A0{from}' },
  'cur.relabel_done_other': { ru: 'Перенесли в\u00A0{to}', en: 'Moved to\u00A0{to}' },
  'cur.switched': { ru: 'Основная валюта\u00A0— {name}', en: 'Main currency: {name}' },
  'cur.nudge_title': { ru: 'Твоя валюта\u00A0— {name}?', en: 'Is your currency the {name}?' },
  'cur.nudge_text': {
    ru: 'Сейчас всё считается в\u00A0{symbol} ({current}). Переключить\u00A0— дело одного нажатия.',
    en: 'Right now everything is counted in\u00A0{symbol} ({current}). Switching takes one tap.',
  },
  'cur.nudge_yes': { ru: 'Да, переключить', en: 'Yes, switch' },
  'cur.nudge_no': { ru: 'Оставить\u00A0{symbol}', en: 'Keep\u00A0{symbol}' },
})
