/**
 * Словарь ленивых экранов — Вкладка «Прогресс»: задания, серия, Магазин, титулы уровня, приглашения.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/progress'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Навигация / вкладки */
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

  /* Профиль */
  'profile.max_level': { ru: 'Максимальный уровень — ты легенда', en: 'Max level — you are a legend' },
  'profile.xp_progress': { ru: '{into} / {need} XP · до след. {toNext}', en: '{into} / {need} XP · {toNext} to next' },
  'profile.leaderboard': { ru: 'Таблица лидеров', en: 'Leaderboard' },
  'profile.quests': { ru: 'Задания', en: 'Quests' },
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
  'progress.rank': { ru: '{rank}-е из {total}', en: '#{rank} of {total}' },
  'progress.rank_only': { ru: '{rank}-е место', en: '#{rank}' },
  'progress.of': { ru: '{n} из {total}', en: '{n} of {total}' },
  'streak.in_row': { ru: '{n} {word} подряд', en: '{n} {word} in a row' },
  'streak.none': { ru: 'Забери день или запиши трату', en: 'Claim today or log an expense' },
  'streak.gift': { ru: 'Подарок за {n} дней подряд', en: 'A gift for a {n}-day streak' },
  'streak.gift_hint': { ru: '{n} из {of} до подарка', en: '{n} of {of} to a gift' },

  /* Уведомления внизу экрана */
  'quest.claim_all': { ru: 'Забрать всё · {n}', en: 'Claim all · {n}' },

  /* Новый уровень */
  'toast.link_copied': { ru: 'Ссылка скопирована', en: 'Link copied' },
  'toast.copy_failed': { ru: 'Скопировать не получилось', en: 'Couldn’t copy the link' },
  'toast.copy_failed_sub': { ru: 'Отправь ссылку кнопкой «Поделиться»', en: 'Send it with the Share button' },

  /* Прочее */
  'share.text': {
    ru: 'Веду финансы в «Кошель» — попробуй, удобно',
    en: 'I track my finances with Koshel — give it a try',
  },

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

  /* Остаток на сегодня (дневной лимит из месячного бюджета) */
  'profile.friend_pending': { ru: 'ждём первую запись', en: 'waiting for a first entry' },
})
