import { useState } from 'react'
import type { ReactNode } from 'react'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import {
  ChevronDown,
  Home,
  PlusCircle,
  LayoutGrid,
  PieChart,
  Target,
  Trophy,
  CheckCircle2,
  Users,
  Link2,
  Settings as SettingsIcon,
  Lock,
} from 'lucide-react'
import { hapticSelect } from '../lib/telegram'
import { useStore } from '../store/transactions'
import type { Lang } from '../lib/i18n'

interface Props {
  open: boolean
  onClose: () => void
}

interface GuideSection {
  id: string
  icon: ReactNode
  title: string
  items: string[]
}

const GUIDE: Record<Lang, { title: string; subtitle: string; sections: GuideSection[] }> = {
  ru: {
    title: 'Гайд по приложению',
    subtitle: 'Всё, что умеет Кошель',
    sections: [
      {
        id: 'home',
        icon: <Home size={18} strokeWidth={2.2} />,
        title: 'Главная',
        items: [
          'Карточка баланса показывает доходы, расходы и итог за выбранный период.',
          'Переключатель периода сверху: день, неделя, месяц, год, всё время.',
          'Если записи в разных валютах\u00A0— баланс автоматически разбивается по валютам.',
          'Новая запись\u00A0— круглая «+» внизу справа или нажатие на карточку баланса.',
          'Аватар в правом верхнем углу открывает профиль.',
          'Баланс не совпадает с картой? Выбери период «За всё время» и нажми «Сверить» на карточке баланса\u00A0— разница запишется одной корректировкой, которую Аналитика не учитывает.',
          'В шапке можно показывать дату или прогресс к накопительной цели (выбор\u00A0— в Настройках). Если целей несколько, листай их свайпом.',
        ],
      },
      {
        id: 'add',
        icon: <PlusCircle size={18} strokeWidth={2.2} />,
        title: 'Новая запись',
        items: [
          'Нажми «+» внизу справа или карточку баланса на Главной, вверху шторки выбери «Расход» или «Доход».',
          'Наверху\u00A0— карточка будущей записи: она окрашивается в цвет категории, в ней сумма, валюта, день и заметка.',
          'Набери сумму и выбери категорию\u00A0— все категории видны сразу, частые впереди. Зажми категорию и перетащи, чтобы поменять порядок.',
          'Зелёная клавиша с галочкой\u00A0— «Записать». Знаки калькулятора\u00A0— за клавишей «±×». Свайп вниз по клавиатуре её прячет.',
          'Чип валюты на карточке\u00A0— каждая запись хранит свою валюту (₴, €, $ …). Чип дня\u00A0— сегодня, вчера или любая дата; приложение само наведёт период на эту дату, чтобы запись не «пропала».',
        ],
      },
      {
        id: 'cats',
        icon: <LayoutGrid size={18} strokeWidth={2.2} />,
        title: 'Категории и счета',
        items: [
          'Список категорий на Главной\u00A0— сумма по каждой за период, в валюте записей.',
          'Нажми на категорию\u00A0— раскроются её записи.',
          'Счёт = валюта. Если есть записи в нескольких валютах, вверху появляется переключатель «Все / валюты».',
          'Выбор счёта фильтрует баланс, категории, бюджеты и диаграммы\u00A0— показывает одну валюту.',
          'Свои категории добавляются и редактируются в Настройках.',
        ],
      },
      {
        id: 'analytics',
        icon: <PieChart size={18} strokeWidth={2.2} />,
        title: 'Аналитика',
        items: [
          'Сверху\u00A0— линия этого месяца рядом с прошлым: сколько потрачено, больше это или меньше и\u00A0почему. Проведи пальцем по графику\u00A0— увидишь сумму на любой день.',
          'Находки\u00A0— то, что легко не заметить: привычки, дорогие выходные, выросший чек. Листай вбок.',
          'Категории\u00A0— шары: чем больше ушло, тем крупнее. Нажми\u00A0— откроются полгода и записи.',
          'Календарь: нажми на день\u00A0— увидишь его записи. Рядом\u00A0— весь год одной картой.',
          '«А если»: потяни ползунок и посмотри, сколько сэкономишь за год, если тратить меньше.',
          'Месяц закончился\u00A0— на Главной и первой карточкой в «Находках» ждут его итоги: короткая история с картинками.',
          'Внизу\u00A0— «Спроси Кошель»: ассистент отвечает на вопросы о твоих деньгах.',
        ],
      },
      {
        id: 'planning',
        icon: <Target size={18} strokeWidth={2.2} />,
        title: 'Планирование',
        items: [
          'Открывается кнопкой «Планирование» в профиле или строкой бюджета на Главной.',
          'Бюджет\u00A0— общий месячный лимит и прогресс расхода за текущий месяц.',
          'Лимиты\u00A0— лимит на каждую категорию, с предупреждением при превышении.',
          'Цели\u00A0— накопительные цели, у каждой своя валюта.',
          'Долги\u00A0— в Профиле: кто должен тебе и кому должен ты. Бот напомнит в день срока, на баланс долги не влияют.',
          'Цель можно синхронизировать с балансом: тогда «накоплено» считается автоматически из доходов/расходов.',
        ],
      },
      {
        id: 'profile',
        icon: <Trophy size={18} strokeWidth={2.2} />,
        title: 'Прогресс и награды',
        items: [
          'Всё про игру\u00A0— на вкладке «Прогресс»: уровень, «Путь», серия, задания, рейтинг, титулы и магазин.',
          'Уровень и опыт (XP) растут за записи. Всего уровней 30.',
          '«Путь» показывает, где ты, какой титул следующий и какие рамки и обложки впереди. В Магазине их не купить.',
          '«Неделя»\u00A0— награды за 3, 5 и 7 дней с записями и небольшое испытание. Каждый понедельник заново.',
          'Монеты зарабатываются за ежедневную серию и задания, тратятся в магазине наград.',
          '«Серия дня»: запиши трату или нажми на плитку\u00A0— день засчитан. За дни подряд\u00A0— подарки.',
          'В декабре вместо серии\u00A0— новогодний адвент-календарь: окошко дня открывается на «Прогрессе», засчитывает день серии и дарит монеты, опыт и вещи новогодней коллекции. Пропущенное можно открыть позже за монеты, а 1 января за 24 окошка открывается главный подарок.',
          'Магазин\u00A0— косметика: палитры (перекрашивают приложение), обложки карты, эффекты, титулы и рамки аватара.',
        ],
      },
      {
        id: 'quests',
        icon: <CheckCircle2 size={18} strokeWidth={2.2} />,
        title: 'Задания',
        items: [
          'Задания про само приложение: загляни в Аналитику, переключи период, создай категорию, поставь цель.',
          'За выполнение\u00A0— XP и монеты, награда забирается кнопкой.',
          'Через 8 часов после получения награды на место задания встаёт следующее\u00A0— список всегда свежий.',
        ],
      },
      {
        id: 'leaderboard',
        icon: <Users size={18} strokeWidth={2.2} />,
        title: 'Рейтинг',
        items: [
          'Три вкладки: «Всё время»\u00A0— по XP, «Неделя»\u00A0— все начинают с нуля каждый понедельник, «Друзья»\u00A0— кто больше пригласил.',
          'Статистика привязана к твоему Telegram-аккаунту.',
          'В рейтинг уходят только опыт, уровень и очки. Суммы доходов и расходов никто не видит.',
        ],
      },
      {
        id: 'referrals',
        icon: <Link2 size={18} strokeWidth={2.2} />,
        title: 'Друзья',
        items: [
          'На «Прогрессе», в блоке «Друзья»,\u00A0— твоя ссылка-приглашение.',
          'Друг засчитывается, когда по твоей ссылке пришёл новый человек и сделал первую запись,\u00A0— тогда и награда.',
          'Там же виден список тех, кто уже присоединился.',
        ],
      },
      {
        id: 'settings',
        icon: <SettingsIcon size={18} strokeWidth={2.2} />,
        title: 'Настройки',
        items: [
          'Язык (русский / английский) и основная валюта\u00A0— любая из 92, с поиском по стране, названию или коду.',
          'Сменил основную валюту\u00A0— Кошель предложит перенести старые записи (суммы не пересчитываются, меняется только валюта).',
          'Напоминания записать траты\u00A0— вечером или в свой час. Включаются здесь или в боте командой /reminders.',
          'Тема: тёмная (по умолчанию), светлая или «Авто»\u00A0— как в Telegram.',
          'Шапка Главной (дата / цель), лимиты по категориям, свои категории, подсказка, как записать трату.',
          'Демо-режим: пример данных за 2 года\u00A0— твои записи при этом не меняются.',
          '«Удалить все записи» стирает доходы и расходы насовсем. Бюджет, цели, долги и свои категории остаются.',
        ],
      },
      {
        id: 'privacy',
        icon: <Lock size={18} strokeWidth={2.2} />,
        // Формулировка обязана быть точной. Здесь дважды успевало устареть:
        // сначала появилась облачная копия, потом запись сообщением боту, а
        // текст всё ещё обещал, что операции не покидают устройство.
        title: 'Приватность',
        items: [
          'Операции хранятся на устройстве и в облаке за твоим Telegram-аккаунтом\u00A0— чтобы не пропасть при смене телефона.',
          'В рейтинг уходит только геймификация: XP, уровень, монеты. Сумм там нет.',
          'Боту можно писать словами: он записывает траты и отвечает на вопросы о деньгах, а ассистент в приложении отвечает на вопросы. Для ответов в Google Gemini уходят сам вопрос, последние вопросы разговора и итоги\u00A0— суммы по дням, неделям, месяцам и категориям, бюджет, лимиты и цели. Сам список операций с датами и заметками не уходит. Скоро в Кошель+ бот будет понимать и голосовые, и фото чеков\u00A0— их Gemini получит целиком.',
        ],
      },
    ],
  },
  en: {
    title: 'App guide',
    subtitle: 'Everything Koshel can do',
    sections: [
      {
        id: 'home',
        icon: <Home size={18} strokeWidth={2.2} />,
        title: 'Home',
        items: [
          'The balance card shows income, expenses and the total for the selected period.',
          'Period switcher on top: day, week, month, year, all time.',
          'If entries use different currencies, the balance is split by currency automatically.',
          'To add an entry, tap the round “+” (bottom right) or the balance card.',
          'The avatar in the top right opens your profile.',
          'Balance doesn’t match your card? Pick “All time” and tap “Reconcile” on the balance card\u00A0— the difference is recorded as one adjustment that Analytics ignores.',
          'The header can show the date or progress towards a savings goal (set in Settings). Swipe to switch between several goals.',
        ],
      },
      {
        id: 'add',
        icon: <PlusCircle size={18} strokeWidth={2.2} />,
        title: 'Adding an entry',
        items: [
          'Tap “+” (bottom right) or the balance card on Home, then pick Expense or Income at the top of the sheet.',
          'On top is a card of the entry you’re making: it takes the category colour and holds the amount, currency, day and note.',
          'Type the amount and pick a category\u00A0— all categories are visible, frequent ones first. Hold a category and drag it to reorder.',
          'The green key with a check is Save. Calculator signs are behind “±×”. Swipe down on the keypad to hide it.',
          'The currency chip on the card\u00A0— each entry keeps its own currency (₴, €, $ …). The day chip\u00A0— today, yesterday or any date; the app focuses the period on it so the entry doesn’t disappear.',
        ],
      },
      {
        id: 'cats',
        icon: <LayoutGrid size={18} strokeWidth={2.2} />,
        title: 'Categories & accounts',
        items: [
          'The category list on Home shows the total per category for the period, in the entry’s currency.',
          'Tap a category to expand its entries.',
          'An account = a currency. If you have entries in several currencies, an “All / currencies” switcher appears on top.',
          'Selecting an account filters the balance, categories, budgets and charts to a single currency.',
          'Custom categories are added and edited in Settings.',
        ],
      },
      {
        id: 'analytics',
        icon: <PieChart size={18} strokeWidth={2.2} />,
        title: 'Analytics',
        items: [
          'At the top\u00A0— this month’s line next to the last one: how much you spent, whether it’s more or less and why. Slide a finger along the chart to see any day.',
          'Did you notice?\u00A0— easy-to-miss things: habits, pricey weekends, a growing bill. Swipe sideways.',
          'Categories are balls: the more you spent, the bigger the ball. Tap one for six months of it and its entries.',
          'Calendar: tap a day to see its entries. Next to it\u00A0— the whole year on one map.',
          '“What if”: drag the slider to see how much you’d save in a year by spending less.',
          'When a month ends, its recap waits on Home and as the first card among the finds\u00A0— a short story with pictures.',
          'At the bottom\u00A0— Ask Koshel: the assistant answers questions about your money.',
        ],
      },
      {
        id: 'planning',
        icon: <Target size={18} strokeWidth={2.2} />,
        title: 'Planning',
        items: [
          'Opened with the “Planning” button in the profile or the budget row on Home.',
          'Budget\u00A0— a total monthly limit and this month’s spending progress.',
          'Limits\u00A0— a limit per category, with a warning when exceeded.',
          'Goals\u00A0— savings goals, each with its own currency.',
          'Debts\u00A0— in Profile: who owes you and whom you owe. The bot reminds you on the due date; debts don’t change your balance.',
          'A goal can be synced with the balance: then “saved” is calculated automatically from income/expenses.',
        ],
      },
      {
        id: 'profile',
        icon: <Trophy size={18} strokeWidth={2.2} />,
        title: 'Progress & rewards',
        items: [
          'Everything game-related lives on the Progress tab: level, “Path”, streak, quests, leaderboard, titles and the shop.',
          'Level and XP grow with the entries you add. There are 30 levels.',
          '“Path” shows where you are, which title is next and which frames and covers are ahead. You can’t buy them in the Shop.',
          '“This week”\u00A0— rewards for 3, 5 and 7 days with entries, plus a small challenge. Fresh every Monday.',
          'Coins are earned via the daily streak and quests, and spent in the rewards shop.',
          'Daily streak: log an expense or tap the tile\u00A0— the day counts. Days in a row bring gifts.',
          'In December the streak becomes a New Year advent calendar: today’s window on Progress counts as a streak day and gives coins, XP and New Year collection items. A missed window can be opened later for coins, and on January 1 the grand prize opens for 24 windows.',
          'Shop\u00A0— cosmetics: palettes (recolor the app), card covers, effects, titles and avatar frames.',
        ],
      },
      {
        id: 'quests',
        icon: <CheckCircle2 size={18} strokeWidth={2.2} />,
        title: 'Quests',
        items: [
          'Quests are about the app itself: open Analytics, switch the period, create a category, set a goal.',
          'Completing them gives XP and coins, claimed with a button.',
          '8 hours after you claim a reward, the next quest takes its place\u00A0— the list always stays fresh.',
        ],
      },
      {
        id: 'leaderboard',
        icon: <Users size={18} strokeWidth={2.2} />,
        title: 'Leaderboard',
        items: [
          'Three tabs: “All time” is by XP, “Week” starts everyone from zero every Monday, “Friends” shows who invited the most.',
          'Stats are tied to your Telegram account.',
          'Only gamification goes into the ranking\u00A0— income and expense amounts stay private.',
        ],
      },
      {
        id: 'referrals',
        icon: <Link2 size={18} strokeWidth={2.2} />,
        title: 'Friends',
        items: [
          'Your invite link is on Progress, in the “Friends” block.',
          'A friend counts once a new person joins via your link and makes their first entry\u00A0— that’s when the reward comes.',
          'The list of people who already joined is shown there too.',
        ],
      },
      {
        id: 'settings',
        icon: <SettingsIcon size={18} strokeWidth={2.2} />,
        title: 'Settings',
        items: [
          'Language (Russian / English) and the main currency\u00A0— any of 92, searchable by country, name or code.',
          'Changed the main currency? Koshel offers to move your old entries (amounts aren’t converted, only the currency changes).',
          'Evening reminders to log expenses\u00A0— turn them on or off here or in the bot with /reminders.',
          'Theme: dark (default), light or “Auto”\u00A0— follows Telegram.',
          'Home header (date / goal), per-category limits, custom categories, a refresher on logging an expense.',
          'Demo mode: sample data for 2 years\u00A0— your real entries are not affected.',
          '“Delete all entries” erases income and expenses for good. Budget, goals, debts and your categories stay.',
        ],
      },
      {
        id: 'privacy',
        icon: <Lock size={18} strokeWidth={2.2} />,
        title: 'Privacy',
        items: [
          'Entries live on your device and in the cloud behind your Telegram account, so they survive a change of phone.',
          'Only gamification goes to the leaderboard: XP, level, coins. No amounts.',
          'You can just write to the bot: it records expenses and answers questions about your money, and the in-app assistant answers questions. For answers, Google Gemini receives the question itself, your recent questions and your totals\u00A0— sums by day, week, month and category, budget, limits and goals. The list of individual entries with dates and notes is not sent. Soon, with Koshel+, the bot will understand voice messages and receipt photos too\u00A0— Gemini will receive them as is.',
        ],
      },
    ],
  },
}

export function GuideSheet({ open, onClose }: Props) {
  const lang = useStore((s) => s.lang)
  const guide = GUIDE[lang] ?? GUIDE.ru
  // По умолчанию открыта первая секция.
  const [openId, setOpenId] = useState<string | null>(guide.sections[0]?.id ?? null)

  const toggle = (id: string) => {
    hapticSelect()
    setOpenId((cur) => (cur === id ? null : id))
  }

  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" maxHeight="92vh" padBottom={0}>
      <SheetHeader title={guide.title} subtitle={guide.subtitle} onClose={onClose} />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-1">
        {/* 2.0: одна группа с линиями вместо одиннадцати карточек, иконки
            нейтральные. 2.1: раскрытие плавное — высота едет через
            grid-template-rows (.reveal), текст при этом всё время в DOM и в
            конечном состоянии виден без всякого JS. */}
        <div className="card grouped overflow-hidden">
          {guide.sections.map((s) => {
            const isOpen = openId === s.id
            return (
              <div key={s.id} className="row flex-col items-stretch pl-0">
                <button
                  onClick={() => toggle(s.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center pl-4 text-left transition-colors active:bg-surface-sunken"
                >
                  <span className="mr-3 flex w-5 shrink-0 justify-center text-ink-subtle [&>svg]:h-[18px] [&>svg]:w-[18px]">
                    {s.icon}
                  </span>
                  <span className="row-main">
                    <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">{s.title}</span>
                    <ChevronDown
                      size={18}
                      strokeWidth={2.2}
                      className={`-mr-1 shrink-0 text-ink-subtle transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>

                <div className="reveal" data-open={isOpen} aria-hidden={!isOpen}>
                  <div>
                    <ul className="flex flex-col gap-2 pb-4 pl-12 pr-4">
                      {s.items.map((item, i) => (
                        <li key={i} className="flex gap-2 text-[14px] leading-relaxed text-ink-muted">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-ink-subtle" />
                          <span className="min-w-0 text-pretty">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </BottomSheet>
  )
}
