/**
 * Селекторы Аналитики (2.11): обзор и подсказки, календарь, шторка дня,
 * динамика, след категории. Отдельным модулем от стора: их и расчёты
 * lib/overview грузит только вкладка Аналитики (ленивый чанк), а стартовому
 * чанку с Главной они не нужны. Мемоизация — те же memo1/memo2 стора.
 */
import dayjs, { type Dayjs } from 'dayjs'
import {
  effectiveBudget,
  activeTransactions,
  memo1,
  memo2,
  periodBounds,
  selectAccountTransactions,
  selectAllCategories,
  selectAnalyticsCurrency,
  selectRecurring,
  txCurrency,
  UNIT,
  type Period,
  type State,
  type Transaction,
} from './transactions'
import { buildOverview, type Overview } from '../lib/overview'
import { localDayKey, parseDay } from '../lib/day'

/* ---------- Тренды (виджет «Динамика» Аналитики) ---------- */

export type TrendGranularity = 'day' | 'week' | 'month' | 'year'

export interface TrendBucket {
  label: string
  income: number
  expense: number
  /**
   * Учёт начался посреди корзины (пришёл 15 октября): её сумма — не «месяц»,
   * а полмесяца. Рисуем, но в «В среднем» не берём — занижала бы его.
   */
  partial: boolean
  /** Границы корзины (локальные полуночи) — для подписи в подсказке графика. */
  start: number
  end: number
}

const TREND_COUNT: Record<TrendGranularity, number> = { day: 14, week: 12, month: 12, year: 5 }
/** Меньше корзин на графике не оставляем, даже если данных совсем немного. */
const TREND_MIN_BUCKETS = 4

function trendLabel(d: Dayjs, g: TrendGranularity): string {
  switch (g) {
    case 'day':
      return d.format('D.MM')
    case 'week':
      return d.startOf('week').format('D.MM')
    case 'month':
      return d.format('MMM')
    case 'year':
      return d.format('YYYY')
  }
}

/** Запаздывание учёта, которое корзине прощаем (как PARTIAL_GRACE обзора). */
const TREND_PARTIAL_GRACE = 0.07

/**
 * Параметр — гранулярность (строка), чтобы memo2 кэшировал по ключу. Deps — с
 * сегодняшним днём: открытое через полночь приложение иначе держало бы
 * вчерашние корзины.
 */
export const selectTrend: (s: State, g: TrendGranularity) => TrendBucket[] = memo2(
  (s, g) => {
    const n = TREND_COUNT[g]
    const unit: dayjs.ManipulateType = g
    const now = dayjs()
    const buckets = Array.from({ length: n }, (_, i) => {
      const d = now.subtract(n - 1 - i, unit)
      const start = d.startOf(unit)
      return { start: +start, end: +start.add(1, unit), label: trendLabel(d, g), income: 0, expense: 0 }
    })
    // Счёт = валюта. Складывать разные валюты нечем (курсов в приложении нет),
    // поэтому без выбранного счёта считаем основную валюту — ту же, в которой
    // подписан график (selectAnalyticsCurrency).
    const cur = s.account ?? s.currency
    // Корзины идут подряд: операция вне [первая, последняя) — ни в одной, без
    // перебора всех корзин (история в разы длиннее графика, пересчёт — на каждую запись).
    const lo = buckets[0].start
    const hi = buckets[n - 1].end
    let firstDay = Infinity
    for (const t of activeTransactions(s)) {
      if (t.adjust || txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (x < firstDay) firstDay = x
      if (!(x >= lo && x < hi)) continue
      const b = buckets.find((bk) => x >= bk.start && x < bk.end)
      if (!b) continue
      if (t.type === 'income') b.income += t.amount
      else b.expense += t.amount
    }
    // Пустое прошлое не рисуем: у нового пользователя из двенадцати месяцев
    // одиннадцать были бы нулевыми, и график выглядел бы поломанным. Оставляем
    // минимум четыре корзины, чтобы не схлопнуть его в один столбик.
    const firstActive = buckets.findIndex((b) => b.income > 0 || b.expense > 0)
    const visible = firstActive > 0 ? buckets.slice(Math.min(firstActive, buckets.length - TREND_MIN_BUCKETS)) : buckets

    return visible.map(({ label, income, expense, start, end }) => {
      const days = Math.round((end - start) / 86_400_000)
      const partial = firstDay > start && Math.round((firstDay - start) / 86_400_000) > Math.floor(days * TREND_PARTIAL_GRACE)
      return { label, income, expense, start, end, partial }
    })
  },
  (s, g) => [activeTransactions(s), s.account, s.currency, g, localDayKey(Date.now())],
)

/* ---------- Снимки стора для ленты ---------- */

/**
 * Состояние, каким его должна показать лента Аналитики: сам объект стора, но
 * новый — только когда поменялось то, что виджеты читают. Подписка страницы
 * сравнивает десяток ссылок, а обзор (проходы по всей истории) считает уже
 * отложенная отрисовка ленты: раньше виджеты подписывались на selectOverview
 * сами, и расчёт вместе с перерисовкой всех шестнадцати карточек сидел прямо в
 * нажатии на стрелку периода (и в «Записать» на Главной — вкладка-сосед).
 */
export const selectFeedState: (s: State) => State = memo1(
  (s) => s,
  (s) => [...dataDeps(s), s.period, s.monthlyBudget, s.budgetMeta],
)

/** То же без периода и бюджета — для виджетов, которым период не важен. */
export const selectDataState: (s: State) => State = memo1((s) => s, dataDeps)

function dataDeps(s: State): readonly unknown[] {
  return [activeTransactions(s), s.account, s.currency, s.customCategories, s.recurringManual, s.demoMode, localDayKey(Date.now())]
}

/* ---------- Обзор (первый сегмент Аналитики) ---------- */

/** Сколько прошлых периодов берём для «обычной нормы» категории. */
const OVERVIEW_LOOKBACK = 3

/**
 * Границы предыдущих периодов такой же длины, свежайший первым.
 * Для «за всё время» предыдущего периода не существует — сравнивать не с чем.
 */
function previousWindows(p: Period, n: number): { start: number; end: number }[] {
  if (p.mode === 'all') return []
  const out: { start: number; end: number }[] = []

  if (p.mode === 'range') {
    // Произвольный диапазон сдвигаем на собственную длину.
    const { start, end } = periodBounds(p)
    const len = +end - +start
    for (let i = 1; i <= n; i++) out.push({ start: +start - len * i, end: +end - len * i })
    return out
  }

  const unit = UNIT[p.mode]
  for (let i = 1; i <= n; i++) {
    const anchor = dayjs(p.anchor).subtract(i, unit).format('YYYY-MM-DD')
    const { start, end } = periodBounds({ ...p, anchor })
    out.push({ start: +start, end: +end })
  }
  return out
}

/**
 * Всё, что нужно вкладке «Обзор», одним объектом.
 *
 * Один селектор, а не десяток: экран показывает срез целиком, а каждая
 * отдельная подписка — это ещё один шанс разбудить дерево. Считает он больше
 * остальных, поэтому deps перечислены честно: без изменения данных, периода,
 * счёта или лимита тело не выполняется вовсе.
 */
export const selectOverview: (s: State) => Overview = memo1(
  (s) => overviewOf(s, s.period),
  (s) => [...overviewDeps(s), s.period],
)

/** Всё, кроме периода, от чего зависит обзор. Сегодняшний день — тоже: открытое
 *  через полночь приложение иначе показывало бы «сегодня» вчерашним. */
const overviewDeps = (s: State): readonly unknown[] => [
  activeTransactions(s),
  s.account,
  s.currency,
  s.monthlyBudget,
  s.budgetMeta,
  s.customCategories,
  s.recurringManual,
  localDayKey(Date.now()),
]

/** Сколько посчитанных периодов помним. */
const OVERVIEWS_KEPT = 12
let kept: { deps: readonly unknown[]; byPeriod: Map<string, Overview> } | null = null

/**
 * Обзор периода с памятью: пока данные те же, уже виденный (или посчитанный
 * заранее, warmPreviousOverview) период не считается второй раз. Расчёт —
 * одна неделимая задача, ~20 мс под CPU ×4 на каждое нажатие стрелки.
 */
function overviewOf(s: State, period: Period): Overview {
  const deps = overviewDeps(s)
  if (!kept?.deps.every((d, i) => Object.is(d, deps[i]))) kept = { deps, byPeriod: new Map() }
  const { byPeriod } = kept
  const { start, end } = periodBounds(period)
  const lo = +start
  const hi = +end
  const key = `${period.mode}:${lo}:${hi}`
  const known = byPeriod.get(key)
  if (known) return known
  const cur = s.account ?? s.currency
  const inPeriod =
    period === s.period
      ? selectAccountTransactions(s)
      : activeTransactions(s).filter((t) => {
          if (txCurrency(t, s) !== cur) return false
          const x = parseDay(t.date)
          return x >= lo && x < hi
        })
  const o = overviewFor(s, period, inPeriod)
  if (byPeriod.size >= OVERVIEWS_KEPT) byPeriod.delete(byPeriod.keys().next().value!)
  byPeriod.set(key, o)
  return o
}

/** Прошлый период — заранее, в простое: назад листают чаще всего. */
export function warmPreviousOverview(s: State) {
  const p = s.period
  if (p.mode === 'all' || p.mode === 'range') return
  overviewOf(s, { ...p, anchor: dayjs(p.anchor).subtract(1, UNIT[p.mode]).format('YYYY-MM-DD') })
}

const localDayKeyIso = () => dayjs().format('YYYY-MM-DD')

/**
 * Обзор ТЕКУЩЕГО календарного месяца, какой бы период ни был выбран: прогноз и
 * «в день можно» вкладки «Бюджет» в Планировании. Тот же расчёт, что в
 * Аналитике, — раньше Планирование тянуло средний день на весь месяц
 * (175 563,85 ₽ против ≈148 999 ₽ на тех же данных: аренду первого числа
 * линейный прогноз «платил» каждый день). Выбран этот же месяц — тот же объект.
 */
export const selectMonthOverview = (s: State): Overview => {
  const month: Period = { mode: 'month', anchor: localDayKeyIso() }
  return s.period.mode === 'month' && +periodBounds(s.period).start === +periodBounds(month).start
    ? selectOverview(s)
    : selectThisMonth(s)
}

const selectThisMonth: (s: State) => Overview = memo1(
  (s) => {
    const p: Period = { mode: 'month', anchor: localDayKeyIso() }
    const { start, end } = periodBounds(p)
    const cur = s.account ?? s.currency
    const lo = +start
    const hi = +end
    const current = activeTransactions(s).filter((t) => {
      if (txCurrency(t, s) !== cur) return false
      const x = parseDay(t.date)
      return x >= lo && x < hi
    })
    return overviewFor(s, p, current)
  },
  (s) => [activeTransactions(s), s.account, s.currency, s.monthlyBudget, s.budgetMeta, s.customCategories, localDayKey(Date.now())],
)

/** Обзор периода `period`; `inPeriod` — его операции в валюте счёта (с корректировками). */
function overviewFor(s: State, period: Period, inPeriod: Transaction[]): Overview {
  const { start, end } = periodBounds(period)
  const recurring = selectRecurring(s)
  // Одна валюта, как и везде: текущий период уже отфильтрован
  // selectAccountTransactions, и прошлые окна должны считаться так же —
  // иначе сравнение «стало/было» складывало бы разные валюты.
  const cur = s.account ?? s.currency
  // Корректировки «Сверить баланс» — не траты: в обзор, подсказки и прогноз не идут.
  const inAccount = (t: Transaction) => !t.adjust && txCurrency(t, s) === cur
  const all = activeTransactions(s)

  const windows = previousWindows(period, OVERVIEW_LOOKBACK)
  const previous: Transaction[][] = windows.map(() => [])

  // Один проход по истории на все окна сразу: операций может быть тысячи.
  // Заодно — первый день учёта (дни до него — не «без трат»).
  let firstDay = Infinity
  for (const t of all) {
    if (!inAccount(t)) continue
    const x = parseDay(t.date)
    if (!Number.isFinite(x)) continue
    if (x < firstDay) firstDay = x
    for (let i = 0; i < windows.length; i++) {
      if (x >= windows[i].start && x < windows[i].end) {
        previous[i].push(t)
        break
      }
    }
  }

  return buildOverview({
    current: inPeriod.filter((t) => !t.adjust),
    previous,
    previousBounds: windows.map((w) => ({ start: localDayKey(w.start), end: localDayKey(w.end) })),
    categories: selectAllCategories(s),
    currency: selectAnalyticsCurrency(s),
    startKey: localDayKey(+start),
    endKey: localDayKey(+end),
    now: Date.now(),
    // С перенесённым из прошлого месяца остатком (2.18) — для того месяца, куда перенесли.
    budget: effectiveBudget(s, +start),
    // Бюджет месячный — на неделе или годе полоса врала бы.
    budgetApplies: period.mode === 'month',
    // «За всё время» — окно 1970…2100, реальных границ у него нет.
    openEnded: period.mode === 'all',
    // Аренда и подписки — не «разовые покупки» и не «мелочь».
    // Подорожавший платёж узнаётся и по новой цене (Recurring.keys).
    recurringKeys: new Set(recurring.flatMap((r) => r.keys)),
    upcoming: recurring.map((r) => ({ amount: r.amount, day: r.nextDay })),
    firstDay: firstDay === Infinity ? undefined : firstDay,
  })
}

/* ---------- Календарь Аналитики ---------- */

/** Итоги одного дня для календаря. */
export interface CalendarDay {
  expense: number
  income: number
  count: number
}

/**
 * Месяц календаря: итоги по дням в валюте счёта, индекс — число месяца (0 не
 * используется). Массив, а не Map: memo сравнивает результат по полям, а у Map
 * их нет — новый месяц «совпал» бы со старым, и календарь не обновлялся.
 * Параметр — начало месяца (локальная полночь), кэш — по нему: листая месяцы
 * туда-обратно, второй раз ничего не считаем.
 */
export const selectCalendarMonth: (s: State, monthStart: number) => (CalendarDay | null)[] = memo2(
  (s, monthStart) => {
    const first = new Date(monthStart)
    const next = +new Date(first.getFullYear(), first.getMonth() + 1, 1)
    const cur = s.account ?? s.currency
    const out: (CalendarDay | null)[] = new Array(32).fill(null)
    for (const t of activeTransactions(s)) {
      if (txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (!(x >= monthStart && x < next)) continue
      const d = new Date(x).getDate()
      const day = out[d] ?? (out[d] = { expense: 0, income: 0, count: 0 })
      if (t.type === 'income') day.income += t.amount
      else day.expense += t.amount
      day.count += 1
    }
    return out
  },
  (s, monthStart) => [activeTransactions(s), s.account, s.currency, monthStart],
)

/** Операции одного дня (локальная полночь) в валюте счёта — для шторки дня. */
export const selectDayTransactions: (s: State, dayKey: number) => Transaction[] = memo2(
  (s, dayKey) => {
    const cur = s.account ?? s.currency
    return activeTransactions(s)
      .filter((t) => txCurrency(t, s) === cur && parseDay(t.date) === dayKey)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
  },
  (s, dayKey) => [activeTransactions(s), s.account, s.currency, dayKey],
)

/* ---------- Помесячный след категории ---------- */

/** Сколько месяцев показываем в карточке категории. */
const CATEGORY_MONTHS = 6

export interface CategoryMonth {
  /** Короткая подпись месяца («авг.»). */
  label: string
  amount: number
  /** Начало месяца — ключом для React и для сортировки. */
  start: number
}

/**
 * Расходы категории по месяцам — «а как было раньше».
 *
 * Не зависит от выбранного периода: смысл именно в том, чтобы увидеть след
 * категории за полгода, каким бы месяцем ни листали Аналитику. Счёт при этом
 * учитывается — иначе в мультивалютном профиле сложились бы разные валюты.
 */
export const selectCategoryMonths: (s: State, categoryId: string) => CategoryMonth[] = memo2(
  (s, categoryId) => {
    const now = dayjs().startOf('month')
    const buckets = Array.from({ length: CATEGORY_MONTHS }, (_, i) => {
      const d = now.subtract(CATEGORY_MONTHS - 1 - i, 'month')
      return { start: +d, end: +d.add(1, 'month'), label: d.format('MMM'), amount: 0 }
    })
    const cur = s.account ?? s.currency
    // Тип не фильтруем: категория либо расходная, либо доходная — у «Зарплаты»
    // след по месяцам тоже есть (раньше считались только расходы — нули).
    for (const t of activeTransactions(s)) {
      if (t.categoryId !== categoryId) continue
      if (txCurrency(t, s) !== cur) continue
      const x = parseDay(t.date)
      if (!Number.isFinite(x)) continue
      for (const b of buckets) {
        if (x >= b.start && x < b.end) {
          b.amount += t.amount
          break
        }
      }
    }
    return buckets.map(({ label, amount, start }) => ({ label, amount, start }))
  },
  (s, categoryId) => [activeTransactions(s), s.account, s.currency, categoryId],
)

/** Итог прошлого месяца по бюджету — для карточки в начале месяца (2.18). */
export interface BudgetMonthResult {
  /** Месяц 'YYYY-MM'. */
  m: string
  budget: number
  spent: number
}

/**
 * Итог прошлого месяца: показываем первые две недели нового, пока его не
 * закрыли (перенос, цель, «Понятно»). Нет, если бюджет поставили позже 10-го
 * числа того месяца (сравнение с полным бюджетом было бы нечестным), в демо и
 * если трат в нём не было.
 */
export const selectBudgetLastMonth: (s: State) => BudgetMonthResult | null = memo1(
  (s) => {
    if (s.demoMode || !(s.monthlyBudget > 0)) return null
    const now = dayjs()
    if (now.date() > 14) return null
    const prev = now.startOf('month').subtract(1, 'month')
    const m = prev.format('YYYY-MM')
    const meta = s.budgetMeta
    if (meta.closed && meta.closed >= m) return null
    if (meta.from && meta.from > m + '-10') return null
    const start = +prev
    const end = +now.startOf('month')
    const cur = s.account ?? s.currency
    let spent = 0
    for (const t of s.transactions) {
      if (t.type !== 'expense' || t.adjust || txCurrency(t, s) !== cur) continue
      const at = parseDay(t.date)
      if (at >= start && at < end) spent += t.amount
    }
    if (!(spent > 0)) return null
    return { m, budget: effectiveBudget(s, +prev), spent: Math.round(spent * 100) / 100 }
  },
  (s) => [s.transactions, s.demoMode, s.monthlyBudget, s.budgetMeta, s.account, s.currency, localDayKey(Date.now())],
)
