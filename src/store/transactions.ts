import { create } from 'zustand'
import { persist, type PersistStorage, type StorageValue } from 'zustand/middleware'
import dayjs, { type Dayjs } from 'dayjs'
import type { CategoryKind, Category } from './categories'
import { DEFAULT_CATEGORIES, getCategory } from './categories'
import type { Currency } from '../lib/currencies'
import { type StreakState, effectiveStreak } from '../lib/streak'
import { freezesLeft } from '../lib/season'
import { type StreakCredit, type StreakPatch, type StreakSlice, creditToday } from '../lib/streakCredit'
import { BOT_ID_PREFIX, IMPORT_ID_PREFIX } from '../../shared/stamp'
import { XP_PER_REFERRAL, xpRecords } from '../../shared/xp'
import {
  DEFAULT_EQUIPPED,
  DEFAULT_OWNED,
  getReward,
  rewardPrice,
  discountedPrice,
  type RewardKind,
} from '../lib/rewards'
import { computeXp, levelFor } from '../lib/levels'
import { demoTransactions } from '../lib/demo'
import type { Lang } from '../lib/i18n'
import { tg } from '../lib/telegram'
import { DAY_MS, localDayKey, parseDay } from '../lib/day'
import { buildRecurring, type Recurring } from '../lib/recurring'
import { cleanManual, fixedOfMonth, type FixedMonth, type ManualRecur } from '../../shared/recurring'
import { buildMonthlySummary, previousMonthBounds, type MonthlySummary } from '../lib/monthly'
import { dedupeKey } from '../../shared/dedupe'
import { formatDay, setFormatLocale } from '../lib/format'
import { withLane } from '../lib/storeLane'

/** Язык по умолчанию: из Telegram (ru → русский, иначе английский). */
function initialLang(): Lang {
  const code = tg.user?.language_code ?? ''
  return code.startsWith('ru') ? 'ru' : code ? 'en' : 'ru'
}

/** Накопительная цель (для вкладки «Цели» в планировании). */
/**
 * Актив в разделе «Инвестиции и сбережения»: вклад, брокерский счёт, крипта,
 * подушка на чёрный день. Учитывается отдельно от операций — на доходы/расходы
 * и бюджеты не влияет, это витрина накопленного капитала.
 */
export interface Investment {
  id: string
  title: string
  /** Вложенная сумма. */
  amount: number
  /** Ожидаемая годовая доходность, % (0 — для подушки/сейфа). */
  rate: number
  /** Тип актива — только для иконки и группировки. */
  kind: InvestmentKind
  currency: Currency
  createdAt: number
}

export type InvestmentKind = 'deposit' | 'stocks' | 'crypto' | 'cash' | 'other'

/**
 * Долг (2.15): дал в долг или взял. Как и активы, живёт отдельно от операций —
 * на баланс, бюджеты и аналитику не влияет: это памятка «кто кому сколько»,
 * а не трата. Возвраты копятся в `repaid`; вернули всё — долг закрыт.
 */
export interface Debt {
  id: string
  /** lent — должны мне; borrowed — должен я. */
  dir: 'lent' | 'borrowed'
  person: string
  amount: number
  /** Сколько уже вернули. */
  repaid: number
  currency: Currency
  /** Когда дали (ISO-момент). */
  date: string
  /** Срок возврата 'ГГГГ-ММ-ДД' — в этот день напомнит бот. */
  due?: string
  note?: string
  /** Момент закрытия (вернули всё или простили). */
  closedAt?: number
}

/** Служебное бюджета (2.18). Месяцы — 'YYYY-MM' по местным часам. */
export interface BudgetMeta {
  /** День ('YYYY-MM-DD'), когда бюджет поставили с нуля; нет — давно. */
  from?: string
  /** Перенесённый остаток: +v к бюджету месяца m. */
  carry?: { m: string; v: number }
  /** Последний месяц, итог которого показан и решён. */
  closed?: string
}

/** Служебное бюджета из недоверенного блоба: лишнее и не того типа — прочь. */
export function cleanBudgetMeta(x: unknown): BudgetMeta {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {}
  const r = x as Record<string, unknown>
  const out: BudgetMeta = {}
  if (typeof r.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.from)) out.from = r.from
  if (typeof r.closed === 'string' && /^\d{4}-\d{2}$/.test(r.closed)) out.closed = r.closed
  const c = r.carry as Record<string, unknown> | undefined
  if (c && typeof c === 'object' && typeof c.m === 'string' && /^\d{4}-\d{2}$/.test(c.m) && typeof c.v === 'number' && c.v > 0 && c.v <= MAX_MONEY) {
    out.carry = { m: c.m, v: c.v }
  }
  return out
}

/** Бюджет этого месяца с перенесённым остатком (0 — бюджета нет). */
export function effectiveBudget(s: { monthlyBudget: number; budgetMeta: BudgetMeta }, now = Date.now()): number {
  if (!(s.monthlyBudget > 0)) return 0
  const c = s.budgetMeta?.carry
  return s.monthlyBudget + (c && c.m === dayjs(now).format('YYYY-MM') ? c.v : 0)
}

export interface Goal {
  id: string
  title: string
  /** Сколько нужно накопить. */
  target: number
  /** Сколько уже отложено (ручной режим; для syncBalance не используется). */
  saved: number
  /** Эмодзи-иконка. */
  icon: string
  createdAt: number
  /**
   * Синхронизация с общим балансом: если true, «накоплено» = текущий общий
   * баланс (доходы − расходы за всё время), а не ручные взносы. Полезно для
   * цели «накопить N»: добавил расход — в цели тоже убавилось.
   */
  syncBalance?: boolean
  /**
   * Валюта цели. Если не задана (старые цели) — глобальная s.currency.
   * Для синхронизированной цели баланс считается по операциям этой валюты.
   */
  currency?: Currency
}

export interface Transaction {
  id: string
  type: CategoryKind
  amount: number
  /** Валюта операции. Если не задана — используется глобальная s.currency. */
  currency?: Currency
  categoryId: string
  note?: string
  tags?: string[]
  /** ISO date string */
  date: string
  /**
   * Корректировка «Сверить баланс» (2.15): разница между записанным и реальным
   * остатком. В балансе и списке есть, в Аналитике, подсказках и итогах месяца —
   * нет (это не трата и не доход, а поправка учёта).
   */
  adjust?: true
}

export type ChartStyle = 'compact' | 'icons'
/**
 * Тема. 'system' — как в Telegram (или в системе вне его). До 2.8 это значение
 * называлось 'auto' и было умолчанием; миграция v18 переводит старое 'auto' на
 * тёмную, поэтому выбор «Авто» в 2.8 пишется новым словом — иначе снимок старого
 * клиента с 'auto' (его умолчанием) затёр бы сознательный выбор при слиянии.
 * Незнакомое значение (в т. ч. старое 'auto') читается как 'system'.
 */
export type ThemeMode = 'dark' | 'light' | 'system'

/** Что показывать в подзаголовке шапки «Главной». */
export type HomeHeaderMode = 'date' | 'goal'

export type PeriodMode = 'day' | 'week' | 'month' | 'year' | 'all' | 'range'

export interface Period {
  mode: PeriodMode
  /** Опорная дата (ISO yyyy-mm-dd) для day/week/month/year */
  anchor: string
  /** Для mode === 'range' */
  rangeStart?: string
  rangeEnd?: string
}

export interface State {
  transactions: Transaction[]
  /** Активный период просмотра */
  period: Period
  currency: Currency
  /** Donut chart presentation */
  chartStyle: ChartStyle
  /** Monthly limits per expense category id. 0/undefined = no limit */
  budgets: Record<string, number>
  /** Тема: 'dark' (по умолчанию с 2.8), 'light' или 'system' — как в Telegram. */
  themeMode: ThemeMode
  /** Пользовательские категории */
  customCategories: Category[]
  /** Бонусный XP (рефералы, задания) поверх активности. */
  bonusXp: number
  /** Игровая валюта «монеты» — награда за задания (под косметический магазин). */
  coins: number
  /**
   * День (YYYY-MM-DD), за который уже начислены монеты за запись операции —
   * RECORD_COINS один раз в день, в который человек что-то записал.
   */
  coinDay: string | null
  /** Сколько рефералов уже «оплачено» фикс-наградой (для доначисления за новых). */
  rewardedReferrals: number
  /** ID заданий, награда за которые уже забрана (Claim). */
  claimedQuests: string[]
  /** Ежедневная серия (стрик) — ретеншн-движок. */
  streak: StreakState
  /**
   * Адвент-календарь (2.12): открытые окошки — '2026-12-05', позже за монеты —
   * '2026-12-05:late', главный подарок — '2026-final'. См. lib/season.ts.
   */
  advent: string[]
  /**
   * Забранные награды «Пути» и «Недели» (v24): 'l:11' — за уровень,
   * 'w:2027-01-04:5' — отметка недели, ':c' — её испытание. Строками — облако
   * сливает объединением; выдаёт lib/prizes одним патчем, повтор по ключу — ничего.
   */
  prizes: string[]
  /** Надетые косметические награды: акцент, титул, рамка аватара, обложка карты, эффект записи. */
  equipped: { accent: string; title: string; frame: string; card: string; effect: string }
  /** Купленные (доступные к надеванию) награды. */
  owned: string[]
  /**
   * Демо-режим: финансовые экраны показывают сгенерированный набор за ~2 года
   * вместо реальных транзакций. Реальные данные при этом не трогаются.
   */
  demoMode: boolean
  /** Язык интерфейса (ru/en). */
  lang: Lang
  /** Время (epoch ms) получения награды за задание — для цепочки квестов. */
  questClaims: Record<string, number>
  /** Общий месячный бюджет (0 = не задан). */
  monthlyBudget: number
  /** Служебное бюджета (2.18): с какого дня, перенос остатка, закрытый месяц. */
  budgetMeta: BudgetMeta
  /** Накопительные цели. */
  goals: Goal[]
  /** Инвестиции и сбережения (витрина капитала, на бюджеты не влияет). */
  investments: Investment[]
  /** Долги: кто кому сколько (на баланс не влияют). */
  debts: Debt[]
  /** Регулярные платежи, отмеченные вручную («Повторяется каждый месяц»). */
  recurringManual: ManualRecur[]
  /**
   * Валюты быстрого выбора в форме операции (до 3).
   * Пустой массив = подобрать автоматически по данным (`selectQuickCurrencies`).
   */
  quickCurrencies: Currency[]
  /**
   * Порядок категорий в шторке записи (2.14), id обоих видов вперемешку. Пусто
   * или нет id этого вида — порядок «умный»: частые за 90 дней впереди
   * (`lib/categoryOrder`). Задаётся перетаскиванием плиток в шторке.
   */
  categoryOrder: string[]
  /** Содержимое шапки «Главной»: дата или прогресс к цели. */
  homeHeaderMode: HomeHeaderMode
  /** Выбранная цель для шапки (если homeHeaderMode === 'goal'). */
  homeHeaderGoalId: string | null
  /**
   * Счётчики действий пользователя в приложении (движок заданий-вовлечения):
   * сколько раз заходил в разделы / пользовался функциями. Ключи — строковые
   * имена событий (visit_analytics, add_category, set_budget …).
   */
  events: Record<string, number>
  /** Валюта последней записанной операции — открывается в форме по умолчанию. */
  lastTxCurrency: Currency
  /**
   * Выбранный «счёт» для Аналитики = валюта. null → «Все счета» (суммы по
   * валютам складываются как есть, прежнее поведение). Если задан — Аналитика
   * (диаграмма, категории, по дням, календарь) показывает только операции этой
   * валюты, а суммы корректны (без смешивания валют).
   */
  account: Currency | null
  /**
   * Ежедневные напоминания от бота («Есть ли транзакции сегодня?»). По умолчанию
   * включены; источник правды для рассылки — KV воркера (флаг шлётся при
   * переключении). Поле едет в облачном блобе, чтобы тумблер синкался между устройствами.
   */
  remindersEnabled: boolean
}

interface Actions {
  /** Добавить операцию как есть (быстрый старт); возвращает её id. */
  addTransaction: (t: Omit<Transaction, 'id'>) => string
  updateTransaction: (id: string, patch: Partial<Omit<Transaction, 'id'>>) => void
  /**
   * Записать операцию из формы одним изменением стора. `editingId` = null —
   * создание новой, иначе правка существующей. См. реализацию: раньше форма
   * дёргала три действия подряд, и одно сохранение стоило три полных прохода
   * подписчиков и три записи на диск.
   */
  commitTransaction: (
    t: Omit<Transaction, 'id'>,
    editingId: string | null,
    opts?: {
      /** Сдвинуть период на дату операции, если она вне видимого (по умолчанию да). */
      focus?: boolean
      /**
       * Засчитать день серии записей (по умолчанию да). Слив бота — false: его
       * записи засчитывает refreshStreak по моменту сообщения.
       */
      streak?: boolean
      /** Момент создания (запись бота — момент сообщения): из него хвост id. */
      createdAt?: number
      /** Запись от бота: id с приставкой bot_ (shared/stamp, BOT_ID_PREFIX). */
      bot?: boolean
    },
  ) => string
  removeTransaction: (id: string) => void
  /**
   * Вернуть удалённую операцию как была — с тем же id («Вернуть» в тосте после
   * удаления). Если такая уже есть, ничего не делает.
   */
  restoreTransaction: (t: Transaction) => void
  /**
   * «Отменить» сразу после записи: убрать новую операцию и, если она была
   * первой за день, забрать назад монеты за неё и вернуть прежний coinDay —
   * иначе запись-отмена-запись приносила бы монеты, а следующая настоящая
   * запись за день оставалась без них.
   */
  undoCommit: (
    id: string,
    refund: {
      coins: number
      coinDay: string | null
      /** Снять день серии, засчитанный этой записью (lib/streakHistory: undoCreditPatch). */
      streak?: (s: Omit<StreakSlice, 'transactions' | 'owned'>) => StreakPatch | null
    } | null,
  ) => void
  /**
   * Добавить операции из файла. Только ДОБАВЛЯЕТ и никогда не заменяет: файл
   * может оказаться чужим, подменять им историю было бы разрушительно.
   * Повторы (тот же день, сумма, категория и заметка) пропускаются.
   */
  importTransactions: (rows: Omit<Transaction, 'id'>[]) => { added: number; duplicates: number }
  setPeriodMode: (mode: PeriodMode) => void
  shiftPeriod: (delta: number) => void
  setRange: (start: string, end: string) => void
  /**
   * Навести период просмотра на конкретную дату (для добавления операций
   * «задним числом» — чтобы новая операция сразу попадала в видимый период).
   */
  focusPeriodOn: (dateISO: string) => void
  setCurrency: (c: State['currency']) => void
  /**
   * Перенести записи из одной валюты в другую — без пересчёта, меняется только
   * код. Для тех, кто начал вести учёт не в той валюте: кофе за 300 гривен,
   * записанный как 300 $. Вместе с операциями — цели и активы. Возвращает, что
   * поменялось, — для «Вернуть».
   */
  relabelCurrency: (from: Currency, to: Currency) => RelabelResult
  /** Отменить перенос: вернуть затронутым записям прежнюю валюту. */
  undoRelabel: (r: RelabelResult) => void
  setChartStyle: (s: ChartStyle) => void
  setBudget: (categoryId: string, amount: number) => void
  setThemeMode: (m: ThemeMode) => void
  addCategory: (c: Omit<Category, 'id' | 'custom'>) => void
  updateCategory: (id: string, patch: Partial<Omit<Category, 'id' | 'custom'>>) => void
  removeCategory: (id: string) => void
  /**
   * Сверить баланс: записать корректировку так, чтобы баланс за всё время в
   * этой валюте стал `target`. Без монет и заданий. null — сверять нечего.
   */
  reconcileBalance: (target: number, currency: Currency, note: string) => { id: string; delta: number } | null
  /** Новый порядок категорий одного вида (полный список его id); другой вид не трогается. */
  setCategoryOrder: (ids: string[]) => void
  clearAll: () => void
  /** Включить/выключить демо-режим (не затрагивает реальные транзакции). */
  setDemoMode: (on: boolean) => void
  /** Включить/выключить ежедневные напоминания от бота. */
  setRemindersEnabled: (on: boolean) => void
  /** Сменить язык интерфейса. */
  setLang: (lang: Lang) => void
  /** Задать общий месячный бюджет (0 = снять). */
  setMonthlyBudget: (amount: number) => void
  /**
   * Итог прошлого месяца решён (2.18): остаток перенести на этот месяц
   * (`carry`), отложить в цель (`goalId` + `amount`) или просто закрыть.
   */
  closeBudgetMonth: (m: string, how: { carry?: number; goalId?: string; amount?: number }) => void
  /** Создать накопительную цель. */
  addGoal: (g: { title: string; target: number; icon?: string; syncBalance?: boolean; currency?: Currency }) => void
  /** Обновить цель. */
  updateGoal: (id: string, patch: Partial<Pick<Goal, 'title' | 'target' | 'saved' | 'icon' | 'syncBalance' | 'currency'>>) => void
  /** Удалить цель. */
  removeGoal: (id: string) => void
  /** Добавить актив в «Инвестиции и сбережения». */
  addInvestment: (i: { title: string; amount: number; rate?: number; kind?: InvestmentKind; currency?: Currency }) => void
  /** Изменить актив. */
  updateInvestment: (id: string, patch: Partial<Pick<Investment, 'title' | 'amount' | 'rate' | 'kind' | 'currency'>>) => void
  /** Удалить актив. */
  removeInvestment: (id: string) => void
  addDebt: (d: { dir: Debt['dir']; person: string; amount: number; currency?: Currency; due?: string; note?: string }) => void
  /** Записать возврат (часть или всё). Вернули всё — долг закрывается. */
  repayDebt: (id: string, amount: number) => void
  /** Закрыть целиком (вернули остаток) или открыть снова. */
  setDebtClosed: (id: string, closed: boolean) => void
  removeDebt: (id: string) => void
  /** Вернуть удалённый долг (тост «Отменить»). */
  restoreDebt: (d: Debt) => void
  /** Отметить операцию регулярным платежом (каждый месяц в тот же день). */
  addManualRecurring: (r: Omit<ManualRecur, 'id' | 'createdAt'>) => ManualRecur
  /** Убрать ручной платёж (вернуть — `restoreManualRecurring`). */
  removeManualRecurring: (id: string) => void
  restoreManualRecurring: (r: ManualRecur) => void
  /** Внести взнос в цель (delta может быть отрицательным). */
  contributeGoal: (id: string, delta: number) => void
  /** Задать содержимое шапки «Главной». */
  setHomeHeaderMode: (mode: HomeHeaderMode) => void
  /** Выбрать цель для шапки «Главной». */
  setHomeHeaderGoalId: (id: string | null) => void
  /**
   * Отметить действие-вовлечение (зашёл в раздел, воспользовался функцией).
   * Инкрементит счётчик `events[event]` — на этом строятся задания за
   * использование приложения. Идемпотентность не нужна: для целей важен факт ≥1.
   */
  /** Запомнить валюту последней записанной операции. */
  setLastTxCurrency: (c: Currency) => void
  /** Выбрать «счёт» (валюту) для Аналитики; null = все валюты вместе. */
  setAccount: (c: Currency | null) => void
  track: (event: string) => void
  /** Начислить бонусный XP (рефералы/задания). */
  addXp: (amount: number) => void
  /** Начислить монеты. */
  addCoins: (amount: number) => void
  /**
   * Забрать награду за задание (идемпотентно): помечает задание выполненным
   * и начисляет XP + монеты. Повторный вызов с тем же id ничего не делает.
   */
  /** `reward` — вещь, которая выдаётся вместе с XP (титул особого задания). */
  claimQuest: (id: string, xp: number, coins: number, reward?: string) => void
  /**
   * Привести серию записей к истории (lib/streakHistory: refreshStreakPatch) —
   * после загрузки, облака и записей бота. Идемпотентна. Возвращает засчитанный
   * сегодня день (с наградой), если он засчитан сейчас.
   */
  refreshStreak: () => Promise<StreakCredit | null>
  /**
   * Забрать день серии касанием плитки (как до 2.16). Тот же засчёт, что у первой
   * записи дня (creditToday): что раньше — касание или запись, — то и засчитывает.
   * null — сегодня уже засчитано.
   */
  claimDailyStreak: () => StreakCredit | null
  /**
   * Задать валюту быстрого выбора в слот 0..2. Первый вызов фиксирует текущий
   * автоподбор, дальше правится только выбранный слот.
   */
  setQuickCurrency: (slot: number, code: Currency) => void
  /** Надеть косметическую награду (акцент/титул/рамка/обложка/эффект). */
  equipReward: (kind: RewardKind, id: string) => void
  /**
   * Купить награду за монеты. `priceOverride` — скидочная цена витрины дня
   * (зажимается в диапазон [скидка, полная цена] для защиты от подмены из UI).
   * Возвращает true при успехе, false если уже куплена/не найдена/не хватает монет.
   */
  buyReward: (id: string, priceOverride?: number) => boolean
  /**
   * Выдать награду бесплатно (титул за уровень / персональный подарок).
   * Идемпотентно; для source='level' проверяет достижение уровня.
   * Возвращает true, если награда добавлена в owned.
   */
  grantReward: (id: string) => boolean
  /**
   * Сверить число рефералов с уже оплаченными и доначислить фикс-награду
   * (REF_REWARD) за новых. Идемпотентно: повторный вызов с тем же count — no-op.
   */
  reconcileReferralRewards: (count: number) => void
}

// Хвост id — момент создания (Date.now() в base36): по нему облачный синк
// узнаёт записи, сделанные после последней синхронизации (lib/syncMerge.ts).
// Формат не менять без правки там.
const cuid = (at = Date.now()) => Math.random().toString(36).slice(2) + at.toString(36)

/**
 * Засчитанный последней записью день серии — для тоста записи (lib/recordToast).
 * Не поле стора: это итог одного действия, его не сохраняют и не синхронизируют.
 */
let lastCredit: StreakCredit | null = null
/** Забрать итог засчёта последней commitTransaction (один раз). */
export function takeStreakCredit(): StreakCredit | null {
  const c = lastCredit
  lastCredit = null
  return c
}

/** Что перенёс relabelCurrency: id затронутых записей — для «Вернуть». */
export interface RelabelResult {
  from: Currency
  to: Currency
  tx: string[]
  goals: string[]
  investments: string[]
}

/** Запасные валюты, если у человека ещё нет операций в разных валютах. */
const FALLBACK_QUICK: Currency[] = ['USD', 'EUR', 'UAH']

/**
 * Автоподбор быстрых валют: сначала та, что выбрана в настройках, затем те,
 * что реально встречаются в операциях, затем запасные. Так у человека с одной
 * рублёвой валютой в форме сразу рубль, а не чужие USD/EUR/UAH.
 */
function quickCurrenciesOf(s: State): Currency[] {
  const list: Currency[] = [s.currency]
  for (const t of s.transactions) {
    if (t.currency && !list.includes(t.currency)) list.push(t.currency)
    if (list.length >= 3) break
  }
  for (const c of FALLBACK_QUICK) {
    if (list.length >= 3) break
    if (!list.includes(c)) list.push(c)
  }
  return list.slice(0, 3)
}

/** Фикс-награда за каждого присоединившегося реферала. */
export const REF_REWARD = { xp: XP_PER_REFERRAL, coins: 10 } as const

/**
 * Монеты за день с записью (2.1). Раньше монеты шли только за серию и за
 * задания: задания кончаются, и после первого месяца копилось ~150 в месяц —
 * легендарная вещь из магазина оказывалась целью на полгода. Записи — главная
 * привычка приложения, за неё и платим.
 */
export const RECORD_COINS = 2

/** Инкремент счётчика события вовлечения (для заданий «за использование»). */
const bumpEvent = (events: Record<string, number>, key: string): Record<string, number> => ({
  ...events,
  [key]: (events[key] ?? 0) + 1,
})

const todayISO = () => dayjs().format('YYYY-MM-DD')

export const UNIT: Record<Exclude<PeriodMode, 'all' | 'range'>, dayjs.ManipulateType> = {
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
}

/* ---------- Нормализация данных при загрузке ---------- */

/**
 * localStorage целиком доступен пользователю: снимок можно испортить руками или
 * получить битым после сбоя записи. Раньше он попадал в приложение как есть — и
 * мог уронить экран, а через облачный синк уехать на другие устройства.
 *
 * Главный принцип здесь — НЕ ТЕРЯТЬ данные. Числа чиним (зажимаем в разумные
 * границы), контейнеры не того типа заменяем пустыми, а выбрасываем только те
 * операции, с которыми экран всё равно не отрисуется: без id, без категории,
 * с нечисловой суммой. Всё остальное проходит как есть.
 *
 * Локальную накрутку монет это не предотвращает (данные принадлежат человеку) —
 * от неё защищает потолок XP на воркере, см. handleProfile.
 */
const MAX_MONEY = 1e15

function clampNumber(x: unknown, min: number, max: number, fallback: number): number {
  const n = Number(x)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function isUsableTransaction(t: unknown): boolean {
  if (!t || typeof t !== 'object') return false
  const x = t as Record<string, unknown>
  return (
    typeof x.id === 'string' &&
    (x.type === 'income' || x.type === 'expense') &&
    typeof x.categoryId === 'string' &&
    typeof x.date === 'string' &&
    Number.isFinite(Number(x.amount))
  )
}

/** Куда девать операции удалённой категории — «Прочее» своего вида. */
const FALLBACK_CATEGORY = { income: 'other_in', expense: 'other' } as const

function sanitizePersisted(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {}
  const s = { ...(raw as Record<string, unknown>) }

  if (Array.isArray(s.transactions)) {
    // Категории, которые вообще существуют: встроенные плюс пользовательские.
    // Удаление пользовательской категории раньше оставляло операции сиротами:
    // из кольца они пропадали (там перебор идёт ПО категориям), а сумма в
    // центре их всё равно включала — проценты не сходились в сто.
    const known = new Set(DEFAULT_CATEGORIES.map((c) => c.id))
    if (Array.isArray(s.customCategories)) {
      for (const c of s.customCategories as { id?: unknown }[]) if (typeof c?.id === 'string') known.add(c.id)
    }
    s.transactions = (s.transactions as unknown[])
      .filter(isUsableTransaction)
      .map((t) => {
        const x = t as Record<string, unknown>
        const amount = clampNumber(x.amount, 0, MAX_MONEY, 0)
        const categoryId = known.has(x.categoryId as string)
          ? x.categoryId
          : x.type === 'income'
            ? FALLBACK_CATEGORY.income
            : FALLBACK_CATEGORY.expense
        return amount === x.amount && categoryId === x.categoryId ? x : { ...x, amount, categoryId }
      })
  } else if (s.transactions !== undefined) {
    s.transactions = []
  }

  // Контейнеры: если тип не тот, приложение упадёт на первом же .map/.filter.
  for (const key of ['customCategories', 'goals', 'investments', 'debts', 'recurringManual', 'owned', 'quickCurrencies', 'claimedQuests', 'advent', 'prizes', 'categoryOrder']) {
    if (s[key] !== undefined && !Array.isArray(s[key])) s[key] = []
  }
  // Окошки адвента — только строки: число или объект в списке ломали бы подсчёт.
  if (Array.isArray(s.advent)) s.advent = (s.advent as unknown[]).filter((x) => typeof x === 'string')
  if (Array.isArray(s.prizes)) s.prizes = (s.prizes as unknown[]).filter((x) => typeof x === 'string')
  if (Array.isArray(s.categoryOrder)) s.categoryOrder = (s.categoryOrder as unknown[]).filter((x) => typeof x === 'string')
  for (const key of ['budgets', 'events', 'questClaims']) {
    const v = s[key]
    if (v !== undefined && (typeof v !== 'object' || v === null || Array.isArray(v))) s[key] = {}
  }

  // Поля-объекты, порча которых не роняет приложение, но даёт пустой экран или
  // бросок при обращении к полю. Удаляем ключ — merge подставит значение по
  // умолчанию из текущего состояния.
  const PERIOD_MODES = ['day', 'week', 'month', 'year', 'all', 'range']
  const period = s.period as Record<string, unknown> | null | undefined
  if (
    period !== undefined &&
    (!period ||
      typeof period !== 'object' ||
      Array.isArray(period) ||
      typeof period.mode !== 'string' ||
      !PERIOD_MODES.includes(period.mode) ||
      typeof period.anchor !== 'string')
  ) {
    delete s.period
  }
  for (const key of ['equipped', 'streak']) {
    const v = s[key]
    if (v !== undefined && (typeof v !== 'object' || v === null || Array.isArray(v))) delete s[key]
  }
  // Надетое — всегда все пять видов строками: блоб, где вида не хватает (или он
  // не строка), давал undefined в обложке карты, рамке и эффекте записи.
  if (s.equipped !== undefined) {
    const eq: Record<string, unknown> = { ...(s.equipped as Record<string, unknown>) }
    for (const [k, def] of Object.entries(DEFAULT_EQUIPPED)) if (typeof eq[k] !== 'string') eq[k] = def
    s.equipped = eq
  }
  // Серия: числа — числами, иначе арифметика рубежей и подарков даёт NaN.
  if (s.streak !== undefined) {
    const st = s.streak as Record<string, unknown>
    s.streak = {
      count: clampNumber(st.count, 0, 1e5, 0),
      best: clampNumber(st.best, 0, 1e5, 0),
      lastClaim: typeof st.lastClaim === 'string' ? st.lastClaim : null,
    }
  }
  // Элементы списков без id (или не объекты) роняют ключи и поиск по id.
  // Ручные регулярные — только целые записи: без суммы или дня расчёт споткнулся бы.
  if (Array.isArray(s.recurringManual)) {
    s.recurringManual = (s.recurringManual as unknown[]).map(cleanManual).filter((x): x is ManualRecur => !!x)
  }
  for (const key of ['goals', 'investments', 'debts', 'customCategories']) {
    if (Array.isArray(s[key])) {
      s[key] = (s[key] as unknown[]).filter(
        (x) => !!x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string',
      )
    }
  }

  // Строковые поля-перечисления (язык, тема, валюты, стиль графика, шапка):
  // убираем только значение НЕ ТОГО ТИПА — merge подставит значение по
  // умолчанию. Незнакомую строку оставляем: это может быть язык или валюта из
  // будущей версии (как когда-то PLN), и стерев её здесь, старое устройство
  // по last-write-wins сбросило бы выбор и на новом. При чтении незнакомое
  // значение безопасно подменяется: translate откатывается на ru, getCurrency —
  // на первую валюту списка, тема и стиль — на значения по умолчанию.
  for (const key of ['lang', 'themeMode', 'chartStyle', 'homeHeaderMode', 'currency', 'lastTxCurrency']) {
    if (s[key] !== undefined && typeof s[key] !== 'string') delete s[key]
  }
  // Нет «последней валюты» (или она испорчена) — берём основную, а не доллар
  // из начального состояния.
  if (s.lastTxCurrency === undefined && typeof s.currency === 'string') s.lastTxCurrency = s.currency
  if (s.account !== undefined && s.account !== null && typeof s.account !== 'string') s.account = null
  if (Array.isArray(s.quickCurrencies)) {
    s.quickCurrencies = (s.quickCurrencies as unknown[]).filter((c) => typeof c === 'string')
  }
  for (const key of ['demoMode', 'remindersEnabled']) {
    if (s[key] !== undefined && typeof s[key] !== 'boolean') delete s[key]
  }

  // Счётчики прогресса: отрицательные и нечисловые ломают арифметику уровней.
  if (s.coins !== undefined) s.coins = clampNumber(s.coins, 0, 1e9, 0)
  if (s.coinDay !== undefined && s.coinDay !== null && typeof s.coinDay !== 'string') delete s.coinDay
  if (s.bonusXp !== undefined) s.bonusXp = clampNumber(s.bonusXp, 0, 1e9, 0)
  if (s.rewardedReferrals !== undefined) s.rewardedReferrals = clampNumber(s.rewardedReferrals, 0, 1e9, 0)
  if (s.monthlyBudget !== undefined) s.monthlyBudget = clampNumber(s.monthlyBudget, 0, MAX_MONEY, 0)
  if (s.budgetMeta !== undefined) s.budgetMeta = cleanBudgetMeta(s.budgetMeta)

  return s
}

/* ---------- Отложенная запись persist ---------- */

/**
 * Хранилище для persist с отложенной записью.
 *
 * zustand по умолчанию сериализует весь стор в localStorage на КАЖДОЕ изменение,
 * синхронно и в главном потоке. При сотнях операций блоб весит сотни килобайт, и
 * несколько изменений подряд превращаются в несколько полных сериализаций.
 *
 * Здесь запись откладывается на PERSIST_DELAY, а изменения внутри окна просто
 * заменяют то, что будет записано. Это троттлинг, а НЕ debounce: окно не
 * продлевается новыми изменениями, поэтому задержка записи ограничена сверху и
 * поток непрерывных правок не может отложить запись бесконечно.
 *
 * Риск потерять последние правки при закрытии закрыт принудительным сбросом на
 * visibilitychange/pagehide (ниже) и вызовом flushPersist() из облачного синка.
 *
 * Сериализуется тоже только при записи. Стандартный createJSONStorage собирал
 * JSON всего стора на КАЖДОЕ изменение — откладывалась лишь запись на диск. У
 * активного человека это 2–3 тысячи операций, сотни килобайт строки на каждую
 * смену периода и каждое нажатие — рывок прямо в момент отклика. Теперь
 * изменения копят ссылку на снимок (он неизменяемый), а JSON собирается один
 * раз — в простое, после окна троттлинга, и не позже чем через секунду.
 */
const PERSIST_DELAY = 400

let persistTimer: ReturnType<typeof setTimeout> | null = null
let persistIdle: number | null = null
let persistPending: { name: string; value: StorageValue<unknown> } | null = null

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number
  cancelIdleCallback?: (id: number) => void
}

/**
 * JSON полей стора по ссылке на значение. Снимки неизменяемы: не изменилось
 * поле — та же ссылка, и его JSON собирать заново незачем. Главное — список
 * операций, ~300 КБ строки на 2–3 тысячах записей (под CPU ×4 ~50 мс на каждую
 * запись стора): его JSON склеивается из JSON операций (stringifyList), и
 * новой записи или смене темы достаётся сериализовать только новое. WeakMap
 * отпускает строку вместе с объектом.
 */
const fieldJson = new WeakMap<object, string>()

function stringifyField(v: unknown): string | undefined {
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return stringifyList(v)
  let json = fieldJson.get(v)
  if (json === undefined) {
    json = JSON.stringify(v)
    fieldJson.set(v, json)
  }
  return json
}

/**
 * Массив — из JSON элементов, тоже по ссылке. Запись операции даёт НОВЫЙ список
 * операций, но объекты в нём, кроме новой, прежние: склеить их готовый JSON
 * дешевле, чем собрать весь список заново (запись на диск после записи
 * операции, Node без замедления: 2 400 операций 1,3 → 0,5 мс, 10 000 — 8 → 3 мс).
 * Сам список не кэшируем: строки элементов уже в памяти, вторая копия ни к чему.
 * Байт в байт как JSON.stringify: элемент, которого JSON не пишет (undefined,
 * функция, дырка), в массиве — null.
 */
function stringifyList(list: readonly unknown[]): string {
  let s = '['
  for (let i = 0; i < list.length; i++) {
    const x = list[i]
    let json: string | undefined
    if (x !== null && typeof x === 'object') {
      json = fieldJson.get(x)
      if (json === undefined) {
        json = JSON.stringify(x)
        fieldJson.set(x, json)
      }
    } else json = JSON.stringify(x)
    s += (i ? ',' : '') + (json ?? 'null')
  }
  return s + ']'
}

/** То же, что JSON.stringify(value), но с JSON полей стора из кэша. */
function stringifyPersisted(value: StorageValue<unknown>): string {
  const state = value.state as Record<string, unknown> | null
  if (!state || typeof state !== 'object' || Array.isArray(state)) return JSON.stringify(value)
  const parts: string[] = []
  for (const k of Object.keys(state)) {
    const json = stringifyField(state[k])
    // Как JSON.stringify: undefined и функции в объекте пропускаются.
    if (json !== undefined) parts.push(JSON.stringify(k) + ':' + json)
  }
  const rest = JSON.stringify({ ...value, state: undefined }).slice(1, -1)
  return '{"state":{' + parts.join(',') + '}' + (rest ? ',' + rest : '') + '}'
}

function writePersist(): void {
  persistTimer = null
  persistIdle = null
  const pending = persistPending
  persistPending = null
  if (!pending) return
  try {
    localStorage.setItem(pending.name, stringifyPersisted(pending.value))
  } catch {
    /* приватный режим или кончилось место — данные остаются в памяти */
  }
}

function schedulePersist(): void {
  if (persistTimer || persistIdle !== null) return
  persistTimer = setTimeout(() => {
    persistTimer = null
    const w = window as IdleWindow
    if (w.requestIdleCallback) persistIdle = w.requestIdleCallback(writePersist, { timeout: 1000 })
    else writePersist()
  }, PERSIST_DELAY)
}

/**
 * Немедленно записать отложенное. Вызывать перед чтением блоба напрямую из
 * localStorage (облачный синк) и перед выгрузкой страницы.
 */
export function flushPersist(): void {
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  if (persistIdle !== null) {
    ;(window as IdleWindow).cancelIdleCallback?.(persistIdle)
    persistIdle = null
  }
  writePersist()
}

/**
 * Что последним ушло в запись. Persist зовёт запись после КАЖДОГО set — и
 * когда экшен ничего не поменял (вернул прежнее состояние): тогда весь стор
 * сериализовался бы впустую.
 */
let persistLast: StorageValue<unknown> | null = null
function sameState(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const ka = Object.keys(a)
  if (ka.length !== Object.keys(b).length) return false
  for (const k of ka) if (!Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) return false
  return true
}

/**
 * Поля вида (те же, что VIEW_KEYS облачного синка): период, счёт, шапка
 * Главной, стиль диаграммы и счётчики действий для заданий (`events` — их
 * растит каждая смена вкладки и периода). Их смена сама по себе запись на диск
 * не запускает — она уйдёт со следующей правкой данных или при сворачивании
 * (flushPersist ниже), а облачный синк перед чтением блоба сбрасывает
 * отложенное сам. Иначе каждое нажатие на «Неделя / Месяц» и каждая вкладка
 * переписывали бы в localStorage сотни килобайт операций (~25 мс главного
 * потока под CPU ×4 только на запись). Цена — при падении приложения (не при
 * сворачивании и не при закрытии) пропадёт последняя смена периода или +1 к
 * счётчику задания; награды, монеты и записи пишутся как раньше.
 */
const LAZY_KEYS = new Set(['period', 'account', 'events', 'homeHeaderMode', 'homeHeaderGoalId', 'chartStyle'])
function onlyLazyChanged(a: unknown, b: unknown): boolean {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const ra = a as Record<string, unknown>
  const rb = b as Record<string, unknown>
  const ka = Object.keys(ra)
  if (ka.length !== Object.keys(rb).length) return false
  for (const k of ka) if (!Object.is(ra[k], rb[k]) && !LAZY_KEYS.has(k)) return false
  return true
}

const throttledStorage: PersistStorage<unknown> = {
  getItem: (name) => {
    // Ещё не записанное значение свежее того, что лежит на диске.
    if (persistPending && persistPending.name === name) return persistPending.value
    try {
      const raw = localStorage.getItem(name)
      return raw ? (JSON.parse(raw) as StorageValue<unknown>) : null
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    if (persistLast && persistLast.version === value.version && sameState(persistLast.state, value.state)) return
    const lazy = !!persistLast && persistLast.version === value.version && onlyLazyChanged(persistLast.state, value.state)
    persistLast = value
    persistPending = { name, value }
    // Только поля вида — ждём следующей правки или сворачивания (см. LAZY_KEYS).
    if (lazy) return
    schedulePersist()
  },
  removeItem: (name: string): void => {
    if (persistPending && persistPending.name === name) persistPending = null
    persistLast = null
    try {
      localStorage.removeItem(name)
    } catch {
      /* нечего удалять */
    }
  },
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPersist()
  })
  window.addEventListener('pagehide', flushPersist)
}

/** Хук стора; внутри вкладки уведомления идут через её полосу (lib/storeLane). */
export const useStore = withLane(create<State & Actions>()(
  persist(
    (set, get) => ({
      transactions: [],
      period: { mode: 'month', anchor: todayISO() },
      currency: 'USD',
      chartStyle: 'icons',
      budgets: {},
      // 2.8: тёмная — основная тема у всех; светлая и «как в Telegram» — выбором в Настройках.
      themeMode: 'dark',
      customCategories: [],
      bonusXp: 0,
      coins: 0,
      coinDay: null,
      rewardedReferrals: 0,
      claimedQuests: [],
      streak: { count: 0, best: 0, lastClaim: null },
      advent: [],
      prizes: [],
      equipped: { ...DEFAULT_EQUIPPED },
      owned: [...DEFAULT_OWNED],
      demoMode: false,
      remindersEnabled: true,
      lang: initialLang(),
      questClaims: {},
      monthlyBudget: 0,
      budgetMeta: {},
      goals: [],
      investments: [],
      debts: [],
      recurringManual: [],
      quickCurrencies: [],
      categoryOrder: [],
      homeHeaderMode: 'date',
      homeHeaderGoalId: null,
      events: {},
      lastTxCurrency: 'USD',
      account: null,

      // Валюту записи запоминаем и здесь (как в commitTransaction): через этот
      // путь пишет быстрый старт, и без этого первая ручная операция новичка,
      // выбравшего евро, открывалась в долларах — появлялся второй «счёт».
      addTransaction: (t) => {
        const id = cuid()
        set((s) => ({
          transactions: [{ ...t, id }, ...s.transactions],
          ...(t.currency ? { lastTxCurrency: t.currency } : {}),
        }))
        return id
      },
      updateTransaction: (id, patch) =>
        set((s) => ({
          transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      importTransactions: (rows) => {
        // Повтор — только против уже записанного и с учётом количества: два
        // проезда по 2,28 в один день в одном файле — две операции, а не дубль.
        const existing = new Map<string, number>()
        for (const t of get().transactions) {
          const k = dedupeKey(t)
          existing.set(k, (existing.get(k) ?? 0) + 1)
        }
        const fresh: Transaction[] = []
        let duplicates = 0
        for (const r of rows) {
          const key = dedupeKey(r)
          const left = existing.get(key) ?? 0
          if (left > 0) {
            existing.set(key, left - 1)
            duplicates += 1
            continue
          }
          // Сумму подрезаем здесь же: нормализация при загрузке сработает только
          // в следующий запуск, а мусорное число сломает арифметику сразу.
          // 'imp_': момент создания у них — момент загрузки файла, а не день
          // записи, — серия записей и дни записи их не считают.
          fresh.push({ ...r, amount: clampNumber(r.amount, 0, MAX_MONEY, 0), id: IMPORT_ID_PREFIX + cuid() })
        }
        if (fresh.length) set((s) => ({ transactions: [...fresh, ...s.transactions] }))
        return { added: fresh.length, duplicates }
      },

      removeTransaction: (id) =>
        set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) })),

      restoreTransaction: (t) =>
        set((s) => (s.transactions.some((x) => x.id === t.id) ? s : { transactions: [t, ...s.transactions] })),

      undoCommit: (id, refund) =>
        set((s) => {
          if (!s.transactions.some((t) => t.id === id)) return s
          const patch: Partial<State> = { transactions: s.transactions.filter((t) => t.id !== id) }
          let coins = s.coins
          if (refund && refund.coins > 0) {
            coins = Math.max(0, coins - refund.coins)
            patch.coins = coins
            patch.coinDay = refund.coinDay
          }
          // День серии, засчитанный этой записью, — снимаем (если не выпал подарок).
          const back = refund?.streak ? refund.streak({ ...s, coins }) : null
          if (back) Object.assign(patch, back)
          return patch
        }),

      commitTransaction: (t, editingId, opts) => {
        // id новой операции нужен снаружи: «Отменить» в тосте после записи.
        // Хвост id — момент создания: по нему считаются дни серии записей.
        const at = opts?.createdAt
        const id =
          editingId ??
          (opts?.bot ? BOT_ID_PREFIX : '') + cuid(at !== undefined && Number.isFinite(at) ? Math.min(at, Date.now()) : Date.now())
        lastCredit = null
        set((s) => {
          const patch: Partial<State> = {}
          if (editingId) {
            patch.transactions = s.transactions.map((x) => (x.id === editingId ? { ...x, ...t } : x))
          } else {
            patch.transactions = [{ ...t, id }, ...s.transactions]
            if (t.currency) patch.lastTxCurrency = t.currency
            // Первая запись за день — пара монет (см. RECORD_COINS).
            const today = todayISO()
            if (s.coinDay !== today) {
              patch.coinDay = today
              patch.coins = Math.max(0, s.coins + RECORD_COINS)
            }
            // Первая за сутки новая запись засчитывает день серии записей.
            if (!t.adjust && opts?.streak !== false) {
              const c = creditToday({ ...s, transactions: patch.transactions, coins: patch.coins ?? s.coins })
              if (c) {
                Object.assign(patch, c.patch)
                lastCredit = c.credit
              }
            }
            // Своя запись в демо-режиме — демо выключаем: финансовые экраны читают
            // демо-набор, и записанное пряталось за чужими цифрами («Записано», а
            // на экране ничего не изменилось). Почему экран сменился, говорит тост.
            if (s.demoMode) patch.demoMode = false
          }
          // Операция «задним числом» может выпасть за текущий период просмотра —
          // тогда сдвигаем период на её дату, иначе запись пропала бы из виду.
          // Только для записи из формы: записи бота, слитые при запуске, период
          // не трогают — иначе приложение открывалось бы на вчерашнем дне.
          if (opts?.focus !== false) {
            const x = parseDay(t.date)
            const { start, end } = periodBounds(s.period)
            if (x < +start || x >= +end) {
              const next = focusedPeriod(s.period, t.date)
              if (next) patch.period = next
            }
          }
          return patch
        })
        return id
      },

      setPeriodMode: (mode) =>
        set((s) => {
          const events = bumpEvent(s.events, 'use_period')
          if (mode === 'range') {
            const start = dayjs().startOf('month').format('YYYY-MM-DD')
            const end = dayjs().format('YYYY-MM-DD')
            return { period: { mode, anchor: todayISO(), rangeStart: start, rangeEnd: end }, events }
          }
          return { period: { mode, anchor: todayISO() }, events }
        }),
      shiftPeriod: (delta) =>
        set((s) => {
          const p = s.period
          if (p.mode === 'all' || p.mode === 'range') return s
          const next = dayjs(p.anchor).add(delta, UNIT[p.mode]).format('YYYY-MM-DD')
          return { period: { ...p, anchor: next } }
        }),
      setRange: (start, end) =>
        set(() => ({ period: { mode: 'range', anchor: todayISO(), rangeStart: start, rangeEnd: end } })),
      focusPeriodOn: (dateISO) =>
        set((s) => {
          const next = focusedPeriod(s.period, dateISO)
          return next ? { period: next } : {}
        }),

      // Смена основной валюты.
      //  - Форма операции дальше открывается в новой валюте: раньше «последняя
      //    валюта» оставалась прежней, и человек, наконец сменивший доллары на
      //    гривны, следующую трату снова записывал в долларах.
      //  - Записи без своей валюты (старые, до 1.11, и записи бота без явной
      //    валюты) показывались в основной. Закрепляем за ними прежнюю: иначе
      //    смена основной молча переписала бы их суммы в другую валюту — сто
      //    долларов стали бы ста евро. Перенести их можно явно (relabelCurrency).
      //  - Если быстрые валюты человек настраивал сам, новая основная встаёт
      //    в них первой.
      setCurrency: (c) =>
        set((s) => {
          if (c === s.currency) return s
          const old = s.currency
          const patch: Partial<State> = { currency: c, lastTxCurrency: c }
          if (s.transactions.some((t) => !t.currency)) {
            patch.transactions = s.transactions.map((t) => (t.currency ? t : { ...t, currency: old }))
          }
          if (s.goals.some((g) => !g.currency)) {
            patch.goals = s.goals.map((g) => (g.currency ? g : { ...g, currency: old }))
          }
          if (s.investments.some((i) => !i.currency)) {
            patch.investments = s.investments.map((i) => (i.currency ? i : { ...i, currency: old }))
          }
          if (s.quickCurrencies.length > 0 && !s.quickCurrencies.includes(c)) {
            patch.quickCurrencies = [c, ...s.quickCurrencies].slice(0, 3)
          }
          // Был выбран счёт прежней основной — показываем все счета: иначе
          // Главная после смены валюты так и показывала бы прежнюю.
          if (s.account === old) patch.account = null
          return patch
        }),
      relabelCurrency: (from, to) => {
        const result: RelabelResult = { from, to, tx: [], goals: [], investments: [] }
        if (from === to) return result
        set((s) => {
          const of = (c: Currency | undefined) => c ?? s.currency
          const transactions = s.transactions.map((t) => {
            if (of(t.currency) !== from) return t
            result.tx.push(t.id)
            return { ...t, currency: to }
          })
          const goals = s.goals.map((g) => {
            if (of(g.currency) !== from) return g
            result.goals.push(g.id)
            return { ...g, currency: to }
          })
          const investments = s.investments.map((i) => {
            if (of(i.currency) !== from) return i
            result.investments.push(i.id)
            return { ...i, currency: to }
          })
          if (!result.tx.length && !result.goals.length && !result.investments.length) return s
          return {
            transactions,
            goals,
            investments,
            ...(s.lastTxCurrency === from ? { lastTxCurrency: to } : {}),
            // Выбранный «счёт» опустел — показываем все, а не пустой экран.
            ...(s.account === from ? { account: null } : {}),
          }
        })
        return result
      },
      undoRelabel: (r) =>
        set((s) => {
          const tx = new Set(r.tx)
          const goals = new Set(r.goals)
          const inv = new Set(r.investments)
          // Только то, что всё ещё в новой валюте: запись, которую после
          // переноса поправили руками, трогать не надо.
          return {
            transactions: s.transactions.map((t) => (tx.has(t.id) && t.currency === r.to ? { ...t, currency: r.from } : t)),
            goals: s.goals.map((g) => (goals.has(g.id) && g.currency === r.to ? { ...g, currency: r.from } : g)),
            investments: s.investments.map((i) =>
              inv.has(i.id) && i.currency === r.to ? { ...i, currency: r.from } : i,
            ),
          }
        }),
      setChartStyle: (s) => set({ chartStyle: s }),
      setBudget: (categoryId, amount) =>
        set((s) => {
          const next = { ...s.budgets }
          if (!amount || amount <= 0) delete next[categoryId]
          else next[categoryId] = amount
          return { budgets: next, events: bumpEvent(s.events, 'set_budget') }
        }),
      setThemeMode: (m) => set((s) => ({ themeMode: m, events: bumpEvent(s.events, 'customize') })),

      addCategory: (c) =>
        set((s) => ({
          customCategories: [...s.customCategories, { ...c, id: 'c_' + cuid(), custom: true }],
          events: bumpEvent(s.events, 'add_category'),
        })),
      updateCategory: (id, patch) =>
        set((s) => ({
          customCategories: s.customCategories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      reconcileBalance: (target, currency, note) => {
        const s = get()
        if (s.demoMode || !Number.isFinite(target)) return null
        let balance = 0
        for (const t of s.transactions) {
          if ((t.currency ?? s.currency) !== currency) continue
          balance += t.type === 'income' ? t.amount : -t.amount
        }
        const delta = Math.round((target - balance) * 100) / 100
        if (Math.abs(delta) < 0.01) return null
        const id = cuid()
        const tx: Transaction = {
          id,
          type: delta < 0 ? 'expense' : 'income',
          amount: clampNumber(Math.abs(delta), 0, MAX_MONEY, 0),
          currency,
          categoryId: delta < 0 ? FALLBACK_CATEGORY.expense : FALLBACK_CATEGORY.income,
          note,
          date: new Date().toISOString(),
          adjust: true,
        }
        set({ transactions: [tx, ...s.transactions] })
        return { id, delta }
      },
      setCategoryOrder: (ids) =>
        set((s) => {
          const mine = new Set(ids)
          const kindOf = new Map(selectAllCategories(s).map((c) => [c.id, c.kind]))
          const kind = kindOf.get(ids[0])
          // Ид другого вида остаются как были; свои — в новом порядке.
          const next = [...ids, ...s.categoryOrder.filter((x) => !mine.has(x) && kindOf.get(x) !== kind)]
          if (next.length === s.categoryOrder.length && next.every((x, i) => x === s.categoryOrder[i])) return s
          return { categoryOrder: next, events: bumpEvent(s.events, 'customize') }
        }),
      removeCategory: (id) =>
        set((s) => {
          const nextBudgets = { ...s.budgets }
          delete nextBudgets[id]
          // Операции удалённой категории переносим в «Прочее». Иначе они
          // остаются сиротами: в кольце их не видно (перебор идёт по
          // существующим категориям), а в общей сумме они есть.
          const orphaned = s.transactions.some((t) => t.categoryId === id)
          return {
            customCategories: s.customCategories.filter((c) => c.id !== id),
            budgets: nextBudgets,
            ...(orphaned
              ? {
                  transactions: s.transactions.map((t) =>
                    t.categoryId === id
                      ? { ...t, categoryId: t.type === 'income' ? FALLBACK_CATEGORY.income : FALLBACK_CATEGORY.expense }
                      : t,
                  ),
                }
              : {}),
          }
        }),

      clearAll: () => set({ transactions: [] }),

      setDemoMode: (on) => set({ demoMode: on }),
      setRemindersEnabled: (on) => set({ remindersEnabled: on }),
      // Локаль дат — до перерисовки: эффект useFormatLocale срабатывал уже после
      // неё, и только что открытые виджеты успевали показать «декабрь 5».
      setLang: (lang) => {
        setFormatLocale(lang)
        set({ lang })
      },

      setMonthlyBudget: (amount) =>
        set((s) => {
          const v = Number.isFinite(amount) && amount > 0 ? amount : 0
          // С какого дня бюджет есть: итог месяца, в котором его поставили
          // в середине, сравнивал бы с полным бюджетом — не показываем.
          const meta: BudgetMeta = v > 0 && !(s.monthlyBudget > 0) ? { ...s.budgetMeta, from: dayjs().format('YYYY-MM-DD') } : v > 0 ? s.budgetMeta : { closed: s.budgetMeta.closed }
          return { monthlyBudget: v, budgetMeta: meta, events: bumpEvent(s.events, 'set_budget') }
        }),
      closeBudgetMonth: (m, how) =>
        set((s) => {
          if (s.budgetMeta.closed && s.budgetMeta.closed >= m) return s
          const meta: BudgetMeta = { ...s.budgetMeta, closed: m }
          if (how.carry && how.carry > 0) meta.carry = { m: dayjs(m + '-01').add(1, 'month').format('YYYY-MM'), v: Math.round(how.carry * 100) / 100 }
          const add = how.goalId && how.amount && how.amount > 0 ? how.amount : 0
          return {
            budgetMeta: meta,
            ...(add
              ? { goals: s.goals.map((g) => (g.id === how.goalId ? { ...g, saved: Math.round((g.saved + add) * 100) / 100 } : g)) }
              : {}),
          }
        }),
      addGoal: ({ title, target, icon, syncBalance, currency }) =>
        set((s) => ({
          goals: [
            ...s.goals,
            {
              id: 'g_' + cuid(),
              title: title.trim() || 'Цель',
              target: Number.isFinite(target) && target > 0 ? target : 0,
              saved: 0,
              icon: icon || 'target',
              createdAt: Date.now(),
              syncBalance: !!syncBalance,
              currency: currency ?? s.currency,
            },
          ],
          events: bumpEvent(s.events, 'add_goal'),
        })),
      updateGoal: (id, patch) =>
        set((s) => ({
          goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        })),
      removeGoal: (id) =>
        set((s) => ({
          goals: s.goals.filter((g) => g.id !== id),
          // Если удалили цель, выбранную для шапки — сбрасываем выбор.
          homeHeaderGoalId: s.homeHeaderGoalId === id ? null : s.homeHeaderGoalId,
        })),

      addInvestment: ({ title, amount, rate, kind, currency }) =>
        set((s) => ({
          investments: [
            ...s.investments,
            {
              id: 'inv_' + cuid(),
              title: title.trim() || 'Актив',
              amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
              rate: Number.isFinite(rate ?? 0) && (rate ?? 0) >= 0 ? (rate ?? 0) : 0,
              kind: kind ?? 'deposit',
              currency: currency ?? s.currency,
              createdAt: Date.now(),
            },
          ],
          events: bumpEvent(s.events, 'add_investment'),
        })),

      updateInvestment: (id, patch) =>
        set((s) => ({
          investments: s.investments.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        })),

      removeInvestment: (id) =>
        set((s) => ({ investments: s.investments.filter((i) => i.id !== id) })),

      addDebt: ({ dir, person, amount, currency, due, note }) =>
        set((s) => {
          if (!Number.isFinite(amount) || amount <= 0) return s
          const debt: Debt = {
            id: 'debt_' + cuid(),
            dir,
            person: person.trim().slice(0, 40) || '—',
            amount,
            repaid: 0,
            currency: currency ?? s.currency,
            date: new Date().toISOString(),
            ...(due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? { due } : {}),
            ...(note?.trim() ? { note: note.trim().slice(0, 80) } : {}),
          }
          return { debts: [debt, ...s.debts] }
        }),
      repayDebt: (id, amount) =>
        set((s) => {
          if (!Number.isFinite(amount) || amount <= 0) return s
          return {
            debts: s.debts.map((d) => {
              if (d.id !== id) return d
              const repaid = Math.min(d.amount, Math.round((d.repaid + amount) * 100) / 100)
              const { closedAt: _was, ...rest } = d
              return repaid >= d.amount ? { ...rest, repaid, closedAt: Date.now() } : { ...rest, repaid }
            }),
          }
        }),
      setDebtClosed: (id, closed) =>
        set((s) => ({
          debts: s.debts.map((d) => {
            if (d.id !== id) return d
            const { closedAt: _was, ...rest } = d
            // Открыть снова полностью возвращённый — значит, возврат записали по ошибке.
            return closed ? { ...rest, repaid: d.amount, closedAt: Date.now() } : { ...rest, repaid: d.repaid >= d.amount ? 0 : d.repaid }
          }),
        })),
      removeDebt: (id) => set((s) => ({ debts: s.debts.filter((d) => d.id !== id) })),
      restoreDebt: (d) => set((s) => (s.debts.some((x) => x.id === d.id) ? s : { debts: [d, ...s.debts] })),
      addManualRecurring: (r) => {
        const day = Math.min(31, Math.max(1, Math.round(r.day)))
        const item: ManualRecur = { ...r, day, amount: Math.abs(r.amount), id: cuid(), createdAt: Date.now() }
        // Тот же платёж (категория и сумма) второй раз не заводим — заменяем.
        set((s) => ({
          recurringManual: [
            ...s.recurringManual.filter((x) => !(x.categoryId === item.categoryId && x.amount === item.amount)),
            item,
          ],
        }))
        return item
      },
      removeManualRecurring: (id) =>
        set((s) => (s.recurringManual.some((x) => x.id === id) ? { recurringManual: s.recurringManual.filter((x) => x.id !== id) } : s)),
      restoreManualRecurring: (r) =>
        set((s) => (s.recurringManual.some((x) => x.id === r.id) ? s : { recurringManual: [...s.recurringManual, r] })),
      contributeGoal: (id, delta) =>
        set((s) => ({
          goals: s.goals.map((g) =>
            g.id === id ? { ...g, saved: Math.max(0, Math.round((g.saved + delta) * 100) / 100) } : g,
          ),
        })),
      setQuickCurrency: (slot, code) =>
        set((s) => {
          // Пока список пуст, он вычисляется автоматически — фиксируем то, что
          // человек уже видит, и правим один слот, а не сбрасываем всё.
          const base = s.quickCurrencies.length > 0 ? [...s.quickCurrencies] : quickCurrenciesOf(s)
          if (slot < 0 || slot > 2) return s
          base[slot] = code
          // Дубликаты не нужны: если валюта уже стоит в другом слоте — меняем их местами.
          const twin = base.findIndex((c, i) => c === code && i !== slot)
          if (twin >= 0) base[twin] = s.quickCurrencies[slot] ?? quickCurrenciesOf(s)[slot]
          return { quickCurrencies: base.slice(0, 3) }
        }),

      setHomeHeaderMode: (mode) => set({ homeHeaderMode: mode }),
      setHomeHeaderGoalId: (id) => set({ homeHeaderGoalId: id }),

      setLastTxCurrency: (c) => set({ lastTxCurrency: c }),
      setAccount: (c) => set({ account: c }),
      track: (event) => set((s) => ({ events: bumpEvent(s.events, event) })),
      addXp: (amount) => set((s) => ({ bonusXp: Math.max(0, s.bonusXp + amount) })),
      addCoins: (amount) => set((s) => ({ coins: Math.max(0, s.coins + amount) })),
      claimQuest: (id, xp, coins, reward) =>
        set((s) =>
          s.claimedQuests.includes(id)
            ? s
            : {
                claimedQuests: [...s.claimedQuests, id],
                questClaims: { ...s.questClaims, [id]: Date.now() },
                bonusXp: Math.max(0, s.bonusXp + xp),
                coins: Math.max(0, s.coins + coins),
                ...(reward && !s.owned.includes(reward) ? { owned: [...s.owned, reward] } : {}),
              },
        ),

      refreshStreak: async () => {
        // Серия по истории — ленивый чанк: стартовому коду она не нужна.
        const { refreshStreakPatch } = await import('../lib/streakHistory')
        let credit: StreakCredit | null = null
        set((s) => {
          const r = refreshStreakPatch(s)
          if (!r) return s
          credit = r.credit
          return r.patch
        })
        return credit
      },

      claimDailyStreak: () => {
        const r = creditToday(get())
        if (!r) return null
        set(r.patch)
        return r.credit
      },

      equipReward: (kind, id) =>
        set((s) => ({ equipped: { ...s.equipped, [kind]: id }, events: bumpEvent(s.events, 'customize') })),

      buyReward: (id, priceOverride) => {
        const s = get()
        if (s.owned.includes(id)) return false
        const r = getReward(id)
        // Уровневые и подарочные награды за монеты не продаются.
        if (!r || r.source) return false
        const base = rewardPrice(r)
        // Скидку из UI зажимаем в [скидка дня, полная цена] — защита от подмены.
        const price =
          priceOverride != null
            ? Math.max(Math.min(priceOverride, base), discountedPrice(r))
            : base
        if (s.coins < price) return false
        set({ owned: [...s.owned, id], coins: Math.max(0, s.coins - price) })
        return true
      },

      grantReward: (id) => {
        const s = get()
        if (s.owned.includes(id)) return false
        const r = getReward(id)
        // Награда особого задания приходит только с ним самим (claimQuest), вещь
        // адвента — только из окошка (lib/advent), вещь «Пути» — из lib/prizes.
        if (!r || !r.source || r.source === 'quest' || r.source === 'advent' || r.source === 'path') return false
        // Титул за уровень — только если выполнены оба условия: уровень и рекорд
        // серии записей (streak.best) — та же «Серия записей», что на хабе наград.
        if (r.source === 'level') {
          const lvl = levelFor(selectXp(s)).level
          if (lvl < r.unlockLevel) return false
          if (r.unlockDays && s.streak.best < r.unlockDays) return false
        }
        set({ owned: [...s.owned, id] })
        return true
      },

      reconcileReferralRewards: (count) =>
        set((s) => {
          // Ответ без числа (сбой, чужой формат) — ничего не трогаем: NaN в опыте
          // показывался бы «не число XP», а при следующем запуске очистка стора
          // обнулила бы весь бонусный опыт.
          const total = Math.max(0, Math.floor(Number(count)))
          if (!Number.isFinite(total)) return s
          const n = total - s.rewardedReferrals
          if (n <= 0) return s
          return {
            rewardedReferrals: total,
            bonusXp: Math.max(0, s.bonusXp + n * REF_REWARD.xp),
            coins: Math.max(0, s.coins + n * REF_REWARD.coins),
          }
        }),
    }),
    {
      name: 'finance-mini-app:v1',
      version: 24,
      storage: throttledStorage as PersistStorage<State & Actions>,
      // Нормализуем снимок ПОСЛЕ миграций и перед тем, как он станет состоянием.
      merge: (persisted, current) => ({ ...current, ...sanitizePersisted(persisted) }),
      migrate: (persisted: any, version) => {
        // v1 хранил selectedMonth — переносим на period
        if (persisted && version < 2) {
          if (!persisted.period) {
            persisted.period = { mode: 'month', anchor: todayISO() }
          }
          if (!persisted.customCategories) persisted.customCategories = []
          delete persisted.selectedMonth
        }
        // v3: рубль больше не валюта по умолчанию — переносим старый дефолт на доллар
        if (persisted && version < 3) {
          if (persisted.currency === 'RUB') persisted.currency = 'USD'
        }
        // v5: серия дней + надетые награды (роудпасс)
        if (persisted && version < 5) {
          if (!persisted.streak) persisted.streak = { count: 0, best: 0, lastClaim: null }
          if (!persisted.equipped) persisted.equipped = { ...DEFAULT_EQUIPPED }
        }
        // v6: магазин наград — список купленных. Уже надетое считаем купленным.
        if (persisted && version < 6) {
          if (!Array.isArray(persisted.owned)) persisted.owned = [...DEFAULT_OWNED]
          if (persisted.equipped) {
            for (const id of Object.values(persisted.equipped)) {
              if (typeof id === 'string' && !persisted.owned.includes(id)) persisted.owned.push(id)
            }
          }
        }
        // v7: демо-режим теперь отдельный флаг (не затирает реальные данные)
        if (persisted && version < 7) {
          if (typeof persisted.demoMode !== 'boolean') persisted.demoMode = false
        }
        // v8: язык, цепочка квестов (тайминги), общий бюджет, накопительные цели
        if (persisted && version < 8) {
          if (persisted.lang !== 'ru' && persisted.lang !== 'en') persisted.lang = initialLang()
          if (typeof persisted.questClaims !== 'object' || persisted.questClaims === null) {
            // уже забранные задания считаем выполненными давно (0) — цепочка откроется сразу
            persisted.questClaims = Array.isArray(persisted.claimedQuests)
              ? Object.fromEntries(persisted.claimedQuests.map((id: string) => [id, 0]))
              : {}
          }
          if (typeof persisted.monthlyBudget !== 'number') persisted.monthlyBudget = 0
          if (!Array.isArray(persisted.goals)) persisted.goals = []
        }
        // v9: настраиваемая шапка «Главной» (дата / прогресс к цели)
        if (persisted && version < 9) {
          if (persisted.homeHeaderMode !== 'date' && persisted.homeHeaderMode !== 'goal') {
            persisted.homeHeaderMode = 'date'
          }
          if (typeof persisted.homeHeaderGoalId !== 'string') persisted.homeHeaderGoalId = null
        }
        // v10: счётчики событий вовлечения (задания «за использование приложения»)
        if (persisted && version < 10) {
          if (typeof persisted.events !== 'object' || persisted.events === null) {
            persisted.events = {}
          }
        }
        // v11: per-transaction валюта — запоминаем последнюю использованную
        if (persisted && version < 11) {
          persisted.lastTxCurrency = persisted.currency ?? 'USD'
        }
        // v12: счётчик оплаченных рефералов (фикс-награда за каждого друга)
        if (persisted && version < 12) {
          if (typeof persisted.rewardedReferrals !== 'number') persisted.rewardedReferrals = 0
        }
        // v13: ежедневные напоминания от бота — по умолчанию включены
        if (persisted && version < 13) {
          if (typeof persisted.remindersEnabled !== 'boolean') persisted.remindersEnabled = true
        }
        // v14: раздел «Инвестиции и сбережения»
        if (persisted && version < 14) {
          if (!Array.isArray(persisted.investments)) persisted.investments = []
        }
        // v16: быстрый выбор валют в форме операции (пусто = автоподбор по данным)
        if (persisted && version < 16) {
          if (!Array.isArray(persisted.quickCurrencies)) persisted.quickCurrencies = []
        }
        // v17 (2.1): обложка карты и эффект записи — новые виды косметики.
        // Надетое по умолчанию и бесплатные предметы новых видов — в owned.
        if (persisted && version < 17) {
          if (persisted.equipped && typeof persisted.equipped === 'object') {
            persisted.equipped = { ...DEFAULT_EQUIPPED, ...persisted.equipped }
          }
          if (Array.isArray(persisted.owned)) {
            for (const id of DEFAULT_OWNED) if (!persisted.owned.includes(id)) persisted.owned.push(id)
          }
        }
        // v18 (2.8): тёмная тема — основная. «Авто» было значением по умолчанию,
        // и выбрать его сознательно от умолчания не отличить — переводим на
        // тёмную; кто выбрал светлую, остаётся на светлой. Облачный снимок старой
        // версии проходит эту же миграцию при слиянии (cloud.ts → rehydrate).
        if (persisted && version < 18) {
          if (persisted.themeMode === 'auto' || persisted.themeMode === undefined) persisted.themeMode = 'dark'
        }
        // v19 (2.12): адвент-календарь — список открытых окошек.
        if (persisted && version < 19) {
          if (!Array.isArray(persisted.advent)) persisted.advent = []
        }
        // v20 (2.14): свой порядок категорий в шторке записи (пусто — умный).
        if (persisted && version < 20) {
          if (!Array.isArray(persisted.categoryOrder)) persisted.categoryOrder = []
        }
        // v21 (2.15): долги — отдельный список, на операции не влияет.
        if (persisted && version < 21) {
          if (!Array.isArray(persisted.debts)) persisted.debts = []
        }
        // v22 (2.16): регулярные платежи, отмеченные вручную.
        if (persisted && version < 22) {
          if (!Array.isArray(persisted.recurringManual)) persisted.recurringManual = []
        }
        // v23 (2.18): служебное бюджета (перенос остатка, закрытый месяц).
        if (persisted && version < 23) {
          if (!persisted.budgetMeta || typeof persisted.budgetMeta !== 'object') persisted.budgetMeta = {}
        }
        // v24 («Прогресс» 3.0): забранные награды «Пути» и «Недели».
        if (persisted && version < 24) {
          if (!Array.isArray(persisted.prizes)) persisted.prizes = []
        }
        return persisted
      },
    },
  ),
))

/**
 * Точка отсчёта для LAZY_KEYS — состояние сразу после загрузки (и после
 * облачного rehydrate): первая же правка сравнивается с ним по ссылкам полей,
 * и смена одного периода не переписывает весь стор. Без этого сравнивать было
 * не с чем, и первая смена периода за запуск всегда писала ~300 КБ.
 */
function seedPersistLast() {
  const o = useStore.persist.getOptions()
  const all = { ...useStore.getState() }
  persistLast = { state: o.partialize ? o.partialize(all) : all, version: o.version ?? 0 }
}
if (useStore.persist.hasHydrated()) seedPersistLast()
useStore.persist.onFinishHydration(seedPersistLast)

/* ---------- Период ---------- */

/**
 * Период, сдвинутый так, чтобы указанная дата в него попала.
 * `null` — сдвигать не нужно (режим «За всё время» и так показывает всё).
 */
function focusedPeriod(p: Period, dateISO: string): Period | null {
  if (p.mode === 'all') return null
  const anchor = dayjs(dateISO).format('YYYY-MM-DD')
  // Для диапазона переключаемся на месяц нужной даты — иначе операция «потеряется».
  if (p.mode === 'range') return { mode: 'month', anchor }
  return { ...p, anchor }
}

export function periodBounds(p: Period): { start: Dayjs; end: Dayjs } {
  if (p.mode === 'all') {
    return { start: dayjs('1970-01-01'), end: dayjs('2100-01-01') }
  }
  if (p.mode === 'range') {
    const a = dayjs(p.rangeStart ?? todayISO()).startOf('day')
    const b = dayjs(p.rangeEnd ?? todayISO()).startOf('day').add(1, 'day')
    return a.isAfter(b) ? { start: b.subtract(1, 'day'), end: a.add(1, 'day') } : { start: a, end: b }
  }
  const unit = UNIT[p.mode]
  const start = dayjs(p.anchor).startOf(unit)
  return { start, end: start.add(1, unit) }
}

/**
 * Подпись периода. Заглавная — только первая буква строки («Декабрь 2026»,
 * «20 декабря»): CSS capitalize поднимал каждое слово — «За Всё Время», «20 Декабря».
 */
export function periodLabel(p: Period): string {
  const v = periodLabelRaw(p)
  return v.charAt(0).toUpperCase() + v.slice(1)
}

function periodLabelRaw(p: Period): string {
  if (p.mode === 'all') return 'За всё время'
  const { start, end } = periodBounds(p)
  switch (p.mode) {
    case 'day':
      return formatDay(start)
    case 'week': {
      const last = end.subtract(1, 'day')
      // Неделя внутри месяца — «14–20 дек.», а не «14 дек. – 20 дек.».
      return start.month() === last.month()
        ? `${start.format('D')}–${last.format('D MMM')}`
        : `${start.format('D MMM')} – ${last.format('D MMM')}`
    }
    case 'month':
      return start.format('MMMM YYYY')
    case 'year':
      return start.format('YYYY')
    case 'range': {
      const last = end.subtract(1, 'day')
      return `${start.format(start.isSame(last, 'month') ? 'D' : 'D MMM')} – ${last.format('D MMM YYYY')}`.replace(/^(\d+) – /, '$1–')
    }
  }
}

/* ---------- Селекторы ---------- */

/*
 * Как устроена мемоизация и зачем именно так.
 *
 * Раньше результат кэшировался в WeakMap по ссылке на объект состояния. Но
 * zustand создаёт НОВЫЙ объект состояния на каждое изменение, поэтому кэш
 * промахивался всегда: любое изменение (хоть смена темы) заставляло селекторы
 * строить новые массивы, `useStore` видел новую ссылку и будил все подписанные
 * компоненты. Отсюда полная перерисовка дерева на каждую записанную операцию.
 *
 * Теперь два уровня защиты:
 *
 *  1. `deps` (не обязателен) — если перечисленные зависимости не изменились,
 *     тело селектора вообще не выполняется. Экономит вычисления.
 *  2. СОХРАНЕНИЕ ССЫЛКИ — после пересчёта результат сравнивается с предыдущим,
 *     и при совпадении по содержимому отдаётся СТАРАЯ ссылка. Компонент не
 *     перерисовывается.
 *
 * Второй уровень важнее и надёжнее первого: он не зависит от того, правильно ли
 * перечислены зависимости. Даже если `deps` где-то указаны неполно или вовсе
 * отсутствуют, селектор всё равно честно пересчитается — устаревшие данные
 * показать невозможно. `deps` — только оптимизация поверх.
 */

/** Совпадают ли списки зависимостей (поэлементно, по ссылке). */
function sameDeps(a: readonly unknown[] | undefined, b: readonly unknown[]): boolean {
  if (!a || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false
  return true
}

/** Равенство объектов по собственным полям (один уровень). */
function sameFields(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  const ka = Object.keys(a as object)
  const kb = Object.keys(b as object)
  if (ka.length !== kb.length) return false
  const ra = a as Record<string, unknown>
  const rb = b as Record<string, unknown>
  for (const k of ka) if (!Object.is(ra[k], rb[k])) return false
  return true
}

/**
 * Одинаков ли результат селектора по содержимому.
 *
 * Глубина — два уровня, и этого ровно хватает: массивы транзакций состоят из тех
 * же самых объектов (сравнение по ссылке отрабатывает сразу), а агрегаты
 * категорий каждый раз собираются заново, но из тех же значений — их сравниваем
 * по полям. Глубже не идём, чтобы стоимость сравнения оставалась линейной.
 */
function sameResult(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!sameFields(a[i], b[i])) return false
    return true
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  // Словарь вида { RUB: { income, expense, balance } } — значения тоже сравниваем
  // по полям, иначе вложенные объекты всегда «разные» и ссылка не переиспользуется.
  const ka = Object.keys(a as object)
  const kb = Object.keys(b as object)
  if (ka.length !== kb.length) return false
  const ra = a as Record<string, unknown>
  const rb = b as Record<string, unknown>
  for (const k of ka) if (!sameFields(ra[k], rb[k])) return false
  return true
}

export function memo1<R>(fn: (s: State) => R, deps?: (s: State) => readonly unknown[]): (s: State) => R {
  let lastState: State | undefined
  let lastDeps: readonly unknown[] | undefined
  let last: R
  let filled = false

  return (s) => {
    if (filled) {
      if (lastState === s) return last
      if (deps) {
        const d = deps(s)
        if (sameDeps(lastDeps, d)) {
          lastState = s
          return last
        }
        lastDeps = d
      }
    } else if (deps) {
      lastDeps = deps(s)
    }
    const next = fn(s)
    lastState = s
    if (filled && sameResult(last, next)) return last
    last = next
    filled = true
    return last
  }
}

/**
 * То же для селекторов с параметром. Кэш — обычный Map по параметру: значения
 * параметров у нас перечислимы и их немного (вид операции, id категории,
 * гранулярность), так что расти ему некуда.
 */
export function memo2<P, R>(
  fn: (s: State, p: P) => R,
  deps?: (s: State, p: P) => readonly unknown[],
): (s: State, p: P) => R {
  interface Entry {
    state?: State
    deps?: readonly unknown[]
    value: R
    filled: boolean
  }
  const cache = new Map<P, Entry>()

  return (s, p) => {
    let e = cache.get(p)
    if (!e) {
      e = { value: undefined as R, filled: false }
      cache.set(p, e)
    }
    if (e.filled) {
      if (e.state === s) return e.value
      if (deps) {
        const d = deps(s, p)
        if (sameDeps(e.deps, d)) {
          e.state = s
          return e.value
        }
        e.deps = d
      }
    } else if (deps) {
      e.deps = deps(s, p)
    }
    const next = fn(s, p)
    e.state = s
    if (e.filled && sameResult(e.value, next)) return e.value
    e.value = next
    e.filled = true
    return e.value
  }
}

/**
 * Сегодняшний день (местная полночь) — зависимость селекторов, которые считают
 * от «сейчас» (текущий месяц, «сегодня»): с новым днём они пересчитываются при
 * первом же изменении стора, как и без зависимостей, а между днями — только
 * когда меняются их данные, а не на каждый set() (смена вкладки, периода, track).
 */
const todayKey = () => localDayKey(Date.now())

/**
 * Источник транзакций для финансовых экранов: демо-набор, если включён
 * демо-режим, иначе реальные данные пользователя. Профиль/уровни/задания
 * читают `s.transactions` напрямую и демо не затрагивает их.
 */
export const activeTransactions: (s: State) => Transaction[] = memo1(
  (s) => (s.demoMode ? demoTransactions() : s.transactions),
  (s) => [s.demoMode, s.transactions],
)

/**
 * Опыт — единственный источник: уровень, рейтинг, история и «Путь» берут его
 * отсюда. Записи из файла, загруженного с WEEK_FROM, не в счёт (shared/xp).
 */
export const selectXp: (s: State) => number = memo1(
  (s) => computeXp(xpRecords(s.transactions), s.bonusXp),
  (s) => [s.transactions, s.bonusXp],
)

/** Все категории: встроенные + пользовательские. */
export const selectAllCategories: (s: State) => Category[] = memo1(
  (s) => [...DEFAULT_CATEGORIES, ...s.customCategories],
  (s) => [s.customCategories],
)

export const selectCategoriesByKind: (s: State, kind: CategoryKind) => Category[] = memo2(
  (s, kind) => selectAllCategories(s).filter((c) => c.kind === kind),
  (s) => [selectAllCategories(s)],
)

export const selectPeriodTransactions: (s: State) => Transaction[] = memo1(
  (s) => {
    const { start, end } = periodBounds(s.period)
    const lo = +start
    const hi = +end
    // parseDay, а не dayjs(): цикл идёт по всем операциям, а dayjs создаёт
    // объект-обёртку на каждый вызов. И не Date.parse — он разбирает дату без
    // времени как полночь UTC, см. [[lib/day]].
    return activeTransactions(s).filter((t) => {
      const x = parseDay(t.date)
      return x >= lo && x < hi
    })
  },
  (s) => [activeTransactions(s), s.period],
)

/** Валюта операции с фолбэком на глобальную (для старых записей без currency). */
export const txCurrency = (t: Transaction, s: State): Currency => t.currency ?? s.currency

/**
 * Список доступных «счетов» = валюты, встречающиеся в данных (для переключателя
 * счёта в Аналитике). Если валюта одна — переключатель не показываем.
 */
export const selectAccounts: (s: State) => Currency[] = memo1(
  (s) => {
    const seen = new Set<Currency>()
    for (const t of activeTransactions(s)) seen.add(txCurrency(t, s))
    return [...seen]
  },
  (s) => [activeTransactions(s), s.currency],
)

/**
 * Транзакции текущего периода с учётом выбранного «счёта»: если account задан —
 * только операции этой валюты, иначе все (прежнее поведение). База для всех
 * аналитических агрегатов (диаграмма / категории / по дням).
 */
export const selectAccountTransactions: (s: State) => Transaction[] = memo1(
  (s) => {
    const txs = selectPeriodTransactions(s)
    // Всегда одна валюта. Раньше при невыбранном счёте возвращались операции
    // всех валют, и агрегаты складывали гривны с евро, подписывая результат
    // одним значком. Курсов в приложении нет, складывать нечем — поэтому без
    // выбранного счёта считаем основную валюту.
    const cur = s.account ?? s.currency
    return txs.filter((t) => txCurrency(t, s) === cur)
  },
  // s.currency — потому что txCurrency подставляет её операциям без своей валюты.
  (s) => [selectPeriodTransactions(s), s.account, s.currency],
)

/** Валюта для подписей в Аналитике: выбранный счёт или глобальная. */
export function selectAnalyticsCurrency(s: State): Currency {
  return s.account ?? s.currency
}

/**
 * Баланс за всё время по каждой валюте (доходы − расходы). Для целей с
 * синхронизацией и заданной валютой — чтобы €-цель считалась по €-операциям,
 * а не по смешанной сумме всех валют.
 */
export const selectNetBalanceByCurrency: (s: State) => Record<string, number> = memo1(
  (s) => {
    const result: Record<string, number> = {}
    for (const t of activeTransactions(s)) {
      const cur = t.currency ?? s.currency
      result[cur] = (result[cur] ?? 0) + (t.type === 'income' ? t.amount : -t.amount)
    }
    return result
  },
  (s) => [activeTransactions(s), s.currency],
)

/**
 * Итоги текущего периода, сгруппированные по валюте операции.
 * Старые транзакции без явной currency попадают в глобальную s.currency.
 * Используется для отображения мультивалютного баланса в BalanceCard.
 */
export const selectTotalsByCurrency: (
  s: State,
) => Record<string, { income: number; expense: number; balance: number }> = memo1(
  (s) => {
    const txs = selectPeriodTransactions(s)
    const result: Record<string, { income: number; expense: number; balance: number }> = {}
    for (const t of txs) {
      const cur = t.currency ?? s.currency
      if (!result[cur]) result[cur] = { income: 0, expense: 0, balance: 0 }
      if (t.type === 'income') {
        result[cur].income += t.amount
        result[cur].balance += t.amount
      } else {
        result[cur].expense += t.amount
        result[cur].balance -= t.amount
      }
    }
    return result
  },
  (s) => [selectPeriodTransactions(s), s.currency],
)

/**
 * Сколько «накоплено» по цели: для синхронизированной с балансом — текущий
 * общий баланс (не уходит в минус), иначе сумма ручных взносов.
 */
export function goalSavedAmount(s: State, g: Goal): number {
  if (!g.syncBalance) return g.saved
  const cur = g.currency ?? s.currency
  return Math.max(0, selectNetBalanceByCurrency(s)[cur] ?? 0)
}

export interface CategoryAggregate {
  categoryId: string
  name: string
  color: string
  icon: string
  amount: number
  count: number
  pct: number
  kind: CategoryKind
  /**
   * Валюта категории: если все операции в одной валюте — она; если смешаны
   * (бывает только в режиме «Все») — fallback (валюта аналитики/счёта). Нужна,
   * чтобы сумма показывалась в правильном символе (например 80 € вместо 80 ₴).
   */
  currency: Currency
}

function aggregateByCategory(
  all: Category[],
  txs: Transaction[],
  kind: CategoryKind,
  fallback: Currency,
): CategoryAggregate[] {
  const month = txs.filter((t) => t.type === kind)
  const map = new Map<string, { amount: number; count: number; currency: Currency | 'mixed' | null }>()

  for (const t of month) {
    const entry = map.get(t.categoryId) ?? { amount: 0, count: 0, currency: null as Currency | 'mixed' | null }
    const cur = t.currency ?? fallback
    entry.amount += t.amount
    entry.count += 1
    entry.currency = entry.currency === null ? cur : entry.currency === cur ? cur : 'mixed'
    map.set(t.categoryId, entry)
  }

  const total = month.reduce((sum, t) => sum + t.amount, 0) || 1

  return all
    .filter((c) => c.kind === kind && map.has(c.id))
    .map((c) => {
      const v = map.get(c.id)!
      return {
        categoryId: c.id,
        name: c.name,
        color: c.color,
        icon: c.icon,
        amount: v.amount,
        count: v.count,
        pct: (v.amount / total) * 100,
        kind: c.kind,
        currency: v.currency && v.currency !== 'mixed' ? v.currency : fallback,
      }
    })
    .sort((a, b) => b.amount - a.amount)
}

/** Категории по выбранному счёту (для Аналитики). */
export const selectByCategoryAccount: (s: State, kind: CategoryKind) => CategoryAggregate[] = memo2(
  (s, kind) => aggregateByCategory(selectAllCategories(s), selectAccountTransactions(s), kind, selectAnalyticsCurrency(s)),
  (s) => [selectAllCategories(s), selectAccountTransactions(s), selectAnalyticsCurrency(s)],
)

/** Операции категории за период с учётом выбранного счёта (для раскрытия строки). */
export const selectTransactionsByCategory: (s: State, categoryId: string) => Transaction[] = memo2(
  (s, categoryId) =>
    selectAccountTransactions(s)
      .filter((t) => t.categoryId === categoryId)
      .sort((a, b) => (a.date < b.date ? 1 : -1)),
  (s) => [selectAccountTransactions(s)],
)

export interface BudgetStatus {
  categoryId: string
  name: string
  color: string
  icon: string
  limit: number
  spent: number
  ratio: number
  level: 'ok' | 'warn' | 'over'
}

/**
 * Бюджеты — месячная концепция, поэтому статусы считаем только когда выбран
 * режим «Месяц». В остальных режимах возвращаем [] (полос/плашек нет).
 */
export const selectBudgetStatuses: (s: State) => BudgetStatus[] = memo1(
  (s) => {
    if (s.period.mode !== 'month') return []
    const all = selectAllCategories(s)
    // С учётом выбранного счёта: расход считаем в той же валюте, что и аналитика.
    // Корректировка «Сверить баланс» — не трата: в лимит не идёт (бот считает так же).
    const month = selectAccountTransactions(s).filter((t) => t.type === 'expense' && !t.adjust)
    const spentByCat = new Map<string, number>()
    for (const t of month) {
      spentByCat.set(t.categoryId, (spentByCat.get(t.categoryId) ?? 0) + t.amount)
    }
    return Object.entries(s.budgets)
      .filter(([, limit]) => limit > 0)
      .map(([categoryId, limit]) => {
        const cat = getCategory(categoryId, all)
        const spent = spentByCat.get(categoryId) ?? 0
        const ratio = spent / limit
        const level: BudgetStatus['level'] = ratio >= 1 ? 'over' : ratio >= 0.8 ? 'warn' : 'ok'
        return { categoryId, name: cat.name, color: cat.color, icon: cat.icon, limit, spent, ratio, level }
      })
      .sort((a, b) => b.ratio - a.ratio)
  },
  (s) => [s.period.mode, s.budgets, selectAllCategories(s), selectAccountTransactions(s)],
)

export const selectExceededBudgets: (s: State) => BudgetStatus[] = memo1(
  (s) => selectBudgetStatuses(s).filter((b) => b.level !== 'ok'),
  (s) => [selectBudgetStatuses(s)],
)

/**
 * Расход за ТЕКУЩИЙ календарный месяц (для общего месячного бюджета на вкладке
 * «Планирование»). Не зависит от выбранного периода просмотра.
 */
export const selectCurrentMonthExpense: (s: State) => number = memo1(
  (s) => {
    const start = +dayjs().startOf('month')
    const end = +dayjs().startOf('month').add(1, 'month')
    // Строго одна валюта: бюджет задан в конкретной валюте, и складывать
    // с ним операции в другой — то же самое, что складывать метры с литрами.
    const cur = s.account ?? s.currency
    return activeTransactions(s)
      .filter((t) => t.type === 'expense' && !t.adjust && txCurrency(t, s) === cur)
      .reduce((sum, t) => {
        const x = parseDay(t.date)
        return x >= start && x < end ? sum + t.amount : sum
      }, 0)
  },
  (s) => [activeTransactions(s), s.account, s.currency, todayKey()],
)

/**
 * Расход текущего календарного месяца в разрезе категорий — основа вкладки
 * «Лимиты». Не зависит от выбранного периода просмотра (лимиты всегда месячные).
 */
/* ---------- Быстрый повтор частых операций ---------- */

export interface FrequentEntry {
  categoryId: string
  amount: number
  currency: Currency
  /** Сколько раз такая пара встретилась в окне — по нему и сортируем. */
  count: number
}

/** Окно поиска привычек и порог, ниже которого пара — просто случайная запись. */
const FREQUENT_WINDOW_DAYS = 90
const FREQUENT_MIN_COUNT = 2
const FREQUENT_MAX = 4

/**
 * Частые операции: пары «категория + сумма», которые человек записывает
 * регулярно (кофе, метро, обед). Нужны для повтора в один тап — самый частый
 * сценарий в трекере расходов.
 *
 * Совпадение суммы требуется точное: привычные траты обычно круглые, а нестрогое
 * сравнение давало бы мусорные подсказки. Пары, встретившиеся один раз, не
 * показываем — это не привычка.
 *
 * Берём `s.transactions`, а не `activeTransactions`: подсказки должны отражать
 * реальные привычки человека. В демо-режиме их просто не будет, и это честнее,
 * чем предлагать повторить выдуманную операцию.
 *
 * Окно считается от `Date.now()` на момент пересчёта; результат кэшируется до
 * следующего изменения операций. За сессию граница окна не сдвигается заметно.
 */
export const selectFrequent: (s: State, kind: CategoryKind) => FrequentEntry[] = memo2(
  (s, kind) => {
    const since = Date.now() - FREQUENT_WINDOW_DAYS * 864e5
    const map = new Map<string, FrequentEntry & { last: number }>()
    for (const t of s.transactions) {
      if (t.type !== kind || t.adjust) continue
      const at = parseDay(t.date)
      if (!Number.isFinite(at) || at < since) continue
      const cur = t.currency ?? s.currency
      const key = `${t.categoryId}|${t.amount}|${cur}`
      const hit = map.get(key)
      if (hit) {
        hit.count += 1
        if (at > hit.last) hit.last = at
      } else {
        map.set(key, { categoryId: t.categoryId, amount: t.amount, currency: cur, count: 1, last: at })
      }
    }
    return [...map.values()]
      .filter((e) => e.count >= FREQUENT_MIN_COUNT)
      .sort((a, b) => b.count - a.count || b.last - a.last)
      .slice(0, FREQUENT_MAX)
      .map(({ categoryId, amount, currency, count }) => ({ categoryId, amount, currency, count }))
  },
  (s) => [s.transactions, s.currency],
)

/* ---------- Остаток на сегодня ---------- */

export interface DailyAllowance {
  /** Сколько можно тратить в день, чтобы уложиться в остаток месяца. */
  perDay: number
  /** Сколько ещё можно потратить сегодня (может быть отрицательным). */
  leftToday: number
  spentToday: number
  daysLeft: number
  /** Остаток месячного бюджета с учётом сегодняшних трат (отрицательный — перерасход месяца). */
  monthLeft: number
  /** Обязательные платежи месяца, ещё не оплаченные (уже вычтены из perDay). */
  fixedAhead: number
}

/**
 * Дневной лимит из месячного бюджета. Пересчитывается каждый день от ОСТАТКА
 * бюджета, а не делит бюджет поровну изначально: перерасход сегодня ужимает
 * завтрашний лимит, экономия — расширяет. Это и делает подсказку живой.
 *
 * `null`, когда месячный бюджет не задан — тогда показывать нечего.
 */
export const selectDailyAllowance: (s: State) => DailyAllowance | null = memo1(
  (s) => {
    const budget = effectiveBudget(s)
    if (!(budget > 0)) return null
    const now = dayjs()
    const monthStart = +now.startOf('month')
    const monthEnd = +now.startOf('month').add(1, 'month')
    const dayStart = +now.startOf('day')
    // Верхняя граница «сегодня»: записанное наперёд (аренда на 25-е) — трата месяца,
    // а не сегодняшняя. Без неё оно возвращалось в остаток (perDay прибавляет
    // spentToday) и «можно в день» выходило больше, а «сегодня» — сверх нормы.
    const dayEnd = +now.startOf('day').add(1, 'day')

    let spentMonth = 0
    let spentToday = 0
    // Бюджет задан в одной валюте — значит и расход по нему считаем в ней же.
    // Без этого фильтра гривны прибавлялись к евро, месячный расход выходил
    // больше бюджета, и дневной лимит схлопывался в ноль.
    const cur = s.account ?? s.currency
    for (const t of activeTransactions(s)) {
      if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
      const at = parseDay(t.date)
      if (at < monthStart || at >= monthEnd) continue
      spentMonth += t.amount
      if (at >= dayStart && at < dayEnd) spentToday += t.amount
    }

    // Обязательные платежи (2.18, как «свободные деньги» в Simplifi/Monarch):
    // ещё не оплаченные в этом месяце вычитаем из остатка заранее — аренда 25-го
    // не должна сначала разрешать тратить её по частям, а потом «съедать» месяц.
    // Оплаченный сегодня платёж — не сегодняшняя гибкая трата: «сегодня» его не считает.
    const fixed = selectFixedMonth(s)
    let fixedToday = 0
    for (const it of fixed.items) if (it.paid && it.paidAt !== undefined && it.paidAt >= dayStart && it.paidAt < dayEnd) fixedToday += it.paid
    const flexToday = Math.max(0, spentToday - fixedToday)

    // Сегодняшний день тоже считается оставшимся — иначе в последний день месяца
    // получилось бы деление на ноль.
    const daysLeft = Math.max(1, now.daysInMonth() - now.date() + 1)
    const perDay = Math.max(0, (budget - spentMonth + flexToday - fixed.pending) / daysLeft)
    return {
      perDay,
      leftToday: perDay - flexToday,
      spentToday: flexToday,
      daysLeft,
      monthLeft: budget - spentMonth,
      fixedAhead: fixed.pending,
    }
  },
  // account/currency — считаем в валюте отображения, при переключении пересчитываем.
  // День — «сегодня» и остаток дней: открытое через полночь приложение иначе
  // считало бы вчерашнее «сегодня», пока не сменятся данные.
  (s) => [activeTransactions(s), s.monthlyBudget, s.budgetMeta, s.account, s.currency, selectFixedMonth(s), todayKey()],
)

/**
 * Обязательные платежи текущего месяца (2.18): регулярные (найденные и
 * отмеченные ⟳), оплаченные и ещё впереди, — в валюте счёта.
 */
export const selectFixedMonth: (s: State) => FixedMonth = memo1(
  (s) => {
    const start = +dayjs().startOf('month')
    const end = +dayjs().startOf('month').add(1, 'month')
    const cur = s.account ?? s.currency
    const tx: { categoryId: string; amount: number; at: number; note?: string }[] = []
    for (const t of activeTransactions(s)) {
      if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
      const at = parseDay(t.date)
      if (at >= start && at < end) tx.push({ categoryId: t.categoryId, amount: t.amount, at, note: t.note })
    }
    tx.sort((a, b) => a.at - b.at)
    return fixedOfMonth(selectRecurring(s), tx, end)
  },
  (s) => [selectRecurring(s), activeTransactions(s), s.account, s.currency, todayKey()],
)

export const selectCurrentMonthExpenseByCategory: (s: State) => Record<string, number> = memo1(
  (s) => {
    const start = +dayjs().startOf('month')
    const end = +dayjs().startOf('month').add(1, 'month')
    const out: Record<string, number> = {}
    // Лимит стоит в одной валюте — значит и расход по нему считаем в ней же.
    const cur = s.account ?? s.currency
    for (const t of activeTransactions(s)) {
      if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (x < start || x >= end) continue
      out[t.categoryId] = (out[t.categoryId] ?? 0) + t.amount
    }
    return out
  },
  (s) => [activeTransactions(s), s.account, s.currency, todayKey()],
)

/** За сколько последних ПОЛНЫХ месяцев считаем средний расход категории. */
const AVG_MONTHS = 3

/**
 * Средний месячный расход по категориям за последние (до `AVG_MONTHS`) полные
 * месяцы учёта — те же, что у «обычного месяца». Текущий исключён: он ещё не
 * закончился и занижал бы среднее. Месяцы, когда человек ещё не записывал, —
 * тоже: у начавшего в ноябре еда на 31 000 делилась на три и советовала лимит 10 333.
 * Нужен для подсказки «поставить лимит из среднего»: главный барьер при
 * настройке лимитов — не знать, какую цифру вписать.
 */
export const selectAvgMonthlyExpenseByCategory: (s: State) => Record<string, number> = memo1(
  (s) => {
    const sums: Record<string, number> = {}
    const full = fullMonths(s, 'expense')
    for (const m of full) for (const t of m.txs) sums[t.categoryId] = (sums[t.categoryId] ?? 0) + t.amount
    const out: Record<string, number> = {}
    for (const [id, sum] of Object.entries(sums)) out[id] = Math.round(sum / full.length)
    return out
  },
  (s) => [activeTransactions(s), s.account, s.currency, todayKey()],
)

/**
 * Обычный расход за месяц (2.16) — подсказка, какой бюджет поставить: среднее
 * последних (до трёх) ПОЛНЫХ месяцев, в которые учёт уже шёл с начала месяца
 * (допуск 3 дня). Неполный первый месяц занизил бы цифру. Нет такого месяца — 0.
 */
export const selectTypicalMonthSpend: (s: State) => number = memo1(
  (s) => typicalMonth(s, 'expense'),
  (s) => [activeTransactions(s), s.account, s.currency, todayKey()],
)

/** Обычный доход за месяц — тем же правилом (для бюджета «от дохода», 2.18). */
export const selectTypicalMonthIncome: (s: State) => number = memo1(
  (s) => typicalMonth(s, 'income'),
  (s) => [activeTransactions(s), s.account, s.currency, todayKey()],
)

function typicalMonth(s: State, type: 'expense' | 'income'): number {
  const full = fullMonths(s, type)
  return full.length ? Math.round(full.reduce((a, m) => a + m.sum, 0) / full.length) : 0
}

/**
 * Последние (до `AVG_MONTHS`) завершённые месяцы, в которые учёт шёл с начала
 * (допуск 3 дня) и что-то записано: операции вида `type` в валюте счёта. Начало
 * учёта — тоже в этой валюте: рублёвый счёт, заведённый 20-го, не «полный
 * месяц» оттого, что евро человек записывал с весны.
 */
function fullMonths(s: State, type: 'expense' | 'income'): { txs: Transaction[]; sum: number }[] {
  const cur = s.account ?? s.currency
  const thisMonth = dayjs().startOf('month')
  // Начала трёх прошлых месяцев, старший первым: месяц операции — по ним, а не
  // dayjs на каждую операцию (селектор Главной, пересчёт на каждую запись).
  const starts = Array.from({ length: AVG_MONTHS }, (_, i) => +thisMonth.subtract(AVG_MONTHS - i, 'month'))
  const from = starts[0]
  const to = +thisMonth
  let first = Infinity
  const months = starts.map((start) => ({ start, txs: [] as Transaction[], sum: 0 }))
  for (const t of activeTransactions(s)) {
    if (t.adjust || txCurrency(t, s) !== cur) continue
    const x = parseDay(t.date)
    if (!Number.isFinite(x)) continue
    if (x < first) first = x
    if (t.type !== type || x < from || x >= to) continue
    let i = AVG_MONTHS - 1
    while (x < starts[i]) i--
    months[i].txs.push(t)
    months[i].sum += t.amount
  }
  return months.filter((m) => m.sum > 0 && first <= m.start + 3 * DAY_MS)
}

/* ---------- Метрики для финансовых заданий ---------- */
/*
 * Считаются по РЕАЛЬНЫМ операциям (`s.transactions`), а не `activeTransactions`:
 * задания/профиль демо-режимом не затрагиваются (правило проекта). Возвращают
 * примитивы, поэтому ререндер-варнингов нет; memo1 — ради стабильности перерасчёта.
 */

/** Сколько различных категорий использовано (для задания «5 разных категорий»). */
export const selectCategoriesUsed: (s: State) => number = memo1(
  (s) => new Set(s.transactions.map((t) => t.categoryId)).size,
  (s) => [s.transactions, s.account, s.currency],
)


/**
 * Текущая серия записей (2.16) — та же, что на плитке «Серия записей»: дни, в
 * которые что-то записывали (по моменту записи, а не по дате операции), с
 * заморозками адвента. Для задания «веди учёт N дней подряд».
 */
export const selectLogDayStreak: (s: State) => number = memo1(
  (s) => effectiveStreak(s.streak, undefined, freezesLeft(s.advent)),
  (s) => [s.streak, s.advent],
)

/** Сколько накопительных целей полностью достигнуто (для задания «достигни цели»). */
/** Валюты быстрого выбора в форме: заданные вручную либо подобранные по данным. */
export const selectQuickCurrencies: (s: State) => Currency[] = memo1(
  (s) => (s.quickCurrencies.length > 0 ? s.quickCurrencies.slice(0, 3) : quickCurrenciesOf(s)),
  (s) => [s.quickCurrencies, s.transactions, s.currency],
)

export const selectGoalsReached: (s: State) => number = memo1(
  (s) => s.goals.filter((g) => g.target > 0 && goalSavedAmount(s, g) >= g.target).length,
  // Цели с syncBalance читают баланс по валютам — он и стоит в зависимостях.
  (s) => [s.goals, selectNetBalanceByCurrency(s), s.currency],
)

/**
 * 1, если прошлый месяц закончен в пределах бюджета: бюджет уже стоял (не позже
 * 10-го того месяца, как у итога месяца в Планировании) и траты были. Идущий
 * месяц не в счёт — иначе задание «удержи месяц» выполнялось 2-го числа.
 */
export const selectBudgetMonthKept: (s: State) => number = memo1(
  (s) => {
    if (s.monthlyBudget <= 0) return 0
    const now = dayjs().startOf('month')
    const prev = now.subtract(1, 'month')
    if ((s.budgetMeta.from ?? '') > prev.format('YYYY-MM') + '-10') return 0
    let spent = 0
    for (const t of s.transactions) {
      if (t.type !== 'expense' || t.adjust) continue
      const x = parseDay(t.date)
      if (x >= +prev && x < +now) spent += t.amount
    }
    return spent > 0 && spent <= effectiveBudget(s, +prev) ? 1 : 0
  },
  (s) => [s.transactions, s.monthlyBudget, s.budgetMeta, todayKey()],
)

/** Глубина истории для поиска регулярных платежей. */
const OVERVIEW_HISTORY_DAYS = 400

/**
 * Постоянные траты — то, что списывается каждый месяц одинаковой суммой.
 *
 * Отдельно от selectOverview и БЕЗ привязки к выбранному периоду: это срез
 * текущих обязательств. Иначе, листая июль в Аналитике, пользователь терял бы
 * подсказку «пора записать» на Главной.
 */
export const selectRecurring: (s: State) => Recurring[] = memo1(
  (s) => {
    const since = Date.now() - OVERVIEW_HISTORY_DAYS * DAY_MS
    // Одна валюта: подписка в евро и подписка в гривнах — разные обязательства,
    // и суммы у них несопоставимы (курсов в приложении нет).
    const cur = s.account ?? s.currency
    const history: Transaction[] = []
    for (const t of activeTransactions(s)) {
      if (t.adjust || txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (Number.isFinite(x) && x >= since) history.push(t)
    }
    const byId = new Map(selectAllCategories(s).map((c) => [c.id, c]))
    // Ручные — только у своих данных: в демо их нет.
    const manual = s.demoMode ? [] : s.recurringManual
    return buildRecurring(history, Date.now(), byId, selectAnalyticsCurrency(s), manual)
  },
  // «Пора записать» меняется со сменой дня, а не только данных.
  (s) => [activeTransactions(s), s.account, s.currency, s.customCategories, s.recurringManual, s.demoMode, todayKey()],
)

/**
 * Итоги прошедшего месяца — для карточки на Главной.
 *
 * Не зависят от выбранного ПЕРИОДА: это ретроспектива, а не срез, и она не
 * должна меняться от того, что человек листает Аналитику. А вот валюта
 * учитывается — иначе в мультивалютном профиле итог складывал бы гривны с
 * евро и подписывал результат одним значком.
 */
export const selectMonthlySummary: (s: State) => MonthlySummary | null = memo1(
  (s) => {
    const { start, end, prevStart } = previousMonthBounds(Date.now())
    const month: Transaction[] = []
    const prev: Transaction[] = []
    const cur = s.account ?? s.currency
    let firstDay = Infinity
    for (const t of activeTransactions(s)) {
      if (t.adjust || txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (!Number.isFinite(x)) continue
      if (x < firstDay) firstDay = x
      if (x >= start && x < end) month.push(t)
      else if (x >= prevStart && x < start) prev.push(t)
    }
    return buildMonthlySummary({
      month,
      prev,
      categories: selectAllCategories(s),
      monthStart: start,
      monthEnd: end,
      firstDay,
    })
  },
  // День — чтобы с новым месяцем итог стал итогом нового прошлого месяца.
  (s) => [activeTransactions(s), s.customCategories, s.account, s.currency, todayKey()],
)

export { getCategory }
