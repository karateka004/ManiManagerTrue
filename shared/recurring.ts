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
/** Сколько промежутков вправе выбиваться из месячного ритма. */
const RECUR_MAX_OUTLIERS = 1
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

/** Ключ регулярного платежа: категория и сумма в копейках. */
export const recurringKey = (categoryId: string, amount: number) => categoryId + '|' + Math.round(amount * 100)

/** Первая буква — заглавная; «iCloud», «eBay» — имена собственные, их не трогаем. */
const capitalize = (v: string) => (/^\p{Ll}\p{Lu}/u.test(v) ? v : v.charAt(0).toUpperCase() + v.slice(1))

/** То же число в следующем месяце; в коротком месяце — его последний день. */
function sameDayNextMonth(key: number): Date {
  const next = new Date(key)
  const dom = next.getDate()
  next.setDate(1)
  next.setMonth(next.getMonth() + 1)
  next.setDate(Math.min(dom, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
  return next
}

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
  days: number[]
  /** Заметки трат группы как записаны (непустые). */
  notes: string[]
  currency: Currency
}
/** Трата категории: момент (местная полночь), сумма и заметка как записана. */
interface CatTx {
  at: number
  amount: number
  raw?: string
}
/** Заметка без пробелов по краям и в нижнем регистре. */
const lowerNote = (x: CatTx) => x.raw?.trim().toLowerCase() ?? ''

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
  const since = now - RECUR_WINDOW_DAYS * DAY_MS
  // Группы — категория и сумма в копейках (тот же recurringKey), но без строки
  // ключа на каждую трату: строка и разбор заметок нужны только группам, которые
  // прошли проверку ритма, — их единицы, а трат за 400 дней — тысячи (расчёт
  // идёт на каждую запись операции). Порядок групп — порядок первой траты.
  const groups: Group[] = []
  const byCents = new Map<string, Map<number, Group>>()
  // Траты по категориям — искать новую цену платежа (RECUR_REPRICE_*) и
  // ручные платежи. Заметка — как записана: в нижний регистр — только если нужна.
  const byCategory = new Map<string, CatTx[]>()
  let first = Infinity

  for (const t of history) {
    if (t.type !== 'expense') continue
    const at = parseDay(t.date)
    if (!Number.isFinite(at) || at < since) continue
    if (at < first) first = at
    let list = byCategory.get(t.categoryId)
    if (!list) byCategory.set(t.categoryId, (list = []))
    list.push({ at, amount: t.amount, raw: t.note })
    const cents = Math.round(t.amount * 100)
    let inCat = byCents.get(t.categoryId)
    if (!inCat) byCents.set(t.categoryId, (inCat = new Map()))
    let g = inCat.get(cents)
    if (!g) {
      g = { categoryId: t.categoryId, cents, days: [], notes: [], currency: t.currency ?? fallbackCurrency }
      inCat.set(cents, g)
      groups.push(g)
    }
    g.days.push(at)
    if (t.note) g.notes.push(t.note)
  }

  const todayKey = localDayKey(now)
  const months = first === Infinity ? 1 : Math.max(1, daysBetween(first, todayKey) / 30.4)
  const out: Recurring[] = []
  const manualOut: Recurring[] = []

  for (const group of groups) {
    const rawDays = group.days
    if (rawDays.length < RECUR_MIN_TIMES) continue
    const days = [...new Set(rawDays)].sort((a, b) => a - b)
    if (days.length < RECUR_MIN_TIMES) continue
    const last = days[days.length - 1]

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
    if (inRange < RECUR_MIN_TIMES - 1 || outliers > RECUR_MAX_OUTLIERS) continue

    const gap = Math.round(total / inRange)
    if (daysBetween(last, todayKey) > gap + RECUR_GRACE_DAYS) continue

    const categoryId = group.categoryId
    // То же, что recurringKey(categoryId, amount) первой траты группы.
    const key = categoryId + '|' + group.cents
    const sep = key.lastIndexOf('|')
    const catTx = byCategory.get(categoryId) ?? []

    // Заметки группы: сколько раз какая (без регистра) и как её пишет человек.
    const notes = new Map<string, number>()
    const spelledAs = new Map<string, string>()
    for (const raw of group.notes) {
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
    if (busy && best / rawDays.length < RECUR_NOTE_SHARE) continue

    // Платёж одним числом (аренда — пятого) ждём в то же число следующего
    // месяца, а не через «средние 30,7 дня» — те давали шестое. Платёж раз в
    // четыре недели гуляет по месяцу — его ждём через свой промежуток.
    const c = byId.get(categoryId)
    const nextAfter = (day: number) => {
      if (fixedDay && gap >= 28) return sameDayNextMonth(day)
      const next = new Date(day)
      next.setDate(next.getDate() + gap)
      return next
    }
    let amount = Number(key.slice(sep + 1)) / 100
    const keys = [key]
    let next = nextAfter(last)

    // Платёж подорожал (подешевел): после последнего списания по старой цене,
    // не раньше чем за три дня до срока, в той же категории записана сумма в
    // пределах четверти от прежней. Это очередной платёж — по новой цене: срок
    // сдвигается от него, а запись не считается ни просрочкой, ни разовой
    // покупкой. В частой категории — только с той же заметкой.
    const from = +next - RECUR_REPRICE_EARLY_DAYS * DAY_MS
    let repriced: { at: number; amount: number } | null = null
    for (const x of catTx) {
      if (x.at <= last || x.at < from || x.amount === amount) continue
      if (Math.abs(x.amount - amount) > amount * RECUR_REPRICE_SHARE) continue
      if (busy && lowerNote(x) !== title) continue
      if (!repriced || x.at > repriced.at) repriced = x
    }
    if (repriced) {
      amount = repriced.amount
      keys.push(recurringKey(categoryId, repriced.amount))
      next = nextAfter(repriced.at)
    }

    out.push({
      id: key,
      categoryId,
      title: title ? capitalize(spelledAs.get(title) ?? title) : '',
      name: c?.name ?? categoryId,
      color: c?.color ?? '#8A968F',
      icon: c?.icon ?? 'other',
      amount,
      keys,
      currency: group.currency,
      times: days.length + (repriced ? 1 : 0),
      nextDay: +next,
      due: +next <= todayKey,
    })
  }

  // Ручные (2.16): срок — число месяца; найденный по истории тот же платёж
  // (та же категория, сумма в пределах четверти) уступает ручному.
  const taken = new Set<string>()
  for (const m of manual) {
    if (m.currency && fallbackCurrency && m.currency !== fallbackCurrency) continue
    const near = (amount: number) => Math.abs(amount - m.amount) <= m.amount * RECUR_REPRICE_SHARE
    const paid = (byCategory.get(m.categoryId) ?? []).filter((x) => near(x.amount))
    const keys = [...new Set([recurringKey(m.categoryId, m.amount), ...paid.map((x) => recurringKey(m.categoryId, x.amount))])]
    for (const r of out) if (r.categoryId === m.categoryId && near(r.amount)) taken.add(r.id)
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
 * спишется, — остальное можно тратить. Оплачен — трата этого месяца с ключом
 * платежа или той же категории в пределах четверти суммы (каждая трата идёт
 * в зачёт одному платежу). Не оплачен и срок до конца месяца — впереди.
 */
export function fixedOfMonth(
  recurring: readonly Recurring[],
  monthTx: readonly { categoryId: string; amount: number; at?: number }[],
  monthEnd: number,
): FixedMonth {
  const used = new Set<number>()
  const items: FixedItem[] = []
  let paid = 0
  let pending = 0
  for (const r of recurring) {
    const keys = new Set(r.keys)
    let hit = -1
    for (let i = 0; i < monthTx.length; i++) {
      if (used.has(i)) continue
      const t = monthTx[i]
      if (t.categoryId !== r.categoryId) continue
      if (keys.has(recurringKey(t.categoryId, t.amount)) || Math.abs(t.amount - r.amount) <= r.amount * RECUR_REPRICE_SHARE) {
        hit = i
        break
      }
    }
    if (hit >= 0) {
      used.add(hit)
      paid += monthTx[hit].amount
      items.push({ r, paid: monthTx[hit].amount, ...(monthTx[hit].at !== undefined ? { paidAt: monthTx[hit].at } : {}) })
    } else if (r.nextDay < monthEnd) {
      pending += r.amount
      items.push({ r, pending: r.amount })
    }
  }
  // Сначала ждущие по сроку, затем оплаченные.
  items.sort((a, b) => (a.pending ? 0 : 1) - (b.pending ? 0 : 1) || a.r.nextDay - b.r.nextDay)
  return { paid, pending, items }
}
