/**
 * Простая i18n: словарь RU/EN + хук useT().
 *
 * Язык хранится в сторе (`lang`), переключается в Настройках. Дефолт — по языку
 * Telegram (ru → русский, иначе английский).
 *
 * Использование:
 *   const t = useT()
 *   <span>{t('nav.home')}</span>
 *   t('quest.progress', { current: 2, goal: 5 })  // подстановка {current}/{goal}
 */
import { useEffect } from 'react'
import { useStore } from '../store/transactions'
import { categoryName } from './categoryNames'
import { setFormatLocale } from './format'
import { getReward } from './rewards'

export type Lang = 'ru' | 'en'

type Dict = Record<string, { ru: string; en: string }>

const DICT: Dict = {
  /* Навигация / вкладки */
  'nav.home': { ru: 'Главная', en: 'Home' },
  'nav.analytics': { ru: 'Аналитика', en: 'Analytics' },
  'nav.settings': { ru: 'Настройки', en: 'Settings' },
  'nav.profile': { ru: 'Профиль', en: 'Profile' },
  'nav.rewards': { ru: 'Прогресс', en: 'Progress' },
  'nav.add': { ru: 'Добавить операцию', en: 'Add transaction' },
  'rewards.kicker': { ru: 'Уровень и награды', en: 'Level & rewards' },
  'shop.kicker': { ru: 'Кастомизация', en: 'Customization' },
  'shop.title': { ru: 'Магазин', en: 'Shop' },
  'shop.featured': { ru: 'Витрина дня', en: 'Deal of the day' },
  'shop.deal_refresh': { ru: 'новая через {time}', en: 'new in {time}' },
  'shop.kind_card': { ru: 'Обложки', en: 'Cards' },
  'shop.kind_accent': { ru: 'Палитры', en: 'Palettes' },
  'shop.kind_frame': { ru: 'Рамки', en: 'Frames' },
  'shop.kind_title': { ru: 'Титулы', en: 'Titles' },
  'shop.kind_effect': { ru: 'Эффекты', en: 'Effects' },
  'shop.new': { ru: 'Новое', en: 'New' },
  'shop.buy': { ru: 'Купить за', en: 'Buy for' },
  'shop.not_enough_btn': { ru: 'Не хватает {n} {word}', en: '{n} {word} short' },
  'shop.left_of': { ru: 'останется {left} из {all}', en: '{left} of {all} left after' },
  'shop.bought': { ru: 'Куплено и надето', en: 'Bought and equipped' },
  'shop.balance': { ru: 'У тебя', en: 'You have' },
  'shop.effect_try': {
    ru: 'Играет на первой записи дня и на доходе. Нажми — покажу ещё раз',
    en: 'Plays on your first entry of the day and on income. Tap to replay',
  },
  'shop.earn': {
    ru: 'Монеты дают за серию записей, задания и приглашения, а ещё +{n} {word} за первую запись каждого дня.',
    en: 'Coins come from the logging streak, tasks and invites\u00A0— plus {n} {word} for your first entry each day.',
  },
  'streak.title': { ru: 'Серия дня', en: 'Daily streak' },
  'lvlrew.kicker': { ru: 'Награды', en: 'Rewards' },

  'lvlrew.title': { ru: 'Титулы уровня', en: 'Level titles' },
  'lvlrew.special': { ru: 'Особые', en: 'Special' },
  'lvlrew.hint': {
    ru: 'Титул открывается за уровень И за рекорд серии записей\u00A0— записывай хотя бы одну трату в день. Надень титул в профиль, и его увидят все в таблице лидеров.',
    en: 'A title unlocks for your level AND your best logging streak\u00A0— log at least one expense a day. Equip a title and everyone will see it on the leaderboard.',
  },
  'lvlrew.claim': { ru: 'Забрать', en: 'Claim' },
  'lvlrew.locked': { ru: 'с {n} ур.', en: 'lvl {n}+' },
  'lvlrew.locked_days': { ru: 'серия {n}', en: 'streak {n}' },
  'lvlrew.progress': { ru: 'Получено {n} из {total}', en: 'Claimed {n} of {total}' },
  'lvlrew.your_level': { ru: 'Твой уровень', en: 'Your level' },
  'lvlrew.your_days': { ru: 'Рекорд серии', en: 'Best streak' },
  'lvlrew.streak_value': { ru: '{best} · сейчас {now}', en: '{best} · now {now}' },
  'lvlrew.days_progress': { ru: 'серия {n}/{need}', en: 'streak {n}/{need}' },

  /* Общие */
  'common.income': { ru: 'Доходы', en: 'Income' },
  'common.expense': { ru: 'Расходы', en: 'Expenses' },
  'common.yes': { ru: 'Да', en: 'Yes' },
  'common.no': { ru: 'Нет', en: 'No' },
  'common.cancel': { ru: 'Отмена', en: 'Cancel' },
  'common.clear': { ru: 'Очистить', en: 'Clear' },

  /* Поиск по операциям */
  'search.open': { ru: 'Поиск по операциям', en: 'Search transactions' },
  'search.placeholder': { ru: 'Кофе, Еда, #отпуск, 500', en: 'Coffee, Food, #trip, 500' },
  'search.hint': { ru: 'Ищем по всей истории — не только за выбранный период', en: 'Searches your whole history, not just the selected period' },
  'search.empty': { ru: 'Ничего не найдено', en: 'Nothing found' },
  'search.found': { ru: 'Найдено: {n}', en: 'Found: {n}' },
  'search.capped': { ru: 'показаны первые {n}', en: 'showing first {n}' },
  'common.save': { ru: 'Сохранить', en: 'Save' },
  'common.delete': { ru: 'Удалить', en: 'Delete' },
  'common.edit': { ru: 'Изменить', en: 'Edit' },
  'common.close': { ru: 'Закрыть', en: 'Close' },
  'common.done': { ru: 'Готово', en: 'Done' },
  'common.back': { ru: 'Назад', en: 'Back' },
  'common.all_time': { ru: 'За всё время', en: 'All time' },

  /* Настройки */
  'profile.settings_sub': { ru: 'Валюта, язык, тема, напоминания', en: 'Currency, language, theme, reminders' },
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
  'settings.save_failed': { ru: 'Не получилось сохранить', en: 'Couldn’t save' },
  'settings.save_failed_sub': { ru: 'Проверь связь и попробуй ещё раз', en: 'Check your connection and try again' },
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
  'sync.merged': { ru: 'Подтянули изменения с другого устройства', en: 'Synced changes from your other device' },
  'remind.nudge_title': { ru: 'Напоминать вечером?', en: 'Evening reminders?' },
  'remind.nudge_text': {
    ru: 'В день без записей бот напишет вечером одно сообщение — ответить можно прямо в чате. Telegram спросит разрешение.',
    en: 'On days with no entries, the bot sends one evening message — you can reply right in the chat. Telegram will ask for permission.',
  },
  'remind.nudge_yes': { ru: 'Напоминать', en: 'Remind me' },
  'remind.nudge_no': { ru: 'Не нужно', en: 'No thanks' },
  'remind.granted': { ru: 'Напоминания включены', en: 'Reminders are on' },
  'remind.granted_sub': { ru: 'Вечером и только в дни без записей', en: 'Evenings, only on days with no entries' },
  'remind.denied': { ru: 'Хорошо, без напоминаний', en: 'OK, no reminders' },
  'remind.denied_sub': { ru: 'Включить можно в Настройках', en: 'Turn them on in Settings' },
  'remind.denied_settings': { ru: 'Напоминания не включены', en: 'Reminders are off' },
  'remind.denied_settings_sub': {
    ru: 'Без разрешения Telegram бот не сможет написать',
    en: 'Without Telegram’s permission the bot can’t message you',
  },
  'remind.off': { ru: 'Напоминания выключены', en: 'Reminders are off' },
  'remind.undo': { ru: 'Вернуть', en: 'Undo' },
  'remind.open_chat': { ru: 'Нажми «Запустить» внизу чата с ботом', en: 'Tap Start at the bottom of the bot chat' },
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
  'ai.title': { ru: 'Ассистент', en: 'Assistant' },
  'ai.open': { ru: 'Открыть ассистента', en: 'Open assistant' },
  'ai.intro': {
    ru: 'Спроси про свои деньги обычными словами — посчитаю по твоим записям. Можно уточнять: «а в прошлом месяце?»',
    en: 'Ask about your money in plain words — I count from your entries. Follow-ups work too: “and last month?”',
  },
  'ai.placeholder': { ru: 'Спроси про деньги', en: 'Ask about your money' },
  'ai.send': { ru: 'Спросить', en: 'Ask' },
  'ai.q1': { ru: 'Как у меня сейчас с финансами?', en: 'How are my finances right now?' },
  'ai.q2': { ru: 'На что уходит больше всего?', en: 'Where does most of it go?' },
  'ai.q3': { ru: 'Сколько осталось на сегодня?', en: 'How much is left for today?' },
  'ai.q4': { ru: 'Почему изменились расходы?', en: 'Why did my spending change?' },
  'ai.q5': { ru: 'Когда накоплю на цель?', en: 'When will I reach my goal?' },
  'ai.err_quota': {
    ru: 'На сегодня вопросы закончились — отвечу завтра.',
    en: 'No more questions for today — I will answer again tomorrow.',
  },
  'ai.err_unavailable': {
    ru: 'Не получилось ответить. Попробуй ещё раз.',
    en: 'Could not answer. Please try again.',
  },
  'ai.err_unclear': {
    ru: 'Не понял вопрос. Спроси про траты, доходы или остаток.',
    en: 'I did not get that. Ask about spending, income or what is left.',
  },
  'ai.err_record': {
    ru: 'Похоже на трату. Записать её быстрее кнопкой «+» — или сообщением боту.',
    en: 'That looks like an expense. Adding it is faster with “+” — or by texting the bot.',
  },
  // Строка обязана оставаться правдой: меняешь объём отправляемого — правь и здесь.
  'ai.privacy': {
    ru: 'Отвечает Google Gemini по итогам: суммы по дням, месяцам и категориям, бюджет и цели, плюс твои последние вопросы. Список операций и заметки не отправляются.',
    en: 'Answers come from Google Gemini using totals: sums by day, month and category, budget and goals, plus your recent questions. The list of entries and notes are not sent.',
  },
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

  /* Профиль */
  'profile.kicker': { ru: 'Кошель', en: 'Koshel' },
  'profile.title': { ru: 'Профиль', en: 'Profile' },
  'profile.guest': { ru: 'Гость', en: 'Guest' },
  'profile.open_in_tg': {
    ru: 'Открой в Telegram, чтобы увидеть профиль',
    en: 'Open in Telegram to see your profile',
  },
  'profile.level': { ru: 'Уровень {level} из {max}', en: 'Level {level} of {max}' },
  'profile.max_level': { ru: 'Максимальный уровень — ты легенда', en: 'Max level — you are a legend' },
  'profile.xp_progress': { ru: '{into} / {need} XP · до след. {toNext}', en: '{into} / {need} XP · {toNext} to next' },
  'profile.leaderboard': { ru: 'Таблица лидеров', en: 'Leaderboard' },
  'profile.planning': { ru: 'Планирование', en: 'Planning' },
  'profile.quests': { ru: 'Задания', en: 'Quests' },
  'profile.balance': { ru: 'Баланс', en: 'Balance' },
  'profile.ops': { ru: 'Операций', en: 'Operations' },
  'profile.claimable': { ru: 'к получению: {n}', en: 'to claim: {n}' },
  'profile.invite_friends': { ru: 'Пригласить друзей', en: 'Invite friends' },
  'profile.invited': { ru: 'приглашено: {n}', en: 'invited: {n}' },
  'profile.invite_text': {
    ru: 'Делись ссылкой: друг засчитается, когда сделает первую запись, — и тебе XP и бонусы.',
    en: 'Share your link: a friend counts after their first entry — and you get XP and bonuses.',
  },
  'profile.share': { ru: 'Поделиться', en: 'Share' },
  'profile.copy': { ru: 'Копировать', en: 'Copy' },
  'profile.copied': { ru: 'Скопировано', en: 'Copied' },
  'profile.feedback': { ru: 'Оставить отзыв', en: 'Send feedback' },
  'profile.feedback_thanks': { ru: 'Спасибо! Отзыв отправлен.', en: 'Thanks! Feedback sent.' },
  'profile.feedback_placeholder': {
    ru: 'Что улучшить? Что нравится? Пиши без стеснения…',
    en: 'What to improve? What do you like? Write freely…',
  },
  'profile.feedback_error': { ru: 'Не удалось отправить. Попробуй ещё раз.', en: 'Could not send. Try again.' },
  'profile.feedback_sending': { ru: 'Отправляю…', en: 'Sending…' },
  'profile.feedback_send': { ru: 'Отправить отзыв', en: 'Send feedback' },
  'profile.feedback_chat': { ru: 'Написать в чат бота', en: 'Message the bot' },

  /* Квесты */
  'quest.received': { ru: 'Получено', en: 'Claimed' },
  'quest.claim': { ru: 'Забрать', en: 'Claim' },
  'quest.subscribe': { ru: 'Подписаться', en: 'Subscribe' },
  'quest.locked_title': { ru: 'Следующее задание', en: 'Next quest' },
  'quest.locked_desc': { ru: 'Откроется через {time}', en: 'Unlocks in {time}' },
  'quest.locked_many': { ru: 'Следующие задания · {n}', en: 'Next quests · {n}' },
  'quest.locked_many_desc': { ru: 'Откроются через {time}', en: 'Unlock in {time}' },
  /* Обратный отсчёт до открытия слота */
  'time.hm': { ru: '{h} ч {m} мин', en: '{h} h {m} min' },
  'time.m': { ru: '{m} мин', en: '{m} min' },
  'time.soon': { ru: 'меньше минуты', en: 'less than a minute' },
  'time.dh': { ru: '{d} д {h} ч', en: '{d} d {h} h' },
  'quest.empty': { ru: 'Все задания выполнены. Новые появятся с обновлениями — загляни позже!', en: 'All quests done. New ones arrive with updates — check back later!' },
  'quest.left': { ru: 'ещё {n} впереди', en: '{n} more ahead' },
  'profile.all_time': { ru: 'За всё время', en: 'All time' },
  'profile.first_entry': { ru: 'Первая запись', en: 'First entry' },
  'profile.top_short': { ru: 'Больше всего', en: 'Top spend' },
  'progress.rank': { ru: '{rank}-е из {total}', en: '#{rank} of {total}' },
  'progress.rank_only': { ru: '{rank}-е место', en: '#{rank}' },
  'progress.of': { ru: '{n} из {total}', en: '{n} of {total}' },
  'streak.in_row': { ru: '{n} {word} подряд', en: '{n} {word} in a row' },
  'streak.none': { ru: 'Забери день или запиши трату', en: 'Claim today or log an expense' },
  'streak.gift': { ru: 'Подарок за {n} дней подряд', en: 'A gift for a {n}-day streak' },
  'streak.gift_hint': { ru: '{n} из {of} до подарка', en: '{n} of {of} to a gift' },

  /* Планирование (бюджет/лимиты/цели) */
  'plan.title': { ru: 'Планирование', en: 'Planning' },
  'plan.tab_budget': { ru: 'Бюджет', en: 'Budget' },
  'plan.tab_limits': { ru: 'Лимиты', en: 'Limits' },
  'plan.tab_goals': { ru: 'Цели', en: 'Goals' },
  'plan.tab_invest': { ru: 'Активы', en: 'Assets' },
  'plan.budget_title': { ru: 'Общий месячный бюджет', en: 'Overall monthly budget' },
  'plan.budget_hint': {
    ru: 'Задай, сколько хочешь тратить в месяц. Прогресс считается по расходам текущего месяца.',
    en: 'Set how much you want to spend per month. Progress tracks this month’s expenses.',
  },
  'plan.budget_spent': { ru: 'Потрачено в этом месяце', en: 'Spent this month' },
  'plan.budget_left': { ru: 'Осталось', en: 'Left' },
  'plan.budget_over': { ru: 'Превышение', en: 'Over budget' },
  'plan.budget_placeholder': { ru: 'Сумма в месяц', en: 'Amount per month' },
  'plan.limits_hint': {
    ru: 'Лимиты по категориям. Жёлтый — ≥80%, красный — превышение.',
    en: 'Per-category limits. Yellow at ≥80%, red when exceeded.',
  },
  'plan.limits_empty': { ru: 'Категории расходов появятся здесь', en: 'Expense categories will appear here' },
  'plan.limits_covered': { ru: 'Под контролем: {n}', en: 'Under control: {n}' },
  'plan.limits_auto_title': { ru: 'Настроить за один тап', en: 'Set up in one tap' },
  'plan.limits_auto_hint': {
    ru: 'Не нужно ничего придумывать: поставим лимиты по твоим средним тратам за последние месяцы. Потом любой можно поправить вручную.',
    en: 'No need to guess: we’ll set limits from your average spending over recent months. You can adjust any of them later.',
  },
  'plan.limits_auto_apply': { ru: 'Настроить {n} категорий', en: 'Set up {n} categories' },
  'plan.limit_over': { ru: 'превышен на {sum}', en: 'over by {sum}' },
  'plan.limit_per_day': { ru: '{sum} в день', en: '{sum} a day' },
  'plan.limit_avg': { ru: 'В среднем {sum}/мес', en: 'Avg {sum}/mo' },
  'plan.limit_apply': { ru: 'Поставить', en: 'Set' },
  'plan.per_day': { ru: 'Можно в день', en: 'Daily allowance' },
  'plan.days_left': { ru: 'осталось дней: {n}', en: '{n} days left' },
  'plan.forecast': { ru: 'Прогноз месяца', en: 'Month forecast' },
  'plan.forecast_over': { ru: 'при этом темпе бюджет не сойдётся', en: 'at this pace you’ll overshoot' },
  'plan.forecast_ok': { ru: 'при текущем темпе', en: 'at the current pace' },
  'plan.allocated': { ru: 'Расписано по лимитам', en: 'Allocated to limits' },
  'plan.allocated_free': { ru: 'Свободно: {sum}', en: 'Unallocated: {sum}' },
  'plan.allocated_over': { ru: 'Лимиты превышают бюджет на {sum}', en: 'Limits exceed the budget by {sum}' },
  'plan.goals_hint': {
    ru: 'Копи на крупные покупки. Добавляй взносы вручную — приложение покажет прогресс.',
    en: 'Save up for big purchases. Add contributions manually and watch the progress.',
  },
  'plan.goals_empty': { ru: 'Пока нет целей. Создай первую!', en: 'No goals yet. Create your first!' },
  'plan.goal_new': { ru: 'Новая цель', en: 'New goal' },
  'plan.goal_name_ph': { ru: 'Напр. Отпуск, MacBook…', en: 'e.g. Vacation, MacBook…' },
  'plan.goal_target': { ru: 'Сколько накопить', en: 'Target amount' },
  'plan.goal_add': { ru: 'Создать цель', en: 'Create goal' },
  'plan.goal_contribute': { ru: 'Внести', en: 'Add' },
  'plan.goal_contribute_ph': { ru: 'Сумма взноса', en: 'Contribution' },
  'plan.goal_done': { ru: 'Цель достигнута', en: 'Goal reached' },
  'plan.goal_delete_confirm': { ru: 'Удалить цель?', en: 'Delete this goal?' },
  'plan.goal_of': { ru: 'из', en: 'of' },
  'plan.goal_sync': { ru: 'Синхронизировать с балансом', en: 'Sync with balance' },
  'plan.goal_sync_hint': {
    ru: 'Накоплено = общий баланс (доходы − расходы). Обновляется само при операциях, без ручных взносов.',
    en: 'Saved = overall balance (income − expenses). Updates automatically with your transactions, no manual contributions.',
  },
  'plan.goal_synced': { ru: 'Синхронизирована с балансом', en: 'Synced with balance' },

  /* Инвестиции и сбережения */
  'inv.hint': {
    ru: 'Здесь живут твои накопления: вклады, акции, крипта, подушка. На доходы и расходы они не влияют — это отдельная витрина капитала.',
    en: 'Your savings live here: deposits, stocks, crypto, cash cushion. They don’t affect income or expenses — it’s a separate view of your capital.',
  },
  'inv.total': { ru: 'Всего накоплено', en: 'Total saved' },
  'inv.yearly': { ru: 'Доход за год', en: 'Yearly income' },
  'inv.add': { ru: 'Добавить актив', en: 'Add asset' },
  'inv.name_ph': { ru: 'Напр. Вклад в банке', en: 'e.g. Bank deposit' },
  'inv.amount_ph': { ru: 'Сумма', en: 'Amount' },
  'inv.rate_ph': { ru: '% годовых', en: '% a year' },
  'inv.per_year': { ru: 'годовых', en: 'a year' },
  'inv.year_short': { ru: 'год', en: 'yr' },
  'inv.delete_confirm': { ru: 'Удалить актив?', en: 'Delete this asset?' },
  'inv.edit': { ru: 'Изменить тип и валюту', en: 'Change type and currency' },
  'inv.crypto_hint': {
    ru: 'Курсов в приложении нет — запиши примерную стоимость в валюте, которую выберешь ниже. Обновлять можно вручную в любой момент.',
    en: 'The app has no exchange rates — record an estimated value in the currency you pick below. You can update it manually any time.',
  },
  'inv.kind_deposit': { ru: 'Вклад', en: 'Deposit' },
  'inv.kind_stocks': { ru: 'Акции', en: 'Stocks' },
  'inv.kind_crypto': { ru: 'Крипта', en: 'Crypto' },
  'inv.kind_cash': { ru: 'Подушка', en: 'Cushion' },
  'inv.kind_other': { ru: 'Другое', en: 'Other' },
  'inv.calc': { ru: 'Калькулятор доходности', en: 'Yield calculator' },
  'inv.calc_hint': { ru: 'Сложный процент и APY', en: 'Compound interest and APY' },
  'inv.calc_open': { ru: 'Открыть', en: 'Open' },
  'inv.calc_hide': { ru: 'Скрыть', en: 'Hide' },
  'inv.calc_amount': { ru: 'Начальная сумма', en: 'Initial amount' },
  'inv.calc_monthly': { ru: 'Пополнение в месяц', en: 'Monthly top-up' },
  'inv.calc_rate': { ru: 'Ставка, годовых', en: 'Rate, a year' },
  'inv.calc_years': { ru: 'Срок, лет', en: 'Term, years' },
  'inv.calc_result': { ru: 'Итог через срок', en: 'Result at the end' },
  'inv.calc_invested': { ru: 'Вложено', en: 'Invested' },
  'inv.calc_profit': { ru: 'Доход', en: 'Profit' },
  'inv.calc_apy': {
    ru: 'С ежемесячной капитализацией это {apy}% годовых (APY)',
    en: 'With monthly compounding that is {apy}% a year (APY)',
  },

  /* Лидерборд */
  'lb.title': { ru: 'Таблица лидеров', en: 'Leaderboard' },
  'lb.participants': { ru: 'Участников: {n}', en: 'Players: {n}' },
  'lb.subtitle': { ru: 'Рейтинг участников', en: 'Players ranking' },
  'lb.by_xp': { ru: 'По XP', en: 'By XP' },
  'lb.by_refs': { ru: 'По рефералам', en: 'By referrals' },
  'lb.error': { ru: 'Не удалось загрузить рейтинг. Попробуй позже.', en: 'Could not load ranking. Try later.' },
  'lb.error_tg': { ru: 'Открой приложение в Telegram, чтобы попасть в рейтинг.', en: 'Open the app in Telegram to join the ranking.' },
  'lb.empty_xp': { ru: 'Пока пусто — стань первым в рейтинге!', en: 'Empty so far — be the first!' },
  'lb.empty_refs': { ru: 'Пока никто не приглашал друзей — стань первым!', en: 'Nobody invited friends yet — be the first!' },
  'lb.me': { ru: 'ты', en: 'you' },
  'lb.level_short': { ru: 'ур.', en: 'lvl' },
  'lb.friends': { ru: 'друзей', en: 'friends' },
  'lb.privacy': {
    ru: 'В рейтинге — только XP, уровень, монеты и число приглашённых. Суммы доходов и расходов остаются приватными и никуда не отправляются.',
    en: 'Only XP, level, coins and invite count are ranked. Your income and expense amounts stay private and are never sent.',
  },

  /* Доход/расход в единственном числе (вкладки, кнопки) */
  'common.income_one': { ru: 'Доход', en: 'Income' },
  'common.expense_one': { ru: 'Расход', en: 'Expense' },
  'common.apply': { ru: 'Применить', en: 'Apply' },

  /* Аналитика */

  /* Обзор — первый сегмент Аналитики */
  'cat.half_year': { ru: 'Полгода', en: 'Last six months' },
  'cat.in_period': { ru: 'Операции периода', en: 'Entries in this period' },
  'cat.empty': { ru: 'В этом периоде операций нет', en: 'No entries in this period' },
  'due.title': { ru: 'Пора записать', en: 'Time to record' },
  'recap.title': { ru: 'Итоги: {month}', en: 'Recap: {month}' },
  'recap.top': { ru: 'Больше всего', en: 'Biggest category' },
  'recap.biggest': { ru: 'Самая крупная', en: 'Largest expense' },
  'recap.free_days': { ru: 'Дней без трат', en: 'Days without spending' },
  'recap.count': { ru: 'Операций', en: 'Entries' },
  'due.record': { ru: 'Записать', en: 'Record' },

  /* Графики */

  /* Добавление операции */
  'add.frequent': { ru: 'Повторить', en: 'Repeat' },
  'add.note_ph': { ru: 'Заметка (необязательно)', en: 'Note (optional)' },
  'add.today': { ru: 'Сегодня', en: 'Today' },
  'add.yesterday': { ru: 'Вчера', en: 'Yesterday' },
  'add.pick_date': { ru: 'Выбрать дату', en: 'Pick date' },
  'add.tag_ph': { ru: '+ тег', en: '+ tag' },
  'add.tag_add': { ru: '+ добавить тег', en: '+ add tag' },
  'add.create': { ru: 'Создать', en: 'Create' },
  'add.save_expense': { ru: 'Записать расход', en: 'Save expense' },
  'add.repeat_on': { ru: 'Сделать регулярным платежом', en: 'Make it a monthly payment' },
  'add.repeat_off': { ru: 'Больше не регулярный', en: 'Not a monthly payment' },
  'add.repeat_done': { ru: 'Регулярный платёж', en: 'Monthly payment' },
  'add.repeat_day': { ru: 'Каждый месяц, {d}-го · напомню записать', en: 'Every month on day {d} · I’ll remind you' },
  'add.repeat_gone': { ru: 'Больше не регулярный', en: 'No longer monthly' },
  'add.save_income': { ru: 'Записать доход', en: 'Save income' },
  'add.show_keypad': { ru: 'Показать клавиатуру', en: 'Show keypad' },
  'add.pick_category': { ru: 'Выбери категорию — и можно сохранять', en: 'Pick a category to save' },
  'add.category': { ru: 'Категория', en: 'Category' },
  'balance.reconcile': { ru: 'Сверить', en: 'Reconcile' },
  'balance.total_rate': { ru: 'Все валюты, курс на {date}', en: 'All currencies, {date} rates' },
  'add.pick_short': { ru: 'Выбери категорию', en: 'Pick a category' },
  'add.note_card': { ru: 'Добавить заметку', en: 'Add a note' },
  'add.tag': { ru: 'Теги', en: 'Tags' },
  'add.calc': { ru: 'Калькулятор', en: 'Calculator' },
  'add.reorder': { ru: 'Перетащи плитку на новое место', en: 'Drag a tile to move it' },
  'add.reorder_hint': { ru: 'Зажми категорию, чтобы поменять порядок', en: 'Hold a category to reorder' },

  /* Уведомления внизу экрана */
  'toast.saved': { ru: 'Записано', en: 'Saved' },
  'toast.saved_edit': { ru: 'Изменено', en: 'Updated' },
  'toast.deleted': { ru: 'Операция удалена', en: 'Entry deleted' },
  'toast.undo': { ru: 'Отменить', en: 'Undo' },
  'quest.claim_all': { ru: 'Забрать всё · {n}', en: 'Claim all · {n}' },

  /* Новый уровень */
  'lvlup.kicker_n': { ru: 'Новый уровень · {level}', en: 'Level up · {level}' },
  'lvlup.title_ready': { ru: 'Титул «{name}» ждёт тебя на «Прогрессе»', en: 'The “{name}” title is waiting for you in Progress' },
  'lvlup.title_days': { ru: 'Титул «{name}» откроется при серии {n} дней', en: 'The “{name}” title unlocks with a {n}-day streak' },
  'lvlup.cta': { ru: 'Продолжить', en: 'Continue' },
  'toast.restore': { ru: 'Вернуть', en: 'Restore' },
  'toast.link_copied': { ru: 'Ссылка скопирована', en: 'Link copied' },
  'toast.copy_failed': { ru: 'Скопировать не получилось', en: 'Couldn’t copy the link' },
  'toast.copy_failed_sub': { ru: 'Отправь ссылку кнопкой «Поделиться»', en: 'Send it with the Share button' },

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
    ru: 'Удалить категорию «{name}»? Операции в ней останутся.',
    en: 'Delete category “{name}”? Its operations will remain.',
  },
  'cat.limit_line': { ru: 'лимит {limit} · {pct}%', en: 'limit {limit} · {pct}%' },

  /* Календарь */

  /* Подпись баланса по периоду */
  'balance.day': { ru: 'Баланс за день', en: 'Daily balance' },
  'balance.week': { ru: 'Баланс за неделю', en: 'Weekly balance' },
  'balance.month': { ru: 'Баланс за месяц', en: 'Monthly balance' },
  'balance.year': { ru: 'Баланс за год', en: 'Yearly balance' },
  'balance.all': { ru: 'Баланс за всё время', en: 'All-time balance' },
  'balance.custom': { ru: 'Баланс за период', en: 'Period balance' },

  /* Бюджет-плашка */
  'budget.exceeded': { ru: 'Лимит превышен', en: 'Limit exceeded' },
  'budget.near': { ru: 'Лимит на пределе', en: 'Near the limit' },
  'budget.and_more': { ru: 'и ещё {n}', en: 'and {n} more' },

  /* Переключатель периода */
  'period.day': { ru: 'День', en: 'Day' },
  'period.week': { ru: 'Неделя', en: 'Week' },
  'period.month': { ru: 'Месяц', en: 'Month' },
  'period.year': { ru: 'Год', en: 'Year' },
  'period.custom': { ru: 'Период', en: 'Period' },
  'period.more': { ru: 'Ещё периоды', en: 'More periods' },
  'period.prev': { ru: 'Назад', en: 'Back' },
  'period.next': { ru: 'Вперёд', en: 'Forward' },
  'period.pick': { ru: 'Выбор периода', en: 'Select period' },
  'period.pick_end': { ru: 'С {date} — выбери конец', en: 'From {date} — pick the end' },
  'period.pick_start': { ru: 'Выбери начало периода', en: 'Pick the start of the period' },
  'period.reset': { ru: 'Сбросить выбор', en: 'Reset selection' },

  /* Счета */

  /* Пустое состояние списка */
  'empty.title': { ru: 'Пусто, но это поправимо', en: 'Empty — but fixable' },
  'empty.text': {
    ru: 'Добавь первую операцию кнопкой + внизу или просто напиши боту своими словами: «Ушло 300 на кофе» — и здесь появится разбивка по категориям.',
    en: 'Add your first entry with the + button below, or just text the bot in plain words: “Spent 3 on coffee” — a category breakdown will appear here.',
  },
  'empty.enable_demo': { ru: 'Включить демо-режим', en: 'Enable demo mode' },

  /* Уровень */

  /* Прочее */
  'share.text': {
    ru: 'Веду финансы в «Кошель» — попробуй, удобно',
    en: 'I track my finances with Koshel — give it a try',
  },

  /* Названия уровней (levels.ts) */
  'level.t1': { ru: 'Новичок', en: 'Novice' },
  'level.t2': { ru: 'Счетовод', en: 'Bookkeeper' },
  'level.t3': { ru: 'Бережливый', en: 'Saver' },
  'level.t4': { ru: 'Финансист', en: 'Financier' },
  'level.t5': { ru: 'Капиталист', en: 'Capitalist' },
  'level.t6': { ru: 'Магнат', en: 'Magnate' },
  'level.t7': { ru: 'Легенда', en: 'Legend' },
  'level.t8': { ru: 'Магистр финансов', en: 'Master of Finance' },
  'level.t9': { ru: 'Олигарх', en: 'Oligarch' },
  'level.t10': { ru: 'Император', en: 'Emperor' },

  /* Рарность наград (rewards.ts) */
  'rarity.common': { ru: 'Обычная', en: 'Common' },
  'rarity.rare': { ru: 'Редкая', en: 'Rare' },
  'rarity.epic': { ru: 'Эпическая', en: 'Epic' },
  'rarity.legendary': { ru: 'Легендарная', en: 'Legendary' },

  /* Награды: акценты */
  'reward.accent_mint.name': { ru: 'Мятный', en: 'Mint' },
  'reward.accent_mint.hint': { ru: 'Классический зелёный акцент', en: 'Classic green accent' },
  'reward.accent_ocean.name': { ru: 'Океан', en: 'Ocean' },
  'reward.accent_ocean.hint': { ru: 'Спокойный синий', en: 'Calm blue' },
  'reward.accent_grape.name': { ru: 'Виноград', en: 'Grape' },
  'reward.accent_grape.hint': { ru: 'Глубокий фиолетовый', en: 'Deep purple' },
  'reward.accent_sunset.name': { ru: 'Закат', en: 'Sunset' },
  'reward.accent_sunset.hint': { ru: 'Тёплый оранжевый', en: 'Warm orange' },
  'reward.accent_rose.name': { ru: 'Роза', en: 'Rose' },
  'reward.accent_rose.hint': { ru: 'Яркий розовый', en: 'Vivid pink' },
  'reward.accent_lagoon.name': { ru: 'Лагуна', en: 'Lagoon' },
  'reward.accent_lagoon.hint': { ru: 'Бирюзовая свежесть', en: 'Turquoise freshness' },
  'reward.accent_gold.name': { ru: 'Золотой', en: 'Golden' },
  'reward.accent_gold.hint': { ru: 'Роскошный янтарь', en: 'Luxurious amber' },
  'reward.accent_graphite.name': { ru: 'Графит', en: 'Graphite' },
  'reward.accent_graphite.hint': { ru: 'Строгий монохром', en: 'Sleek monochrome' },

  /* Награды: титулы */
  'reward.title_newbie.name': { ru: 'Новенький', en: 'Newbie' },
  'reward.title_newbie.hint': { ru: 'Все с чего-то начинают', en: 'Everyone starts somewhere' },
  'reward.title_saver.name': { ru: 'Хранитель монет', en: 'Coin Keeper' },
  'reward.title_saver.hint': { ru: 'Бережёшь каждую копейку', en: 'You save every penny' },
  'reward.title_budget.name': { ru: 'Магистр бюджета', en: 'Budget Master' },
  'reward.title_budget.hint': { ru: 'Бюджет под контролем', en: 'Budget under control' },
  'reward.title_guru.name': { ru: 'Гуру финансов', en: 'Finance Guru' },
  'reward.title_guru.hint': { ru: 'Деньги слушаются тебя', en: 'Money obeys you' },
  'reward.title_lord.name': { ru: 'Властелин кошелька', en: 'Wallet Lord' },
  'reward.title_lord.hint': { ru: 'Вершина мастерства', en: 'Peak of mastery' },
  'reward.title_investor.name': { ru: 'Инвестор', en: 'Investor' },
  'reward.title_investor.hint': { ru: 'Деньги работают на тебя', en: 'Money works for you' },
  'reward.title_shark.name': { ru: 'Акула бизнеса', en: 'Business Shark' },
  'reward.title_shark.hint': { ru: 'В финансах — как рыба в воде', en: 'In finance like a fish in water' },
  'reward.title_crypto.name': { ru: 'Криптомагнат', en: 'Crypto Tycoon' },
  'reward.title_crypto.hint': { ru: 'Портфель в цифре', en: 'A fully digital portfolio' },
  'reward.title_minimal.name': { ru: 'Минималист', en: 'Minimalist' },
  'reward.title_minimal.hint': { ru: 'Меньше вещей — больше свободы', en: 'Fewer things, more freedom' },
  'reward.title_treasurer.name': { ru: 'Казначей', en: 'Treasurer' },
  'reward.title_treasurer.hint': { ru: 'Каждая монета на учёте', en: 'Every coin accounted for' },
  'reward.title_stoic.name': { ru: 'Стоик', en: 'Stoic' },
  'reward.title_stoic.hint': { ru: 'Распродажи тебя не берут', en: 'Sales don’t move you' },

  /* Награды: рамки */
  'reward.frame_none.name': { ru: 'Без рамки', en: 'No frame' },
  'reward.frame_none.hint': { ru: 'Простой вид', en: 'Plain look' },
  'reward.frame_bronze.name': { ru: 'Бронза', en: 'Bronze' },
  'reward.frame_bronze.hint': { ru: 'Тёплый бронзовый ободок', en: 'Warm bronze ring' },
  'reward.frame_silver.name': { ru: 'Серебро', en: 'Silver' },
  'reward.frame_silver.hint': { ru: 'Холодный серебряный блеск', en: 'Cool silver shine' },
  'reward.frame_gold.name': { ru: 'Золото', en: 'Gold' },
  'reward.frame_gold.hint': { ru: 'Статусное золото', en: 'Prestigious gold' },
  'reward.frame_rainbow.name': { ru: 'Радуга', en: 'Rainbow' },
  'reward.frame_rainbow.hint': { ru: 'Переливается всеми цветами', en: 'Shimmers all colors' },
  'reward.frame_emerald.name': { ru: 'Изумруд', en: 'Emerald' },
  'reward.frame_emerald.hint': { ru: 'Драгоценная зелень', en: 'Precious green' },
  'reward.frame_neon.name': { ru: 'Неон', en: 'Neon' },
  'reward.frame_neon.hint': { ru: 'Киберпанк-свечение', en: 'Cyberpunk glow' },
  'reward.frame_ice.name': { ru: 'Лёд', en: 'Ice' },
  'reward.frame_ice.hint': { ru: 'Прозрачный холодный блеск', en: 'Clear cold shine' },
  'reward.frame_week.name': { ru: 'Неделя', en: 'Week' },
  'reward.frame_week.hint': { ru: 'Семь делений — дни твоей серии', en: 'Seven segments — your streak days' },
  'reward.frame_pulse.name': { ru: 'Пульс', en: 'Pulse' },
  'reward.frame_pulse.hint': { ru: 'Дышит цветом твоего акцента', en: 'Breathes in your accent colour' },
  'reward.frame_vortex.name': { ru: 'Вихрь', en: 'Vortex' },
  'reward.frame_vortex.hint': { ru: 'Кольцо, которое не стоит на месте', en: 'A ring that never stands still' },

  /* Обложки карты (2.1) */
  'reward.card_classic.name': { ru: 'Классика', en: 'Classic' },
  'reward.card_classic.hint': { ru: 'Глубина цвета акцента', en: 'Deep tone of your accent' },
  'reward.card_midnight.name': { ru: 'Полночь', en: 'Midnight' },
  'reward.card_midnight.hint': { ru: 'Чернильная синь и холодный свет', en: 'Ink blue and cold light' },
  'reward.card_titan.name': { ru: 'Титан', en: 'Titanium' },
  'reward.card_titan.hint': { ru: 'Холодный металл с бликом', en: 'Cool metal with a glint' },
  'reward.card_dawn.name': { ru: 'Рассвет', en: 'Dawn' },
  'reward.card_dawn.hint': { ru: 'Сливовый вечер и янтарный свет', en: 'Plum dusk and amber light' },
  'reward.card_onyx.name': { ru: 'Оникс', en: 'Onyx' },
  'reward.card_onyx.hint': { ru: 'Чёрный камень с мягкими прожилками', en: 'Black stone with soft veins' },
  'reward.card_blackgold.name': { ru: 'Чёрное золото', en: 'Black Gold' },
  'reward.card_blackgold.hint': { ru: 'Золотая кромка на чёрном', en: 'A gold edge on black' },
  'reward.card_aurora.name': { ru: 'Северное сияние', en: 'Aurora' },
  'reward.card_aurora.hint': { ru: 'Всполохи света в углу карты', en: 'Northern lights in the corner' },
  'reward.card_holo.name': { ru: 'Голограмма', en: 'Hologram' },
  'reward.card_holo.hint': { ru: 'Переливается под пальцем', en: 'Shimmers under your finger' },

  /* Эффекты записи (2.1) */
  'reward.effect_none.name': { ru: 'Без эффекта', en: 'No effect' },
  'reward.effect_none.hint': { ru: 'Запись без украшений', en: 'Plain saving' },
  'reward.effect_sparks.name': { ru: 'Искры', en: 'Sparks' },
  'reward.effect_sparks.hint': { ru: 'Вспышка цвета акцента', en: 'A burst in your accent colour' },
  'reward.effect_confetti.name': { ru: 'Конфетти', en: 'Confetti' },
  'reward.effect_confetti.hint': { ru: 'Маленький праздник для привычки', en: 'A little party for the habit' },
  'reward.effect_stars.name': { ru: 'Звездопад', en: 'Starfall' },
  'reward.effect_stars.hint': { ru: 'Звёзды летят из кнопки «Записать»', en: 'Stars fly out of the Save button' },

  /* Награды: титулы за уровень */
  'reward.title_lvl1.name': { ru: 'Первопроходец', en: 'Pioneer' },
  'reward.title_lvl1.hint': { ru: 'Начало пути', en: 'The journey begins' },
  'reward.title_lvl2.name': { ru: 'Копилка', en: 'Piggy Bank' },
  'reward.title_lvl2.hint': { ru: 'Монетка к монетке', en: 'Coin by coin' },
  'reward.title_lvl3.name': { ru: 'Знаток монет', en: 'Coin Connoisseur' },
  'reward.title_lvl3.hint': { ru: 'Видит цену всему', en: 'Knows the price of everything' },
  'reward.title_lvl4.name': { ru: 'Мастер учёта', en: 'Ledger Master' },
  'reward.title_lvl4.hint': { ru: 'Ни одной потерянной траты', en: 'Not a single expense lost' },
  'reward.title_lvl5.name': { ru: 'Стратег', en: 'Strategist' },
  'reward.title_lvl5.hint': { ru: 'Планирует на ходы вперёд', en: 'Plans moves ahead' },
  'reward.title_lvl6.name': { ru: 'Кит', en: 'Whale' },
  'reward.title_lvl6.hint': { ru: 'Крупная рыба в финансах', en: 'Big fish in finance' },
  'reward.title_lvl7.name': { ru: 'Живая легенда', en: 'Living Legend' },
  'reward.title_lvl7.hint': { ru: 'О тебе уже рассказывают', en: 'People already tell stories about you' },
  'reward.title_lvl8.name': { ru: 'Финансовый маг', en: 'Money Wizard' },
  'reward.title_lvl8.hint': { ru: 'Деньги появляются из воздуха', en: 'Money out of thin air' },
  'reward.title_lvl9.name': { ru: 'Мидас', en: 'Midas' },
  'reward.title_lvl9.hint': { ru: 'Всё, к чему прикасаешься, — золото', en: 'Everything you touch turns to gold' },
  'reward.title_lvl10.name': { ru: 'Император Кошеля', en: 'Koshel Emperor' },
  'reward.title_lvl10.hint': { ru: 'Вершина. Выше только звёзды', en: 'The summit. Only stars above' },

  /* Награды: персональные подарки */
  'reward.title_ambassador.name': { ru: 'Амбассадор', en: 'Ambassador' },
  'reward.title_ambassador.hint': { ru: 'Особый знак от команды Кошеля', en: 'A special token from the Koshel team' },
  'reward.title_fan.name': { ru: 'Преданный фанат', en: 'True fan' },
  'reward.title_fan.hint': { ru: 'За подписку на канал обновлений', en: 'For following the updates channel' },

  /* Задания (quests.ts) */
  'quest.first_tx.title': { ru: 'Первая операция', en: 'First operation' },
  'quest.first_tx.desc': { ru: 'Добавь первый доход или расход', en: 'Add your first income or expense' },
  'quest.see_analytics.title': { ru: 'Загляни в Аналитику', en: 'Check Analytics' },
  'quest.see_analytics.desc': { ru: 'Открой вкладку «Аналитика» внизу', en: 'Open the Analytics tab below' },
  'quest.see_charts.title': { ru: 'Посмотри динамику', en: 'View the trend' },
  'quest.see_charts.desc': { ru: 'В Аналитике проведи пальцем по «Динамике»', en: 'Swipe across the Trend chart in Analytics' },
  'quest.try_period.title': { ru: 'Переключи период', en: 'Switch period' },
  'quest.try_period.desc': { ru: 'Смени период — день / неделя / месяц', en: 'Change the period — day / week / month' },
  'quest.make_category.title': { ru: 'Своя категория', en: 'Own category' },
  'quest.make_category.desc': { ru: 'Создай категорию под свои траты', en: 'Create a category for your spending' },
  'quest.personalize.title': { ru: 'Настрой под себя', en: 'Make it yours' },
  'quest.personalize.desc': { ru: 'Поменяй тему в Настройках или надень вещь из Магазина', en: 'Change the theme in Settings or equip an item from the Shop' },
  'quest.open_planning.title': { ru: 'Открой Планирование', en: 'Open Planning' },
  'quest.open_planning.desc': { ru: 'Загляни в «Планирование» в профиле', en: 'Check Planning in your profile' },
  'quest.use_search.title': { ru: 'Найди операцию', en: 'Find a transaction' },
  'quest.use_search.desc': { ru: 'Нажми лупу в шапке и поищи по истории', en: 'Tap the magnifier in the header and search your history' },
  'quest.use_repeat.title': { ru: 'Повтори трату', en: 'Repeat a spend' },
  'quest.use_repeat.desc': { ru: 'В форме операции нажми подсказку «Повторить»', en: 'Tap a Repeat suggestion in the transaction form' },
  'quest.set_budget.title': { ru: 'Задай бюджет', en: 'Set a budget' },
  'quest.set_budget.desc': { ru: 'Задай месячный бюджет\u00A0— на Главной появится сумма на день', en: 'Set a monthly budget\u00A0— Home shows what you can spend a day' },
  'quest.set_goal.title': { ru: 'Поставь цель', en: 'Set a goal' },
  'quest.set_goal.desc': { ru: 'Создай накопительную цель', en: 'Create a savings goal' },
  'quest.see_leaderboard.title': { ru: 'Сравни с другими', en: 'Compare with others' },
  'quest.see_leaderboard.desc': { ru: 'Открой «Таблицу лидеров» на «Прогрессе»', en: 'Open the Leaderboard on Progress' },
  'quest.tx_10.title': { ru: 'Входим в ритм', en: 'Getting in rhythm' },
  'quest.tx_10.desc': { ru: 'Доведи число операций до 10', en: 'Reach 10 operations' },
  'quest.streak_3.title': { ru: 'Три дня подряд', en: 'Three days in a row' },
  'quest.streak_3.desc': { ru: 'Записывай траты три дня подряд', en: 'Log expenses three days in a row' },
  'quest.diversify_5.title': { ru: 'Пять категорий', en: 'Five categories' },
  'quest.diversify_5.desc': { ru: 'Используй 5 разных категорий', en: 'Use 5 different categories' },
  'quest.log_7.title': { ru: 'Неделя учёта', en: 'A week of tracking' },
  'quest.log_7.desc': { ru: 'Записывай операции 7 дней подряд', en: 'Log for 7 days in a row' },
  'quest.goal_reached.title': { ru: 'Цель достигнута', en: 'Goal reached' },
  'quest.goal_reached.desc': { ru: 'Накопи первую цель полностью', en: 'Fully fund your first goal' },
  'quest.under_budget.title': { ru: 'В рамках бюджета', en: 'Within budget' },
  'quest.under_budget.desc': { ru: 'Удержи месяц в пределах бюджета', en: 'Keep the month within budget' },
  'quest.subscribe_channel.title': { ru: 'Подпишись на канал', en: 'Subscribe to the channel' },
  'quest.subscribe_channel.desc': { ru: 'Подпишись на @Svyat_research и забери награду', en: 'Follow @Svyat_research and claim the reward' },
  'quest.fan_channel.title': { ru: 'Подпишись на канал обновлений', en: 'Follow the updates channel' },
  'quest.fan_channel.desc': { ru: 'Новое в Кошеле — первым, в @koshel_update', en: 'Be first to see what’s new — in @koshel_update' },
  'quest.limited': { ru: 'Особое задание', en: 'Special quest' },
  'quest.limited_left': { ru: 'Осталось {time}', en: '{time} left' },
  'quest.limited_reward': { ru: '+{xp} XP и титул', en: '+{xp} XP and the title' },
  'quest.fan_toast': { ru: 'Титул «Преданный фанат» — твой', en: 'The “True fan” title is yours' },
  'quest.fan_wear': { ru: 'Надеть', en: 'Wear' },
  'quest.invite_1.title': { ru: 'Пригласи друга', en: 'Invite a friend' },
  'quest.invite_1.desc': { ru: 'Позови одного по своей ссылке', en: 'Bring one person via your link' },
  'quest.invite_3.title': { ru: 'Пригласи 3 друзей', en: 'Invite 3 friends' },
  'quest.invite_3.desc': { ru: 'Позови троих по своей ссылке', en: 'Bring three people via your link' },
  'quest.invite_5.title': { ru: 'Пригласи 5 друзей', en: 'Invite 5 friends' },
  'quest.invite_5.desc': { ru: 'Позови пятерых по своей ссылке', en: 'Bring five people via your link' },

  /* Шторка «Достижения» (RoadpassSheet) */
  'roadpass.owned_count': { ru: 'Куплено {n} из {total} наград', en: 'Owned {n} of {total} rewards' },
  'roadpass.streak_record': { ru: 'рекорд {best}', en: 'best {best}' },
  'roadpass.equipped': { ru: 'Надето', en: 'Equipped' },
  'roadpass.equip': { ru: 'Надеть', en: 'Equip' },

  /* Онбординг / Что нового (Intro) */

  /* Подпись шапки Главной */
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

  /* История обновлений (раздел в Профиле) */
  'changelog.title': { ru: 'Обновления', en: 'What’s new' },
  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'cur.title': { ru: 'Валюта', en: 'Currency' },
  'cur.title_main': { ru: 'Основная валюта', en: 'Main currency' },
  'cur.title_quick': { ru: 'Валюта для быстрого выбора', en: 'Quick-pick currency' },
  'cur.title_tx': { ru: 'Валюта операции', en: 'Entry currency' },
  'balance.tap': { ru: 'Записать операцию', en: 'Add an entry' },
  'cur.search': { ru: 'Страна, валюта или код', en: 'Country, currency or code' },
  'cur.popular': { ru: 'Часто выбирают', en: 'Popular' },
  'cur.all': { ru: 'Все валюты', en: 'All currencies' },
  'cur.region': { ru: 'По твоему региону', en: 'Based on your region' },
  'cur.selected': { ru: 'Выбрана', en: 'Selected' },
  'cur.clear': { ru: 'Очистить', en: 'Clear' },
  'cur.empty': { ru: 'Не нашли «{q}»', en: 'Nothing for “{q}”' },
  'cur.empty_hint': {
    ru: 'Попробуй код валюты — например, GEL — или название страны',
    en: 'Try a currency code like GEL or a country name',
  },
  'cur.main_hint': {
    ru: 'В ней баланс, бюджет и аналитика',
    en: 'Used for balance, budget and analytics',
  },
  'cur.other': { ru: 'Другая валюта', en: 'Other currency' },
  'cur.relabel_title': { ru: '{n} {ops} — в {from}', en: '{n} {ops} in {from}' },
  'cur.relabel_text': {
    ru: 'Если на самом деле они в {to}, перенесём. Суммы останутся теми же — поменяется только валюта, у целей и активов тоже.',
    en: 'If they’re actually in {to}, we’ll move them. Amounts stay the same — only the currency changes, for goals and assets too.',
  },
  'cur.relabel_do': { ru: 'Перенести в {to}', en: 'Move to {to}' },
  'cur.relabel_keep': { ru: 'Оставить в {from}', en: 'Keep in {from}' },
  'cur.relabel_done': { ru: 'Перенесли в {to}: {n} {ops}', en: 'Moved to {to}: {n} {ops}' },
  'cur.relabel_title_other': { ru: 'Цели и активы — в {from}', en: 'Goals and assets in {from}' },
  'cur.relabel_done_other': { ru: 'Перенесли в {to}', en: 'Moved to {to}' },
  'cur.switched': { ru: 'Основная валюта — {name}', en: 'Main currency: {name}' },
  'cur.nudge_title': { ru: 'Твоя валюта — {name}?', en: 'Is your currency the {name}?' },
  'cur.nudge_text': {
    ru: 'Сейчас всё считается в {symbol} ({current}). Переключить — дело одного нажатия.',
    en: 'Right now everything is counted in {symbol} ({current}). Switching takes one tap.',
  },
  'cur.nudge_yes': { ru: 'Да, переключить', en: 'Yes, switch' },
  'cur.nudge_no': { ru: 'Оставить {symbol}', en: 'Keep {symbol}' },

  'changelog.current': { ru: 'Текущая версия {v}', en: 'Current version {v}' },
  'changelog.new': { ru: 'Новое', en: 'New' },

  'home.cap_goal': { ru: 'Цель', en: 'Goal' },
  'home.greet_morning': { ru: 'Доброе утро', en: 'Good morning' },
  'home.greet_day': { ru: 'Добрый день', en: 'Good afternoon' },
  'home.greet_evening': { ru: 'Добрый вечер', en: 'Good evening' },
  'home.greet_night': { ru: 'Доброй ночи', en: 'Good night' },
  /* Остаток на сегодня (дневной лимит из месячного бюджета) */
  'home.today_kicker': { ru: 'На сегодня', en: 'For today' },
  'home.today_left_label': { ru: 'Можно потратить сегодня', en: 'Left to spend today' },
  'home.today_over_label': { ru: 'Перерасход сегодня', en: 'Over today' },
  'home.month_line': { ru: 'Месяц: {spent} из {budget}', en: 'Month: {spent} of {budget}' },
  'profile.friend_pending': { ru: 'ждём первую запись', en: 'waiting for a first entry' },
  'home.budget_set': { ru: 'Задать бюджет месяца', en: 'Set a monthly budget' },
  'home.budget_typical': { ru: 'Обычно за месяц уходит около {sum}', en: 'You usually spend about {sum} a month' },
  'plan.budget_typical': { ru: 'Поставить {sum} — как обычный месяц', en: 'Set {sum} — a typical month' },
  'home.today_spent': { ru: 'Потрачено {spent} из {perDay}', en: 'Spent {spent} of {perDay}' },
  'home.today_exhausted': { ru: 'Бюджет месяца исчерпан', en: 'Monthly budget used up' },
  'home.today_month_over': { ru: 'Сверх бюджета на {over}\u00A0— до конца месяца только необходимое', en: 'Over budget by {over}\u00A0— stick to essentials till month-end' },
  'home.today_spent_only': { ru: 'Сегодня потрачено {spent}', en: 'Spent today: {spent}' },
  'home.today_days': { ru: 'ещё {days} дн.', en: '{days} d left' },

  /* Плашка демо-режима */
  'demo.banner': { ru: 'Демо-режим: показаны примерные данные', en: 'Demo mode: sample data shown' },
  // Своя запись выключила демо: тост (бот, «Пора записать») или подстрока тоста записи.
  'demo.off': { ru: 'Демо выключено', en: 'Demo mode is off' },
  'demo.off_sub': { ru: 'Здесь теперь твои записи', en: 'Your own entries are here now' },
  'common.exit': { ru: 'Выйти', en: 'Exit' },
}

/** Подстановка переменных вида {name}. */
function interpolate(str: string, vars?: Record<string, string | number>): string {
  if (!vars) return str
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`))
}

/**
 * Название и описание вещи, которой нет в словаре: новогодняя коллекция (2.12)
 * держит их в самом каталоге (lib/rewards.ts, ru и en) — словарь целиком в
 * стартовом чанке, и кириллица девяти вещей прибавляла к нему почти килобайт.
 */
function rewardText(lang: Lang, key: string): string | undefined {
  const m = /^reward\.(.+)\.(name|hint)$/.exec(key)
  const r = m ? getReward(m[1]) : undefined
  if (!m || !r) return undefined
  const en = lang === 'en' ? r.en : undefined
  return m[2] === 'name' ? (en?.name ?? r.name) : (en?.hint ?? r.hint)
}

/** Перевести ключ на указанный язык (вне React). */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const entry = DICT[key]
  if (!entry) return rewardText(lang, key) ?? key
  // Язык не из словаря (испорченные данные, блоб из версии с новым языком) —
  // по-русски. Раньше entry['de'] давал undefined: пустые подписи по всему
  // приложению, а строки с подстановкой падали на undefined.replace.
  return interpolate(entry[lang] ?? entry.ru, vars)
}

export type TFunc = (key: string, vars?: Record<string, string | number>) => string

/** Хук перевода: подписывается на язык из стора. */
export function useT(): TFunc {
  const lang = useStore((s) => s.lang)
  return (key, vars) => translate(lang, key, vars)
}

export type CatNameFunc = (id: string, fallback: string) => string

/**
 * Хук названия категории: встроенные переводятся, пользовательские остаются
 * такими, какими их назвали. `fallback` — поле `name` из категории.
 */
export function useCatName(): CatNameFunc {
  const lang = useStore((s) => s.lang)
  return (id, fallback) => categoryName(lang, id, fallback)
}

/** Слово «день» с правильным склонением (RU) / числом (EN). */
export function daysWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'day' : 'days'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'день'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'дня'
  return 'дней'
}

/** Слово «категория» с правильным склонением (RU) / числом (EN). */
export function categoriesWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'category' : 'categories'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'категория'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'категории'
  return 'категорий'
}

/** Слово «монета» с правильным склонением (RU) / числом (EN). */
export function coinsWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'coin' : 'coins'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'монета'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'монеты'
  return 'монет'
}

/** Слово «операция» с правильным склонением (RU) / числом (EN). */
export function opsWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'entry' : 'entries'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'операция'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'операции'
  return 'операций'
}

/** Короткие названия дней недели (Пн…Вс / Mon…Sun). */
export function weekdaysShort(lang: Lang): string[] {
  return lang === 'ru'
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
}

/** Дни недели полностью, с понедельника. Для заголовков: «Суббота — самый…». */
export function weekdaysFull(lang: Lang): string[] {
  return lang === 'ru'
    ? ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
    : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
}

/**
 * Дни недели с предлогом — для оборота «в понедельник».
 *
 * Предлог входит в строку, потому что он меняется вместе со словом: «во
 * вторник», но «в среду». А падеж в русском тут винительный, именительный не
 * годится («в среда»). В английском предлог всегда «on», но список держим
 * парным, чтобы не ветвить вызовы.
 */
export function weekdaysAccusative(lang: Lang): string[] {
  return lang === 'ru'
    ? ['в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье']
    : ['on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday', 'on Saturday', 'on Sunday']
}

/**
 * Синхронизирует локаль форматтера дат/денег (dayjs + суффикс «к»/«k») с
 * выбранным языком. Монтируется один раз в App рядом с useTheme/useAccent.
 */
export function useFormatLocale() {
  const lang = useStore((s) => s.lang)
  useEffect(() => {
    setFormatLocale(lang)
  }, [lang])
}
