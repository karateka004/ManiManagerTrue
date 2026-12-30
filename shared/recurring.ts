/**
 * Регулярные платежи — аренда, связь, подписки: одна и та же сумма в одной
 * категории примерно раз в месяц. Отдельным модулем от разбора Аналитики
 * (lib/overview): их показывает и Главная (напоминание «пора записать»), а
 * весь разбор нужен только вкладке Аналитики — пусть едет в её чанке.
 * Общий слой: тот же расчёт берёт воркер (бот предлагает записать платёж в срок).
 */
import type { Category } from './categories'
import { DAY_MS, daysBetween, localDayKey, parseDay } from './day'

/** Код валюты строкой: приложение сужает до своего типа (src/lib/recurring.ts). */
type Currency = string
/** Что нужно от операции — подходит и записям приложения, и очереди бота. */
export interface RecurTx {
  type: 'income' | 'expense'
  amount: number
  categoryId: string
  date: string
  note?: string
  currency?: string
}
type Transaction = RecurTx

/** Столько раз подряд — уже не совпадение. */
const RECUR_MIN_TIMES = 3
/**
 * Сколько промежутков вправе выбиваться из месячного ритма: один всегда, а
 * дальше — один на три ровных. Аренда, раз заплаченная 28-го вместо 3-го, даёт
 * сразу два неровных промежутка — год ровных платежей этим не перечеркнуть.
 */
const RECUR_MAX_OUTLIERS = 1
const RECUR_EVEN_PER_OUTLIER = 3
/** Разрыв между списаниями, дней: «раз в месяц» с запасом на плавающую дату. */
const RECUR_MIN_GAP = 25
const RECUR_MAX_GAP = 36
/** Платёж «одним числом», если число месяца гуляет не больше чем на столько. */
const RECUR_DOM_DRIFT = 2
/**
 * В частой категории (еда, кафе — десятки трат в месяц) одинаковые суммы раз в
 * месяц случаются сами собой: «Продукты 550 ₽» трижды — не подписка. Там
 * повтор засчитываем, только если его и называют одинаково.
 */
const RECUR_BUSY_PER_MONTH = 6
const RECUR_NOTE_SHARE = 0.6
/**
 * Запас сверх обычного промежутка. Если списания нет дольше — платёж, видимо,
 * закончился (отписались, съехали), и в панели ему не место. Считаем от самого
 * промежутка, а не фиксированным числом дней: у платежа раз в месяц и у платежа
 * раз в пять недель терпение должно быть разным.
 */
const RECUR_GRACE_DAYS = 12
/** Глубина поиска регулярных платежей. */
const RECUR_WINDOW_DAYS = 400
/**
 * Новая цена того же платежа: аренду подняли с 30 000 до 32 000. Запись в той
 * же категории не раньше чем за столько дней до срока и в пределах этой доли
 * от прежней суммы — это и есть очередной платёж, а не «просрочка» плюс
 * «разовая покупка 32 000».
 */
const RECUR_REPRICE_EARLY_DAYS = 3
const RECUR_REPRICE_SHARE = 0.25

/** Повторяющийся платёж: одинаковая сумма в одной категории примерно раз в месяц. */
export interface Recurring {
  id: string
  categoryId: string
  name: string
  color: string
  icon: string
  /**
   * Как назвать строку. Самая частая заметка группы, иначе название категории:
   * «Аренда» и «Бензин» узнаются, а две строки «Машина» подряд читаются как
   * дубликат, хотя это разные платежи.
   */
  title: string
  amount: number
  /**
   * Все ключи (recurringKey), под которыми платёж записывался: прежняя цена и
   * новая. По ним Аналитика узнаёт в записи регулярный платёж.
   */
  keys: string[]
  currency: Currency
  /** Сколько раз уже списывалось. */
  times: number
  /**
   * Когда списание ожидается. Вперёд НЕ прокручиваем: если дата уже прошла,
   * значит очередной платёж просто ещё не записан — на этом и держится
   * подсказка «пора записать».
   */
  nextDay: number
  /** Срок подошёл, а записи нет. */
  due: boolean
  /** Отмечен человеком «каждый месяц» (2.16), а не найден по истории. */
  manual?: boolean
  /** id ручного платежа в сторе (`recurringManual`). */
  manualId?: string
}

/**
 * Регулярный платёж, отмеченный вручную (2.16): «аренда 5-го», даже если она
 * записана один раз. Ждём его каждый месяц в число `day` (в коротком месяце — в
 * последний день); оплаченным в этом месяце считаем трату той же категории в
 * пределах четверти от суммы, записанную не раньше чем за 10 дней до срока.
 */
export interface ManualRecur {
  id: string
  categoryId: string
  amount: number
  currency?: string
  title?: string
  /** Число месяца 1–31. */
  day: number
  /** Когда отметили (мс): срок, прошедший до этого, не «просрочка». */
  createdAt: number
}

/** Насколько раньше срока запись платежа ещё считается этим платежом, дней. */
const MANUAL_EARLY_DAYS = 10

/** Местная полночь числа `day` в месяце со сдвигом `shift` от месяца `key`. */
function occurrence(key: number, day: number, shift: number): number {
  const d = new Date(key)
  const y = d.getFullYear()
  const m = d.getMonth() + shift
  const last = new Date(y, m + 1, 0).getDate()
  return new Date(y, m, Math.min(Math.max(1, Math.round(day)), last)).getTime()
}

/** Ручной платёж из недоверенного блоба (облако, воркер); null — мусор. */
export function cleanManual(x: unknown): ManualRecur | null {
  if (!x || typeof x !== 'object') return null
  const r = x as Record<string, unknown>
  const amount = Number(r.amount)
  const day = Number(r.day)
  if (typeof r.id !== 'string' || typeof r.categoryId !== 'string' || !(amount > 0) || !Number.isInteger(day) || day < 1 || day > 31) return null
  return {
    id: r.id,
    categoryId: r.categoryId,
    amount,
    day,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : 0,
    ...(typeof r.currency === 'string' ? { currency: r.currency } : {}),
    ...(typeof r.title === 'string' && r.title.trim() ? { title: r.title.trim() } : {}),
  }
}

/** Предлоги и месяцы ничего не говорят о том, за что заплатили: «Аренда ноябрь» и «Кредит ноябрь» — разное. */
const NOTE_SKIP =
  /^(?:за|на|по|от|до|из|для|и|в|с|к|the|for|of|to|in|and|январ.*|феврал.*|март.?|апрел.*|ма[йяе]|июн.?|июл.?|август.?|сентябр.*|октябр.*|ноябр.*|декабр.*|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/u
const noteWords = (note: string): string[] =>
  note
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/#\S+/g, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => /\p{L}/u.test(w) && !NOTE_SKIP.test(w))
/** Одно слово в разных формах: «аренда» и «аренду». */
const sameWord = (a: string, b: string): boolean => {
  if (a === b) return true
  let p = 0
  while (p < a.length && a[p] === b[p]) p++
  return p >= 4 && p >= Math.max(a.length, b.length) - 3
}

/**
 * Могут ли две подписи быть об одном платеже: есть общее слово или одна из них
 * пустая. «Диван» на 34 500 — не аренда 32 000, хоть категория и сумма близкие;
 * «Аренда за ноябрь» — она.
 */
export function noteFits(a: string | undefined, b: string | undefined): boolean {
  const x = a ? noteWords(a) : []
  const y = b ? noteWords(b) : []
  return !x.length || !y.length || x.some((v) => y.some((w) => sameWord(v, w)))
}

/** Ключ регулярного платежа: категория и сумма в копейках. */
export const recurringKey = (categoryId: string, amount: number) => categoryId + '|' + Math.round(amount * 100)

/** Первая буква — заглавная; «iCloud», «eBay» — имена собственные, их не трогаем. */
const capitalize = (v: string) => (/^\p{Ll}\p{Lu}/u.test(v) ? v : v.charAt(0).toUpperCase() + v.slice(1))

/** Число месяца и разница между двумя числами по кругу (31 → 2 — это 2 дня). */
const domOf = (key: number) => new Date(key).getDate()
const domDrift = (a: number, b: number) => {
  const d = Math.abs(domOf(a) - domOf(b))
  return Math.min(d, 31 - d)
}

/** Группа трат «категория + сумма» (кандидат в регулярный платёж). */
interface Group {
  categoryId: string
  /** Сумма в копейках — как в recurringKey. */
  cents: number
  /** Дни трат; после rhythmOf — разные и по порядку. */
  days: number[]
  /** Заметки трат группы как записаны (непустые). */
  notes: string[]
  currency: Currency
}
/** Трата категории: момент (местная полночь), сумма и заметка как записана. */
interface CatTx {
  at: number
  amount: number
  cents: number
  raw?: string
}
/** Заметка без пробелов по краям и в нижнем регистре. */
const lowerNote = (x: CatTx) => x.raw?.trim().toLowerCase() ?? ''

interface Ledger {
  /** Суммы, повторявшиеся в категории достаточно раз; порядок — первой траты. */
  groups: Group[]
  /** Траты категорий, где такие суммы есть (и ручных): искать новую цену платежа. */
  byCategory: Map<string, CatTx[]>
  /** Первый и последний день; у пустой истории — Infinity и −Infinity. */
  first: number
  last: number
}

/**
 * Траты с дня `since` по категориям и суммам — в два прохода. Почти все суммы
 * встречаются раз-другой, и заводить под каждую группу дорого: трат тысячи, а
 * расчёт идёт на каждую запись операции. Поэтому сперва считаем повторы, а
 * собираем только то, что повторилось. Группы — тот же recurringKey, но без
 * строки ключа на каждую трату. `days` — готовые дни операций, если они есть.
 */
function groupExpenses(
  history: readonly Transaction[],
  since: number,
  fallbackCurrency: Currency,
  manual: readonly ManualRecur[],
  days?: readonly number[],
): Ledger {
  const times = new Map<string, Map<number, number>>()
  const hot = new Set(manual.map((m) => m.categoryId))
  let first = Infinity
  let last = -Infinity
  for (let i = 0; i < history.length; i++) {
    const t = history[i]
    if (t.type !== 'expense') continue
    const at = days ? days[i] : parseDay(t.date)
    if (!(at >= since)) continue
    if (at < first) first = at
    if (at > last) last = at
    const cents = Math.round(t.amount * 100)
    let inCat = times.get(t.categoryId)
    if (!inCat) times.set(t.categoryId, (inCat = new Map()))
    const n = (inCat.get(cents) ?? 0) + 1
    inCat.set(cents, n)
    if (n === RECUR_MIN_TIMES) hot.add(t.categoryId)
  }

  const groups: Group[] = []
  const known = new Map<string, Map<number, Group>>()
  const byCategory = new Map<string, CatTx[]>()
  if (hot.size) for (let i = 0; i < history.length; i++) {
    const t = history[i]
    if (t.type !== 'expense' || !hot.has(t.categoryId)) continue
    const at = days ? days[i] : parseDay(t.date)
    if (!(at >= since)) continue
    const cents = Math.round(t.amount * 100)
    let list = byCategory.get(t.categoryId)
    if (!list) byCategory.set(t.categoryId, (list = []))
    list.push({ at, amount: t.amount, cents, raw: t.note })
    if (times.get(t.categoryId)!.get(cents)! < RECUR_MIN_TIMES) continue
    let inCat = known.get(t.categoryId)
    if (!inCat) known.set(t.categoryId, (inCat = new Map()))
    let g = inCat.get(cents)
    if (!g) {
      g = { categoryId: t.categoryId, cents, days: [], notes: [], currency: t.currency ?? fallbackCurrency }
      inCat.set(cents, g)
      groups.push(g)
    }
    g.days.push(at)
    if (t.note) g.notes.push(t.note)
  }
  return { groups, byCategory, first, last }
}

/** Группа с месячным ритмом: это платёж, а не совпадение сумм. */
interface Rhythm {
  g: Group
  /** Обычный промежуток, дней. */
  gap: number
  /** Одним числом месяца: ждём пятого, а не «через 30,7 дня». */
  fixedDay: boolean
  /** Частая категория: свой платёж узнаём ещё и по заметке. */
  busy: boolean
  /** Самая частая заметка — в нижнем регистре и как её пишет человек. */
  title: string
  spelled: string
}

function rhythmOf(g: Group, catTx: readonly CatTx[], months: number): Rhythm | null {
  const times = g.days.length
  const days = [...new Set(g.days)].sort((a, b) => a - b)
  if (days.length < RECUR_MIN_TIMES) return null

  // Один промежуток может выпасть из месячного ритма — люди записывают
  // задним числом и с опозданием. Требовать идеального ряда нельзя: тогда
  // запись платежа, просроченного на полтора месяца, ломала бы группу и
  // платёж исчезал бы из панели сразу после того, как его внесли.
  let inRange = 0
  let outliers = 0
  let total = 0
  let fixedDay = true
  for (let i = 1; i < days.length; i++) {
    const step = daysBetween(days[i - 1], days[i])
    if (step < RECUR_MIN_GAP || step > RECUR_MAX_GAP) {
      outliers += 1
      continue
    }
    inRange += 1
    total += step
    if (domDrift(days[i - 1], days[i]) > RECUR_DOM_DRIFT) fixedDay = false
  }
  if (inRange < RECUR_MIN_TIMES - 1 || outliers > Math.max(RECUR_MAX_OUTLIERS, Math.floor(inRange / RECUR_EVEN_PER_OUTLIER))) return null

  // Заметки группы: сколько раз какая (без регистра) и как её пишет человек.
  const notes = new Map<string, number>()
  const spelledAs = new Map<string, string>()
  for (const raw of g.notes) {
    const spelled = raw.trim()
    const note = spelled.toLowerCase()
    if (spelled && note) {
      notes.set(note, (notes.get(note) ?? 0) + 1)
      // Как человек это пишет — «Яндекс Плюс», а не «Яндекс плюс».
      if (!spelledAs.has(note)) spelledAs.set(note, spelled)
    }
  }
  // Самая частая заметка группы; при равенстве — первая встреченная.
  let title = ''
  let best = 0
  for (const [note, count] of notes) {
    if (count > best) {
      best = count
      title = note
    }
  }
  const busy = catTx.length / months >= RECUR_BUSY_PER_MONTH
  if (busy && best / times < RECUR_NOTE_SHARE) return null
  g.days = days
  return { g, gap: Math.round(total / inRange), fixedDay, busy, title, spelled: spelledAs.get(title) ?? title }
}

/**
 * Когда ждать следующее (dir 1) или когда было прошлое (−1) списание. Платёж
 * одним числом (аренда — пятого) — в то же число соседнего месяца, а не через
 * «средние 30,7 дня»: те давали шестое. Платёж раз в четыре недели гуляет по
 * месяцу — его ждём через свой промежуток.
 */
function neighbour(r: Rhythm, day: number, dir: 1 | -1): number {
  if (r.fixedDay && r.gap >= 28) return occurrence(day, domOf(day), dir)
  const d = new Date(day)
  d.setDate(d.getDate() + r.gap * dir)
  return +d
}

/**
 * Тот же платёж по новой цене: аренду подняли с 30 000 до 32 000. Вокруг
 * очередного срока в той же категории записана сумма в пределах четверти от
 * прежней — срок сдвигается от неё, а запись не просрочка и не разовая покупка.
 * Подписана иначе («Диван» рядом с «Арендой») — это не новая цена, а в частой
 * категории нужна ровно та же заметка. Цена, которую платили, пока
 * шла и старая, — это другой платёж (кино и музыка рядом), а не новая цена этого.
 */
function reprice(r: Rhythm, l: Ledger, day: number, amount: number, dir: 1 | -1): CatTx | null {
  const due = neighbour(r, day, dir)
  const from = r.g.days[0]
  const to = r.g.days[r.g.days.length - 1]
  let best: CatTx | null = null
  const list = l.byCategory.get(r.g.categoryId)!
  for (const x of list) {
    const late = daysBetween(due, x.at)
    if ((x.at - day) * dir <= 0 || late < -RECUR_REPRICE_EARLY_DAYS || late > RECUR_GRACE_DAYS) continue
    if (Math.abs(x.amount - amount) > amount * RECUR_REPRICE_SHARE) continue
    if (r.busy ? lowerNote(x) !== r.title : !noteFits(r.title, x.raw)) continue
    if (x.cents === r.g.cents || list.some((y) => y.cents === x.cents && y.at >= from && y.at <= to)) continue
    if (!best || Math.abs(daysBetween(due, x.at)) < Math.abs(daysBetween(due, best.at))) best = x
  }
  return best
}

/** Глубина цепочки цен: дальше — уже не один и тот же платёж, а страховка от бесконечного цикла. */
const REPRICE_MAX = 60

/**
 * «Это регулярный платёж?» по набору ключей — без строки ключа на каждую трату:
 * в большинстве категорий регулярных нет вовсе, и ответ приходит сразу.
 */
export function regularTest(keys: ReadonlySet<string>): (t: { categoryId: string; amount: number }) => boolean {
  const byCat = new Map<string, Set<number>>()
  for (const k of keys) {
    const sep = k.lastIndexOf('|')
    const id = k.slice(0, sep)
    let set = byCat.get(id)
    if (!set) byCat.set(id, (set = new Set()))
    set.add(Number(k.slice(sep + 1)))
  }
  return (t) => byCat.get(t.categoryId)?.has(Math.round(t.amount * 100)) ?? false
}

/**
 * Ключи всех регулярных платежей за всю историю — и прежние цены, и давно
 * закончившиеся. «Идёт ли платёж сейчас» решает buildRecurring; а апрель,
 * открытый в сентябре, обязан знать, что 30 000 тогда были арендой, а не
 * разовой покупкой на 60 % месяца. `days` — дни операций (parseDay), если уже есть.
 */
export function regularKeysEver(
  history: readonly Transaction[],
  manual: readonly ManualRecur[] = [],
  fallbackCurrency: Currency = '',
  days?: readonly number[],
): Set<string> {
  const l = groupExpenses(history, -Infinity, fallbackCurrency, manual, days)
  const out = new Set<string>()
  const months = Math.max(1, daysBetween(l.first, l.last) / 30.4)
  for (const g of l.groups) {
    const r = rhythmOf(g, l.byCategory.get(g.categoryId)!, months)
    if (!r) continue
    out.add(g.categoryId + '|' + g.cents)
    for (const dir of [1, -1] as const) {
      let at = dir > 0 ? g.days[g.days.length - 1] : g.days[0]
      let amount = g.cents / 100
      for (let i = 0; i < REPRICE_MAX; i++) {
        const x = reprice(r, l, at, amount, dir)
        if (!x) break
        out.add(recurringKey(g.categoryId, x.amount))
        at = x.at
        amount = x.amount
      }
    }
  }
  for (const m of manual) {
    if (m.currency && fallbackCurrency && m.currency !== fallbackCurrency) continue
    out.add(recurringKey(m.categoryId, m.amount))
    for (const x of l.byCategory.get(m.categoryId) ?? []) if (nearManual(m, x.amount, x.raw)) out.add(recurringKey(m.categoryId, x.amount))
  }
  return out
}

/** Трата — это ручной платёж: та же сумма или в пределах четверти и не подписана как что-то другое. */
const nearManual = (m: ManualRecur, amount: number, note: string | undefined) =>
  Math.round(amount * 100) === Math.round(m.amount * 100) || (Math.abs(amount - m.amount) <= m.amount * RECUR_REPRICE_SHARE && noteFits(m.title, note))

/**
 * Все регулярные платежи: одна и та же сумма в одной категории, три и больше
 * раз, примерно раз в месяц и примерно одним числом, последний раз — недавно.
 *
 * Совпадение суммы требуется ТОЧНОЕ. «Примерно столько же» ловило бы обычные
 * продукты, а подписка, аренда и связь списывают ровно одну и ту же цифру —
 * именно это и делает их узнаваемыми в ручных записях, без банка. В частых
 * категориях (еда, кафе) одинаковые суммы совпадают сами — там нужна ещё и
 * одинаковая заметка.
 *
 * Отсортированы по сумме убыв.: сверху то, что стоит дороже всего.
 */
export function buildRecurring(
  history: Transaction[],
  now: number,
  byId: Map<string, Category>,
  fallbackCurrency: Currency,
  manual: readonly ManualRecur[] = [],
): Recurring[] {
  const l = groupExpenses(history, now - RECUR_WINDOW_DAYS * DAY_MS, fallbackCurrency, manual)
  const { byCategory, first } = l
  const todayKey = localDayKey(now)
  const months = first === Infinity ? 1 : Math.max(1, daysBetween(first, todayKey) / 30.4)
  const out: Recurring[] = []
  const manualOut: Recurring[] = []

  const found = new Map<string, { keys: string[]; times: number }>()
  const rhythms: Rhythm[] = []
  for (const g of l.groups) {
    const r = rhythmOf(g, byCategory.get(g.categoryId)!, months)
    if (r) {
      rhythms.push(r)
      found.set(g.categoryId + '|' + g.cents, { keys: [g.categoryId + '|' + g.cents], times: g.days.length })
    }
  }
  // Старые цены первыми: они отдают свою историю новой.
  rhythms.sort((x, y) => x.g.days[x.g.days.length - 1] - y.g.days[y.g.days.length - 1])

  for (const r of rhythms) {
    const { g } = r
    const id = g.categoryId + '|' + g.cents
    const mine = found.get(id)!
    // Платёж подорожал (подешевел) — идём по новым ценам до последней. Терпение
    // к пропаже (ниже) считаем от неё, а не от последней старой: иначе аренда,
    // выросшая в июне, пропадала к концу июня и возвращалась только в августе,
    // а новая цена всё это время значилась «разовой покупкой».
    let at = g.days[g.days.length - 1]
    let amount = g.cents / 100
    let heir: { keys: string[]; times: number } | undefined
    for (let i = 0; i < REPRICE_MAX; i++) {
      const x = reprice(r, l, at, amount, 1)
      if (!x) break
      heir = found.get(recurringKey(g.categoryId, x.amount))
      if (heir) break
      at = x.at
      amount = x.amount
      const key = recurringKey(g.categoryId, amount)
      if (!mine.keys.includes(key)) mine.keys.push(key)
      mine.times += 1
    }
    // Новая цена сама уже набрала три раза — это она и есть; старую отдельной строкой не показываем.
    if (heir) {
      heir.keys.push(...mine.keys)
      heir.times += mine.times
      continue
    }
    if (daysBetween(at, todayKey) > r.gap + RECUR_GRACE_DAYS) continue

    const next = neighbour(r, at, 1)
    const c = byId.get(g.categoryId)
    out.push({
      id,
      categoryId: g.categoryId,
      title: r.title ? capitalize(r.spelled) : '',
      name: c?.name ?? g.categoryId,
      color: c?.color ?? '#8A968F',
      icon: c?.icon ?? 'other',
      amount,
      keys: mine.keys,
      currency: g.currency,
      times: mine.times,
      nextDay: next,
      due: next <= todayKey,
    })
  }

  // Ручные (2.16): срок — число месяца; найденный по истории тот же платёж
  // (та же категория, сумма в пределах четверти) уступает ручному.
  const taken = new Set<string>()
  for (const m of manual) {
    if (m.currency && fallbackCurrency && m.currency !== fallbackCurrency) continue
    const paid = (byCategory.get(m.categoryId) ?? []).filter((x) => nearManual(m, x.amount, x.raw))
    const keys = [...new Set([recurringKey(m.categoryId, m.amount), ...paid.map((x) => recurringKey(m.categoryId, x.amount))])]
    for (const r of out) if (r.categoryId === m.categoryId && nearManual(m, r.amount, r.title)) taken.add(r.id)
    const thisOcc = occurrence(todayKey, m.day, 0)
    const created = localDayKey(m.createdAt)
    let next: number
    if (paid.some((x) => x.at >= thisOcc - MANUAL_EARLY_DAYS * DAY_MS)) next = occurrence(todayKey, m.day, 1)
    else if (thisOcc <= todayKey && created > thisOcc) next = occurrence(todayKey, m.day, 1)
    else next = thisOcc
    const c = byId.get(m.categoryId)
    manualOut.push({
      id: 'm:' + m.id,
      manualId: m.id,
      manual: true,
      categoryId: m.categoryId,
      title: m.title ? capitalize(m.title) : '',
      name: c?.name ?? m.categoryId,
      color: c?.color ?? '#8A968F',
      icon: c?.icon ?? 'other',
      amount: m.amount,
      keys,
      currency: m.currency ?? fallbackCurrency,
      times: paid.length,
      nextDay: next,
      due: next <= todayKey,
    })
  }

  // Все: панели сами решают, сколько строк показать, а расчётам (прогноз,
  // «разовые покупки») нужен каждый платёж, а не первые шесть.
  return [...out.filter((r) => !taken.has(r.id)), ...manualOut].sort((a, b) => b.amount - a.amount)
}

/** Обязательный платёж в разрезе месяца (вкладка «Бюджет», 2.18). */
export interface FixedItem {
  r: Recurring
  /** Оплачен в этом месяце (нашлась трата) — сколько записали. */
  paid?: number
  /** Местный день этой траты (мс), если передан. */
  paidAt?: number
  /** Ещё впереди: срок в этом месяце или уже прошёл, а записи нет. */
  pending?: number
}

export interface FixedMonth {
  /** Уже записанные в этом месяце регулярные платежи. */
  paid: number
  /** Ждём до конца месяца (включая просроченные). */
  pending: number
  items: FixedItem[]
}

/**
 * Обязательные платежи месяца: какие уже оплачены, какие впереди. Так считают
 * «свободные деньги» в Simplifi и Monarch: бюджет минус то, что всё равно
 * спишется, — остальное можно тратить. Не оплачен и срок до конца месяца — впереди.
 *
 * Оплачен — нашлась своя трата месяца, и каждая трата идёт в зачёт одному
 * платежу. Пары подбираем для всех платежей сразу, от верных к похожим: та же
 * сумма, прежняя цена, сумма в пределах четверти — ближайшая к сроку и не раньше
 * чем за 10 дней до него. Подписанная иначе похожая сумма платёж не закрывает.
 * По одному, как раньше, ипотека 17 000 пятого числа закрывала аренду 20 000
 * двадцать пятого, и Главная разрешала тратить деньги, отложенные на аренду.
 */
export function fixedOfMonth(
  recurring: readonly Recurring[],
  monthTx: readonly { categoryId: string; amount: number; at?: number; note?: string }[],
  monthEnd: number,
): FixedMonth {
  const pairs: { r: Recurring; i: number; rank: number; far: number; diff: number }[] = []
  for (const r of recurring) {
    // Срок этого месяца: у уже оплаченного nextDay стоит на следующем.
    const due = r.nextDay < monthEnd ? r.nextDay : occurrence(monthEnd - 1, domOf(r.nextDay), 0)
    for (let i = 0; i < monthTx.length; i++) {
      const t = monthTx[i]
      if (t.categoryId !== r.categoryId) continue
      const diff = Math.abs(t.amount - r.amount)
      const exact = Math.round(t.amount * 100) === Math.round(r.amount * 100)
      // У ручного платежа в ключах — все похожие траты, прежней ценой они не считаются.
      const known = !r.manual && r.keys.includes(recurringKey(t.categoryId, t.amount))
      if (!exact && !known && diff > r.amount * RECUR_REPRICE_SHARE) continue
      const fits = noteFits(r.title, t.note)
      if (!exact && !fits) continue
      const late = t.at === undefined ? 0 : daysBetween(due, t.at)
      if (!exact && !known && late < -MANUAL_EARLY_DAYS) continue
      pairs.push({ r, i, rank: exact ? (fits ? 0 : 1) : known ? 2 : 3, far: Math.abs(late), diff })
    }
  }
  pairs.sort((a, b) => a.rank - b.rank || a.far - b.far || a.diff - b.diff || a.i - b.i)
  const paidBy = new Map<Recurring, number>()
  const used = new Set<number>()
  for (const p of pairs) {
    if (paidBy.has(p.r) || used.has(p.i)) continue
    paidBy.set(p.r, p.i)
    used.add(p.i)
  }

  const items: FixedItem[] = []
  let paid = 0
  let pending = 0
  for (const r of recurring) {
    const hit = paidBy.get(r)
    if (hit !== undefined) {
      const t = monthTx[hit]
      paid += t.amount
      items.push({ r, paid: t.amount, ...(t.at !== undefined ? { paidAt: t.at } : {}) })
    } else if (r.nextDay < monthEnd) {
      pending += r.amount
      items.push({ r, pending: r.amount })
    }
  }
  // Сначала ждущие по сроку, затем оплаченные.
  items.sort((a, b) => (a.pending ? 0 : 1) - (b.pending ? 0 : 1) || a.r.nextDay - b.r.nextDay)
  return { paid, pending, items }
}
