import { lazy, memo, Suspense, useCallback, useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { MessageCircle, Search, Target } from 'lucide-react'
import { BalanceCard } from '../components/BalanceCard'
import { PeriodSwitcher } from '../components/PeriodSwitcher'
import { CategoryList } from '../components/CategoryList'
import { BudgetBlock, type PlanTab } from '../components/home/BudgetBlock'
import { DueRecurring } from '../components/DueRecurring'
import { AccountSwitcher } from '../components/AccountSwitcher'
import { Avatar } from '../components/Avatar'
import {
  useStore,
  selectNetBalanceByCurrency,
  type Goal,
  type Transaction,
} from '../store/transactions'
import { useT } from '../lib/i18n'
import { formatDay, formatMoney, dayjs } from '../lib/format'
import { botCanWrite, hapticSelect, tg } from '../lib/telegram'
import type { Currency } from '../lib/currencies'
import { currencyAsked } from '../lib/currencyAsked'
import { remindAsked } from '../lib/remindAsked'
import { readPendingRelabel } from '../lib/relabelPending'
import { ONBOARDED_KEY, TOUR_EVENT } from '../lib/introKeys'
import { camp, markOnboarded, newcomer, tourForced } from '../lib/introGate'
import { lazyQuiet } from '../lib/lazyRetry'
import { setShownCurrency } from '../lib/shownCurrency'
import { todayDoorWaiting } from '../lib/season'
import { channelNudgeDue } from '../lib/channelNudge'
import { HOME_NUDGE_MIN_RECORDS, homeNudgeDue } from '../lib/homeNudge'
import { useNotifyFirst } from '../lib/notifyNudge'
import { useYearFirst } from '../lib/yearGate'
import { MASK } from '../lib/clarity'
import { LaterLane } from '../lib/TabLane'
import { daysIntoMonth } from '../lib/monthly'

// Планирование — та же ленивая шторка, что в Профиле (общий чанк).
const PlanningSheet = lazy(() =>
  import('../components/PlanningSheet').then((m) => ({ default: m.PlanningSheet })),
)
// «Твоя валюта — …?» для застрявших на долларе: таблица поясов и названия
// валют нужны лишь им, поэтому отдельным чанком.
// Карточка-костёр «Какая была последняя трата?» — тем, у кого записей нет.
// Не загрузилась — Главная живёт без неё: lazyRetry здесь перезагружал бы страницу по кругу.
const FirstRecord = lazyQuiet(() => import('../components/home/FirstRecord'), NoFirstRecord)
const CurrencyNudge = lazy(() => import('../components/home/CurrencyNudge'))
const RemindNudge = lazy(() => import('../components/home/RemindNudge'))
const AdventNudge = lazy(() => import('../components/home/AdventNudge'))
const ChannelNudge = lazy(() => import('../components/home/ChannelNudge'))
const HomeScreenNudge = lazy(() => import('../components/home/HomeScreenNudge'))
const NotifyNudge = lazy(() => import('../components/home/NotifyNudge'))
const ReconcileSheet = lazy(() => import('../components/home/ReconcileSheet'))
const MonthlyRecap = lazy(() => import('../components/MonthlyRecap'))
const YearCard = lazy(() => import('../components/year/YearCard'))

interface Props {
  onOpenProfile: () => void
  /** Открыть шторку правки операции — сама шторка живёт в App. */
  onEditTx: (t: Transaction) => void
  /** Новая операция — та же шторка, что у «+» (тап по балансу). */
  onAdd: () => void
  /** Первая трата с карточки-костра: сразу с категорией. */
  onFirst: (categoryId?: string) => void
  /** Новая операция сразу на «Доходе» и Магазин — из меню карточки баланса. */
  onAddIncome: () => void
  onOpenShop: () => void
  /** Открыть поиск по всей истории — шторка тоже живёт в App. */
  onOpenSearch: () => void
  /** Открыть ассистента: вопросы про свои деньги. */
  onOpenAssistant: () => void
  /** Адвент-календарь на «Прогрессе» (декабрь, окошко дня ждёт). */
  onOpenAdvent?: () => void
}

/**
 * Главная. Обёрнута в memo намеренно: состояние шторки добавления живёт в App,
 * и без этого каждое её открытие или закрытие перерисовывало бы весь список
 * категорий. Пропсы приходят стабильными (useCallback в App).
 */
export const HomePage = memo(function HomePage({ onOpenProfile, onEditTx, onAdd, onFirst, onAddIncome, onOpenShop, onOpenSearch, onOpenAssistant, onOpenAdvent }: Props) {
  // Планирование прямо с Главной: получил зарплату → сразу распределил бюджет.
  // Шторки Планирования и «Сверить баланс» живут в HomeSheets: их открытие и
  // закрытие перерисовывает только её, а не всю Главную (шапку, баланс, бюджет,
  // карточки) — раньше состояние шторок было здесь.
  const sheets = useRef<HomeSheetsApi | null>(null)
  const openPlanning = useCallback((tab: PlanTab = 'limits') => sheets.current?.planning(tab), [])
  const openReconcile = useCallback((currency: Currency) => sheets.current?.reconcile(currency), [])

  // Ни одной записи (и не демо), бюджета нет: «Задать бюджет месяца» без трат —
  // рано, главное здесь — первая трата (FirstRecord). На 320×568 строка бюджета
  // уводила её под панель вкладок.
  const noBudget = useStore((s) => !s.monthlyBudget)
  const demo = useStore((s) => s.demoMode)

  // Карточка первой траты. Появилась — и стоит, пока приложение открыто: после
  // записи костёр в ней разгорается. Поэтому «записей нет» её включает, а
  // выключает она сама (onGone: записи приехали из облака, показ закрыли).
  const none = useStore((s) => s.transactions.length === 0)
  const [asked, setAsked] = useState(campAsked)
  const [campOn, setCampOn] = useState(none || asked > 0)
  if (none && !campOn) setCampOn(true)
  const campGone = useCallback(() => {
    camp.replay = false
    setCampOn(false)
  }, [])
  // Настройки → «Пройти обучение».
  useEffect(() => {
    const again = () => {
      camp.replay = useStore.getState().transactions.length > 0
      camp.saved = null
      setAsked((n) => n + 1)
      setCampOn(true)
    }
    addEventListener(TOUR_EVENT, again)
    return () => removeEventListener(TOUR_EVENT, again)
  }, [])
  const fire = campOn && !demo

  return (
    <div className="pb-24">
      <Header onOpenProfile={onOpenProfile} onOpenSearch={onOpenSearch} onOpenAssistant={onOpenAssistant} />
      {!(fire && newcomer()) && <CurrencyNudgeGate />}
      <AccountSwitcher />
      <PeriodSwitcher />
      <BalanceCard onTap={onAdd} onIncome={onAddIncome} onReconcile={openReconcile} onShop={onOpenShop} />
      {/* Бюджет считает регулярные платежи по всей истории — следом за балансом и
          списком, а не в одной задаче с ними. */}
      <LaterLane>{!(fire && noBudget) && <BudgetBlock onOpen={openPlanning} />}</LaterLane>
      {/* Ниже героя: карточка появляется после первой записи и не должна
          сдвигать только что обновившийся баланс. */}
      {fire ? (
        // Одна просьба за раз: пока стоит костёр, остальные карточки ждут.
        <Suspense fallback={null}>
          <FirstRecord key={asked} onAdd={onFirst} onGone={campGone} />
        </Suspense>
      ) : (
        <>
          <RemindNudgeGate />
          <YearOr>
            <AdventNudgeGate onOpen={onOpenAdvent} />
            <NotifyNudgeGate />
            <HomeScreenNudgeGate />
            <ChannelNudgeGate />
            <RecapGate />
          </YearOr>
        </>
      )}
      {/* Не LaterLane: оплаченная строка с живой кнопкой осталась бы на экране,
          и второе касание записало бы платёж ещё раз. */}
      <DueRecurring />
      <CategoryList onEditTx={onEditTx} />
      <HomeSheets api={sheets} />
    </div>
  )
})

/** Файл карточки не загрузился: записи появились — остальные карточки Главной возвращаются. */
function NoFirstRecord({ onGone }: { onAdd: (categoryId?: string) => void; onGone: () => void }) {
  const some = useStore((s) => s.transactions.length > 0)
  useEffect(() => {
    setShownCurrency(null)
    if (!some) return
    markOnboarded()
    onGone()
  }, [some, onGone])
  return null
}

/** Попросили показать карточку по ссылке (?startapp=tour) — при запуске. */
function campAsked(): number {
  if (!tourForced()) return 0
  camp.replay = useStore.getState().transactions.length > 0
  return 1
}

interface HomeSheetsApi {
  planning: (tab: PlanTab) => void
  reconcile: (currency: Currency) => void
}

/**
 * Шторки Главной: Планирование и «Сверить баланс». Каждая монтируется при первом
 * открытии и остаётся (анимация закрытия). Открывают их через `api` — так
 * состояние шторок не поднимается в HomePage.
 */
function HomeSheets({ api }: { api: MutableRefObject<HomeSheetsApi | null> }) {
  const track = useStore((s) => s.track)
  const [planningOpen, setPlanningOpen] = useState(false)
  const [planningTab, setPlanningTab] = useState<PlanTab>('limits')
  const seenPlanning = useRef(false)
  if (planningOpen) seenPlanning.current = true

  // «Сверить баланс» — шторка монтируется при первом открытии и остаётся.
  const [reconcile, setReconcile] = useState<{ open: boolean; currency: Currency | null }>({ open: false, currency: null })

  api.current = {
    planning: (tab) => {
      track('open_planning')
      setPlanningTab(tab)
      setPlanningOpen(true)
    },
    reconcile: (currency) => setReconcile({ open: true, currency }),
  }

  return (
    <Suspense fallback={null}>
      {reconcile.currency && (
        <ReconcileSheet open={reconcile.open} currency={reconcile.currency} onClose={() => setReconcile((r) => ({ ...r, open: false }))} />
      )}
      {seenPlanning.current && (
        <PlanningSheet open={planningOpen} initialTab={planningTab} onClose={() => setPlanningOpen(false)} />
      )}
    </Suspense>
  )
}

/**
 * Показывать ли вопрос про валюту. Дёшево и в стартовом чанке: доллар основной,
 * не демо, быстрый старт пройден (иначе вопрос задаёт он сам) и ещё не
 * спрашивали. Пока человек отвечает на второй вопрос — про перенос записей, —
 * карточка держится, хотя валюта уже не доллар.
 */
function CurrencyNudgeGate() {
  const currency = useStore((s) => s.currency)
  const usd = useStore((s) => s.currency === 'USD' && !s.demoMode)
  const [inFlow, setInFlow] = useState(false)
  // Вопрос о переносе записей, оставшийся без ответа (здесь или в Настройках),
  // ждёт на Главной: уйти с экрана — не ответ.
  const [pending] = useState(readPendingRelabel)
  const waiting = pending && pending.to === currency ? pending : null
  if (!inFlow && !waiting && (!usd || currencyAsked() || !onboarded())) return null
  return (
    <Suspense fallback={null}>
      <CurrencyNudge onFlow={setInFlow} pending={waiting} />
    </Suspense>
  )
}

/**
 * «Напоминать вечером?» — тем, кому бот не может написать (открыли по ссылке,
 * Start не нажимали), когда записи уже есть. Дёшево и в стартовом чанке; сама
 * карточка — ленивая. Вопрос о валюте важнее: две карточки сразу — много.
 */
/**
 * Декабрь: окошко адвента ждёт — карточка над категориями. Дёшево и в
 * стартовом чанке: только проверка даты и списка окошек, сама карточка ленивая.
 * Без записей не показываем (новичок сначала проходит обучение).
 */
function AdventNudgeGate({ onOpen }: { onOpen?: () => void }) {
  const waiting = useStore((s) => !s.demoMode && s.transactions.length > 0 && todayDoorWaiting(s.advent))
  if (!waiting || !onOpen) return null
  return (
    <Suspense fallback={null}>
      <AdventNudge onOpen={onOpen} />
    </Suspense>
  )
}

/**
 * «Канал обновлений» — тем, кто уже пишет (3+ записи), в Telegram и не в демо.
 * Одна карточка за раз: пока ждёт окошко адвента, вопрос о валюте, о
 * напоминаниях или об итоге недели, канал молчит. Проверка подписки — в самой
 * карточке (ленивая).
 */
function ChannelNudgeGate() {
  const eligible = useStore((s) => !s.demoMode && s.transactions.length >= 3 && !todayDoorWaiting(s.advent))
  const currencyFirst = useStore((s) => s.currency === 'USD' && !s.demoMode) && !currencyAsked()
  const remindFirst = useStore((s) => s.remindersEnabled) && !botCanWrite() && !remindAsked()
  const homeFirst = useStore((s) => s.transactions.length >= HOME_NUDGE_MIN_RECORDS) && homeNudgeDue()
  const notifyFirst = useNotifyFirst()
  if (!eligible || currencyFirst || remindFirst || homeFirst || notifyFirst || !tg.isInTelegram || !onboarded() || !channelNudgeDue()) return null
  return (
    <Suspense fallback={null}>
      <ChannelNudge />
    </Suspense>
  )
}

/**
 * «Кошель на главный экран» — тем, кто уже пользуется (5+ записей), в Telegram.
 * Раньше канала: ярлык возвращает человека сам, без сообщений. Умеет ли телефон
 * и стоит ли ярлык, спрашивает сама карточка (ленивая) — и молчит, если да.
 */
function HomeScreenNudgeGate() {
  const eligible = useStore((s) => !s.demoMode && s.transactions.length >= HOME_NUDGE_MIN_RECORDS && !todayDoorWaiting(s.advent))
  const currencyFirst = useStore((s) => s.currency === 'USD' && !s.demoMode) && !currencyAsked()
  const remindFirst = useStore((s) => s.remindersEnabled) && !botCanWrite() && !remindAsked()
  const notifyFirst = useNotifyFirst()
  if (!eligible || currencyFirst || remindFirst || notifyFirst || !tg.isInTelegram || !onboarded() || !homeNudgeDue()) return null
  return (
    <Suspense fallback={null}>
      <HomeScreenNudge />
    </Suspense>
  )
}

/**
 * «Присылать итог недели?» (2.16) — тем, у кого напоминания выключены (уже при
 * запуске: сразу после «Не нужно» второй вопрос навязчив), а записи есть в двух
 * разных днях. Итог по воскресеньям теперь идёт и без напоминаний. Раньше иконки
 * и канала; есть ли выбор на сервере, спрашивает сама карточка (ленивая).
 */
function NotifyNudgeGate() {
  const due = useNotifyFirst()
  const doorFirst = useStore((s) => todayDoorWaiting(s.advent))
  const currencyFirst = useStore((s) => s.currency === 'USD' && !s.demoMode) && !currencyAsked()
  if (!due || doorFirst || currencyFirst || !tg.isInTelegram || !onboarded()) return null
  return (
    <Suspense fallback={null}>
      <NotifyNudge />
    </Suspense>
  )
}

function RemindNudgeGate() {
  const eligible = useStore((s) => s.remindersEnabled && !s.demoMode && s.transactions.length > 0)
  const currencyFirst = useStore((s) => s.currency === 'USD' && !s.demoMode) && !currencyAsked()
  if (!eligible || currencyFirst || !tg.isInTelegram || botCanWrite() || remindAsked() || !onboarded()) return null
  return (
    <Suspense fallback={null}>
      <RemindNudge />
    </Suspense>
  )
}

/** Итоги года — с 27 декабря по 20 января, пока не открыли; остальные карточки ждут. */
function YearOr({ children }: { children: ReactNode }) {
  const year = useYearFirst()
  if (!year || !onboarded()) return children
  return (
    <Suspense fallback={null}>
      <YearCard year={year} />
    </Suspense>
  )
}

/** Итоги прошлого месяца — первые десять дней нового: в двадцатых числах это уже не новость. */
function RecapGate() {
  if (daysIntoMonth(Date.now()) > 10) return null
  return (
    <Suspense fallback={null}>
      <MonthlyRecap />
    </Suspense>
  )
}

function onboarded(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_KEY) === '1'
  } catch {
    return false
  }
}

function Header({
  onOpenProfile,
  onOpenSearch,
  onOpenAssistant,
}: {
  onOpenProfile: () => void
  onOpenSearch: () => void
  onOpenAssistant: () => void
}) {
  const mode = useStore((s) => s.homeHeaderMode)
  const goals = useStore((s) => s.goals)
  const currency = useStore((s) => s.currency)
  const t = useT()

  // В режиме «цель» показываем цели (можно свайпать), если они есть; иначе дата.
  const showGoals = mode === 'goal' && goals.length > 0

  return (
    <div className="px-4 pb-2 pt-5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {showGoals ? <GoalCarousel goals={goals} currency={currency} /> : <DateHeader />}
        </div>
        {/* Ассистент — обычная нейтральная кнопка рядом с поиском. Искорки и
            брендовая заливка — штамп «ИИ-фичи», а бренд-цвет в 2.0 положен только
            главному действию. Иконка чата честнее: это разговор про деньги. */}
        <button
          onClick={() => { hapticSelect(); onOpenAssistant() }}
          aria-label={t('ai.open')}
          data-tour="assistant"
          className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-ink-muted shadow-soft dark:shadow-soft-dark"
        >
          <MessageCircle size={18} strokeWidth={2.4} />
        </button>
        <button
          onClick={() => { hapticSelect(); onOpenSearch() }}
          aria-label={t('search.open')}
          className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-ink-muted shadow-soft dark:shadow-soft-dark"
        >
          <Search size={18} strokeWidth={2.4} />
        </button>
        <Avatar size={40} onClick={onOpenProfile} />
      </div>
    </div>
  )
}

/** Дата в шапке: «Среда, 21 мая» (с большой буквы); уже 360 px — «Ср, 21 мая». Не влезла — день с месяцем уходят вниз вместе. */
function DateHeader() {
  const now = dayjs()
  const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
  return (
    <div className="text-[17px] font-bold leading-tight text-ink">
      <span className="min-[360px]:hidden">{up(now.format('dd'))}, </span>
      <span className="hidden min-[360px]:inline">{up(now.format('dddd'))}, </span>
      <span className="whitespace-nowrap">{formatDay(now)}</span>
    </div>
  )
}

/**
 * Карусель целей в шапке: показывает выбранную цель, между несколькими целями
 * можно листать свайпом влево/вправо (плюс точки-индикатор). Выбор сохраняется
 * в `homeHeaderGoalId`, чтобы при следующем заходе показалась та же цель.
 */
function GoalCarousel({ goals, currency }: { goals: Goal[]; currency: Currency }) {
  const goalId = useStore((s) => s.homeHeaderGoalId)
  const setGoalId = useStore((s) => s.setHomeHeaderGoalId)
  const netByCur = useStore(selectNetBalanceByCurrency)

  const selected = Math.max(0, goals.findIndex((g) => g.id === goalId))
  const [index, setIndex] = useState(selected)
  const [dir, setDir] = useState(0)
  const startX = useRef(0)

  const idx = Math.min(index, goals.length - 1)
  const goal = goals[idx]
  const multiple = goals.length > 1

  const go = (next: number) => {
    if (!multiple) return
    const clamped = (next + goals.length) % goals.length
    if (clamped === idx) return
    setDir(next > idx ? 1 : -1)
    setIndex(clamped)
    setGoalId(goals[clamped].id)
    hapticSelect()
  }

  return (
    <div
      className="mt-0.5"
      // Свой жест листания целей — свайп по экрану здесь не перехватывает.
      data-swipe-ignore
      onTouchStart={(e) => { startX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - startX.current
        if (Math.abs(dx) > 40) go(dx < 0 ? idx + 1 : idx - 1)
      }}
    >
      {/* Смена цели — CSS-сдвиг в сторону свайпа. Раньше здесь был framer с
          initial: opacity 0 и mode="wait": при остановленном rAF цель могла
          остаться невидимой — а это данные (накоплено / сумма). */}
      <div key={goal.id} className={dir > 0 ? 'tab-in-r' : dir < 0 ? 'tab-in-l' : undefined}>
        <GoalBody goal={goal} currency={currency} netByCur={netByCur} />
      </div>

      {multiple && (
        <div className="mt-1.5 flex gap-1">
          {goals.map((g, i) => (
            <span
              key={g.id}
              className={`h-1 rounded-full transition-all duration-300 ${i === idx ? 'w-4 bg-brand-500' : 'w-1 bg-ink-subtle/30'}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/** Тело цели: название + прогресс-бар «накоплено из суммы». */
function GoalBody({ goal, currency, netByCur }: { goal: Goal; currency: Currency; netByCur: Record<string, number> }) {
  const cur = goal.currency ?? currency
  // Для синхронизированной цели «накоплено» = баланс по валюте цели (не уходит в минус).
  const saved = goal.syncBalance ? Math.max(0, netByCur[cur] ?? 0) : goal.saved
  const pct = goal.target > 0 ? Math.min(100, (saved / goal.target) * 100) : 0
  return (
    <div>
      {/* goal.icon в данных — эмодзи (раньше всем целям ставился 🎯). Не рисуем
          его, а показываем иконку: так чистыми становятся и уже созданные цели. */}
      <div className="flex min-w-0 items-center gap-1.5 text-base font-bold text-ink">
        <Target size={16} strokeWidth={2.2} className="shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
        <span className="line-clamp-2 min-w-0 break-words leading-tight" {...MASK}>{goal.title}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken">
          <div className="fill-x h-full rounded-full bg-brand-500 transition-transform duration-500" style={{ transform: `translateX(${pct - 100}%)` }} />
        </div>
        <span className="shrink-0 text-[11px] font-semibold tabular text-ink-muted">{Math.round(pct)}%</span>
      </div>
      <div className="mt-0.5 text-[11px] tabular text-ink-subtle">
        <span className="whitespace-nowrap">{formatMoney(saved, cur)} /</span>{' '}
        <span className="whitespace-nowrap">{formatMoney(goal.target, cur)}</span>
      </div>
    </div>
  )
}
