/**
 * Расчёты новой Аналитики: гонка с прошлым периодом, мост изменений, привычки,
 * покупки, карта года, «а если», итоги месяца. Чистый модуль (без React и стора),
 * едет только с вкладкой Аналитики. Правила — docs/analytics-3.md, «Расчёты».
 */
import type { PeriodMode, Transaction } from '../store/transactions'
import type { Overview } from './overview'
import { daysBetween, parseDay } from './day'
import type { Recurring } from './recurring'
import { noteFits, recurringKey } from '../../shared/recurring'

/** Локальные полуночи, конец не входит. */
export interface Span {
  start: number
  end: number
}

/** Порог «почти столько же», доля: один на весь экран — иначе герой говорит «столько же», а строка ниже — «+3 %». */
export const SAME = 0.02
/** «Почти столько же»: разница меньше SAME от большей из сумм. */
export const same = (now: number, was: number): boolean => now === was || Math.abs(now - was) < Math.max(Math.abs(now), Math.abs(was)) * SAME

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
  /** Наоборот: платёж сейчас уже записан, а тогда прошёл позже — разница из-за календаря, не из-за трат. */
  early?: boolean
  /** Сколько из delta — сдвиг платежа по дням (со знаком): − ещё ждём, + записан раньше. */
  shift?: number
  /**
   * Категории не было никогда раньше — ни в этом прошлом периоде после того же
   * дня, ни в любом до него. Только про неё можно сказать «новое».
   */
  fresh?: boolean
}
/** Платёж, вынесенный из сравнения. */
export interface Held {
  categoryId: string
  /** waiting — тогда к этому дню прошёл, а сейчас ждёт записи; early — сейчас записан, а тогда прошёл позже. */
  kind: 'waiting' | 'early'
  /** Сколько вынесено, без знака. */
  amount: number
}
export interface Bridge {
  /** Расход прошлого периода к этому дню и нынешний. from + Σdelta === to (до копейки). */
  from: number
  to: number
  /** По убыванию |delta|, все категории — и исчезнувшие. */
  steps: BridgeStep[]
  /**
   * Кто объясняет разницу по существу (to − from − shifted): одна или две категории
   * того же знака, дающие ≥ 60 % её. Сдвиг платежа причиной не бывает — он в held.
   * Пусто — «понемногу везде» или почти столько же (same).
   */
  drivers: string[]
  /**
   * Сколько во всей разнице от сдвига платежей (сумма shift). to − from − shifted —
   * разница по существу: аренда 3-го вместо 28-го — не рост, а незаписанная — не экономия.
   */
  shifted?: number
  /**
   * Что именно вынесено за скобки, крупное первым; пусто — ничего. Σ early − Σ waiting
   * === shifted. Есть и там, где у шага нет ни waiting, ни early: аренда ещё ждёт, но в
   * «Жильё» купили диван, и сама категория выросла.
   */
  held: Held[]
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
  /**
   * Категория дорожает подряд и сейчас не дешевле. values — весь растущий ряд (от трёх
   * сумм), старые первыми; последняя — период перед открытым. Повышений — values.length − 1.
   */
  | { kind: 'trend'; categoryId: string; color: string; values: number[] }
  /** Покупки чаще или чек вырос: byCount + byPrice === разница. */
  | { kind: 'often'; categoryId: string; color: string; count: [was: number, now: number]; check: [was: number, now: number]; byCount: number; byPrice: number }
  /** Половина гибких трат — за n дней. Только у периода до двух месяцев: 75 дней из года глазом не увидеть. */
  | { kind: 'half'; days: number; of: number; keys: number[] }
  /** Сколько стоит день ещё до первой покупки: регулярные × 12 / 365. */
  | { kind: 'fixed_day'; perDay: number; perMonth: number }
  /** Одна покупка забрала заметную долю. share — проценты, 0…100. */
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
  /** Сколько из expense записано наперёд — позже сегодняшнего дня. */
  logged?: number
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
  /** count — сколько трат всего, bills — из них регулярных платежей (остальные — покупки, как в «Покупках»), days — дней учёта в этом месяце. */
  | { kind: 'total'; spent: number; count: number; bills: number; days: number }
  | { kind: 'change'; diff: number; prev: number; prevStart: number; driver: { categoryId: string; color: string; delta: number } | null }
  /** share — проценты расходов месяца, 0…100. */
  | { kind: 'top'; list: { categoryId: string; color: string; icon: string; amount: number; share: number }[] }
  /** Самая крупная покупка и самый дорогой день — оба без регулярных платежей. */
  | { kind: 'biggest'; tx: Transaction; color: string; peakDay: number; peakAmount: number }
  | { kind: 'habit'; habit: Habit; color: string }
  | { kind: 'free'; days: number; of: number }
  | { kind: 'left'; income: number; spent: number; left: number }
  | { kind: 'budget'; budget: number; spent: number }

/* ==================== Расчёты ==================== */

/** Как выглядит категория. */
export interface CatLook {
  name: string
  color: string
  icon: string
}

/**
 * Срез, из которого посчитан обзор периода: одним проходом по истории его
 * собирает store/analytics, а гонка, мост, находки и итоги месяца берут готовым.
 * Всюду одна валюта и нет корректировок «Сверить баланс».
 */
export interface Slice {
  o: Overview
  mode: PeriodMode
  /** Операции периода (и записанные наперёд). */
  current: Transaction[]
  /** Операции прошлых таких же периодов, свежайший первым, и их границы. */
  previous: Transaction[][]
  bounds: Span[]
  /** Регулярный ли это платёж — по ценам за всю историю (regularKeysEver). */
  isRegular: IsRegular
  /** Регулярные платежи, которые идут сейчас; у уже оплаченных nextDay — следующий. */
  recurring: readonly Recurring[]
  /** День первой траты категории за всю историю. */
  since: ReadonlyMap<string, number>
  cats: ReadonlyMap<string, CatLook>
}

/** Вся история в валюте счёта, без корректировок: дни — рядом, чтобы не разбирать даты заново. */
export interface History {
  txs: Transaction[]
  /** Локальная полночь операции i. */
  days: number[]
  /** Первый день учёта; Infinity — записей нет. */
  firstDay: number
  isRegular: IsRegular
}

type IsRegular = (t: Transaction) => boolean

const NO_LOOK: CatLook = { name: '', color: '#8A968F', icon: 'other' }
const lookOf = (cats: ReadonlyMap<string, CatLook>, id: string): CatLook => cats.get(id) ?? { ...NO_LOOK, name: id }

/** Копейки: складываем целыми, чтобы суммы на экране сходились до последнего знака. */
const cents = (v: number) => Math.round(v * 100)
const money = (v: number) => Math.round(v * 100) / 100

const median = (xs: number[]): number => {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Трата не регулярная: её человек решает сам, день за днём. */
const isFlex = (t: Transaction, x: { isRegular: IsRegular }) => t.type === 'expense' && !x.isRegular(t)

/** День через n дней — через Date: в сутки перевода часов не 24 часа. */
function shiftDay(key: number, n: number): number {
  const d = new Date(key)
  d.setDate(d.getDate() + n)
  d.setHours(0, 0, 0, 0)
  return +d
}

/** Накопление ряда, от `base`. */
function running(values: readonly number[], base = 0): number[] {
  let acc = base
  return values.map((v) => money((acc += v)))
}

/* ---------- Гонка ---------- */

/** Дальше такой доли от гибких трат впереди веер не расходится: шире — уже не прогноз, а незнание. */
const FAN_MAX = 0.5
/** Выше этой доли дни урезаны: одна зимняя куртка не должна раздувать весь веер. */
const FAN_CAP_QUANTILE = 0.98

export function buildRace(x: Slice): Race | null {
  const { o } = x
  if (x.mode === 'day' || x.mode === 'all' || o.daily.length < 2 || o.daysPassed < 1) return null
  const prev = prevRunning(x)
  if (o.spent <= 0 && !prev) return null

  const fact = running(o.daily.slice(0, o.daysPassed))
  const now = fact[fact.length - 1]
  const race: Race = {
    fact,
    ahead: [],
    low: [],
    high: [],
    prev,
    prevStart: prev ? x.bounds[0].start : null,
    days: o.daysTotal,
    start: o.startKey,
    budget: x.mode === 'month' ? o.budget : 0,
    complete: o.complete,
    logged: money(o.spent - o.spentToDate),
  }
  if (!o.forecast.length) return race

  // Остаток сегодняшнего дня — в первый шаг прогноза: день ещё не кончился.
  const step = o.forecast.map((v, i) => (i ? v : v + o.todayRest))
  race.ahead = [now, ...running(step, now)]
  race.ahead[race.ahead.length - 1] = money(o.projected)

  /* Веер — одно стандартное отклонение. Ошибка прогноза через k дней — это
     случайность самих дней (σ√k) и неточность темпа (σ·k/√n, n — по скольким
     дням этого периода он посчитан). Разброс σ — и по прошлому периоду: за
     пять дней его не узнать. Регулярные платежи и записанное наперёд — не
     случайность, их он не касается. На 450 выдуманных месяцах настоящий итог
     попал в веер в 48–61 % случаев; шире он закрывал бы полграфика. */
  const sample = finishedFlex(x)
  const n = o.daysTracked - 1
  const sigma = sample.length >= 2 ? deviation(sample) : 0
  const flexAhead = running(step.map((v, i) => v - o.sure[i]))
  const spread = flexAhead.map((_, i) => sigma * Math.sqrt(i + 1 + (i + 1) ** 2 / Math.max(1, n)))
  const widest = spread[spread.length - 1]
  const limit = flexAhead[flexAhead.length - 1] * FAN_MAX
  const scale = widest > limit ? limit / widest : 1
  let floor = now
  const sure = running(o.sure, now)
  race.low = [now]
  race.high = [now]
  for (let i = 0; i < spread.length; i++) {
    const at = race.ahead[i + 1]
    // Ниже факта и уже известных платежей не бывает; накопление не убывает.
    floor = Math.max(floor, sure[i], money(at - spread[i] * scale))
    race.low.push(Math.min(at, floor))
    race.high.push(Math.max(race.high[i], money(at + spread[i] * scale)))
  }
  return race
}

/** Прошлый период накоплением на шкале нынешнего. Хвост длинного месяца — в последней точке: итог обязан сойтись. */
function prevRunning(x: Slice): number[] | null {
  if (x.o.prevSpent === null || !(x.o.prevSpentFull! > 0)) return null
  const days = new Array<number>(x.o.daysTotal).fill(0)
  for (const t of x.previous[0]) {
    if (t.type !== 'expense') continue
    days[Math.min(days.length - 1, Math.max(0, daysBetween(x.bounds[0].start, parseDay(t.date))))] += t.amount
  }
  return running(days)
}

/** Гибкие траты завершённых дней: этого периода и прошлого (если он учтён целиком). */
function finishedFlex(x: Slice): number[] {
  const { o } = x
  const own = o.flex.slice(o.daysPassed - o.daysTracked, Math.max(0, o.daysPassed - 1))
  if (o.prevSpent === null || !(o.prevSpentFull! > 0)) return own
  const { start, end } = x.bounds[0]
  const before = new Array<number>(Math.max(1, daysBetween(start, end))).fill(0)
  for (const t of x.previous[0]) {
    const i = isFlex(t, x) ? daysBetween(start, parseDay(t.date)) : -1
    if (i >= 0 && i < before.length) before[i] += t.amount
  }
  return [...before, ...own]
}

/** Отклонение дней от среднего; редкий огромный день (куртка, билеты) урезан, иначе веер задавал бы он один. */
function deviation(sample: number[]): number {
  const sorted = [...sample].sort((a, b) => a - b)
  const cap = sorted[Math.floor((sorted.length - 1) * FAN_CAP_QUANTILE)]
  const v = sample.map((s) => Math.min(s, cap))
  const mean = v.reduce((a, b) => a + b, 0) / v.length
  return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length - 1))
}

/* ---------- Мост ---------- */

/** Какую часть разницы должны объяснять одна-две категории, чтобы назвать их причиной. */
const DRIVER_SHARE = 0.6
/** Платёж тот же, если сумма гуляет не больше чем на четверть (как новая цена в shared/recurring). */
const SAME_PAYMENT_SHARE = 0.25
/** Трата крупнее такой доли прошлого периода — платёж, а не совпавшая цена кофе. */
const LARGE_SHARE = 0.1

export function buildBridge(x: Slice): Bridge | null {
  const { o } = x
  if (o.prevSpent === null || !(o.prevSpent > 0)) return null
  const start = x.bounds[0].start
  const today = shiftDay(o.startKey, o.daysPassed)
  const was = new Map<string, number>()
  const now = new Map<string, number>()
  const add = (m: Map<string, number>, id: string, amount: number) => void m.set(id, (m.get(id) ?? 0) + cents(amount))
  // Траты прошлого периода: успели пройти к этому дню или прошли позже.
  const before: Transaction[] = []
  const later: Transaction[] = []
  for (const t of x.previous[0]) {
    if (t.type !== 'expense') continue
    const inTime = o.whole || daysBetween(start, parseDay(t.date)) < o.daysPassed
    if (inTime) add(was, t.categoryId, t.amount)
    ;(inTime ? before : later).push(t)
  }
  const payments: Transaction[] = []
  const large = (o.prevSpentFull ?? 0) * LARGE_SHARE
  for (const t of x.current) {
    if (t.type !== 'expense' || (!o.complete && parseDay(t.date) >= today)) continue
    add(now, t.categoryId, t.amount)
    if (x.isRegular(t) || t.amount >= large) payments.push(t)
  }

  // Каждому нынешнему платежу — его пара из прошлого периода. Нашлась среди
  // тогдашних поздних — сейчас записан раньше: это календарь, а не траты. Сперва
  // ищем среди прошедших вовремя: музыка 349 пятого числа — та же, что пятого
  // тогда, а не кино 399 двадцатого, хоть суммы и близкие. Та же сумма — тот же
  // платёж, и когда история его ещё не узнала (второй месяц учёта). Другая, в
  // пределах четверти, — если оба регулярные и не подписаны по-разному или
  // подписаны одинаково: диван по цене аренды — не аренда.
  const take = (list: Transaction[], fits: (l: Transaction) => boolean): Transaction | null => {
    const i = list.findIndex(fits)
    return i < 0 ? null : list.splice(i, 1)[0]
  }
  const near = (a: number, b: number) => Math.abs(a - b) <= b * SAME_PAYMENT_SHARE
  const ahead = new Map<string, number>()
  let rest = payments
  for (const exact of [true, false]) {
    rest = rest.filter((t) => {
      const named = t.note ? noteKey(t.note).key : ''
      const fits = (l: Transaction) =>
        l.categoryId === t.categoryId &&
        (exact
          ? cents(l.amount) === cents(t.amount)
          : x.isRegular(l) && near(l.amount, t.amount) && (x.isRegular(t) ? noteFits(t.note, l.note) : named !== '' && named === noteKey(l.note ?? '').key))
      if (take(before, fits)) return false
      if (!take(later, fits)) return true
      add(ahead, t.categoryId, t.amount)
      return false
    })
  }
  // Платёж тогда к этому дню прошёл, а сейчас его ещё ждём, — не экономия.
  const waits = new Map<string, number>()
  if (!o.complete)
    for (const r of x.recurring) {
      if (r.nextDay >= o.endKey) continue
      const paid = take(before, (l) => l.categoryId === r.categoryId && r.keys.includes(recurringKey(l.categoryId, l.amount)))
      if (paid) add(waits, r.categoryId, paid.amount)
    }

  let from = 0
  let to = 0
  let shifted = 0
  const held: Held[] = []
  const steps: BridgeStep[] = [...new Set([...was.keys(), ...now.keys()])].map((categoryId) => {
    const a = was.get(categoryId) ?? 0
    const b = now.get(categoryId) ?? 0
    from += a
    to += b
    const step: BridgeStep = { categoryId, now: b / 100, was: a / 100, delta: (b - a) / 100 }
    const wait = waits.get(categoryId) ?? 0
    const came = ahead.get(categoryId) ?? 0
    if (wait) held.push({ categoryId, kind: 'waiting', amount: wait / 100 })
    if (came) held.push({ categoryId, kind: 'early', amount: came / 100 })
    // Помечаем, когда сдвиг — половина разницы и больше.
    if (b < a && wait * 2 >= a - b) step.waiting = true
    if (b > a && came * 2 >= b - a) step.early = true
    if (came !== wait) {
      step.shift = (came - wait) / 100
      shifted += came - wait
    }
    if (!a && (x.since.get(categoryId) ?? -Infinity) >= o.startKey) step.fresh = true
    return step
  })
  steps.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  held.sort((a, b) => b.amount - a.amount)

  // Причина — про разницу по существу: диван, купленный, пока ждём аренду, объясняет
  // рост на свои 45 000, а не на 13 000 «за вычетом аренды».
  const diff = (to - from - shifted) / 100
  const pull = steps
    .map((s) => ({ id: s.categoryId, by: s.delta - (s.shift ?? 0) }))
    .filter((s) => s.by * diff > 0)
    .sort((a, b) => Math.abs(b.by) - Math.abs(a.by))
  const explains = (n: number) => pull.length >= n && pull.slice(0, n).reduce((a, s) => a + s.by, 0) / diff >= DRIVER_SHARE
  const n = same((to - shifted) / 100, from / 100) ? 0 : explains(1) ? 1 : explains(2) ? 2 : 0
  return { from: from / 100, to: to / 100, steps, drivers: pull.slice(0, n).map((s) => s.id), held, ...(shifted ? { shifted: shifted / 100 } : {}) }
}

/* ---------- Привычки ---------- */

/** Реже — ещё не привычка; и не за один заход: четыре строки одного чека — не четыре раза. */
const HABIT_MIN_COUNT = 4
const HABIT_MIN_DAYS = 3
/** Меньше такой доли гибких трат — мелочь, о которой говорить нечего. */
const HABIT_MIN_SHARE = 0.02
/** Заметки пишут реже — «самое частое» было бы про то, что подписано, а не про то, что покупают. */
const HABIT_MIN_NOTED = 1 / 3

/** Число, цена или количество: «300», «2шт», «0,5л», «3х120»; единица — и отдельным словом: «2 шт». */
const UNITS = '₽|р|руб|шт|кг|г|гр|л|мл|км|м|мин|ч|%'
const NUMBER_TOKEN = new RegExp(`^\\d+(?:[.,:×xх*/-]\\d+)*(?:${UNITS})?$`, 'u')
const UNIT_TOKEN = new RegExp(`^(?:${UNITS})$`, 'u')

const noteCache = new Map<string, { key: string; title: string }>()
/**
 * Заметка без случайного: регистр, «ё», теги, знаки по краям и числа. «Кофе»,
 * «кофе 300» и «Кофе #работа» — одно; «7-Eleven», «1С» и «5ка» — названия, их
 * цифры остаются. Похожие слова не склеиваем: «Метро» и «Метро С&С» — разное.
 */
export function noteKey(note: string): { key: string; title: string } {
  let v = noteCache.get(note)
  if (v) return v
  if (noteCache.size > 5000) noteCache.clear()
  const words = note
    .split(/\s+/)
    .filter((w) => !w.startsWith('#'))
    .map((w) => w.replace(/^[^\p{L}\p{N}₽]+|[^\p{L}\p{N}%₽]+$/gu, ''))
    .filter((w, i, all) => w && !NUMBER_TOKEN.test(w.toLowerCase()) && !(i > 0 && UNIT_TOKEN.test(w.toLowerCase()) && /^\d/.test(all[i - 1])))
  const title = words.join(' ')
  v = { key: title.toLowerCase().replace(/ё/g, 'е'), title: title.charAt(0).toUpperCase() + title.slice(1) }
  // «iCloud», «eBay» — имена собственные: первую букву не трогаем.
  if (/^\p{Ll}\p{Lu}/u.test(title)) v.title = title
  noteCache.set(note, v)
  return v
}

/** Привычки в покупках: одно и то же название раз за разом. Самые дорогие первыми. */
export function findHabits(purchases: readonly Pick<Purchase, 'tx' | 'day'>[]): Habit[] {
  interface Acc {
    count: number
    days: Set<number>
    total: number
    titles: Map<string, number>
    cats: Map<string, number>
  }
  const groups = new Map<string, Acc>()
  let noted = 0
  let spent = 0
  for (const { tx, day } of purchases) {
    spent += tx.amount
    const { key, title } = tx.note ? noteKey(tx.note) : NO_NOTE
    if (!key) continue
    noted += 1
    let g = groups.get(key)
    if (!g) groups.set(key, (g = { count: 0, days: new Set(), total: 0, titles: new Map(), cats: new Map() }))
    g.count += 1
    g.days.add(day)
    g.total += tx.amount
    g.titles.set(title, (g.titles.get(title) ?? 0) + 1)
    g.cats.set(tx.categoryId, (g.cats.get(tx.categoryId) ?? 0) + 1)
  }
  if (noted < purchases.length * HABIT_MIN_NOTED) return []
  const out: Habit[] = []
  for (const [key, g] of groups) {
    if (g.count < HABIT_MIN_COUNT || g.days.size < HABIT_MIN_DAYS || g.total < spent * HABIT_MIN_SHARE) continue
    out.push({ key, title: most(g.titles), count: g.count, days: g.days.size, total: money(g.total), categoryId: most(g.cats) })
  }
  return out.sort((a, b) => b.total - a.total)
}

const NO_NOTE = { key: '', title: '' }
/** Самый частый ключ; при равенстве — первый встреченный. */
const most = (m: Map<string, number>): string => {
  let best = ''
  let n = 0
  for (const [k, v] of m) if (v > n) [best, n] = [k, v]
  return best
}

/* ---------- Покупки ---------- */

/** Гибкие траты периода по дате. Записанное наперёд — тоже: это уже решённая покупка. */
export function listPurchases(x: Slice): Purchase[] {
  return x.current
    .filter((t) => isFlex(t, x))
    .map((tx) => ({ tx, day: parseDay(tx.date), color: lookOf(x.cats, tx.categoryId).color }))
    .sort((a, b) => a.day - b.day || (a.tx.date < b.tx.date ? -1 : a.tx.date > b.tx.date ? 1 : 0))
}

/* ---------- Находки ---------- */

const MAX_FINDS = 8
const MAX_HABITS = 2
/** Покупок в категории с каждой стороны — иначе «чаще» и «чек вырос» ничего не значат. */
const OFTEN_MIN_COUNT = 5
/** Прирост заметен и для категории, и для всех трат. */
const OFTEN_MIN_GROWTH = 0.2
const OFTEN_MIN_SHARE = 0.03
/** «Половина за n дней» — новость, когда дней с тратами много, а n — не больше четверти прожитых. */
const HALF_MIN_SPEND_DAYS = 10
const HALF_MAX_SHARE = 0.25
/** Дольше двух месяцев «половина за 40 дней» уже ничего не говорит. */
const HALF_MAX_SPAN = 62
/** Постоянные меньше такой доли трат — «день стоит 12 ₽» не находка. */
const FIXED_MIN_SHARE = 0.05

/**
 * Находки: по одной карточке на категорию, виды вперемешку, самые неожиданные и
 * крупные первыми. Вес — «насколько это не видно без подсчёта» плюс размер.
 * Бюджетных советов здесь нет, а категорию, которую уже назвал вывод героя
 * (главная причина моста), не повторяем.
 */
export function buildFinds(x: Slice, purchases: readonly Purchase[], bridge: Bridge | null): Find[] {
  const { o } = x
  const told = bridge?.drivers[0]
  const driver = told ? bridge!.steps.find((s) => s.categoryId === told)! : null
  const pool: { find: Find; score: number; categoryId?: string }[] = []
  const today = shiftDay(o.startKey, o.daysPassed)
  const done = o.complete ? purchases : purchases.filter((p) => p.day < today)
  const flexSpent = done.reduce((a, p) => a + p.tx.amount, 0)

  for (const habit of findHabits(done).slice(0, MAX_HABITS * 2)) {
    // «Подарки» в «Подарках» — это сама категория. А если привычка и есть
    // причина, названная в выводе, повторять её другими словами незачем.
    if (habit.key === noteKey(lookOf(x.cats, habit.categoryId).name).key) continue
    if (driver?.categoryId === habit.categoryId && habit.total >= driver.now * DRIVER_SHARE) continue
    const share = flexSpent > 0 ? habit.total / flexSpent : 0
    pool.push({ find: { kind: 'habit', habit }, score: 48 + Math.min(30, share * 150) + Math.min(10, habit.count / 3), categoryId: habit.categoryId })
  }

  for (const i of o.hints) {
    if (i.kind === 'weekend') {
      pool.push({ find: { kind: 'weekend', ratio: i.ratio, weekend: i.weekend, weekday: i.weekday }, score: 50 + Math.min(25, (i.ratio - 1.6) * 20) })
    } else if (i.kind === 'trend' && i.categoryId !== told) {
      const { values } = i
      pool.push({
        find: { kind: 'trend', categoryId: i.categoryId, color: i.color, values },
        // Третий месяц подряд важнее второго, а размер роста — уже потом.
        score: 48 + Math.min(4, values.length - 2) * 6 + Math.min(12, (values[values.length - 1] / values[0] - 1) * 10),
        categoryId: i.categoryId,
      })
    } else if (i.kind === 'one_off' && o.biggest[0]) {
      // Эта же покупка и есть причина, названная в выводе, — второй раз не говорим.
      if (driver && driver.categoryId === i.categoryId && i.amount >= (driver.delta - (driver.shift ?? 0)) * DRIVER_SHARE) continue
      pool.push({ find: { kind: 'one_off', tx: o.biggest[0], share: i.share, color: i.color }, score: 46 + i.share / 2, categoryId: i.categoryId })
    } else if (i.kind === 'small') {
      pool.push({ find: { kind: 'small', count: i.count, total: i.total, limit: i.limit }, score: 44 + Math.min(20, i.share) })
    } else if (i.kind === 'no_spend' && !o.complete) {
      pool.push({ find: { kind: 'no_spend', days: i.days }, score: 36 + Math.min(20, i.days * 2) })
    } else if (i.kind === 'drop' && i.categoryId !== told) {
      const size = o.spentToDate > 0 ? (i.usual - i.amount) / o.spentToDate : 0
      pool.push({ find: { kind: 'drop', categoryId: i.categoryId, color: i.color, amount: i.amount, usual: i.usual }, score: 45 + Math.min(20, size * 100), categoryId: i.categoryId })
    } else if (i.kind === 'no_income') {
      pool.push({ find: { kind: 'no_income' }, score: 40 })
    }
  }

  const often = findOften(x, done, told)
  if (often) pool.push(often)
  const half = findHalf(o)
  if (half) pool.push(half)

  // Цена дня до первой покупки — про сегодняшние обязательства: в прошлом периоде ей не место.
  const perMonth = money(x.recurring.reduce((a, r) => a + r.amount, 0))
  const live = !o.complete || x.mode === 'all'
  if (live && perMonth > 0 && perMonth >= (o.perDay * 365 * FIXED_MIN_SHARE) / 12) {
    pool.push({ find: { kind: 'fixed_day', perDay: (perMonth * 12) / 365, perMonth }, score: 52 })
  }

  pool.sort((a, b) => b.score - a.score)
  const cats = new Set<string>()
  const out: Find[] = []
  let habits = 0
  for (const p of pool) {
    if (p.categoryId && cats.has(p.categoryId)) continue
    if (p.find.kind === 'habit' && ++habits > MAX_HABITS) continue
    if (p.categoryId) cats.add(p.categoryId)
    out.push(p.find)
  }
  return apart(out).slice(0, MAX_FINDS)
}

/** Две одинаковые карточки рядом читаются списком: вторую — через одну-две. */
function apart(list: Find[]): Find[] {
  const out = [...list]
  for (let i = 1; i < out.length; i++) {
    if (out[i].kind !== out[i - 1].kind) continue
    const j = out.findIndex((f, k) => k > i && f.kind !== out[i].kind)
    if (j < 0) break
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Категория выросла: потому что ходишь чаще или потому что чек больше. Прирост
 * раскладывается ровно: (n₁ − n₀)·чек₀ + (чек₁ − чек₀)·n₁.
 */
function findOften(x: Slice, done: readonly Purchase[], told: string | undefined) {
  const { o } = x
  if (o.prevSpent === null || !(o.prevSpent > 0)) return null
  interface Side {
    n: number
    sum: number
  }
  const now = new Map<string, Side>()
  const was = new Map<string, Side>()
  const add = (m: Map<string, Side>, t: Transaction) => {
    const s = m.get(t.categoryId)
    if (s) {
      s.n += 1
      s.sum += t.amount
    } else m.set(t.categoryId, { n: 1, sum: t.amount })
  }
  for (const p of done) add(now, p.tx)
  for (const t of x.previous[0]) {
    if (!isFlex(t, x)) continue
    if (o.whole || daysBetween(x.bounds[0].start, parseDay(t.date)) < o.daysPassed) add(was, t)
  }
  let best: { id: string; a: Side; b: Side; diff: number } | null = null
  for (const [id, b] of now) {
    const a = was.get(id)
    if (!a || id === told || a.n < OFTEN_MIN_COUNT || b.n < OFTEN_MIN_COUNT) continue
    const diff = b.sum - a.sum
    if (diff < a.sum * OFTEN_MIN_GROWTH || diff < o.prevSpent * OFTEN_MIN_SHARE) continue
    if (!best || diff > best.diff) best = { id, a, b, diff }
  }
  if (!best) return null
  const { id, a, b, diff } = best
  const check: [number, number] = [a.sum / a.n, b.sum / b.n]
  const byCount = (b.n - a.n) * check[0]
  const find: Find = {
    kind: 'often',
    categoryId: id,
    color: lookOf(x.cats, id).color,
    count: [a.n, b.n],
    check,
    byCount,
    byPrice: diff - byCount,
  }
  return { find, score: 58 + Math.min(25, (diff / o.prevSpent) * 150), categoryId: id }
}

/** Самые дорогие дни, на которые пришлась половина гибких трат. */
function findHalf(o: Overview) {
  if (!o.flex.length || !(o.daysTracked > 0) || o.daysTotal > HALF_MAX_SPAN) return null
  const days = o.flex
    .slice(0, o.daysPassed)
    .map((v, i) => ({ v, i }))
    .filter((d) => d.v > 0)
    .sort((a, b) => b.v - a.v)
  if (days.length < HALF_MIN_SPEND_DAYS) return null
  const total = days.reduce((a, d) => a + d.v, 0)
  let sum = 0
  let n = 0
  while (sum < total / 2) sum += days[n++].v
  if (n > o.daysTracked * HALF_MAX_SHARE) return null
  const keys = days.slice(0, n).map((d) => shiftDay(o.startKey, d.i)).sort((a, b) => a - b)
  const find: Find = { kind: 'half', days: n, of: o.daysTracked, keys }
  return { find, score: 54 + (HALF_MAX_SHARE - n / o.daysTracked) * 120 }
}

/* ---------- Карта года ---------- */

/**
 * Верхние границы ступеней тепла: по квартилям, как в календаре месяца, — один
 * дорогой день не должен красить остальные в самый бледный тон. Дней с тратами
 * мало — от максимума.
 */
export function heatSteps(values: readonly number[]): [number, number, number, number] {
  const nz = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (!nz.length) return [0, 0, 0, 0]
  const max = nz[nz.length - 1]
  if (nz.length < 6) return [max / 4, max / 2, (max * 3) / 4, max]
  const q = (p: number) => nz[Math.floor(p * (nz.length - 1))]
  return [q(0.25), q(0.5), q(0.8), max]
}

export function buildYearMap(h: History, year: number, todayKey: number): YearMap {
  const days: (number | null)[][] = []
  for (let m = 0; m < 12; m++) {
    const row = new Array<number | null>(32).fill(null)
    const last = new Date(year, m + 1, 0).getDate()
    for (let d = 1; d <= last; d++) {
      const key = +new Date(year, m, d)
      if (key >= h.firstDay && key <= todayKey) row[d] = 0
    }
    days.push(row)
  }
  const from = +new Date(year, 0, 1)
  const to = +new Date(year + 1, 0, 1)
  // Записи одного дня почти всегда рядом — дату разбираем один раз на день.
  let known = NaN
  let row = days[0]
  let date = 0
  for (let i = 0; i < h.txs.length; i++) {
    const at = h.days[i]
    if (at < from || at >= to || at > todayKey || !isFlex(h.txs[i], h)) continue
    if (at !== known) {
      const d = new Date((known = at))
      row = days[d.getMonth()]
      date = d.getDate()
    }
    row[date] = money((row[date] ?? 0) + h.txs[i].amount)
  }
  return { year, days, steps: heatSteps(days.flat().filter((v): v is number => v !== null)) }
}

/* ---------- Месяцы ---------- */

/** Запаздывание учёта, которое месяцу прощаем: начал второго числа — месяц целый (как в lib/overview). */
const PARTIAL_GRACE = 0.07

const monthStartOf = (key: number, shift = 0) => {
  const d = new Date(key)
  return +new Date(d.getFullYear(), d.getMonth() + shift, 1)
}

function isPartialMonth(start: number, firstDay: number): boolean {
  if (!(firstDay > start)) return false
  return daysBetween(start, firstDay) > Math.floor(daysBetween(start, monthStartOf(start, 1)) * PARTIAL_GRACE)
}

export function listMonths(h: History, count: number, todayKey: number): MonthSum[] {
  const out: MonthSum[] = Array.from({ length: count }, (_, i) => {
    const start = monthStartOf(todayKey, i - count + 1)
    return { start, income: 0, expense: 0, partial: isPartialMonth(start, h.firstDay), current: i === count - 1 }
  })
  eachMonth(h, out.map((m) => m.start), monthStartOf(todayKey, 1), (i, t, at) => {
    const m = out[i]
    if (t.type === 'income') m.income += t.amount
    else {
      m.expense += t.amount
      if (at > todayKey) m.logged = (m.logged ?? 0) + t.amount
    }
  })
  for (const m of out) {
    m.income = money(m.income)
    m.expense = money(m.expense)
    if (m.logged) m.logged = money(m.logged)
  }
  const first = out.findIndex((m) => m.income > 0 || m.expense > 0)
  return first < 0 ? [] : out.slice(first)
}

/** Операции по месяцам `starts` (подряд, старые первыми) до `end`. */
function eachMonth(h: History, starts: readonly number[], end: number, take: (month: number, t: Transaction, at: number) => void) {
  const from = starts[0]
  for (let i = 0; i < h.txs.length; i++) {
    const at = h.days[i]
    if (!(at >= from && at < end)) continue
    let m = starts.length - 1
    while (at < starts[m]) m--
    take(m, h.txs[i], at)
  }
}

/* ---------- А если ---------- */

/** Обычный месяц — по стольким последним полным: старше — уже другая жизнь. */
const TYPICAL_MONTHS = 6
const MIN_FULL_MONTHS = 2
const MAX_CUTS = 6

/** Последние полные месяцы учёта: идущий и начатый посреди — не в счёт, как и совсем пустой (бросал записывать). */
function fullMonths(h: History, todayKey: number): number[] {
  return listMonths(h, TYPICAL_MONTHS + 1, todayKey)
    .filter((m) => !m.partial && !m.current && m.expense > 0)
    .map((m) => m.start)
}

export function buildCutBases(h: History, cats: ReadonlyMap<string, CatLook>, todayKey: number): CutBase[] {
  const full = fullMonths(h, todayKey)
  if (full.length < MIN_FULL_MONTHS) return []
  // Месяцы подряд, а полные из них — не все: пропущенные отсеиваем по номеру.
  const span: number[] = []
  for (let m = full[0]; m < monthStartOf(todayKey); m = monthStartOf(m, 1)) span.push(m)
  const place = span.map((start) => full.indexOf(start))
  const sums = new Map<string, number[]>()
  eachMonth(h, span, monthStartOf(todayKey), (i, t) => {
    if (place[i] < 0 || !isFlex(t, h)) return
    let row = sums.get(t.categoryId)
    if (!row) sums.set(t.categoryId, (row = new Array<number>(full.length).fill(0)))
    row[place[i]] += t.amount
  })
  return [...sums]
    .map(([categoryId, row]) => ({ categoryId, ...lookOf(cats, categoryId), typical: money(median(row)) }))
    .filter((c) => c.typical > 0)
    .sort((a, b) => b.typical - a.typical)
    .slice(0, MAX_CUTS)
}

/** Сколько обычно остаётся за месяц. Только месяцы, где записан и доход: иначе «остаток» — это минус все траты. */
export function savingPace(h: History, todayKey: number): number | null {
  const left = listMonths(h, TYPICAL_MONTHS + 1, todayKey)
    .filter((m) => !m.partial && !m.current && m.expense > 0 && m.income > 0)
    .map((m) => m.income - m.expense)
  return left.length >= MIN_FULL_MONTHS ? money(median(left)) : null
}

/* ---------- Итоги месяца ---------- */

/** Меньше — подводить нечего. */
const STORY_MIN_TX = 5
const STORY_MIN_DAYS = 10
const STORY_TOP = 5
/** Меньше дней без трат — не повод для экрана. */
const STORY_MIN_FREE = 2

/** `budget` — бюджет, стоявший в том месяце (0 — не стоял или поставлен слишком поздно). */
export function buildMonthStory(x: Slice, purchases: readonly Purchase[], bridge: Bridge | null, budget: number): MonthFact[] | null {
  const { o } = x
  if (!o.complete || x.current.length < STORY_MIN_TX || o.daysTracked < STORY_MIN_DAYS || !(o.spent > 0)) return null
  const spent = money(o.spent)
  const count = x.current.reduce((n, t) => n + (t.type === 'expense' ? 1 : 0), 0)
  const out: MonthFact[] = [{ kind: 'total', spent, count, bills: count - purchases.length, days: o.daysTracked }]

  if (bridge) {
    const step = bridge.steps.find((s) => s.categoryId === bridge.drivers[0])
    out.push({
      kind: 'change',
      diff: money(bridge.to - bridge.from),
      prev: bridge.from,
      prevStart: x.bounds[0].start,
      driver: step ? { categoryId: step.categoryId, color: lookOf(x.cats, step.categoryId).color, delta: step.delta } : null,
    })
  }
  out.push({
    kind: 'top',
    list: o.categories.slice(0, STORY_TOP).map(({ categoryId, color, icon, amount, pct }) => ({ categoryId, color, icon, amount, share: pct })),
  })
  if (purchases.length) {
    let big = purchases[0]
    for (const p of purchases) if (p.tx.amount > big.tx.amount) big = p
    let peak = 0
    for (let i = 1; i < o.flex.length; i++) if (o.flex[i] > o.flex[peak]) peak = i
    out.push({ kind: 'biggest', tx: big.tx, color: big.color, peakDay: shiftDay(o.startKey, peak), peakAmount: money(o.flex[peak]) })
  }
  const habit = findHabits(purchases)[0]
  if (habit) out.push({ kind: 'habit', habit, color: lookOf(x.cats, habit.categoryId).color })
  if (o.noSpendDays >= STORY_MIN_FREE) out.push({ kind: 'free', days: o.noSpendDays, of: o.noSpendOf })
  if (o.income > 0) out.push({ kind: 'left', income: money(o.income), spent, left: money(o.income - o.spent) })
  if (budget > 0) out.push({ kind: 'budget', budget, spent })
  return out
}
