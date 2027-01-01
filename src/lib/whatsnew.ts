/**
 * Версия приложения и список обновлений («Что нового»).
 *
 * При заметном релизе:
 *   1. подними APP_VERSION (semver) — он в lib/introKeys.ts: его читает и
 *      стартовый чанк, а этот файл с историей обновлений там не нужен;
 *   2. добавь запись в начало RELEASES (двуязычно — ru/en);
 *   3. её номер — в начало RELEASE_VERSIONS (lib/releaseVersions.ts): по нему
 *      Профиль считает непросмотренные, не загружая этот файл (сверяет lint).
 *
 * Логика показа (см. useIntro в components/Intro.tsx):
 *   - первый запуск  → онбординг, changelog НЕ показываем (всё и так новое);
 *   - версия выросла → показываем релизы новее, чем сохранённый lastVersion.
 *
 * Заголовок и тексты пунктов — пары { ru, en }; язык выбирается при рендере
 * (WhatsNew в Intro.tsx по s.lang).
 */

/** Версия и ключи localStorage — в introKeys.ts (их читает стартовый чанк). */
export { APP_VERSION, ONBOARDED_KEY, VERSION_KEY } from './introKeys'

/** Локализованная строка. */
export interface L10n {
  ru: string
  en: string
}

export interface ReleaseNote {
  version: string
  date: string
  title: L10n
  items: { text: L10n }[]
}

/** Новые записи — сверху. */
export const RELEASES: ReleaseNote[] = [
  {
    version: '3.6.0',
    date: '2027-01-02',
    title: { ru: 'Первая запись у\u00A0костра', en: 'First entry by the campfire' },
    items: [
      {
        text: {
          ru: 'Новичок больше не\u00A0проходит обучение с\u00A0окнами: первую трату можно записать прямо с\u00A0Главной, а\u00A0кот разожжёт костёр.',
          en: 'No more step-by-step tour for newcomers: log the first expense right on the Home screen, and the cat lights the campfire.',
        },
      },
      {
        text: {
          ru: 'Хочешь посмотреть\u00A0— Настройки\u00A0→ «Как записать трату».',
          en: 'Want to see it? Open Settings → “How to log an expense”.',
        },
      },
    ],
  },
  {
    version: '3.5.0',
    date: '2027-01-01',
    title: { ru: '«Путь» ожил', en: 'The Path comes alive' },
    items: [
      {
        text: {
          ru: '«Путь» нарисован заново: ночной городок, мельница, вершина с\u00A0канаткой, шар под луной, ладья у\u00A0солнца, обсерватория и\u00A0ракета у\u00A0планеты.',
          en: 'The Path is redrawn: a night town, a windmill, a summit with a cable car, a balloon under the moon, a ship by the sun, an observatory and a rocket by a planet.',
        },
      },
      {
        text: {
          ru: 'Рамки аватара снова видны на\u00A0iPhone: в\u00A0Магазине, Профиле и\u00A0рейтинге.',
          en: 'Avatar frames are visible on iPhone again: in the Shop, Profile and leaderboard.',
        },
      },
      {
        text: {
          ru: 'На карточке титула, которую отправляешь друзьям, — новые миры «Пути».',
          en: 'The title card you send to friends shows the new Path worlds.',
        },
      },
    ],
  },
  {
    version: '3.4.0',
    date: '2027-01-01',
    title: { ru: 'Меню на карточке баланса', en: 'A menu on the balance card' },
    items: [
      {
        text: {
          ru: 'Нажми на карточку баланса на\u00A0Главной: можно записать расход или доход, сменить карточку и сверить остаток. Закрывается повторным нажатием или касанием мимо.',
          en: 'Tap the balance card on Home to add an expense or income, change the card or reconcile the balance. Tap again or anywhere else to close it.',
        },
      },
      {
        text: {
          ru: 'Картинку на\u00A0карточке больше ничего не перекрывает и не режет: ни строка «Все валюты», ни кнопки. На карте уровня в «Прогрессе» тоже.',
          en: 'Nothing covers or cuts the picture on the card any more, neither the “All currencies” row nor the buttons. The level card in Progress too.',
        },
      },
      {
        text: {
          ru: 'Плитки «Прогресса» стали пиксельными мирами: кот торгует в лавке, держит кубок и ждёт у костра. Запиши трату, и костёр разгорится.',
          en: 'Progress tiles are now pixel worlds: the cat runs a shop, lifts the cup and waits by the campfire. Add a record and the fire lights up.',
        },
      },
      {
        text: {
          ru: 'В\u00A0Магазине объёмные катушки палитр и стеклянные баночки эффектов. Чем реже палитра, тем наряднее катушка: у\u00A0легендарной золочёная резьба и рубин.',
          en: 'The Shop has new palette spools and glass jars of effects. The rarer the palette, the finer the spool: legendary ones have gilded carving and a ruby.',
        },
      },
    ],
  },
  {
    version: '3.3.0',
    date: '2027-01-01',
    title: { ru: 'Новые карточки, рамки и титулы', en: 'New cards, frames and titles' },
    items: [
      {
        text: {
          ru: 'Все карточки баланса нарисованы заново. Чем реже вещь, тем больше в\u00A0ней деталей: от спокойных градиентов до живых пиксельных миров.',
          en: 'Every balance card is redrawn. The rarer the item, the more detail it has: from calm gradients to living pixel worlds.',
        },
      },
      {
        text: {
          ru: 'У легендарных карточек своя история: каток у ёлки, домик под северным сиянием, обсерватория, станция у планеты с кольцами. На каждой найди кота.',
          en: 'Legendary cards tell a story: an ice rink by the tree, a cabin under the northern lights, an observatory, a station by a ringed planet. Find the cat on each one.',
        },
      },
      {
        text: {
          ru: 'Рамки аватара стали объёмными: лавровый венок, изумруды в золоте, шёлковый шнур, хвойная гирлянда. Таблички титулов тоже новые. Всё, что у тебя уже есть, обновилось само.',
          en: 'Avatar frames now have real depth: a laurel wreath, emeralds in gold, a silk cord, a pine garland. Title plates are new too. Everything you own has been updated.',
        },
      },
    ],
  },
  {
    version: '3.2.0',
    date: '2026-12-30',
    title: { ru: 'Итоги твоего года', en: 'Your year in review' },
    items: [
      {
        text: {
          ru: 'Год с\u00A0Кошелём в пиксельных картинках: дом, где за каждый день с записью горит окно, твоя самая частая покупка, самый дорогой месяц и самый щедрый день.',
          en: 'Your year with Koshel in pixel art: a house with a lit window for every day you tracked, your most frequent purchase, the priciest month and the most generous day.',
        },
      },
      {
        text: {
          ru: 'До 20 января карточка «Твой год» ждёт на Главной, а пересмотреть итоги можно в Профиле.',
          en: 'Until January 20 the “Your year” card waits on Home, and you can watch it again from Profile.',
        },
      },
      {
        text: {
          ru: 'Последней картинкой можно поделиться в истории Telegram. Сумм на ней нет: только записи, дни и серия.',
          en: 'Share the final picture to your Telegram story. It shows no amounts, only entries, days and your streak.',
        },
      },
    ],
  },
  {
    version: '3.1.0',
    date: '2026-12-30',
    title: { ru: 'Новая «Аналитика»', en: 'All-new Analytics' },
    items: [
      {
        text: {
          ru: 'Главный график: линия этого месяца идёт рядом с прошлым. Сразу видно, больше ты тратишь или меньше, из-за чего и сколько останется к концу месяца. Веди по нему пальцем.',
          en: 'The main chart draws this month next to the last one. See at once if you spend more or less, what caused it and how much will be left by the end of the month. Drag your finger along it.',
        },
      },
      {
        text: {
          ru: '«Находки»: сколько раз был кофе и во что он обошёлся, что дорожает который месяц, какие дни съели половину денег. Каждая находка со своим рисунком.',
          en: '“Did you notice?”: how many coffees you had and what they cost, what keeps getting pricier, which days ate half the money. Every find has its own picture.',
        },
      },
      {
        text: {
          ru: 'Категории теперь шары: чем больше ушло, тем крупнее шар. Их можно толкать пальцем, а строка под ними откроет полгода по категории.',
          en: 'Categories are now balls: the more you spent, the bigger the ball. Push them around, or tap a row below to see six months of that category.',
        },
      },
      {
        text: {
          ru: 'Календарь раскрывается в карту года, а блок «А если» покажет, сколько ты сэкономишь, если тратить на кафе или такси чуть меньше.',
          en: 'The calendar opens into a map of the year, and “What if” shows how much you would save by spending a little less on cafes or taxis.',
        },
      },
      {
        text: {
          ru: '«Итоги месяца»: короткая история на весь экран. Первые десять дней месяца ждёт на Главной, потом живёт в «Находках».',
          en: 'Monthly recap: a short full-screen story. It waits on Home for the first ten days of the month and then lives among the finds.',
        },
      },
      {
        text: {
          ru: 'Прогноз и сравнения стали точнее: незаписанная аренда больше не выглядит экономией, а подорожавшая узнаётся как тот же платёж.',
          en: 'Forecasts and comparisons are more accurate: rent you haven’t recorded yet no longer looks like savings, and a higher rent is recognised as the same bill.',
        },
      },
    ],
  },
  {
    version: '3.0.0',
    date: '2026-12-29',
    title: { ru: 'Новый «Прогресс»: 30 уровней', en: 'New Progress: 30 levels' },
    items: [
      {
        text: {
          ru: 'Было 10 уровней, стало 30. За Императором начинается небо: Луна, Солнце, Созвездие и Галактика. А на входе в небо\u00A0— короткая сцена: запусти ракету. Твой опыт и всё заработанное на месте.',
          en: '10 levels became 30. The sky starts after Emperor: Moon, Sun, Constellation and Galaxy. Reaching the sky plays a short scene: launch a rocket. Your XP and everything you earned stay with you.',
        },
      },
      {
        text: {
          ru: '«Путь» от крыш до галактики: видно, где ты, какой титул следующий и как он будет смотреться в рейтинге. Эти титулы, рамки и обложки в Магазине не купить.',
          en: '“Path” from rooftops to the galaxy: see where you are, which title is next and how it will look on the leaderboard. You can’t buy these titles, frames and covers in the Shop.',
        },
      },
      {
        text: {
          ru: 'Титул можно показать другу: карточка с именем и уровнем, без сумм.',
          en: 'Show your title to a friend: a card with your name and level, no amounts.',
        },
      },
      {
        text: {
          ru: '«Неделя»: награды за 3, 5 и 7 дней с записями и небольшое испытание. Начинаем 4 января, дальше каждый понедельник заново.',
          en: '“This week”: rewards for 3, 5 and 7 days with entries, plus a small challenge. Starts January 4, then fresh every Monday.',
        },
      },
      {
        text: {
          ru: 'В рейтинге появилась доска недели. Все начинают с нуля, а ещё видно, кто рядом с тобой и сколько записей до него.',
          en: 'The leaderboard now has a weekly board. Everyone starts from zero, and you see who’s next to you and how many entries away.',
        },
      },
      {
        text: {
          ru: 'Магазин стал витриной: вещи стоят на полках, а перед покупкой видно, как они смотрятся на тебе. Шесть новинок. Скидка «Витрины дня» действует везде, где видно вещь.',
          en: 'The Shop is now a real showcase: items on shelves, with a preview on you before you buy. Six new items. The daily discount applies wherever you see the item.',
        },
      },
      {
        text: {
          ru: 'С 4 января импорт файла не добавляет опыт: уровни растут от записей. Всё, что начислено раньше, остаётся.',
          en: 'From January 4, importing a file no longer adds XP: levels grow from your own entries. Anything earned before stays.',
        },
      },
    ],
  },
  {
    version: '2.18.0',
    date: '2026-12-21',
    title: { ru: 'Бюджет с обязательными платежами', en: 'Budget with bills' },
    items: [
      {
        text: {
          ru: 'Аренда, связь и подписки теперь вычитаются из бюджета заранее: крупно видно, сколько свободно на траты, а «можно в день» не разрешает тратить деньги на аренду.',
          en: 'Rent, phone and subscriptions are now set aside up front: you see what’s free to spend, and “per day” no longer lets you spend the rent.',
        },
      },
      {
        text: {
          ru: '«Обязательные платежи» во вкладке «Бюджет»: что уже оплачено и что впереди. Платёж отмечается ⟳ при правке траты.',
          en: '“Bills” in the Budget tab: what’s paid and what’s ahead. Mark an expense with ⟳ when editing it.',
        },
      },
      {
        text: {
          ru: 'В начале месяца — итог прошлого: остаток можно перенести на новый месяц или отложить в цель.',
          en: 'At the start of the month — last month’s result: carry the leftover over or put it into a goal.',
        },
      },
      {
        text: {
          ru: 'Бюджет можно поставить от дохода: обычный доход минус 10 % в копилку.',
          en: 'Set a budget from income: your usual income minus 10% saved.',
        },
      },
    ],
  },
  {
    version: '2.17.0',
    date: '2026-12-21',
    title: { ru: 'Новая вкладка «Бюджет»', en: 'A new Budget tab' },
    items: [
      {
        text: {
          ru: 'Главное сразу: сколько осталось на месяц, полоса с засечкой «сегодня» и темп — идёшь с запасом или быстрее плана.',
          en: 'The essentials first: what’s left for the month, a bar with a “today” mark and your pace — ahead of plan or with room to spare.',
        },
      },
      {
        text: {
          ru: 'Бюджет ставится в одно касание: как обычный месяц, сэкономить 10 % или 20 % — или своя сумма с кнопкой «Сохранить».',
          en: 'Set a budget in one tap: a typical month, save 10% or 20% — or your own amount with a Save button.',
        },
      },
      {
        text: {
          ru: '«Куда уходит»: крупнейшие категории месяца долей бюджета и с их лимитами, а прогноз говорит, уложишься ли и с каким запасом.',
          en: '“Where it goes”: the month’s biggest categories as a share of the budget with their limits, and the forecast says whether you’ll fit and by how much.',
        },
      },
    ],
  },
  {
    version: '2.16.0',
    date: '2026-12-21',
    title: { ru: 'Серия дня от записей и итог недели', en: 'Streak from entries and weekly summary' },
    items: [
      {
        text: {
          ru: 'Серия дня теперь растёт и от записей: день засчитывает касание плитки на «Прогрессе» или первая запись за сутки\u00A0— в приложении или сообщением боту. После записи видно, какой это день подряд.',
          en: 'Your daily streak now grows from entries too: a day counts when you tap the Progress tile or log your first entry of the day\u00A0— in the app or by messaging the bot. After saving you see which day in a row it is.',
        },
      },
      {
        text: {
          ru: 'Итог недели теперь отдельно от напоминаний: Настройки → Уведомления → «Итог недели». Сводка по воскресеньям приходит и без вечерних напоминаний.',
          en: 'The weekly summary is now separate from reminders: Settings → Notifications → “Weekly summary”. The Sunday recap comes even with evening reminders off.',
        },
      },
      {
        text: {
          ru: 'Бюджет без недомолвок: превысил\u00A0— Главная, Планирование и Аналитика прямо говорят, на сколько, и советуют, что делать, вместо «можно в день 0». Прогноз в Планировании совпадает с Аналитикой. Бюджета нет — подскажем цифру по твоему обычному месяцу.',
          en: 'Honest budget: once it’s exceeded, Home, Planning and Analytics say by how much and suggest what to do instead of “0 per day”. The forecast in Planning now matches Analytics. No budget yet — we suggest one from your typical month.',
        },
      },
      {
        text: {
          ru: 'Бот считает «сегодня», неделю и месяц по твоему часовому поясу: вечерняя трата больше не уходит в «завтра».',
          en: 'The bot counts “today”, the week and the month in your time zone: an evening expense no longer slips into “tomorrow”.',
        },
      },
      {
        text: {
          ru: 'Новичкам: пустая Главная сразу предлагает записать первую трату или написать боту, а своя запись в демо-режиме выключает демо\u00A0— она больше не прячется за примером.',
          en: 'For newcomers: an empty Home invites you to log your first expense or message the bot, and your own entry in demo mode turns the demo off\u00A0— it no longer hides behind the example.',
        },
      },
      {
        text: {
          ru: 'Время напоминаний на выбор: Настройки → Уведомления → «Время напоминаний» — с 7 утра до 23 часов или, как раньше, вечером. Итог недели приходит в тот же час.',
          en: 'Pick your reminder time: Settings → Notifications → “Reminder time” — from 7 am to 11 pm, or in the evening as before. The weekly summary arrives at the same hour.',
        },
      },
      {
        text: {
          ru: 'Регулярный платёж вручную: открой трату и нажми ⟳ — она будет в «Постоянных тратах» каждый месяц в тот же день, а бот напомнит её записать. Не нужен больше — «×» в Аналитике.',
          en: 'Mark a monthly payment yourself: open an expense and tap ⟳ — it shows in “Recurring” every month on the same day, and the bot reminds you to log it. Remove it with “×” in Analytics.',
        },
      },
      {
        text: {
          ru: 'Друзья по ссылке засчитываются после первой записи — так награда идёт за тех, кто правда начал вести учёт. Пока друг не записал, в списке он с пометкой «ждём первую запись».',
          en: 'Friends from your link count after their first entry — the reward is for people who really started tracking. Until then they’re marked “waiting for a first entry”.',
        },
      },
      {
        text: {
          ru: 'Мелочи: при правке записи первая цифра заменяет сумму, поиск не различает «е» и «ё», подписи периода без лишних заглавных букв.',
          en: 'Small things: when editing an entry the first digit replaces the amount, search treats “е” and “ё” alike, period labels lost their stray capitals.',
        },
      },
    ],
  },
  {
    version: '2.15.1',
    date: '2026-12-10',
    title: { ru: 'Исправления и автообновление', en: 'Fixes and auto-update' },
    items: [
      {
        text: {
          ru: 'Длинный комментарий к трате теперь виден целиком — переносится по строкам, а не обрезается.',
          en: 'A long note on an expense is now shown in full — it wraps instead of being cut off.',
        },
      },
      {
        text: {
          ru: 'Кошель сам подхватывает новую версию, когда ты возвращаешься в приложение: «Обновить страницу» нажимать больше не нужно.',
          en: 'Koshel now picks up a new version by itself when you return to the app — no more “Reload page”.',
        },
      },
      {
        text: {
          ru: '«Сверить баланс»: корректировка больше не считается тратой в бюджете месяца, лимитах и «можно потратить сегодня».',
          en: '“Reconcile”: an adjustment no longer counts as spending in the monthly budget, limits and “left for today”.',
        },
      },
      {
        text: {
          ru: 'Бот: кнопка «Записать» под регулярным платежом работает и через несколько дней после срока — раньше отвечала «уже записан».',
          en: 'Bot: the “Log” button under a regular payment works a few days after the due date too — it used to reply “already logged”.',
        },
      },
    ],
  },
  {
    version: '2.15.0',
    date: '2026-12-08',
    title: { ru: 'Долги, общий баланс и итоги в истории', en: 'Debts, total balance and story recaps' },
    items: [
      {
        text: {
          ru: 'Долги: Профиль → «Долги». Запиши, кому дал или у кого взял, отмечай возвраты частями — а в день срока бот напомнит. На баланс долги не влияют.',
          en: 'Debts: Profile → “Debts”. Note who you lent to or borrowed from, mark partial repayments — the bot reminds you on the due date. Debts don’t affect your balance.',
        },
      },
      {
        text: {
          ru: 'Несколько валют? На карточке баланса появилась строка «Все валюты ≈» — всё вместе в основной валюте по курсу.',
          en: 'Several currencies? The balance card now shows “All currencies ≈” — everything together in your main currency at the current rate.',
        },
      },
      {
        text: {
          ru: 'Итоги года и месяца — картинкой в историю Telegram: кнопка «Поделиться в истории» в Профиле. Только счёт и доли, без сумм.',
          en: 'Year and month recaps as a Telegram story: “Share to story” in Profile. Counts and shares only, no amounts.',
        },
      },
      {
        text: {
          ru: 'Бот стал полезнее: итоги недели по воскресеньям, предупреждение на 80 % лимита и при превышении, «Пора записать» в день регулярного платежа — одной кнопкой.',
          en: 'A more helpful bot: a weekly recap on Sundays, a heads-up at 80% of a limit and when it’s exceeded, and a one-tap “time to log” on the day of a regular payment.',
        },
      },
      {
        text: {
          ru: 'Кошель можно вынести иконкой на главный экран телефона: Настройки → Уведомления.',
          en: 'Put Koshel on your phone’s home screen: Settings → Notifications.',
        },
      },
    ],
  },
  {
    version: '2.14.1',
    date: '2026-12-01',
    title: { ru: 'Сверка баланса', en: 'Balance reconciliation' },
    items: [
      {
        text: {
          ru: 'Баланс не совпадает с тем, что на картах? Выбери период «За всё время» и нажми «Сверить» на карточке баланса — разница запишется одной корректировкой.',
          en: 'Balance doesn’t match your cards? Pick “All time” and tap “Reconcile” on the balance card — the difference is recorded as one adjustment.',
        },
      },
      {
        text: {
          ru: 'Корректировка не попадает в Аналитику, подсказки и итоги месяца — это не трата и не доход.',
          en: 'Adjustments stay out of Analytics, tips and monthly recaps — they’re neither spending nor income.',
        },
      },
    ],
  },
  {
    version: '2.14.0',
    date: '2026-11-28',
    title: { ru: 'Новая шторка записи', en: 'A new entry sheet' },
    items: [
      {
        text: {
          ru: 'Наверху — карточка будущей записи: она окрашивается в цвет категории, в ней сумма, день, валюта и заметка.',
          en: 'On top is a card of the entry you are making: it takes the category colour and holds the amount, day, currency and note.',
        },
      },
      {
        text: {
          ru: 'Все категории видны сразу, частые — впереди. Зажми категорию и перетащи, куда удобно.',
          en: 'All categories are visible at once, frequent ones first. Hold a category and drag it where you like.',
        },
      },
      {
        text: {
          ru: 'Клавиатура ниже и проще: «Записать» — зелёная клавиша справа, знаки калькулятора — за «±×», свайп вниз её прячет.',
          en: 'A shorter, cleaner keypad: Save is the green key on the right, calculator signs are behind “±×”, swipe down to hide it.',
        },
      },
    ],
  },
  {
    version: '2.13.0',
    date: '2026-11-26',
    title: { ru: 'Адвент-шкатулка прямо на «Прогрессе»', en: 'The advent box, right on Progress' },
    items: [
      {
        text: {
          ru: 'Адвент-календарь теперь живёт на «Прогрессе», под плитками: бархатная шкатулка с золотой лентой, 31 ящичек по дням недели. Крышка откидывается на месте, подарок раскрывается тут же',
          en: 'The advent calendar now lives on Progress, under the tiles: a velvet box with a gold ribbon and 31 drawers by weekday. Lids open right there, and the gift unfolds below',
        },
      },
      {
        text: {
          ru: 'Подарков стало вдвое больше: титулы «Бюджетный эльф», «Барон Мандарин», «Олень-эконом», «Хладнокровный», «Царь сугробов», рамки для аватара в рейтинге «Ледяная кромка», «Леденец», «Северное сияние» и цвет «Клюква»',
          en: 'Twice as many gifts: the titles Budget elf, Baron Tangerine, Budget reindeer, Cool-headed and Snowdrift king, avatar frames for the leaderboard Ice rim, Candy cane and Northern lights, and the Cranberry colour',
        },
      },
      {
        text: {
          ru: '7 и 21 декабря — заморозка серии: пропустишь день, а серия не сгорит. 13 и 27 — сундучок с вещью из Магазина, которой у тебя ещё нет. 31-го — твой год в Кошеле',
          en: 'December 7 and 21 bring a streak freeze: miss a day and your streak survives. The 13th and 27th hold a chest with a Shop item you don’t have yet. On the 31st — your year in Koshel',
        },
      },
    ],
  },
  {
    version: '2.12.0',
    date: '2026-11-25',
    title: { ru: 'Новогодний адвент-календарь', en: 'A New Year advent calendar' },
    items: [
      {
        text: {
          ru: 'С 1 декабря на «Прогрессе» вместо огонька серии — адвент-календарь: 31 окошко, по одному на каждый день декабря. Окошко дня засчитывает и день серии',
          en: 'From December 1, Progress swaps the streak flame for an advent calendar: 31 windows, one for every day of December. Today’s window counts as a streak day too',
        },
      },
      {
        text: {
          ru: 'В окошках — монеты, опыт, праздничные советы о деньгах и новогодняя коллекция: титулы, акцент «Иней», эффект «Снегопад», рамки «Мишура» и «Гирлянда», обложка «Ёлочные огни»',
          en: 'The windows hold coins, XP, holiday money tips and a New Year collection: titles, the Frost accent, the Snowfall effect, Tinsel and Garland frames and the Tree lights cover',
        },
      },
      {
        text: {
          ru: 'Пропустил день — окошко можно открыть позже за монеты. А 1 января за 24 окошка откроется главный подарок: обложка «Новогодняя ночь» и титул «Новогодний дух»',
          en: 'Missed a day? Open that window later for coins. And on January 1, 24 windows unlock the grand prize: the New Year night cover and the Holiday spirit title',
        },
      },
      {
        text: {
          ru: '«Прогресс» по-праздничному: снег, гирлянда на карте уровня и отсчёт до Нового года',
          en: 'Progress dresses up for the holidays: snow, a garland on the level card and a countdown to New Year',
        },
      },
    ],
  },
  {
    version: '2.11.3',
    date: '2026-11-20',
    title: { ru: 'Обучение в стиле Telegram', en: 'A Telegram-style tour' },
    items: [
      {
        text: {
          ru: 'Знакомство с Кошелем выглядит как родной Telegram: приветствие и итог — листом снизу, подсказки на шагах — тёмными пузырями, у каждой главы свой цвет',
          en: 'The intro tour now looks native to Telegram: the welcome and the wrap-up slide up as sheets, step hints are dark bubbles, and each chapter has its own color',
        },
      },
      {
        text: {
          ru: 'Шторка записи больше не мигает через полсекунды после открытия',
          en: 'The entry sheet no longer flickers half a second after opening',
        },
      },
    ],
  },
  {
    version: '2.11.2',
    date: '2026-11-19',
    title: { ru: 'Аналитика точнее', en: 'Sharper analytics' },
    items: [
      {
        text: {
          ru: 'Если учёт начался посреди месяца, этот месяц больше не сравнивается с полными: не будет ложных «+280%» и всплесков',
          en: 'A month you started tracking halfway through is no longer compared with full ones — no more false “+280%” or spikes',
        },
      },
      {
        text: {
          ru: 'Подорожала аренда или подписка — это тот же платёж по новой цене, а не «пора записать» и «разовая покупка»',
          en: 'When rent or a subscription goes up, it’s the same payment at a new price — not “time to log it” plus a one-off purchase',
        },
      },
      {
        text: {
          ru: 'Совет «в день можно до…» учитывает аренду и подписки впереди; записанное наперёд видно отдельной строкой и открывается в календаре',
          en: 'The “you can spend up to … a day” tip accounts for rent and subscriptions ahead; entries logged in advance get their own line and open from the calendar',
        },
      },
      {
        text: {
          ru: 'Обучение новичка: работает в альбомной ориентации, точнее продолжается после перезапуска, подсветка не мигает при переходах',
          en: 'Newcomer tour: works in landscape, resumes more reliably after a restart, and the highlight no longer flickers between steps',
        },
      },
    ],
  },
  {
    version: '2.11.1',
    date: '2026-11-19',
    title: { ru: 'Календарь с суммами', en: 'Calendar with amounts' },
    items: [
      {
        text: {
          ru: 'В календаре снова видно суммы прямо в клетках, а сверху — переключатель: траты, доходы, оба сразу или итог дня',
          en: 'The calendar shows amounts right in the cells again, with a switch on top: spending, income, both or the day’s net',
        },
      },
      {
        text: {
          ru: 'Динамика понятнее: доход и расход — парными столбиками, со шкалой и подписями недель вроде «7 сен»',
          en: 'Clearer trends: income and spending as paired bars, with a scale and week labels like “Sep 7”',
        },
      },
    ],
  },
  {
    version: '2.11.0',
    date: '2026-11-19',
    title: { ru: 'Новая аналитика', en: 'All-new analytics' },
    items: [
      {
        text: {
          ru: 'Аналитика — одна лента стеклянных виджетов вместо пяти вкладок: сколько потрачено и прогноз до конца месяца, показатели, подсказки, категории, календарь и динамика',
          en: 'Analytics is now one feed of glass widgets instead of five tabs: what you spent and the month-end forecast, key numbers, insights, categories, the calendar and trends',
        },
      },
      {
        text: {
          ru: 'Подсказки стали умнее: сравнивают с тем же днём прошлого месяца, узнают аренду и подписки и сразу предлагают действие — открыть категорию, поставить лимит, записать доход',
          en: 'Smarter insights: they compare with the same day last month, recognise rent and subscriptions, and offer a next step — open the category, set a limit, log income',
        },
      },
      {
        text: {
          ru: 'Прогноз честнее: аренда и подписки встают в свой день, а разовая крупная покупка не раздувает темп трат',
          en: 'A fairer forecast: rent and subscriptions land on their own day, and a one-off big purchase no longer inflates your pace',
        },
      },
      {
        text: {
          ru: 'Календарь — тепловая карта трат: нажми на день, чтобы увидеть и поправить его записи. А по графикам можно вести пальцем, как в статистике Telegram',
          en: 'The calendar is a spending heat map: tap a day to see and edit its entries. And you can run your finger along the charts, just like Telegram stats',
        },
      },
      {
        text: {
          ru: '«Спроси Кошель»: готовые вопросы ассистенту по твоим цифрам — одно нажатие, и ответ уже пишется',
          en: '“Ask Koshel”: ready-made questions for the assistant about your numbers — one tap and the answer is on its way',
        },
      },
      {
        text: {
          ru: 'Обучение для новичков можно пройти заново — в Настройках. А само оно стало спокойнее: не дёргается от прокрутки, понимает «Назад» и помещается на любом экране',
          en: 'You can retake the newcomer tour in Settings. The tour itself is calmer too: scrolling no longer jolts it, “Back” works, and it fits any screen',
        },
      },
    ],
  },
  {
    version: '2.10.0',
    date: '2026-11-19',
    title: { ru: 'Обучение — обо всём главном', en: 'A tour of everything that matters' },
    items: [
      {
        text: {
          ru: 'Обучение новичка теперь показывает всё главное: запись траты, баланс и доходы, аналитику, уровни и задания — и в конце подсказывает про бота и ассистента',
          en: 'The newcomer tour now covers all the essentials: logging an expense, balance and income, analytics, levels and quests — and ends with tips on the bot and the assistant',
        },
      },
      {
        text: {
          ru: 'Без лишних нажатий: шаги идут сами за действиями, подсветка плавно перетекает к следующему месту, а на маленьких экранах подсказка не закрывает сумму и категории',
          en: 'No extra taps: steps follow your actions, the spotlight glides to the next spot, and on small screens the hint never covers the amount or categories',
        },
      },
      {
        text: {
          ru: 'Исправлено: если сервер присылал неполный ответ, опыт на «Прогрессе» мог показаться как «не число»',
          en: 'Fixed: an incomplete server reply could show your XP on “Progress” as “NaN”',
        },
      },
    ],
  },
  {
    version: '2.9.1',
    date: '2026-11-19',
    title: { ru: 'Траты ночью — в свой день', en: 'Late-night entries land on the right day' },
    items: [
      {
        text: {
          ru: 'Запись, сделанная после полуночи или поздно вечером, теперь попадает в свой день и месяц — раньше она могла уехать во вчера или в завтра',
          en: 'Entries made after midnight or late in the evening now land on their own day and month — before, they could slip into the previous or next day',
        },
      },
    ],
  },
  {
    version: '2.9.0',
    date: '2026-11-12',
    title: { ru: 'Обучение для новичков', en: 'A hands-on tour for newcomers' },
    items: [
      {
        text: {
          ru: 'Новичков встречает обучение: подсветка показывает, куда нажать, и первая трата записывается по-настоящему — за полминуты',
          en: 'Newcomers get a hands-on tour: a spotlight shows where to tap, and the first expense is logged for real — in half a minute',
        },
      },
    ],
  },
  {
    version: '2.8.1',
    date: '2026-10-31',
    title: { ru: 'Кошель открывается быстрее', en: 'Koshel opens faster' },
    items: [
      {
        text: {
          ru: 'Главная появляется сразу в своём шрифте — текст больше не меняет ширину через мгновение после запуска',
          en: 'Home appears in its own font right away — text no longer shifts a moment after launch',
        },
      },
      {
        text: {
          ru: 'Первые секунды после запуска приложение отвечает на нажатия без задержек: при запуске грузится меньше лишнего',
          en: 'The app responds to taps right after launch: less unneeded work happens at startup',
        },
      },
      {
        text: {
          ru: 'Смена периода и вкладок — плавнее, особенно когда записей много',
          en: 'Switching periods and tabs is smoother, especially with a long history',
        },
      },
    ],
  },
  {
    version: '2.8.0',
    date: '2026-10-29',
    title: { ru: 'Тёмная тема и быстрый старт проще', en: 'Dark theme and an easier quick start' },
    items: [
      {
        text: {
          ru: 'Тёмная тема — теперь основная. Вернуть светлую или «Авто» (как в Telegram): Настройки → Тема',
          en: 'Dark theme is now the default. To switch back to light or “Auto” (follows Telegram): Settings → Theme',
        },
      },
      {
        text: {
          ru: 'Быстрый старт начинается с одной траты, а доход можно пропустить — итог подстроится под то, что записал',
          en: 'Quick start begins with a single expense, and income is optional — the summary adapts to what you logged',
        },
      },
      {
        text: {
          ru: 'Закрыл приложение посреди быстрого старта — в следующий раз продолжишь с того же места',
          en: 'Closed the app halfway through the quick start? Next time you’ll pick up where you left off',
        },
      },
      {
        text: {
          ru: 'Нажми на баланс на Главной — сразу откроется запись траты или дохода',
          en: 'Tap the balance on Home to log an expense or income right away',
        },
      },
    ],
  },
  {
    version: '2.7.2',
    date: '2026-10-23',
    title: { ru: 'Особое задание на неделю', en: 'A special quest, one week only' },
    items: [
      {
        text: {
          ru: 'Подпишись на канал обновлений @koshel_update — сразу 299 XP и легендарный титул «Преданный фанат». Задание в «Прогрессе», только неделю',
          en: 'Follow the @koshel_update channel — 299 XP right away and the legendary “True fan” title. Find it in Progress, one week only',
        },
      },
    ],
  },
  {
    version: '2.7.1',
    date: '2026-10-23',
    title: { ru: 'Плавнее и быстрее', en: 'Smoother and faster' },
    items: [
      {
        text: {
          ru: 'Вкладки переключаются мгновенно: где уже был — открывается сразу, без загрузки, а свайп идёт ровно за пальцем',
          en: 'Tabs switch instantly: the ones you’ve visited open right away, and swipes follow your finger smoothly',
        },
      },
      {
        text: {
          ru: '«Записать» закрывает шторку сразу, без подвисания, а клавиши отвечают быстрее',
          en: '“Save” closes the sheet right away without a hitch, and the keypad responds faster',
        },
      },
      {
        text: {
          ru: 'Тёмная тема — с первого кадра: при запуске приложение больше не вспыхивает светлым',
          en: 'Dark theme from the very first frame: no more light flash on launch',
        },
      },
      {
        text: {
          ru: 'Поиск по операциям не тормозит при наборе, а в фоне Кошель меньше нагружает телефон',
          en: 'Search no longer lags as you type, and Koshel puts less load on your phone in the background',
        },
      },
    ],
  },
  {
    version: '2.7.0',
    date: '2026-10-22',
    title: { ru: 'Голосом и фото чека', en: 'By voice and receipt photo' },
    items: [
      {
        text: {
          ru: 'Скажи боту голосовым «Ушло триста на кофе и четыреста на такси» — он запишет обе траты. Голосом можно и спросить: «сколько ушло на кафе?»',
          en: 'Send the bot a voice message like “Spent 3 on coffee and 12 on a taxi” and it records both. You can ask by voice too: “how much went on cafes?”',
        },
      },
      {
        text: {
          ru: 'Пришли фото чека — бот запишет итог, магазин и дату с чека. Скриншот истории из банка — каждую операцию',
          en: 'Send a receipt photo and the bot records the total, the shop and the date on the receipt. A screenshot of your bank history — every entry on it',
        },
      },
    ],
  },
  {
    version: '2.6.0',
    date: '2026-10-18',
    title: { ru: 'Напоминания по твоему времени', en: 'Reminders on your time' },
    items: [
      {
        text: {
          ru: 'Бот напоминает вечером по твоему часовому поясу — с 18 до 22, а не по Москве. В первые дни — с подсказкой, с чего начать',
          en: 'The bot now reminds you in the evening in your own time zone — between 6 and 10 pm, not Moscow time. In your first days, with a hint on where to start',
        },
      },
      {
        text: {
          ru: 'Если бот не может тебе написать, Кошель предложит разрешить это — одной кнопкой',
          en: 'If the bot can’t message you, Koshel offers to allow it with one tap',
        },
      },
      {
        text: {
          ru: 'Записи с двух устройств больше не теряются: Кошель сводит новое, правки и удаления с телефона и компьютера, а не берёт одно поверх другого',
          en: 'Entries from two devices are no longer lost: Koshel merges new entries, edits and deletions from your phone and computer instead of overwriting one with the other',
        },
      },
      {
        text: {
          ru: 'Бот понимает «абонемент на 3 месяца 2000»: сумма — 2000, а не 3',
          en: 'The bot understands “membership for 3 months 2000”: the amount is 2000, not 3',
        },
      },
    ],
  },
  {
    version: '2.5.0',
    date: '2026-10-14',
    title: { ru: 'Выписка файлом в чат', en: 'Send a statement to the chat' },
    items: [
      {
        text: {
          ru: 'Пришли боту .csv — выписку банка или выгрузку Кошеля — и операции сами появятся в приложении. Что уже записано, второй раз не добавится',
          en: 'Send a .csv to the bot — a bank statement or a Koshel export — and the entries appear in the app. What is already recorded won’t be added twice',
        },
      },
      {
        text: {
          ru: 'Импорт больше не теряет одинаковые траты в один день — например, две поездки по одной цене',
          en: 'Import no longer drops identical expenses on the same day — like two rides at the same price',
        },
      },
    ],
  },
  {
    version: '2.4.1',
    date: '2026-10-14',
    title: { ru: 'Свайп как карусель', en: 'Swiping, like a carousel' },
    items: [
      {
        text: {
          ru: 'Соседний экран едет вместе с пальцем, а отпустишь — встаёт на место без лишней анимации. Подсветка в нижней панели тоже идёт за пальцем',
          en: 'The next screen now slides in right under your finger and settles in place when you let go. The highlight in the bottom bar follows along',
        },
      },
      {
        text: {
          ru: 'На iPhone экран больше не застревает сдвинутым, а приложение не уезжает вниз, если свайп вышел немного косым. Свернуть приложение можно, потянув за шапку Telegram',
          en: 'On iPhone the screen no longer gets stuck halfway, and the app no longer slides down on a slightly diagonal swipe. To minimize the app, drag the Telegram header',
        },
      },
    ],
  },
  {
    version: '2.4.0',
    date: '2026-10-13',
    title: { ru: 'Листай экраны свайпом', en: 'Swipe between screens' },
    items: [
      {
        text: {
          ru: 'Между Главной, Аналитикой, Прогрессом и Профилем теперь можно листать пальцем — влево и вправо, без нижней панели. Из Настроек свайп вправо возвращает в Профиль',
          en: 'Swipe left and right to move between Home, Analytics, Progress and Profile — no need to reach for the bottom bar. In Settings, swipe right to go back to Profile',
        },
      },
      {
        text: {
          ru: 'Бот точнее отвечает в начале месяца и для тех, кто только начал учёт: не сравнивает неполный месяц с полным и честно пишет, если доходы ещё не записаны',
          en: 'The bot is more accurate early in the month and for new users: it no longer compares a partial month with a full one and says so when no income is recorded yet',
        },
      },
      {
        text: {
          ru: '«Привет, сколько ушло за неделю?» — теперь ответ про неделю, а не просто приветствие',
          en: '“Hi, how much did I spend this week?” now gets an answer about the week, not just a greeting',
        },
      },
    ],
  },
  {
    version: '2.3.0',
    date: '2026-10-13',
    title: { ru: 'Ассистент, который считает', en: 'An assistant that does the math' },
    items: [
      {
        text: {
          ru: 'Бот и ассистент в приложении стали умнее: видят твои итоги за год — месяцы, недели, дни недели, категории, бюджет, лимиты и цели — и сравнивают с тем, как ты тратишь обычно',
          en: 'The bot and the in-app assistant got smarter: they see your totals for the year — months, weeks, weekdays, categories, budget, limits and goals — and compare them with your usual month',
        },
      },
      {
        text: {
          ru: 'Ответы — аккуратными карточками: главное число сразу, разделы по строкам, совет и кнопки-продолжения вроде «А в прошлом месяце?»',
          en: 'Answers come as neat cards: the key number first, sections line by line, a tip and follow-up buttons like “And last month?”',
        },
      },
      {
        text: {
          ru: 'Разговор помнится: можно уточнять, не повторяя вопрос. Спроси «когда накоплю на отпуск?» или «могу ли я купить кроссовки за 3000?»',
          en: 'The conversation is remembered: ask follow-ups without repeating yourself. Try “when will I reach my vacation goal?” or “can I afford sneakers for 100?”',
        },
      },
      {
        text: {
          ru: 'Ни одного выдуманного числа: каждую сумму в ответе Кошель сверяет с твоими записями',
          en: 'No made-up numbers: Koshel checks every amount in an answer against your records',
        },
      },
      {
        text: {
          ru: 'В чате с ботом: после траты видно лимит категории, «Не та категория» в сообщении из нескольких трат правит нужную, а пока готовится ответ — «Думает…»',
          en: 'In the bot chat: after an expense you see the category limit, “Wrong category” in a multi-expense message fixes the right one, and “Thinking…” shows while an answer is on its way',
        },
      },
      {
        text: {
          ru: 'Исправления: вопрос о переносе записей после смены валюты больше не теряется, быстрый старт не трогает уже заданный бюджет, перенос строки в сообщении боту делит траты',
          en: 'Fixes: the offer to move entries after a currency change no longer gets lost, quick start keeps an existing budget, and a line break in a bot message splits expenses',
        },
      },
    ],
  },
  {
    version: '2.2.0',
    date: '2026-10-13',
    title: { ru: 'Твоя валюта с первой минуты', en: 'Your currency from minute one' },
    items: [
      {
        text: {
          ru: '92 валюты с флагами и поиском — по стране, названию, коду или знаку: «грузия», «лари», GEL и ₾ найдут одно и то же',
          en: '92 currencies with flags and search — by country, name, code or sign: “georgia”, “lari”, GEL and ₾ all find the same one',
        },
      },
      {
        text: {
          ru: 'Быстрый старт сам подбирает валюту по региону и сразу настраивает язык и напоминания, а доход становится бюджетом месяца — видно, сколько можно тратить в день',
          en: 'Quick start picks your currency by region and sets up language and reminders, and your income becomes the monthly budget — so you see how much you can spend a day',
        },
      },
      {
        text: {
          ru: 'Вёл учёт не в той валюте? Кошель предложит переключиться и перенести старые записи одной кнопкой — суммы не пересчитываются, а передумать можно кнопкой «Вернуть»',
          en: 'Logging in the wrong currency? Koshel offers to switch and move your old entries in one tap — amounts aren’t converted, and Restore undoes it',
        },
      },
      {
        text: {
          ru: 'Настройки на виду: кнопка с подписью в шапке Профиля и строка в меню',
          en: 'Settings are easy to find: a labelled button in the Profile header and a row in the menu',
        },
      },
      {
        text: {
          ru: 'Бот рассказывает о себе по-новому, а напоминания выключаются прямо в чате — командой /reminders или кнопкой под напоминанием. Если сегодня уже писал боту, напоминания не будет, а после долгой паузы бот пишет всё реже',
          en: 'The bot introduces itself anew, and reminders can be turned off right in the chat — with /reminders or the button under a reminder. If you already wrote to the bot today, there’s no reminder, and after a long break it writes less and less',
        },
      },
    ],
  },
  {
    version: '2.1.0',
    date: '2026-10-10',
    title: { ru: 'Плавно и живо: движение и новый Магазин', en: 'Smooth and alive: motion and a new Shop' },
    items: [
      {
        text: {
          ru: 'Приложение стало плавным: вкладки въезжают с той стороны, куда нажал, суммы прокручиваются к новым цифрам, как на табло, а полосы и графики вырастают на глазах',
          en: 'The app now moves smoothly: tabs slide in from the side you tapped, amounts roll to new digits like a departures board, and bars and charts grow into place',
        },
      },
      {
        text: {
          ru: 'Шторки выезжают на пружине и закрываются свайпом вниз, а системная кнопка «Назад» в Telegram возвращает из Настроек, Магазина и шторок',
          en: 'Sheets glide up on a spring and close with a swipe down, and Telegram’s Back button now returns from Settings, the Shop and sheets',
        },
      },
      {
        text: {
          ru: 'Новая операция: клавиатура и «Записать» всегда на экране, категории — в две строки. Если чего-то не хватает, кнопка подскажет, чего именно. После записи можно нажать «Отменить», а удалённую операцию — вернуть',
          en: 'New entry: the keypad and Save are always on screen, categories sit in two rows, and the button tells you what’s missing. After saving you can tap Undo, and a deleted entry can be restored',
        },
      },
      {
        text: {
          ru: 'Магазин: обложки для карты баланса — от «Полуночи» до живого «Северного сияния» и «Голограммы», переливающейся под пальцем. Новые рамки: «Вихрь», «Пульс» в цвет акцента и «Неделя», которая показывает дни твоей серии. Ещё новые титулы и эффекты записи',
          en: 'Shop: covers for your balance card, from Midnight to the living Aurora and a Hologram that shimmers under your finger. New frames: Vortex, Pulse in your accent colour and Week, which shows your streak days. Plus new titles and entry effects',
        },
      },
      {
        text: {
          ru: 'Вещь можно примерить до покупки: обложку — на свою карту, рамку — на свой аватар, титул — на своё имя. Витрина дня больше не предлагает купленное и показывает, когда обновится',
          en: 'Try before you buy: a cover on your own card, a frame on your avatar, a title under your name. The deal of the day no longer offers what you own and shows when it refreshes',
        },
      },
      {
        text: {
          ru: '+2 монеты за первую запись каждого дня. На «Прогрессе» — «Забрать всё» одним нажатием, монетки летят прямо в копилку, а новый уровень теперь празднуется',
          en: '+2 coins for your first entry each day. On Progress, Claim all in one tap, coins fly straight into your balance, and a new level now gets a celebration',
        },
      },
      {
        text: {
          ru: 'Зелёный «всё хорошо» больше не зависит от купленной палитры: с розовым акцентом полоса бюджета не путается с перерасходом',
          en: 'The green “all good” no longer depends on your palette: with the pink accent the budget bar can’t be mistaken for overspending',
        },
      },
      {
        text: {
          ru: 'Баланс в минусе теперь со знаком «−»: раньше перерасход за месяц выглядел как плюс той же суммы',
          en: 'A negative balance now shows its minus sign: before, overspending for the month looked like a positive amount',
        },
      },
    ],
  },
  {
    version: '2.0.0',
    date: '2026-10-07',
    title: { ru: 'Кошель 2.0: спокойнее и понятнее', en: 'Koshel 2.0: calmer and clearer' },
    items: [
      {
        text: {
          ru: 'Новое оформление всего приложения: вместо стопки одинаковых карточек — списки с тонкими линиями, нейтральный фон и один акцентный цвет, который отмечает только главное действие',
          en: 'A new look across the app: instead of a stack of identical cards — lists with thin dividers, a neutral background and one accent colour reserved for the main action',
        },
      },
      {
        text: {
          ru: 'Главная: бюджет месяца, лимиты и цели собраны в один блок, категории — одним списком с долей каждой',
          en: 'Home: the monthly budget, limits and goals sit in one block, and categories form a single list showing each one’s share',
        },
      },
      {
        text: {
          ru: '«Прогресс»: вместо картинок — данные. Серия за последние семь дней, монеты, место в рейтинге и титулы видны сразу, а кнопка есть только у того, что можно забрать',
          en: 'Progress: data instead of pictures. Your last seven days of streak, coins, leaderboard place and titles are visible at once, and only rewards you can claim have a button',
        },
      },
      {
        text: {
          ru: 'Профиль: выписка за всё время теперь считается по каждой валюте отдельно — раньше доходы в долларах и гривнах складывались в одно число',
          en: 'Profile: the all-time statement is now counted per currency — previously income in dollars and hryvnias was added up into one number',
        },
      },
      {
        text: {
          ru: 'Быстрый старт, Настройки, Магазин, Планирование и шторка новой операции переделаны в том же стиле. Переключатели стали нейтральными, а кнопка «Сохранить» всегда на одном месте и одного цвета',
          en: 'Quick start, Settings, the Shop, Planning and the new-entry sheet were redone in the same style. Switches became neutral, and the Save button is always in the same place and colour',
        },
      },
    ],
  },
  {
    version: '1.48.0',
    date: '2026-10-07',
    title: { ru: 'Обновлённый внешний вид', en: 'A refreshed look' },
    items: [
      {
        text: {
          ru: 'Новый шрифт загружается вместе с приложением, а не после него: текст больше не перескакивает с системного шрифта на фирменный',
          en: 'The new font loads with the app rather than after it: text no longer jumps from the system font to the brand one',
        },
      },
      {
        text: {
          ru: 'Спокойнее подписи и суммы: заголовки без капслока, знак валюты и копейки мельче самой суммы, карточки баланса и уровня с глубиной и фактурой',
          en: 'Calmer labels and amounts: headings without all caps, the currency sign and cents smaller than the amount itself, balance and level cards with depth and texture',
        },
      },
      {
        text: {
          ru: 'Стрелки изменений к прошлому месяцу перерисованы и стали читаемыми в тёмной теме. Эмодзи в интерфейсе заменены иконками',
          en: 'The change-versus-last-month arrows were redrawn and are now legible in dark mode. Emoji in the interface were replaced with icons',
        },
      },
      {
        text: {
          ru: 'Если бюджет месяца уже исчерпан, блок «На сегодня» так и говорит, вместо «потрачено 300 из 0». На узких экранах вкладка «Календарь» в Аналитике больше не обрезается',
          en: 'When the monthly budget is already used up, the “For today” block says so instead of “spent 300 of 0”. On narrow screens the Calendar tab in Analytics is no longer cut off',
        },
      },
    ],
  },
  {
    version: '1.47.0',
    date: '2026-09-12',
    title: { ru: 'Ассистент: спросите про свои деньги', en: 'Assistant: ask about your money' },
    items: [
      {
        text: {
          ru: 'На Главной появилась кнопка ассистента. Спросите обычными словами — «как у меня сейчас с финансами», «на что уходит больше всего» — и получите ответ по своим записям',
          en: 'An assistant button appeared on Home. Ask in plain words — “how are my finances”, “where does most of it go” — and get an answer from your own entries',
        },
      },
      {
        text: {
          ru: 'Ответ объясняет, а не просто называет сумму: насколько расходы изменились к прошлому месяцу и за счёт какой категории. Сравнение честное — за столько же прошедших дней, а не полный месяц против неполного',
          en: 'The answer explains rather than just states a number: how spending changed versus last month and which category drove it. The comparison is fair — the same number of elapsed days, not a full month against a partial one',
        },
      },
      {
        text: {
          ru: 'Наружу уходит только вопрос и итоги по суммам. Список операций с датами и заметками не отправляется — об этом написано прямо на экране ассистента',
          en: 'Only your question and your totals leave the app. The list of entries with dates and notes is not sent — it says so right on the assistant screen',
        },
      },
    ],
  },
  {
    version: '1.46.0',
    date: '2026-09-11',
    title: { ru: 'Записывайте траты сообщением боту', en: 'Record expenses by texting the bot' },
    items: [
      {
        text: {
          ru: 'Напишите боту «Ушло 300 на кофе» — трата записана. Больше не нужно открывать приложение, жать «+», набирать сумму и выбирать категорию: одно сообщение вместо шести действий',
          en: 'Text the bot “Spent 3 on coffee” and the expense is recorded. No more opening the app, tapping “+”, typing the amount and picking a category: one message instead of six steps',
        },
      },
      {
        text: {
          ru: 'Бот понимает обычную речь: «Вчера ушло 1200 на продукты», «Кроссовки за 3500 и пиво за 180», «Отдал за квартиру полтинник». И отвечает на вопросы — «сколько я потратил сегодня»',
          en: 'The bot understands plain speech: “Spent 1200 on groceries yesterday”, “Sneakers for 3500 and beer for 180”. It also answers questions like “how much did I spend today”',
        },
      },
      {
        text: {
          ru: 'Записи из чата появляются в приложении при следующем открытии. Под каждой — «Отменить» и «Не та категория», если бот ошибся',
          en: 'Entries from the chat appear in the app the next time you open it. Each one has “Undo” and “Wrong category” in case the bot got it wrong',
        },
      },
      {
        text: {
          ru: 'Разбирает сообщения Google Gemini: туда уходит текст сообщения и итоги по суммам, но не список ваших операций. Подробнее — в гайде, раздел «Приватность»',
          en: 'Messages are parsed by Google Gemini: the message text and your totals are sent, but not the list of your entries. See the guide, “Privacy”',
        },
      },
    ],
  },
  {
    version: '1.45.1',
    date: '2026-09-08',
    title: { ru: 'Обзор «за всё время» считает по вашим дням', en: 'The all-time overview counts your days' },
    items: [
      {
        text: {
          ru: 'Больше нет «20 705 дней подряд без трат»: в режиме «за всё время» приложение отсчитывало дни от 1970 года. Теперь окно сужается до реальных данных — от первой операции до сегодня, и наблюдения считаются по ним',
          en: 'No more “20,705 days in a row without spending”: in all-time mode the app counted days from 1970. The window now narrows to the real data — from your first entry to today — and the insights follow it',
        },
      },
      {
        text: {
          ru: 'В «за всё время» появились кривая расходов по дням и ритм недели — раньше окно было слишком длинным, и приложение их не строило',
          en: 'All-time mode now draws the daily spending curve and the week rhythm — the window used to be too long for the app to build them',
        },
      },
      {
        text: {
          ru: 'Карточка «Потрачено» больше не выглядит съехавшей: без кривой и прогноза сумма упиралась в нижний край',
          en: 'The “Spent” card no longer looks off-centre: without a curve or forecast the amount used to sit flush against the bottom edge',
        },
      },
    ],
  },
  {
    version: '1.45.0',
    date: '2026-09-08',
    title: { ru: 'Планирование на виду, крипта в активах', en: 'Planning up front, crypto in assets' },
    items: [
      {
        text: {
          ru: 'Планирование на Главной стало картой с четырьмя входами — лимиты, бюджет, цели и активы открываются сразу на своей вкладке, а рядом видно, что уже настроено',
          en: 'Planning on Home is now a card with four entries — limits, budget, goals and assets open straight on their own tab, with what you already set up visible next to each',
        },
      },
      {
        text: {
          ru: 'У актива можно выбрать валюту, а тип и валюту уже заведённого — поменять прямо в карточке. Крипту записываем оценкой в фиате: курсов в приложении нет, зато вклад наконец виден целиком',
          en: 'An asset now has a currency picker, and the type and currency of an existing one can be changed right in its card. Crypto is recorded as an estimated fiat value — there are no exchange rates in the app, but your holdings finally show up',
        },
      },
      {
        text: {
          ru: '«На сегодня», динамика, обзор и постоянные траты считают одну валюту. Раньше гривневые операции прибавлялись к евро, месячный расход выходил больше бюджета и дневной лимит показывал ноль',
          en: 'The daily allowance, trend, overview and recurring payments all count a single currency. Entries in another currency used to be added to the total, pushing monthly spending over budget and zeroing out the daily limit',
        },
      },
    ],
  },
  {
    version: '1.44.0',
    date: '2026-09-08',
    title: { ru: 'Планирование и итоги — тоже по одной валюте', en: 'Planning and recaps: one currency too' },
    items: [
      {
        text: {
          ru: 'Лимиты, бюджет и подсказка «в среднем за месяц» больше не приплюсовывают операции в другой валюте: лимит стоит в конкретной валюте, значит и расход по нему считается в ней',
          en: 'Limits, budget and the “monthly average” hint no longer add up entries in another currency: a limit is set in one currency, so its spending is counted in that one',
        },
      },
      {
        text: {
          ru: 'Итоги прошлого месяца считаются по выбранной валюте — раньше сумма подписывалась евро, а самая крупная трата внутри могла оказаться в гривнах',
          en: 'The previous month recap follows the selected currency — the total used to be labelled in euros while the largest expense inside could be in another currency',
        },
      },
    ],
  },
  {
    version: '1.43.0',
    date: '2026-09-08',
    title: { ru: 'Валюты больше не смешиваются', en: 'Currencies no longer mixed' },
    items: [
      {
        text: {
          ru: 'Раньше при нескольких валютах суммы складывались в одну кучу и подписывались одним значком — гривны показывались как евро. Теперь всё считается строго по одной валюте',
          en: 'With several currencies the app used to add them up and label the result with one symbol. Now every total is counted in a single currency',
        },
      },
      {
        text: {
          ru: 'Переключатель счетов показывает валюты без сводного «Все»: складывать валюты нечем — курсов приложение не хранит',
          en: 'The account switcher lists currencies without an “All” view: there is nothing to add them with — the app stores no exchange rates',
        },
      },
    ],
  },
  {
    version: '1.42.0',
    date: '2026-08-20',
    title: { ru: 'Загрузка операций из файла', en: 'Import from a file' },
    items: [
      {
        text: {
          ru: 'Встречное к выгрузке: настройки принимают CSV — и наш собственный, и чужой. Разделитель, названия колонок и формат даты определяются сами, суммы с минусом читаются как расходы',
          en: 'The counterpart to export: settings now accept a CSV — ours or someone else’s. The delimiter, column names and date format are detected automatically, and negative amounts read as expenses',
        },
      },
      {
        text: {
          ru: 'Загрузка только добавляет и никогда не заменяет историю. Повторы отсеиваются, поэтому один и тот же файл можно загрузить дважды без последствий, а неразобранные строки просто пропускаются',
          en: 'Import only adds and never replaces your history. Duplicates are filtered out, so loading the same file twice is harmless, and rows that cannot be read are simply skipped',
        },
      },
    ],
  },
  {
    version: '1.41.0',
    date: '2026-08-20',
    title: { ru: 'Карточка категории', en: 'Category card' },
    items: [
      {
        text: {
          ru: 'Строка в «Потоке денег» открывается: внутри полгода столбиков по месяцам и все операции периода. Видно не только сколько ушло на категорию, но и много ли это для неё и из чего сумма сложилась',
          en: 'A row in the money flow now opens up: six months of bars inside, plus every entry for the period. You see not just what a category cost, but whether that is a lot for it and what made up the total',
        },
      },
      {
        text: {
          ru: 'Любую операцию оттуда можно сразу открыть на правку — раньше из Аналитики это было недоступно',
          en: 'Any entry there opens for editing right away — previously that was impossible from Analytics',
        },
      },
    ],
  },
  {
    version: '1.40.0',
    date: '2026-08-20',
    title: { ru: '«Что заметно» стало наблюдательнее', en: '“What stands out” got sharper' },
    items: [
      {
        text: {
          ru: 'Приложение отдельно отмечает разовую крупную покупку, которая перекосила весь месяц, — чтобы скачок расходов не выглядел как изменившийся образ жизни',
          en: 'A single large purchase that skewed the whole month is now called out separately — so a spike does not look like a changed lifestyle',
        },
      },
      {
        text: {
          ru: 'Появились ещё два наблюдения: новая статья расходов, которой раньше не было вовсе, и дни подряд, когда вы не потратили ничего',
          en: 'Two more observations: a spending category that never appeared before, and days in a row when you spent nothing',
        },
      },
    ],
  },
  {
    version: '1.39.0',
    date: '2026-08-20',
    title: { ru: 'Итоги месяца', en: 'Monthly recap' },
    items: [
      {
        text: {
          ru: 'В начале месяца на Главной появляется карточка с итогами прошедшего: сумма и изменение, крупнейшая категория, самая большая трата, число операций и дни, когда вы не потратили ничего',
          en: 'At the start of a month the Home screen shows a recap of the previous one: the total and its change, the biggest category, the largest expense, how many entries you made and the days you spent nothing',
        },
      },
    ],
  },
  {
    version: '1.38.0',
    date: '2026-08-20',
    title: { ru: 'Выгрузка операций', en: 'Export your transactions' },
    items: [
      {
        text: {
          ru: 'В настройках появилась выгрузка: бот присылает в чат файл со всеми вашими операциями — датой, категорией, суммой, валютой, заметкой и тегами. Открывается в Excel и Google Таблицах как есть',
          en: 'Settings now offer an export: the bot sends you a file with all your transactions — date, category, amount, currency, note and tags. Opens in Excel and Google Sheets as is',
        },
      },
    ],
  },
  {
    version: '1.37.0',
    date: '2026-08-20',
    title: { ru: '«Пора записать»', en: '“Time to record”' },
    items: [
      {
        text: {
          ru: 'Приложение само замечает, что подошёл срок постоянного платежа, а записи о нём нет — и предлагает внести его с Главной одним касанием, с той же суммой, категорией и подписью',
          en: 'The app notices when a recurring payment is due but not recorded — and offers to add it from the Home screen in one tap, with the same amount, category and label',
        },
      },
      {
        text: {
          ru: 'Постоянные траты называются по вашей подписи к операции, а не по категории: «Аренда» и «Бензин» вместо двух одинаковых строк «Машина»',
          en: 'Recurring payments are named by your own note rather than the category: “Rent” and “Fuel” instead of two identical “Car” rows',
        },
      },
    ],
  },
  {
    version: '1.36.0',
    date: '2026-08-20',
    title: { ru: 'Поток денег и постоянные траты', en: 'Money flow and recurring payments' },
    items: [
      {
        text: {
          ru: 'В «Обзоре» появился поток денег: полоса делит доход на потраченное и остаток, а ниже расходы веером растекаются по категориям — видно, куда именно ушёл месяц',
          en: 'The Overview now shows a money flow: a bar splits income into spent and left over, and below it expenses fan out into categories — you see exactly where the month went',
        },
      },
      {
        text: {
          ru: 'Блок «Постоянные траты» собирает всё, что списывается каждый месяц одинаковой суммой — аренду, связь, подписки, — показывает дату следующего списания и главное: сколько это стоит за год',
          en: 'A “Recurring payments” block gathers everything charged the same amount every month — rent, mobile, subscriptions — with the next expected date and, above all, what it costs you in a year',
        },
      },
    ],
  },
  {
    version: '1.35.0',
    date: '2026-08-20',
    title: { ru: 'Разбор Аналитики по косточкам', en: 'Analytics, debugged' },
    items: [
      {
        text: {
          ru: 'График «По дням» был плоским: столбики всегда рисовались в три пикселя. Теперь он показывает настоящую картину, и дни идут по порядку даже на неделе, которая переходит из месяца в месяц',
          en: 'The “By day” chart was flat — every bar was drawn three pixels tall. It now shows the real picture, and days stay in order even for a week that crosses into the next month',
        },
      },
      {
        text: {
          ru: 'Операции за первое число месяца могли выпадать из него — в часовых поясах западнее Гринвича день считался неверно. Исправлено во всей аналитике, включая календарь',
          en: 'Entries dated the first of the month could fall out of it — the day was computed wrongly west of Greenwich. Fixed across all analytics, the calendar included',
        },
      },
      {
        text: {
          ru: 'Прогноз перестал раздуваться от записей будущим числом: аренда, отмеченная вперёд, теперь считается один раз, а темп берётся только по прожитым дням',
          en: 'The forecast no longer inflates from entries dated ahead: rent marked in advance counts once, and the pace comes only from days already lived',
        },
      },
      {
        text: {
          ru: 'Удаление своей категории больше не теряет её операции: они переезжают в «Прочее» и остаются видны в кольце',
          en: 'Deleting your own category no longer loses its entries: they move to “Other” and stay visible in the ring',
        },
      },
    ],
  },
  {
    version: '1.34.0',
    date: '2026-08-20',
    title: { ru: 'Аналитика: вкладка «Обзор»', en: 'Analytics: the Overview tab' },
    items: [
      {
        text: {
          ru: 'Первый сегмент Аналитики отвечает на вопрос «это много или мало?»: сумма периода сравнивается с прошлым, а кривая по дням уходит пунктиром в прогноз до конца месяца',
          en: 'The first Analytics segment answers “is this a lot?”: the period total is compared with the previous one, and the daily curve runs on as a dashed forecast to the end of the month',
        },
      },
      {
        text: {
          ru: '«Что заметно» — наблюдения из ваших же записей: категория вышла за обычную норму, платёж повторяется каждый месяц, самый дорогой день недели, уложитесь ли вы в лимит',
          en: '“What stands out” draws observations from your own entries: a category above its usual level, a payment repeating every month, your priciest weekday, and whether you will stay under the limit',
        },
      },
      {
        text: {
          ru: 'Категории теперь показывают изменение к прошлому периоду, а не только проценты. Плюс ритм недели и три самые крупные траты периода',
          en: 'Categories now show the change versus the previous period, not just percentages. Plus a weekly rhythm chart and the three biggest expenses',
        },
      },
    ],
  },
  {
    version: '1.33.0',
    date: '2026-08-20',
    title: { ru: 'Плитки «Прогресса» с обложками', en: 'Progress tiles get covers' },
    items: [
      {
        text: {
          ru: 'Магазин, лидеры, серия и титулы больше не одинаковые блоки: у каждой плитки своя картинка — стопка монет, подиум, пламя, корона',
          en: 'Shop, leaderboard, streak and titles are no longer identical blocks: each tile has its own artwork — a stack of coins, a podium, a flame, a crown',
        },
      },
      {
        text: {
          ru: 'Таблица лидеров стала синей — рядом с жёлтым магазином они больше не сливаются',
          en: 'The leaderboard turned blue so it no longer blends into the amber shop next to it',
        },
      },
      {
        text: {
          ru: 'Последние эмодзи в интерфейсе заменены на иконки: серия в шапке, значок уровня и рекорды в рейтинге',
          en: 'The last emoji in the interface are now icons: the streak in the header, the level badge and records in the leaderboard',
        },
      },
    ],
  },
  {
    version: '1.32.0',
    date: '2026-08-19',
    title: { ru: 'Задания теперь обновляются', en: 'Quests now refresh' },
    items: [
      {
        text: {
          ru: 'Забрал награду — задание уходит, а на его место встаёт новое. Всего в пуле больше двадцати заданий',
          en: 'Claim a reward and the quest leaves, with a new one taking its place. The pool holds over twenty quests',
        },
      },
      {
        text: {
          ru: 'После получения награды слот отдыхает восемь часов — на плашке виден таймер до следующего задания',
          en: 'After a claim the slot rests for eight hours — the card shows a timer until the next quest',
        },
      },
      {
        text: {
          ru: 'Новые задания знакомят с функциями, которые сами по себе не находятся: повтор трат, поиск и дневной лимит',
          en: 'New quests introduce features you would not stumble upon: repeat spending, search and the daily limit',
        },
      },
    ],
  },
  {
    version: '1.31.0',
    date: '2026-08-18',
    title: { ru: 'Поиск по операциям', en: 'Transaction search' },
    items: [
      {
        text: {
          ru: 'В шапке Главной появился поиск. Находит по заметке, названию категории, тегу и сумме',
          en: 'Search now lives in the Home header. It finds transactions by note, category name, tag or amount',
        },
      },
      {
        text: {
          ru: 'Ищет по всей истории, а не только за выбранный период — платёж годичной давности найдётся сразу',
          en: 'It searches your whole history, not just the selected period — a payment from a year ago shows up right away',
        },
      },
      {
        text: {
          ru: 'Найденную операцию можно открыть на правку одним касанием',
          en: 'Tap a result to open it for editing',
        },
      },
    ],
  },
  {
    version: '1.30.0',
    date: '2026-08-18',
    title: { ru: 'Повтор трат и лимит на день', en: 'Repeat spending and a daily limit' },
    items: [
      {
        text: {
          ru: 'В форме появились подсказки «Повторить»: привычные траты вроде кофе или метро записываются в два касания вместо шести',
          en: 'The form now suggests Repeat: habitual spending like coffee or transit takes two taps instead of six',
        },
      },
      {
        text: {
          ru: 'На Главной видно, сколько можно потратить именно сегодня. Лимит пересчитывается каждый день: перерасход ужимает завтрашний, экономия расширяет',
          en: 'Home now shows how much you can spend today. The limit recalculates daily: overspending shrinks tomorrow, saving expands it',
        },
      },
      {
        text: {
          ru: 'Клавиатура суммы стала понятнее: у клавиш появились плашки, а калькулятор отделён от цифр',
          en: 'The amount keypad is clearer: keys now have surfaces and the calculator is visually separated from the digits',
        },
      },
    ],
  },
  {
    version: '1.29.0',
    date: '2026-08-18',
    title: { ru: 'Приложение стало заметно быстрее', en: 'Noticeably faster app' },
    items: [
      {
        text: {
          ru: 'Запись операций подряд больше не подтормаживает: десять записей подряд теперь идут в несколько раз легче, даже когда в истории уже тысячи операций',
          en: 'Recording transactions one after another no longer stutters — ten in a row are several times lighter, even with thousands already in your history',
        },
      },
      {
        text: {
          ru: 'Рейтинг защищён от накрутки: опыт теперь проверяется по реальным данным, а не принимается на веру',
          en: 'The leaderboard is protected from cheating: XP is now verified against real data instead of being taken on trust',
        },
      },
    ],
  },
  {
    version: '1.28.0',
    date: '2026-08-18',
    title: { ru: 'Новая нижняя панель', en: 'New bottom bar' },
    items: [
      {
        text: {
          ru: 'Нижняя панель теперь парит над экраном: полупрозрачная, с размытием и плавно ездящей подсветкой активной вкладки',
          en: 'The bottom bar now floats above the screen: translucent, blurred, with a highlight that glides between tabs',
        },
      },
      {
        text: {
          ru: 'Круглая кнопка «плюс» рядом с панелью — записать операцию можно с любой вкладки, а не только с Главной',
          en: 'A round plus button next to the bar — you can record a transaction from any tab, not just Home',
        },
      },
      {
        text: {
          ru: 'Расход и доход теперь переключаются прямо в форме записи — введённая сумма при этом сохраняется',
          en: 'Expense and income now switch right inside the form — the amount you typed is kept',
        },
      },
    ],
  },
  {
    version: '1.27.0',
    date: '2026-08-11',
    title: { ru: 'Новые иконки и жетоны наград', en: 'New icons and reward badges' },
    items: [
      {
        text: {
          ru: 'Иконок для категорий стало в четыре раза больше — 157 штук, разложенных по темам: еда, транспорт, дом, здоровье, досуг, семья, деньги',
          en: 'Four times more category icons — 157 of them, grouped by theme: food, transport, home, health, leisure, family, money',
        },
      },
      {
        text: {
          ru: 'Титулы и уровни получили настоящие жетоны с градиентом по редкости вместо букв и эмодзи',
          en: 'Titles and levels now have real badges with rarity gradients instead of letters and emoji',
        },
      },
      {
        text: {
          ru: 'В таблице лидеров у каждого игрока виден жетон его уровня',
          en: 'The leaderboard now shows each player’s level badge',
        },
      },
    ],
  },
  {
    version: '1.26.0',
    date: '2026-08-11',
    title: { ru: 'Быстрый старт для новичков', en: 'Quick start for newcomers' },
    items: [
      {
        text: {
          ru: 'Новый онбординг: три шага — доход, пара трат — и сразу прогноз, сколько останется к концу месяца',
          en: 'New onboarding: three steps — income, a couple of expenses — and an instant forecast of what’s left by month end',
        },
      },
      {
        text: {
          ru: 'В конце приложение подсказывает дневную планку трат, чтобы месяц закончился в плюсе',
          en: 'At the end the app suggests a daily spending line to finish the month in the black',
        },
      },
    ],
  },
  {
    version: '1.25.0',
    date: '2026-08-10',
    title: { ru: 'Лимиты за один тап и раздел «Активы»', en: 'One-tap limits and the Assets tab' },
    items: [
      {
        text: {
          ru: 'Лимиты теперь открываются первыми — это главное в планировании. И настраиваются одной кнопкой: приложение само расставит их по твоим средним тратам',
          en: 'Limits now open first — they’re the heart of planning. And one button sets them all up from your average spending',
        },
      },
      {
        text: {
          ru: 'Новая вкладка «Активы»: вклады, акции, крипта и подушка в одном месте — видно, сколько накоплено и сколько это приносит за год',
          en: 'New “Assets” tab: deposits, stocks, crypto and your cash cushion in one place — see how much you’ve saved and what it earns per year',
        },
      },
      {
        text: {
          ru: 'Встроенный калькулятор доходности: считает сложный процент с ежемесячными пополнениями и показывает реальную ставку (APY)',
          en: 'Built-in yield calculator: compound interest with monthly top-ups and the real effective rate (APY)',
        },
      },
    ],
  },
  {
    version: '1.24.0',
    date: '2026-08-10',
    title: { ru: 'Умные лимиты и титулы за выдержку', en: 'Smart limits and titles for persistence' },
    items: [
      {
        text: {
          ru: 'Лимиты стали живыми: прогресс расхода, остаток и сколько можно тратить в день до конца месяца',
          en: 'Limits came alive: spending progress, what’s left and how much you can spend per day until month end',
        },
      },
      {
        text: {
          ru: 'Не знаешь, какой лимит поставить? Приложение подскажет твой средний расход по категории — ставится в один тап',
          en: 'Not sure what limit to set? The app suggests your average spend per category — one tap to apply',
        },
      },
      {
        text: {
          ru: 'В бюджете появились дневной лимит и прогноз: сколько выйдет к концу месяца при текущем темпе',
          en: 'Budget now shows a daily allowance and a forecast of where you’ll land at the current pace',
        },
      },
      {
        text: {
          ru: 'Титулы уровня теперь и за выдержку: нужен не только уровень, но и рекорд ежедневной серии — от 5 дней до 80',
          en: 'Level titles now reward persistence: you need both the level and your best daily streak — from 5 days up to 80',
        },
      },
    ],
  },
  {
    version: '1.23.0',
    date: '2026-08-10',
    title: { ru: 'Титулы уровня и обновлённый магазин', en: 'Level titles and a refreshed shop' },
    items: [
      {
        text: {
          ru: 'Новый раздел «Титулы уровня»: за каждый из 10 уровней — уникальный титул. Надень его — и его увидят все в таблице лидеров',
          en: 'New “Level titles” section: each of the 10 levels unlocks a unique title. Equip it — and everyone will see it on the leaderboard',
        },
      },
      {
        text: {
          ru: 'В рейтинге теперь виден надетый титул каждого игрока — время флексить',
          en: 'The leaderboard now shows every player’s equipped title — time to flex',
        },
      },
      {
        text: {
          ru: 'Магазин стал спокойнее и чище: меньше пёстрых бейджей, аккуратные цены и отметки «надето»',
          en: 'The shop is calmer and cleaner: fewer flashy badges, tidy prices and “equipped” marks',
        },
      },
    ],
  },
  {
    version: '1.22.0',
    date: '2026-08-10',
    title: { ru: 'Планирование под рукой и уровни до 10', en: 'Planning at hand and levels up to 10' },
    items: [
      {
        text: {
          ru: 'Планирование теперь прямо на Главной, под балансом: получил зарплату — сразу распредели бюджет, лимиты и цели',
          en: 'Planning is now right on Home, under the balance: got your salary — set your budget, limits and goals right away',
        },
      },
      {
        text: {
          ru: 'Три новых уровня: Магистр финансов, Олигарх и Император — прокачивайся до 10-го',
          en: 'Three new levels: Master of Finance, Oligarch and Emperor — level up to 10',
        },
      },
      {
        text: {
          ru: 'В таблице лидеров у каждого игрока виден его статус, а в топ теперь попадает до 100 человек',
          en: 'The leaderboard now shows each player’s status, and the top now fits up to 100 players',
        },
      },
      {
        text: {
          ru: 'Магазин пополнился: акценты Лагуна, Золотой и Графит, титулы Инвестор, Акула бизнеса и Криптомагнат, рамки Изумруд и Неон',
          en: 'Shop restocked: Lagoon, Golden and Graphite accents, Investor, Business Shark and Crypto Tycoon titles, Emerald and Neon frames',
        },
      },
    ],
  },
  {
    version: '1.21.0',
    date: '2026-06-15',
    title: { ru: 'Новые задания', en: 'New quests' },
    items: [
      {
        text: {
          ru: 'Задания обновлены: подписка на канал, первая операция и 10 операций — за каждое XP и монеты',
          en: 'Quests refreshed: subscribe to the channel, first operation and 10 operations — XP and coins for each',
        },
      },
      {
        text: {
          ru: 'Новая секция «Спешел»: награды за приглашённых друзей — за 1, 3 и 5',
          en: 'New “Special” section: rewards for invited friends — for 1, 3 and 5',
        },
      },
    ],
  },
  {
    version: '1.20.0',
    date: '2026-06-14',
    title: { ru: 'Напоминания заходить', en: 'Daily reminders' },
    items: [
      {
        text: {
          ru: 'Бот раз в день вечером мягко напомнит записать траты — но только если ты в этот день не заходил',
          en: 'Once a day in the evening the bot gently reminds you to log expenses — only if you didn’t open the app that day',
        },
      },
      {
        text: {
          ru: 'Напоминания можно отключить в Настройках → Уведомления',
          en: 'Reminders can be turned off in Settings → Notifications',
        },
      },
    ],
  },
  {
    version: '1.19.0',
    date: '2026-06-14',
    title: { ru: 'Новое кольцо аналитики', en: 'A brand-new analytics ring' },
    items: [
      {
        text: {
          ru: 'Кольцо категорий пересобрано с нуля: чистый круг с суммой в центре, без иконок на ободке — больше ничего не наезжает и не вылезает за край',
          en: 'The category ring was rebuilt from scratch: a clean circle with the total in the center, no icons on the rim — nothing overlaps or spills off-screen anymore',
        },
      },
      {
        text: {
          ru: 'Категории теперь показаны аккуратной легендой-чипами под кольцом: иконка, название, сумма и процент',
          en: 'Categories now appear as a tidy chip legend under the ring: icon, name, amount and percentage',
        },
      },
    ],
  },
  {
    version: '1.18.1',
    date: '2026-06-14',
    title: { ru: 'Чистое кольцо категорий', en: 'A cleaner category ring' },
    items: [
      {
        text: {
          ru: 'Убрали соединительные линии в кольце аналитики — больше никакой «паутины» в центре, иконки стоят ровно по кругу',
          en: 'Removed the connector lines in the analytics ring — no more “web” in the center, icons sit evenly around the circle',
        },
      },
    ],
  },
  {
    version: '1.18.0',
    date: '2026-06-13',
    title: { ru: 'Аналитика в одном месте и чистое кольцо', en: 'Unified analytics & a cleaner chart' },
    items: [
      {
        text: {
          ru: 'Аналитика и Графики объединены: расходы, доходы, динамика и календарь — в одной вкладке',
          en: 'Analytics and Charts merged: expenses, income, trends and calendar in one tab',
        },
      },
      {
        text: {
          ru: 'Кольцо категорий больше не наезжает на края, в календаре появился режим «Оба», а в периоде — «Всё время»',
          en: 'The category ring no longer spills off-screen, the calendar gained a “Both” mode, and the period picker got “All time”',
        },
      },
      {
        text: {
          ru: 'Награды стали плитками: серия, магазин, рейтинг и De-Fi (скоро)',
          en: 'Rewards are tiles now: streak, shop, leaderboard and De-Fi (soon)',
        },
      },
    ],
  },
  {
    version: '1.17.0',
    date: '2026-06-12',
    title: { ru: 'Магазин кастомизации и витрина дня', en: 'Customization shop & daily deals' },
    items: [
      {
        text: {
          ru: 'Магазин переехал на отдельный экран: палитры, титулы и рамки — крупно и удобно',
          en: 'The shop moved to its own screen: palettes, titles and frames — big and convenient',
        },
      },
      {
        text: {
          ru: '«Витрина дня» — каждый день три предмета со скидкой −30%, обновляется автоматически',
          en: 'Daily deals — three items at −30% every day, refreshed automatically',
        },
      },
      {
        text: {
          ru: 'За каждого приглашённого друга — +25 XP и 10 монет, и теперь видно прямо в списке',
          en: 'Each invited friend now gives +25 XP and 10 coins, shown right in the list',
        },
      },
    ],
  },
  {
    version: '1.16.0',
    date: '2026-06-12',
    title: { ru: 'Безопасность и стабильность', en: 'Security & stability' },
    items: [
      {
        text: {
          ru: 'Под капотом усилили защиту аккаунта и данных',
          en: 'Hardened account and data protection under the hood',
        },
      },
      {
        text: {
          ru: 'Синхронизация стала надёжнее и аккуратнее проверяет данные',
          en: 'Sync is more reliable and validates data more carefully',
        },
      },
    ],
  },
  {
    version: '1.15.0',
    date: '2026-06-11',
    title: { ru: 'Новая вкладка «Награды» и свежий профиль', en: 'New Rewards tab & a fresh profile' },
    items: [
      {
        text: {
          ru: 'Вся геймификация переехала в отдельную вкладку «Награды»: уровень, задания, достижения и рейтинг — крупными плитками',
          en: 'All gamification moved to a dedicated Rewards tab: level, quests, achievements and ranking — as big tiles',
        },
      },
      {
        text: {
          ru: 'Профиль стал чище — только вы и ваши финансы; настройки теперь под шестерёнкой в шапке',
          en: 'Profile is cleaner now — just you and your finances; settings live under the gear in the header',
        },
      },
      {
        text: {
          ru: 'Обновили внешний вид и ускорили загрузку',
          en: 'Refreshed the look and made it load faster',
        },
      },
    ],
  },
  {
    version: '1.14.0',
    date: '2026-06-11',
    title: { ru: 'Финансовые задания', en: 'Finance quests' },
    items: [
      {
        text: {
          ru: 'Новые задания за реальные привычки: 5 разных категорий, неделя учёта подряд, достигнутая цель, месяц в рамках бюджета',
          en: 'New quests for real habits: 5 different categories, a week of logging in a row, a reached goal, a month within budget',
        },
      },
      {
        text: {
          ru: 'За них дают больше XP и монет — на косметику в «Достижениях»',
          en: 'They reward more XP and coins to spend on cosmetics in Achievements',
        },
      },
    ],
  },
  {
    version: '1.13.0',
    date: '2026-06-02',
    title: { ru: 'Данные на всех устройствах', en: 'Your data on every device' },
    items: [
      {
        text: {
          ru: 'Ваши операции и настройки теперь привязаны к Telegram-аккаунту — заходите с любого устройства и видите свои деньги',
          en: 'Your transactions and settings are now tied to your Telegram account — open from any device and your money is there',
        },
      },
      {
        text: {
          ru: 'Синхронизация идёт автоматически в фоне; последнее изменение выигрывает',
          en: 'Sync runs automatically in the background; the latest change wins',
        },
      },
      {
        text: {
          ru: 'На «Динамике» появился выбор счёта — суммы считаются по выбранной валюте, а не сваливаются в кучу',
          en: 'Charts now has an account switcher — amounts are computed per selected currency instead of being mixed',
        },
      },
    ],
  },
  {
    version: '1.12.0',
    date: '2026-06-02',
    title: { ru: 'Полный перевод на английский', en: 'Full English translation' },
    items: [
      {
        text: {
          ru: 'Всё приложение теперь переключается на английский — геймификация, достижения, задания и онбординг тоже',
          en: 'The whole app now switches to English — gamification, achievements, quests and onboarding included',
        },
      },
      {
        text: {
          ru: 'Названия уровней, наград и тексты заданий теперь локализованы',
          en: 'Level names, reward names and quest texts are now localized',
        },
      },
      {
        text: {
          ru: 'Даты, дни недели и формат чисел подстраиваются под выбранный язык',
          en: 'Dates, weekdays and number formats follow the chosen language',
        },
      },
    ],
  },
  {
    version: '1.11.1',
    date: '2026-06-01',
    title: { ru: 'Валюта целей и точные суммы', en: 'Goal currency and exact amounts' },
    items: [
      {
        text: {
          ru: 'У накопительной цели теперь своя валюта — выбираете при создании (€, ₴, $ …)',
          en: 'A savings goal now has its own currency — pick it when creating (€, ₴, $ …)',
        },
      },
      {
        text: {
          ru: 'В списке категорий сумма показывается в валюте операции: 80 € вместо 80 ₴',
          en: 'The category list shows the amount in the operation’s currency: 80 € instead of 80 ₴',
        },
      },
      {
        text: {
          ru: 'Итоги «Доходы/Расходы» на Главной разбиваются по валютам, а не складываются вперемешку',
          en: 'Income/Expense totals on Home are split by currency instead of mixed together',
        },
      },
      {
        text: {
          ru: 'Кнопки «+ / −» приподняли, чтобы не цеплялись за нижний край экрана',
          en: 'The + / − buttons were raised so they don’t catch the bottom edge',
        },
      },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-06-01',
    title: { ru: 'Мультивалютность', en: 'Multi-currency' },
    items: [
      {
        text: {
          ru: 'Выбирайте валюту прямо при добавлении операции — чип рядом с суммой',
          en: 'Pick a currency right when adding an operation — a chip next to the amount',
        },
      },
      {
        text: {
          ru: 'Гривна, евро, доллар и другие — каждая запись хранит свою валюту',
          en: 'Hryvnia, euro, dollar and more — each entry keeps its own currency',
        },
      },
      {
        text: {
          ru: 'Баланс автоматически разбивается по валютам, если они разные',
          en: 'The balance is automatically split by currency when they differ',
        },
      },
      {
        text: {
          ru: 'Выбор счёта на Главной и в Аналитике: баланс, категории, бюджеты и диаграммы — по одной валюте',
          en: 'Account picker on Home and Analytics: balance, categories, budgets and charts in a single currency',
        },
      },
    ],
  },
  {
    version: '1.10.1',
    date: '2026-06-01',
    title: { ru: 'Аналитика и календарь снова показывают суммы', en: 'Analytics and calendar show amounts again' },
    items: [
      {
        text: {
          ru: 'Исправили баг: при переключении на Аналитику или Календарь раздел иногда оставался пустым — суммы не показывались',
          en: 'Fixed a bug: switching to Analytics or Calendar sometimes left the section empty — amounts didn’t show',
        },
      },
      {
        text: {
          ru: 'Переключение вкладок стало надёжнее: контент больше не «прячется» за анимацией, если она не успела отыграть',
          en: 'Tab switching is more reliable: content no longer hides behind an animation that didn’t get to play',
        },
      },
    ],
  },
  {
    version: '1.10.0',
    date: '2026-06-01',
    title: { ru: 'Живые задания за использование приложения', en: 'Live quests for using the app' },
    items: [
      {
        text: {
          ru: 'Задания теперь про само приложение: загляни в Аналитику, переключи период, создай категорию, поставь цель — и получай награду',
          en: 'Quests are now about the app itself: check Analytics, switch the period, create a category, set a goal — and get rewarded',
        },
      },
      {
        text: {
          ru: 'Выполненное задание показывается с таймером и через 3 часа исчезает — на его месте открывается новое',
          en: 'A completed quest shows a timer and disappears after 3 hours — a new one opens in its place',
        },
      },
      {
        text: {
          ru: 'Список заданий больше не копит «Получено» — всегда есть свежее действие на день',
          en: 'The quest list no longer piles up “Claimed” — there’s always a fresh action for the day',
        },
      },
    ],
  },
  {
    version: '1.9.2',
    date: '2026-06-01',
    title: { ru: 'Диаграмма: иконки больше не наезжают', en: 'Chart: icons no longer overlap' },
    items: [
      {
        text: {
          ru: 'Мелкие доли (3%, 1%) на диаграмме доходов/расходов больше не слипаются вверху — иконки с процентами разнесены по углу',
          en: 'Small slices (3%, 1%) on the income/expense chart no longer clump at the top — percentage icons are spread by angle',
        },
      },
      {
        text: {
          ru: 'В плотном кластере каждая вторая иконка уходит на отдельный радиус — кружки гарантированно не пересекаются',
          en: 'In a dense cluster every other icon moves to a separate radius — the badges never intersect',
        },
      },
      {
        text: {
          ru: 'В таблице лидеров теперь попадают все, кто открыл приложение, а не только заходившие в профиль',
          en: 'The leaderboard now includes everyone who opened the app, not only those who visited the profile',
        },
      },
    ],
  },
  {
    version: '1.9.0',
    date: '2026-05-31',
    title: { ru: 'Цели на связи с балансом и листание на Главной', en: 'Goals linked to balance and swiping on Home' },
    items: [
      {
        text: {
          ru: 'Цель можно синхронизировать с балансом: добавил расход — в цели сразу убавилось, без ручных взносов',
          en: 'A goal can sync with your balance: add an expense and the goal drops right away, no manual contributions',
        },
      },
      {
        text: {
          ru: 'Если целей несколько — листай их свайпом прямо в шапке Главной (точки-индикатор снизу)',
          en: 'With several goals — swipe between them right in the Home header (dots indicator below)',
        },
      },
      {
        text: {
          ru: 'В шапке Главной подпись теперь «Цель» или «Дата» — по тому, что показано',
          en: 'The Home header caption now reads “Goal” or “Date” depending on what’s shown',
        },
      },
      {
        text: {
          ru: 'Диаграмма доходов/расходов: иконки ближе к кругу и больше не налезают на список',
          en: 'Income/expense chart: icons sit closer to the ring and no longer overlap the list',
        },
      },
    ],
  },
  {
    version: '1.8.2',
    date: '2026-05-31',
    title: { ru: 'Надёжная загрузка, точная подпись баланса и плавные вкладки', en: 'Reliable loading, precise balance label and smooth tabs' },
    items: [
      {
        text: {
          ru: 'Приложение больше не «зависает» при загрузке: если раздел не догрузился — авто-восстановление без ручного обновления',
          en: 'The app no longer hangs on load: if a section fails to load, it auto-recovers without a manual refresh',
        },
      },
      {
        text: {
          ru: 'Карточка баланса теперь подписана под выбранный период: «за день», «за неделю», «за год»',
          en: 'The balance card is now labeled by the chosen period: daily, weekly, yearly',
        },
      },
      {
        text: {
          ru: 'Вкладки переключаются плавнее — экраны прогреваются заранее, без подвисаний при первом заходе',
          en: 'Tabs switch more smoothly — screens are warmed up in advance, no stutter on first open',
        },
      },
    ],
  },
  {
    version: '1.8.1',
    date: '2026-05-31',
    title: { ru: 'Точные суммы в календаре', en: 'Exact amounts in the calendar' },
    items: [
      {
        text: {
          ru: 'Календарь больше не округляет: 4050 показывается как «+4050», а не «+4,1к»',
          en: 'The calendar no longer rounds: 4050 shows as “+4050”, not “+4.1k”',
        },
      },
      {
        text: {
          ru: '«к» включается только для крупных сумм (от 100 000)',
          en: 'The “k” suffix kicks in only for large amounts (from 100,000)',
        },
      },
    ],
  },
  {
    version: '1.8.0',
    date: '2026-05-31',
    title: { ru: 'Чистая Главная и настраиваемая шапка', en: 'Clean Home and a customizable header' },
    items: [
      {
        text: {
          ru: 'Шапка Главной показывает дату — строго и по делу',
          en: 'The Home header shows the date — clean and to the point',
        },
      },
      {
        text: {
          ru: 'Или прогресс к накопительной цели — выбор в Настройках',
          en: 'Or progress toward a savings goal — choose in Settings',
        },
      },
      {
        text: {
          ru: 'Убрали шкалу уровня с Главной — вся геймификация теперь в профиле',
          en: 'Removed the level bar from Home — all gamification now lives in the profile',
        },
      },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-05-31',
    title: { ru: 'Быстрее запускается', en: 'Faster startup' },
    items: [
      {
        text: {
          ru: 'Ускорили запуск: тяжёлые экраны и анимации грузятся по мере надобности',
          en: 'Sped up startup: heavy screens and animations load on demand',
        },
      },
      {
        text: {
          ru: 'Стартовый объём приложения заметно меньше — открывается шустрее',
          en: 'The initial app size is noticeably smaller — it opens quicker',
        },
      },
      {
        text: {
          ru: 'Убрали неиспользуемые библиотеки под капотом',
          en: 'Removed unused libraries under the hood',
        },
      },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-05-31',
    title: { ru: 'Английский, планирование и новые задания', en: 'English, planning and new quests' },
    items: [
      {
        text: {
          ru: 'Английский язык — переключатель в Настройках (Язык)',
          en: 'English language — a switch in Settings (Language)',
        },
      },
      {
        text: {
          ru: 'Планирование в профиле: общий бюджет, лимиты по категориям и накопительные цели',
          en: 'Planning in the profile: overall budget, per-category limits and savings goals',
        },
      },
      {
        text: {
          ru: 'Новые задания-цепочки: следующее открывается через 3 часа после прошлого',
          en: 'New quest chains: the next one opens 3 hours after the previous',
        },
      },
      {
        text: {
          ru: 'Таблица лидеров теперь с отдельным рейтингом по приглашённым друзьям',
          en: 'The leaderboard now has a separate ranking by invited friends',
        },
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-05-31',
    title: { ru: 'Таблица лидеров', en: 'Leaderboard' },
    items: [
      {
        text: {
          ru: 'Рейтинг участников по XP — соревнуйся со всеми в приложении',
          en: 'XP ranking of players — compete with everyone in the app',
        },
      },
      {
        text: {
          ru: 'Твоя статистика теперь закреплена за аккаунтом Telegram',
          en: 'Your stats are now tied to your Telegram account',
        },
      },
      {
        text: {
          ru: 'В рейтинге только XP и уровень — суммы доходов и расходов остаются приватными',
          en: 'Only XP and level are ranked — your income and expense amounts stay private',
        },
      },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-05-31',
    title: { ru: 'Календарь, демо-режим и операции задним числом', en: 'Calendar, demo mode and backdated operations' },
    items: [
      {
        text: {
          ru: 'Календарь в аналитике: под каждым днём — итог, с фильтром доход/расход/чистый итог',
          en: 'Calendar in analytics: a total under each day, with an income/expense/net filter',
        },
      },
      {
        text: {
          ru: 'Демо-режим: пример данных за 2 года, ваши реальные операции не меняются',
          en: 'Demo mode: 2 years of sample data, your real operations stay unchanged',
        },
      },
      {
        text: {
          ru: 'Операция задним числом теперь сразу видна — период сам наводится на её дату',
          en: 'A backdated operation is now visible right away — the period snaps to its date',
        },
      },
      {
        text: {
          ru: 'Починили реферальные ссылки-приглашения',
          en: 'Fixed referral invite links',
        },
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-05-31',
    title: { ru: 'Профиль и магазин наград', en: 'Profile and reward shop' },
    items: [
      {
        text: {
          ru: 'Профиль теперь — отдельная вкладка внизу',
          en: 'The profile is now a separate tab at the bottom',
        },
      },
      {
        text: {
          ru: 'Достижения: ежедневная серия и магазин косметики в одном месте',
          en: 'Achievements: daily streak and cosmetics shop in one place',
        },
      },
      {
        text: {
          ru: 'Палитры, титулы и рамки покупаются за монеты — копи на сериях и заданиях',
          en: 'Palettes, titles and frames are bought with coins — earn them from streaks and quests',
        },
      },
      {
        text: {
          ru: 'Чем выше рарность награды, тем выше цена',
          en: 'The rarer the reward, the higher the price',
        },
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-05-31',
    title: { ru: 'Дорога достижений', en: 'Achievements road' },
    items: [
      {
        text: {
          ru: 'Ежедневная серия: заходи каждый день за XP и монетами, держи стрик',
          en: 'Daily streak: come back every day for XP and coins, keep the streak',
        },
      },
      {
        text: {
          ru: 'Дорога достижений — открой её тапом по уровню в профиле',
          en: 'Achievements road — open it by tapping your level in the profile',
        },
      },
      {
        text: {
          ru: 'Акцентные палитры: перекрась всё приложение под себя',
          en: 'Accent palettes: recolor the whole app to your taste',
        },
      },
      {
        text: {
          ru: 'Титулы и рамки аватара с рарностью — открываются с ростом уровня',
          en: 'Titles and avatar frames with rarity — unlocked as your level grows',
        },
      },
      {
        text: {
          ru: 'Новые иконки по всему приложению (lucide)',
          en: 'New icons across the whole app (lucide)',
        },
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-05-31',
    title: { ru: 'Геймификация и рефералы', en: 'Gamification and referrals' },
    items: [
      {
        text: {
          ru: 'Задания: первая операция и приглашения друзей — за них XP и монеты',
          en: 'Quests: first operation and inviting friends — earn XP and coins',
        },
      },
      {
        text: {
          ru: 'Бейджи уровней и монеты в профиле',
          en: 'Level badges and coins in the profile',
        },
      },
      {
        text: {
          ru: 'В рефералах виден список тех, кто присоединился по ссылке',
          en: 'Referrals show a list of those who joined via your link',
        },
      },
      {
        text: {
          ru: 'Быстрый выбор валют: USD, EUR, UAH, остальные — в «Ещё»',
          en: 'Quick currency picker: USD, EUR, UAH, the rest under “More”',
        },
      },
      {
        text: {
          ru: 'Отзыв прямо из профиля — приходит разработчику',
          en: 'Feedback right from the profile — goes to the developer',
        },
      },
    ],
  },
]
