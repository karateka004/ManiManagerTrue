/**
 * Словарь ленивых экранов — Профиль, «Что нового», таблица лидеров, ассистент.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/profile'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Навигация / вкладки */
  'nav.settings': { ru: 'Настройки', en: 'Settings' },

  /* Настройки */
  'profile.settings_sub': { ru: 'Валюта, язык, тема, напоминания', en: 'Currency, language, theme, reminders' },

  /* Ассистент: вопросы про свои деньги прямо в приложении */
  'ai.title': { ru: 'Ассистент', en: 'Assistant' },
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

  /* Профиль */
  'profile.kicker': { ru: 'Кошель', en: 'Koshel' },
  'profile.title': { ru: 'Профиль', en: 'Profile' },
  'profile.open_in_tg': {
    ru: 'Открой в Telegram, чтобы увидеть профиль',
    en: 'Open in Telegram to see your profile',
  },
  'profile.planning': { ru: 'Планирование', en: 'Planning' },
  'profile.balance': { ru: 'Баланс', en: 'Balance' },
  'profile.ops': { ru: 'Операций', en: 'Operations' },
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

  /* Обратный отсчёт до открытия слота */
  'profile.all_time': { ru: 'За всё время', en: 'All time' },
  'profile.first_entry': { ru: 'Первая запись', en: 'First entry' },
  'profile.top_short': { ru: 'Больше всего', en: 'Top spend' },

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
  'lb.friends': { ru: 'друзей', en: 'friends' },
  'lb.privacy': {
    ru: 'В рейтинге — только XP, уровень, монеты и число приглашённых. Суммы доходов и расходов остаются приватными и никуда не отправляются.',
    en: 'Only XP, level, coins and invite count are ranked. Your income and expense amounts stay private and are never sent.',
  },

  /* История обновлений (раздел в Профиле) */
  'changelog.title': { ru: 'Обновления', en: 'What’s new' },

  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'changelog.current': { ru: 'Текущая версия {v}', en: 'Current version {v}' },
  'changelog.new': { ru: 'Новое', en: 'New' },
})
