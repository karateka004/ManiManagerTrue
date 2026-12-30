/**
 * Расчёты новой Аналитики: гонка с прошлым периодом, мост изменений, привычки,
 * покупки, карта года, «а если», итоги месяца. Чистый модуль (без React и стора),
 * едет только с вкладкой Аналитики. Правила — docs/analytics-3.md, «Расчёты».
 */
import type { Transaction } from '../store/transactions'

/** Локальные полуночи, конец не входит. */
export interface Span {
  start: number
  end: number
}

/* ---------- Гонка ---------- */

export interface Race {
  /** Накоплено к концу дня i, прожитые дни (сегодня — последняя точка). */
  fact: number[]
  /** Прогноз накопления: первая точка = fact.at(-1), последняя = projected. Пусто — прогноза нет. */
  ahead: number[]
  /** Разброс прогноза (низ, верх) той же длины, что ahead: первые точки совпадают с фактом. */
  low: number[]
  high: number[]
  /** Прошлый такой же период, накопление на всю длину шкалы (days). null — сравнивать не с чем. */
  prev: number[] | null
  /** Начало прошлого периода — для подписи «ноябрь». */
  prevStart: number | null
  /** Длина шкалы в днях. */
  days: number
  start: number
  /** Месячный бюджет; 0 — нет или период не месяц. */
  budget: number
  /** Период закончился. */
  complete: boolean
  /** Записанное наперёд внутри периода: входит в итог периода, но не в fact. */
  logged: number
}

/* ---------- Что изменилось ---------- */

export interface BridgeStep {
  categoryId: string
  /** Сейчас и тогда — к одному и тому же дню. */
  now: number
  was: number
  /** now − was. */
  delta: number
  /** Платёж тогда уже прошёл, а сейчас ждёт записи: это не экономия. */
  waiting?: boolean
}
export interface Bridge {
  /** Расход прошлого периода к этому дню и нынешний. from + Σdelta === to (до копейки). */
  from: number
  to: number
  /** По убыванию |delta|, все категории — и исчезнувшие. */
  steps: BridgeStep[]
  /**
   * Кто объясняет разницу: одна или две категории того же знака, что разница,
   * дающие ≥ 60 % её. Пусто — «понемногу везде».
   */
  drivers: string[]
}

/* ---------- Находки ---------- */

export interface Habit {
  key: string
  /** Самое частое написание заметки. */
  title: string
  count: number
  /** В скольких разных днях. */
  days: number
  total: number
  categoryId: string
}

/** Карточка находки. Порядок массива — порядок показа. Все суммы — в валюте обзора. */
export type Find =
  /** «Кофе — 14 раз, 4 300 ₽». */
  | { kind: 'habit'; habit: Habit }
  /** Выходной против будня. */
  | { kind: 'weekend'; ratio: number; weekend: number; weekday: number }
  /** Категория дорожает три завершённых периода подряд. */
  | { kind: 'trend'; categoryId: string; color: string; values: [number, number, number] }
  /** Покупки чаще или чек вырос: byCount + byPrice === разница. */
  | { kind: 'often'; categoryId: string; color: string; count: [was: number, now: number]; check: [was: number, now: number]; byCount: number; byPrice: number }
  /** Половина гибких трат — за n дней. */
  | { kind: 'half'; days: number; of: number; keys: number[] }
  /** Сколько стоит день ещё до первой покупки: регулярные × 12 / 365. */
  | { kind: 'fixed_day'; perDay: number; perMonth: number }
  /** Одна покупка забрала заметную долю. */
  | { kind: 'one_off'; tx: Transaction; share: number; color: string }
  /** Много мелочи. */
  | { kind: 'small'; count: number; total: number; limit: number }
  /** Дни подряд без трат (≥ 3). */
  | { kind: 'no_spend'; days: number }
  /** Категория дешевле обычного, и это не ждущий платёж. */
  | { kind: 'drop'; categoryId: string; color: string; amount: number; usual: number }
  /** Доходы раньше записывались, а сейчас их нет. */
  | { kind: 'no_income' }

/* ---------- Покупки ---------- */

export interface Purchase {
  tx: Transaction
  /** Локальная полночь дня. */
  day: number
  color: string
}

/* ---------- Карта года ---------- */

export interface YearMap {
  year: number
  /** [месяц 0…11][число 1…31]: гибкие траты; null — до начала учёта, в будущем или такого числа нет. */
  days: (number | null)[][]
  /** Верхние границы четырёх ступеней тепла. */
  steps: [number, number, number, number]
}

/* ---------- Месяцы ---------- */

export interface MonthSum {
  start: number
  income: number
  expense: number
  /** Учёт начался посреди месяца. */
  partial: boolean
  /** Идёт сейчас. */
  current: boolean
}

/* ---------- А если ---------- */

export interface CutBase {
  categoryId: string
  name: string
  color: string
  icon: string
  /** Обычный месяц категории: медиана полных месяцев, только гибкие траты. */
  typical: number
}

/* ---------- Итоги месяца ---------- */

export type MonthFact =
  | { kind: 'total'; spent: number; count: number; days: number }
  | { kind: 'change'; diff: number; prev: number; prevStart: number; driver: { categoryId: string; color: string; delta: number } | null }
  | { kind: 'top'; list: { categoryId: string; color: string; icon: string; amount: number; share: number }[] }
  | { kind: 'biggest'; tx: Transaction; color: string; peakDay: number; peakAmount: number }
  | { kind: 'habit'; habit: Habit; color: string }
  | { kind: 'free'; days: number; of: number }
  | { kind: 'left'; income: number; spent: number; left: number }
  | { kind: 'budget'; budget: number; spent: number }
