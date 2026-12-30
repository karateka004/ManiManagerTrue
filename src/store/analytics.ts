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
  selectAllCategories,
  selectAnalyticsCurrency,
  selectDailyAllowance,
  selectFixedMonth,
  selectRecurring,
  txCurrency,
  UNIT,
  type Period,
  type State,
  type Transaction,
} from './transactions'
import { buildOverview, type Overview } from '../lib/overview'
import { daysBetween, localDayKey, parseDay } from '../lib/day'
import type { Recurring } from '../lib/recurring'
import { regularKeysEver, regularTest } from '../../shared/recurring'
import {
  buildBridge,
  buildCutBases,
  buildFinds,
  buildMonthStory,
  buildRace,
  buildYearMap,
  listMonths,
  listPurchases,
  savingPace,
  type Bridge,
  type CutBase,
  type Find,
  type History,
  type MonthFact,
  type MonthSum,
  type Purchase,
  type Race,
  type Slice,
  type YearMap,
} from '../lib/insight-lab'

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
  (s, g) => [activeTransactions(s), s.account, s.currency, g, dayjs.locale(), localDayKey(Date.now())],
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

/**
 * Снимок для блоков ленты. Тот же самый: блоки зовут от него и селекторы
 * периода (гонка, находки, покупки), и без периода в зависимостях снимок
 * отдавал бы прошлый месяц после нажатия на стрелку.
 */
export const selectDataState = selectFeedState

function dataDeps(s: State): readonly unknown[] {
  return [activeTransactions(s), s.account, s.currency, s.customCategories, s.recurringManual, s.demoMode, dayjs.locale(), localDayKey(Date.now())]
}

/* ---------- Обзор (первый сегмент Аналитики) ---------- */

/**
 * Сколько прошлых периодов берём. «Обычная норма» категории — по трём свежим (это
 * решает lib/overview), а остальные — чтобы знать, который период подряд она дорожает.
 */
const OVERVIEW_LOOKBACK = 6
/** Для одного дня три прошлых — ничто: два из них легко пустые. Берём две недели. */
const DAY_LOOKBACK = 14

/**
 * Границы предыдущих периодов такой же длины, свежайший первым.
 * Для «за всё время» предыдущего периода не существует — сравнивать не с чем.
 */
function previousWindows(p: Period, n: number): { start: number; end: number }[] {
  if (p.mode === 'all') return []
  const out: { start: number; end: number }[] = []

  if (p.mode === 'range') {
    // Произвольный диапазон сдвигаем на собственную длину — днями, а не часами:
    // через перевод часов границы съезжали с полуночи, и крайний день выпадал.
    const { start, end } = periodBounds(p)
    const len = daysBetween(+start, +end)
    for (let i = 1; i <= n; i++) out.push({ start: +start.subtract(len * i, 'day'), end: +end.subtract(len * i, 'day') })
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
 *  через полночь приложение иначе показывало бы «сегодня» вчерашним. И язык дат:
 *  у английского неделя начинается с воскресенья. */
const overviewDeps = (s: State): readonly unknown[] => [
  activeTransactions(s),
  s.account,
  s.currency,
  s.monthlyBudget,
  s.budgetMeta,
  s.customCategories,
  s.recurringManual,
  s.demoMode,
  dayjs.locale(),
  localDayKey(Date.now()),
]

/** Сколько посчитанных периодов помним. */
const OVERVIEWS_KEPT = 12
let kept: { deps: readonly unknown[]; byPeriod: Map<string, Slice> } | null = null

/**
 * Обзор периода с памятью: пока данные те же, уже виденный (или посчитанный
 * заранее, warmPreviousOverview) период не считается второй раз. Расчёт —
 * одна неделимая задача, ~20 мс под CPU ×4 на каждое нажатие стрелки.
 */
const overviewOf = (s: State, period: Period): Overview => sliceOf(s, period).o

/** Обзор вместе с операциями, из которых он посчитан: гонке, мосту и находкам не проходить историю второй раз. */
function sliceOf(s: State, period: Period): Slice {
  const deps = overviewDeps(s)
  if (!kept?.deps.every((d, i) => Object.is(d, deps[i]))) kept = { deps, byPeriod: new Map() }
  const { byPeriod } = kept
  const { start, end } = periodBounds(period)
  const lo = +start
  const hi = +end
  const key = `${period.mode}:${lo}:${hi}`
  const known = byPeriod.get(key)
  if (known) return known
  const slice = overviewFor(s, period, lo, hi)
  if (byPeriod.size >= OVERVIEWS_KEPT) byPeriod.delete(byPeriod.keys().next().value!)
  byPeriod.set(key, slice)
  return slice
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
  (s) => overviewOf(s, { mode: 'month', anchor: localDayKeyIso() }),
  overviewDeps,
)

/**
 * Бюджет месяца, каким его честно сравнивать с тратами. Закончившийся месяц, в
 * котором бюджет ещё не стоял (поставили позже 10-го, а то и через два месяца), —
 * без него: «на 6 100 больше бюджета» про октябрь, когда бюджета не было. То же
 * правило — у итога бюджета в Планировании. Идущий месяц — всегда с бюджетом.
 */
function budgetOf(s: State, monthStart: number): number {
  // Бюджет — в основной валюте: с тратами другого счёта его не сравнить.
  if (selectAnalyticsCurrency(s) !== s.currency) return 0
  const month = dayjs(monthStart)
  const over = +month.add(1, 'month') <= Date.now()
  if (over && (s.demoMode || (s.budgetMeta.from ?? '') > month.format('YYYY-MM') + '-10')) return 0
  return effectiveBudget(s, monthStart)
}

/**
 * Регулярные платежи с честным сроком: уже оплаченный в этом месяце — на
 * следующий. «Оплачен» решает selectFixedMonth, как и на Главной: иначе прогноз
 * ждал бы второй аренды, а «можно в день» считал бы её оплаченной.
 */
function awaited(s: State): Recurring[] {
  const next = +dayjs().startOf('month').add(1, 'month')
  const paid = new Set(selectFixedMonth(s).items.filter((i) => i.paid !== undefined && i.r.nextDay < next).map((i) => i.r.id))
  const list = selectRecurring(s)
  if (!paid.size) return list
  return list.map((r) => {
    if (!paid.has(r.id)) return r
    const dom = new Date(r.nextDay).getDate()
    const last = new Date(new Date(next).getFullYear(), new Date(next).getMonth() + 1, 0).getDate()
    return { ...r, nextDay: +new Date(new Date(next).getFullYear(), new Date(next).getMonth(), Math.min(dom, last)), due: false }
  })
}

/** Обзор периода `period` с границами [lo, hi). */
function overviewFor(s: State, period: Period, lo: number, hi: number): Slice {
  const recurring = awaited(s)
  // Одна валюта и без корректировок «Сверить баланс» (это не траты) — и для
  // самого периода, и для прошлых: иначе «стало/было» складывало бы разное.
  const { txs, days, firstDay, keys, isRegular, since } = historyOf(s)
  const windows = previousWindows(period, period.mode === 'day' ? DAY_LOOKBACK : OVERVIEW_LOOKBACK)
  const previous: Transaction[][] = windows.map(() => [])
  const current: Transaction[] = []

  // Один проход по истории на все окна сразу: операций может быть тысячи.
  const from = windows.length ? windows[windows.length - 1].start : lo
  for (let i = 0; i < txs.length; i++) {
    const x = days[i]
    if (x >= lo) {
      if (x < hi) current.push(txs[i])
      continue
    }
    if (x < from) continue
    for (let w = 0; w < windows.length; w++) {
      if (x >= windows[w].start && x < windows[w].end) {
        previous[w].push(txs[i])
        break
      }
    }
  }

  const bounds = windows.map((w) => ({ start: localDayKey(w.start), end: localDayKey(w.end) }))
  const categories = selectAllCategories(s)
  const now = Date.now()
  const allowance = period.mode === 'month' && now >= lo && now < hi ? selectDailyAllowance(s) : null
  const o = buildOverview({
    current,
    previous,
    previousBounds: bounds,
    categories,
    currency: selectAnalyticsCurrency(s),
    startKey: localDayKey(lo),
    endKey: localDayKey(hi),
    now,
    // С перенесённым из прошлого месяца остатком (2.18) — для того месяца, куда перенесли.
    budget: period.mode === 'month' ? budgetOf(s, lo) : 0,
    allowance: allowance?.perDay,
    // Бюджет месячный — на неделе или годе полоса врала бы.
    budgetApplies: period.mode === 'month',
    // «За всё время» — окно 1970…2100, реальных границ у него нет.
    openEnded: period.mode === 'all',
    // Аренда и подписки — не «разовые покупки» и не «мелочь». Ключи — за всю
    // историю: в апреле аренда стоила 30 000, и в апреле это тоже аренда.
    recurringKeys: keys,
    upcoming: recurring.map((r) => ({ amount: r.amount, day: r.nextDay })),
    firstDay: firstDay === Infinity ? undefined : firstDay,
  })
  return { o, mode: period.mode, current, previous, bounds, isRegular, recurring, since, cats: new Map(categories.map((c) => [c.id, c])) }
}

/* ---------- Блоки новой ленты (расчёты — lib/insight-lab) ---------- */

const periodDeps = (s: State): readonly unknown[] => [...overviewDeps(s), s.period]
const slice = (s: State) => sliceOf(s, s.period)

/** Гонка: накопление против прошлого такого же периода. */
export const selectRace: (s: State) => Race | null = memo1((s) => buildRace(slice(s)), periodDeps)

/** Мост: из чего сложилась разница с прошлым периодом. */
export const selectBridge: (s: State) => Bridge | null = memo1((s) => buildBridge(slice(s)), periodDeps)

/** Гибкие траты периода по дате. */
export const selectPurchases: (s: State) => Purchase[] = memo1((s) => listPurchases(slice(s)), periodDeps)

/** Находки: до восьми, лучшие первыми. */
export const selectFinds: (s: State) => Find[] = memo1((s) => buildFinds(slice(s), selectPurchases(s), selectBridge(s)), periodDeps)

/**
 * Вся история счёта: своя валюта, без корректировок, с разобранными днями и
 * ключами регулярных платежей. Общая для обзора любого периода, карты года,
 * месяцев и «а если». Память своя: разницы между двумя Set memo1 не видит.
 */
let past: { deps: readonly unknown[]; h: History & { keys: ReadonlySet<string>; since: ReadonlyMap<string, number> } } | null = null
function historyOf(s: State) {
  const recurring = selectRecurring(s)
  const deps = [...historyDeps(s), recurring]
  if (past?.deps.every((d, i) => Object.is(d, deps[i]))) return past.h
  const cur = s.account ?? s.currency
  const txs: Transaction[] = []
  const days: number[] = []
  const since = new Map<string, number>()
  let firstDay = Infinity
  for (const t of activeTransactions(s)) {
    if (t.adjust || txCurrency(t, s) !== cur) continue
    const x = parseDay(t.date)
    if (!Number.isFinite(x)) continue
    txs.push(t)
    days.push(x)
    if (x < firstDay) firstDay = x
    if (t.type === 'expense' && x < (since.get(t.categoryId) ?? Infinity)) since.set(t.categoryId, x)
  }
  const keys = regularKeysEver(txs, s.demoMode ? [] : s.recurringManual, selectAnalyticsCurrency(s), days)
  for (const r of recurring) for (const k of r.keys) keys.add(k)
  past = { deps, h: { txs, days, firstDay, keys, since, isRegular: regularTest(keys) } }
  return past.h
}

function historyDeps(s: State): readonly unknown[] {
  return [activeTransactions(s), s.account, s.currency, s.customCategories, s.recurringManual, s.demoMode, localDayKey(Date.now())]
}

const looks = (s: State) => new Map(selectAllCategories(s).map((c) => [c.id, c]))

/** Карта года: гибкие траты по дням. */
export const selectYearMap: (s: State, year: number) => YearMap = memo2(
  (s, year) => buildYearMap(historyOf(s), year, localDayKey(Date.now())),
  (s, year) => [...historyDeps(s), year],
)

/** Последние `count` месяцев, старые первыми; пустое начало отрезано. */
export const selectMonths: (s: State, count: number) => MonthSum[] = memo2(
  (s, count) => listMonths(historyOf(s), count, localDayKey(Date.now())),
  (s, count) => [...historyDeps(s), count],
)

/** Гибкие категории с обычным месяцем — основа ползунков «а если». */
export const selectCutBases: (s: State) => CutBase[] = memo1((s) => buildCutBases(historyOf(s), looks(s), localDayKey(Date.now())), historyDeps)

/** Сколько обычно остаётся за месяц; null — не посчитать. */
export const selectSavingPace: (s: State) => number | null = memo1((s) => savingPace(historyOf(s), localDayKey(Date.now())), historyDeps)

/** Итоги завершённого месяца: экраны истории по порядку. null — подводить нечего. */
export const selectMonthStory: (s: State, monthStart: number) => MonthFact[] | null = memo2(
  (s, monthStart) => {
    const x = sliceOf(s, { mode: 'month', anchor: dayjs(monthStart).format('YYYY-MM-DD') })
    return buildMonthStory(x, listPurchases(x), buildBridge(x), budgetOf(s, monthStart))
  },
  (s, monthStart) => [...overviewDeps(s), monthStart],
)

/* ---------- Календарь Аналитики ---------- */

/** Итоги одного дня для календаря. */
export interface CalendarDay {
  expense: number
  income: number
  count: number
  /**
   * Сколько из этого — корректировки «Сверить баланс». Календарь — список
   * записей, и они в нём есть, но это не траты: в тепло и «самый дорогой день»
   * их брать нельзя. Полей нет — корректировок в этот день не было.
   */
  adjustExpense?: number
  adjustIncome?: number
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
      if (t.adjust) {
        const k = t.type === 'income' ? 'adjustIncome' : 'adjustExpense'
        day[k] = (day[k] ?? 0) + t.amount
      }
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
      return { start: +d, end: +d.add(1, 'month'), amount: 0 }
    })
    const cur = s.account ?? s.currency
    // Тип не фильтруем: категория либо расходная, либо доходная — у «Зарплаты»
    // след по месяцам тоже есть (раньше считались только расходы — нули).
    for (const t of activeTransactions(s)) {
      // Без корректировок — как и сумма категории в обзоре: иначе у «Прочего»
      // месяц в карточке не сходился с тем же месяцем в списке.
      if (t.categoryId !== categoryId || t.adjust) continue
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
    return buckets.map(({ amount, start }) => ({ amount, start }))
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
