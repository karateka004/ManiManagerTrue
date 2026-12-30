/**
 * Аналитика 3: селекторы (src/store/analytics.ts) и расчёты блоков
 * (src/lib/insight-lab.ts) — гонка, мост, находки, привычки, покупки, карта
 * года, месяцы, «а если», итоги месяца. Плюс то, на чём Аналитика ошибалась:
 * старая цена аренды, начало учёта, перевод часов, корректировки баланса.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-lab.mjs`
 */
process.env.TZ = 'Europe/Berlin' // с переводом часов: 25 октября 2026 — сутки в 25 часов

let NOW = new Date(2026, 10, 19, 15).getTime()
const RealDate = Date
class FixedDate extends RealDate {
  constructor(...a) {
    super(...(a.length ? a : [NOW]))
  }
  static now() {
    return NOW
  }
}
globalThis.Date = FixedDate
const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.document = { documentElement: { classList: { add() {}, remove() {}, toggle() {} }, style: {} }, addEventListener() {}, visibilityState: 'visible' }
globalThis.requestIdleCallback = (f) => setTimeout(f, 0)
// dayjs/locale/ru без расширения Node сам не находит (как в test-budget).
const { registerHooks } = await import('node:module')
registerHooks({ resolve: (spec, ctx, next) => next(/^dayjs\/(locale|plugin)\/[\w-]+$/.test(spec) ? spec + '.js' : spec, ctx) })

const T = await import('../src/store/transactions.ts')
const A = await import('../src/store/analytics.ts')
const { useStore } = T

let passed = 0
let failed = 0
const check = (name, ok, detail) => {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail)?.slice(0, 400) : ''))
  }
}
const eq = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), { got, want })

let seq = 0
/** tx('2026-11-05 12:00', 38000, 'home', 'Аренда'); доход — отрицательной суммой не бывает, для него income(). */
const tx = (when, amount, categoryId, note = '', extra = {}) => {
  const [d, t = '12:00'] = when.split(' ')
  const [y, m, day] = d.split('-').map(Number)
  const [h, mi] = t.split(':').map(Number)
  return { id: 'l' + seq++, type: 'expense', amount, categoryId, date: new Date(y, m - 1, day, h, mi).toISOString(), note, currency: 'RUB', ...extra }
}
const income = (when, amount, categoryId = 'salary') => tx(when, amount, categoryId, '', { type: 'income' })
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** Каждый день с … по …: daily('2026-10-01', '2026-10-31', 1000, 'food'). */
const daily = (from, to, amount, cat = 'food', note = '') => {
  const out = []
  for (const d = new Date(from + 'T12:00'); d <= new Date(to + 'T12:00'); d.setDate(d.getDate() + 1)) {
    const v = typeof amount === 'function' ? amount(d) : amount
    if (v > 0) out.push(tx(iso(d), v, cat, note))
  }
  return out
}
const monthly = (y, from, to, day, amount, cat, note = '') => Array.from({ length: to - from + 1 }, (_, i) => tx(`${y}-${String(from + i).padStart(2, '0')}-${String(day).padStart(2, '0')}`, amount, cat, note))
const day = (y, m, d) => +new Date(y, m - 1, d)
const at = (y, m, d, h = 15) => (NOW = new RealDate(y, m - 1, d, h).getTime())
const month = (anchor) => ({ mode: 'month', anchor })
const set = (transactions, period, extra = {}) => {
  useStore.setState({ transactions, currency: 'RUB', account: null, monthlyBudget: 0, budgetMeta: {}, recurringManual: [], customCategories: [], demoMode: false, period: period ?? month(iso(new Date())), ...extra })
  return useStore.getState()
}

/* ========== Ошибки, которые здесь больше не повторятся ========== */

/* ---------- Прошлые месяцы помнят прежнюю цену аренды ---------- */
{
  at(2026, 9, 15)
  const list = [...monthly(2026, 1, 5, 5, 30000, 'home', 'Аренда'), ...monthly(2026, 6, 9, 5, 32000, 'home', 'Аренда'), ...daily('2026-01-01', '2026-09-15', 600)]
  const o = A.selectOverview(set(list, month('2026-04-10')))
  check('апрель из сентября: аренда по старой цене — не крупная покупка', o.biggest.every((t) => t.categoryId === 'food'), o.biggest.map((t) => t.amount))
  check('апрель из сентября: и не «одна покупка — 60 % месяца»', !o.insights.some((i) => i.kind === 'one_off'), o.insights.map((i) => i.kind))
  const ended = A.selectOverview(set([...monthly(2026, 1, 4, 20, 2500, 'health', 'Зал'), ...daily('2026-01-01', '2026-09-15', 400)], month('2026-03-10')))
  check('март: закончившийся в апреле абонемент — всё ещё регулярный', ended.biggest.every((t) => t.categoryId === 'food'), ended.biggest.map((t) => t.categoryId))
}

/* ---------- «В день можно» — одно число с Главной ---------- */
{
  const list = [...monthly(2026, 8, 11, 5, 38000, 'home', 'Аренда'), ...monthly(2026, 8, 10, 12, 650, 'phone', 'Связь'), ...daily('2026-08-01', '2026-11-05', 1000)]
  for (const [d, name] of [[5, 'в день аренды'], [8, 'связь впереди'], [14, 'связь просрочена'], [30, 'последний день']]) {
    at(2026, 11, d)
    const s = set([...list, ...(d > 5 ? daily('2026-11-06', `2026-11-${String(d).padStart(2, '0')}`, 1000) : []), tx('2026-11-28', 5000, 'gift')], undefined, { monthlyBudget: 80000 })
    const b = A.selectOverview(s).insights.find((i) => i.kind === 'budget')
    const home = T.selectDailyAllowance(s).perDay
    check(`бюджет, ${name}: Аналитика говорит то же, что Главная`, d === 30 ? !b || Math.abs(b.perDayLeft - home) < 0.01 : b && Math.abs(b.perDayLeft - home) < 0.01, [b?.perDayLeft, home])
  }
}

/* ---------- Итоги месяца знают, когда начался учёт ---------- */
{
  at(2026, 12, 3)
  const { monthStory } = await import('../src/lib/storyCard.ts')
  const story = monthStory({ transactions: daily('2026-10-20', '2026-11-03', 1000), categories: [], currency: 'RUB', lang: 'ru', bestStreak: 1, level: 1, catName: (id) => id }, day(2026, 10, 1))
  check('карточка истории: 0 дней без трат', story?.stats[2].n === '0', story?.stats)
}

/* ---------- Ручной регулярный платёж сразу виден в прогнозе Планирования ---------- */
{
  at(2026, 11, 10)
  const list = daily('2026-11-01', '2026-11-10', 1000)
  set(list, { mode: 'week', anchor: '2026-11-10' })
  const before = A.selectMonthOverview(useStore.getState()).projected
  useStore.setState({ recurringManual: [{ id: 'r', categoryId: 'home', amount: 30000, day: 25, createdAt: NOW }] })
  const after = A.selectMonthOverview(useStore.getState()).projected
  check('отметили аренду 25-го: прогноз месяца +30 000, хотя открыта неделя', Math.round(after - before) === 30000, [before, after])
}

/* ---------- Корректировка баланса — не трата ---------- */
{
  at(2026, 11, 19)
  const s = set([...daily('2026-11-01', '2026-11-19', 1000), tx('2026-11-07', 12000, 'other', '', { adjust: true }), income('2026-11-08', 500, 'other_in')].concat(tx('2026-11-08', 300, 'other_in', '', { type: 'income', adjust: true })))
  const cal = A.selectCalendarMonth(s, day(2026, 11, 1))
  check('календарь: корректировка в сумме дня есть, но видна отдельно', cal[7].expense === 13000 && cal[7].adjustExpense === 12000 && cal[8].income === 800 && cal[8].adjustIncome === 300, cal.slice(7, 9))
  check('календарь: у обычных дней лишних полей нет', !('adjustExpense' in cal[6]) && !('adjustIncome' in cal[7]), cal[6])
  const total = cal.reduce((a, d) => a + (d ? d.expense - (d.adjustExpense ?? 0) : 0), 0)
  check('календарь без корректировок сходится с обзором', total === A.selectOverview(s).spent, [total, A.selectOverview(s).spent])
  check('след категории «Прочее» — без корректировки', A.selectCategoryMonths(s, 'other').every((m) => m.amount === 0), A.selectCategoryMonths(s, 'other'))
}

/* ---------- Средний месяц категории — по прожитым месяцам ---------- */
{
  at(2026, 12, 10)
  const s = set(daily('2026-11-01', '2026-12-10', 1000))
  eq('один полный месяц истории: еда 30 000, а не 10 000', T.selectAvgMonthlyExpenseByCategory(s), { food: 30000 })
  eq('начал 20 октября: октябрь среднее не занижает', T.selectAvgMonthlyExpenseByCategory(set(daily('2026-10-20', '2026-12-10', 1000))), { food: 30000 })
  eq('полных месяцев ещё нет — советовать нечего', T.selectAvgMonthlyExpenseByCategory(set(daily('2026-11-20', '2026-12-10', 1000))), {})
  const euro = [...daily('2026-01-01', '2026-11-19', 10).map((t) => ({ ...t, currency: 'EUR' })), ...daily('2026-11-20', '2026-12-10', 1000)]
  check('рублёвый счёт с 20 ноября: ноябрь для него неполный, хоть евро и с января', T.selectTypicalMonthSpend(set(euro)) === 0, T.selectTypicalMonthSpend(useStore.getState()))
}

/* ---------- Свой период через перевод часов ---------- */
{
  at(2026, 11, 11)
  const o = A.selectOverview(set(daily('2026-09-01', '2026-11-10', 1000), { mode: 'range', anchor: '2026-11-10', rangeStart: '2026-11-01', rangeEnd: '2026-11-10' }))
  check('1–10 ноября против 22–31 октября: 10 000 и 10 000', o.prevSpent === 10000 && o.deltaPct === 0, [o.prevSpent, o.deltaPct])
}

/* ---------- Один платёж не закрывает другой ---------- */
{
  at(2026, 12, 10)
  const m = (list) => [9, 10, 11].flatMap((k) => list.map(([d, v, cat, note]) => tx(`2026-${String(k).padStart(2, '0')}-${String(d).padStart(2, '0')}`, v, cat, note)))
  const food = daily('2026-09-01', '2026-12-10', 1000)
  const items = (s) => T.selectFixedMonth(s).items.map((i) => [i.r.title, i.paid ?? null, i.pending ?? null].join(':')).sort()
  const see = (list, extra = {}) => set([...food, ...list], undefined, { monthlyBudget: 90000, ...extra })

  const home = [[5, 17000, 'home', 'Ипотека'], [25, 20000, 'home', 'Аренда']]
  const s1 = see([...m(home), tx('2026-12-05', 17000, 'home', 'Ипотека')])
  eq('ипотека 5-го не закрывает аренду 25-го', items(s1), ['Аренда::20000', 'Ипотека:17000:'])
  // (90 000 − 27 000 + 1 000 − 20 000) / 22
  check('Главная держит деньги на аренду: можно в день 2 000', Math.round(T.selectDailyAllowance(s1).perDay) === 2000, T.selectDailyAllowance(s1))
  const s2 = see([...m([[5, 349, 'phone', 'Музыка'], [20, 399, 'phone', 'Кино']]), tx('2026-12-05', 349, 'phone', 'Музыка')])
  eq('подписки 349 и 399 — разные', items(s2), ['Кино::399', 'Музыка:349:'])
  const bare = see([...m([[5, 349, 'phone', ''], [20, 399, 'phone', '']]), tx('2026-12-05', 349, 'phone', '')])
  check('и без подписей — тоже', T.selectFixedMonth(bare).pending === 399 && T.selectFixedMonth(bare).paid === 349, items(bare))
  const gym = m([[25, 1200, 'health', 'Зал']])
  eq('аптека 1 050 четвёртого зал двадцать пятого не закрывает', items(see([...gym, tx('2026-12-04', 1050, 'health', 'Аптека')])), ['Зал::1200'])
  eq('и без подписи: за три недели до срока это не он', items(see([...gym, tx('2026-12-04', 1050, 'health', '')])), ['Зал::1200'])
  const rent = m([[5, 32000, 'home', 'Аренда']])
  eq('диван 34 500 рядом со сроком — не аренда', items(see([...rent, tx('2026-12-07', 34500, 'home', 'Диван')])), ['Аренда::32000'])
  eq('аренда подорожала — она', items(see([...rent, tx('2026-12-07', 34500, 'home', 'Аренда за декабрь')])), ['Аренда:34500:'])
  eq('подорожала, а подписи нет — тоже', items(see([...rent, tx('2026-12-07', 34500, 'home', '')])), ['Аренда:34500:'])
  // Две похожие траты: в зачёт — та, что ближе к сроку.
  const near = see([...rent, tx('2026-12-01', 30000, 'home', ''), tx('2026-12-05', 33000, 'home', '')])
  check('из похожих — ближайшая к сроку, и только одна', T.selectFixedMonth(near).paid === 33000 && T.selectFixedMonth(near).items.length === 1, items(near))
  // Отмеченный вручную: то же правило.
  const manual = { recurringManual: [{ id: 'r', categoryId: 'home', amount: 32000, day: 5, title: 'Аренда', createdAt: +new Date(2026, 8, 1) }] }
  eq('ручная аренда: диван её не закрывает', items(see([tx('2026-12-07', 34500, 'home', 'Диван')], manual)), ['Аренда::32000'])
  eq('ручная аренда: новая цена — закрывает', items(see([tx('2026-12-07', 34500, 'home', 'Аренда')], manual)), ['Аренда:34500:'])
  const twin = { recurringManual: [{ id: 'k', categoryId: 'phone', amount: 399, day: 20, title: 'Кино', createdAt: +new Date(2026, 8, 1) }] }
  eq('ручное кино не поглощает найденную музыку', items(see([...m([[5, 349, 'phone', 'Музыка']]), tx('2026-12-05', 349, 'phone', 'Музыка')], twin)), ['Кино::399', 'Музыка:349:'])
  // Заплатили за неделю до срока по новой цене: Главная считает оплаченной — и прогноз второй не ждёт.
  const soon = see([...m([[17, 32000, 'home', 'Аренда']]), tx('2026-12-09', 33000, 'home', 'Аренда')])
  const o = A.selectOverview(soon)
  check('оплачена на Главной — оплачена и в прогнозе', T.selectFixedMonth(soon).pending === 0 && o.sure.every((v) => v === 0), [items(soon), o.sure])
}

/* ---------- Бюджета тогда ещё не было ---------- */
{
  at(2026, 12, 12)
  const list = [...daily('2026-09-01', '2026-12-12', 3100)]
  const meta = { monthlyBudget: 90000, budgetMeta: { from: '2026-12-05' } }
  const of = (p, extra = meta) => A.selectOverview(set(list, p, extra))
  check('бюджет с 5 декабря: октябрь и ноябрь — без него', of(month('2026-10-10')).budget === 0 && of(month('2026-11-10')).budget === 0 && A.selectRace(set(list, month('2026-10-10'), meta)).budget === 0)
  check('бюджет с 5 декабря: декабрь — с ним', of(month('2026-12-10')).budget === 90000)
  check('поставили 11 декабря: идущий декабрь всё равно с бюджетом', of(month('2026-12-10'), { monthlyBudget: 90000, budgetMeta: { from: '2026-12-11' } }).budget === 90000)
  check('стоял с 5 ноября: ноябрь с ним, октябрь — нет', of(month('2026-11-10'), { monthlyBudget: 90000, budgetMeta: { from: '2026-11-05' } }).budget === 90000 && of(month('2026-10-10'), { monthlyBudget: 90000, budgetMeta: { from: '2026-11-05' } }).budget === 0)
  check('когда поставили — неизвестно (до 2.18): прошлые месяцы как были', of(month('2026-10-10'), { monthlyBudget: 90000 }).budget === 90000)
}

/* ---------- 31-е ещё идёт ---------- */
{
  at(2026, 12, 31, 12)
  const list = [...monthly(2026, 7, 11, 28, 32000, 'home', 'Аренда'), ...daily('2026-08-01', '2026-12-31', 1000), ...[8, 9, 10, 11, 12].map((k) => income(`2026-${String(k).padStart(2, '0')}-05`, 90000))]
  const s = set(list)
  const o = A.selectOverview(s)
  const b = A.selectBridge(s)
  const r = A.selectRace(s)
  check('31 декабря: аренда ждёт, а не экономия', b.held[0]?.kind === 'waiting' && b.held[0].amount === 32000 && b.to - b.from - b.shifted === 1000, b)
  check('31 декабря: останется 27 000, а не 59 000', o.leftProjected === 27000 && !o.complete && o.whole, o.leftProjected)
  check('31 декабря: гонка — весь путь, без прогноза и не закончена', r.fact.length === 31 && r.ahead.length === 0 && !r.complete && r.prev.at(-1) === o.prevSpent, [r.fact.length, r.ahead.length, r.complete])
  check('31 декабря: итоги месяца — завтра', A.selectMonthStory(s, day(2026, 12, 1)) === null)
  at(2027, 1, 1, 9)
  useStore.getState().track('test_tick')
  check('1 января: декабрь закончен', A.selectOverview(useStore.getState()).complete && A.selectMonthStory(useStore.getState(), day(2026, 12, 1)) !== null)
  // Свои даты до сегодня — период тоже ещё идёт, но прожит весь.
  at(2026, 12, 20, 12)
  const range = set(daily('2026-11-01', '2026-12-20', 1000), { mode: 'range', anchor: '2026-12-20', rangeStart: '2026-12-11', rangeEnd: '2026-12-20' })
  const w = A.selectOverview(range)
  check('свои даты до сегодня: против целых десяти дней раньше', w.whole && !w.complete && w.prevSpent === 10000 && w.deltaPct === 0 && A.selectRace(range).ahead.length === 0, [w.prevSpent, w.whole])
  const day1 = A.selectOverview(set(daily('2026-11-01', '2026-12-20', 1000), { mode: 'day', anchor: '2026-12-20' }))
  check('сегодняшний день: идёт, рядом — весь вчерашний', !day1.complete && day1.whole && day1.prevSpent === 1000 && day1.projected === 1000, day1.projected)
}

/* ---------- Неделя начинается по языку ---------- */
{
  at(2026, 12, 10)
  set(daily('2026-12-01', '2026-12-10', (d) => d.getDate() * 100), { mode: 'week', anchor: '2026-12-10' }, { lang: 'ru' })
  const ru = A.selectOverview(useStore.getState()).spent
  T.selectPeriodTransactions(useStore.getState())
  const snap = A.selectDataState(useStore.getState())
  useStore.getState().setLang('en')
  const en = A.selectOverview(useStore.getState()).spent
  check('английский: неделя с воскресенья — сумма сразу другая', ru === 700 + 800 + 900 + 1000 && en === 600 + ru && A.selectDataState(useStore.getState()) !== snap, [ru, en])
  check('английский: и список операций периода — с воскресенья', T.selectPeriodTransactions(useStore.getState()).reduce((a, t) => a + t.amount, 0) === en)
  useStore.getState().setLang('ru')
  check('вернули русский — вернулась и неделя', A.selectOverview(useStore.getState()).spent === ru)
}

/* ========== Селекторы блоков ========== */

const lab = await import('../src/lib/insight-lab.ts')
const sum = (a) => a.reduce((x, y) => x + y, 0)
const grows = (a) => a.every((v, i) => i === 0 || v >= a[i - 1] - 1e-9)

/* ---------- Гонка ---------- */
{
  at(2026, 11, 19, 22)
  const base = [...monthly(2026, 8, 11, 5, 38000, 'home', 'Аренда'), ...daily('2026-08-01', '2026-11-19', (d) => 500 + (d.getDate() % 5) * 250)]
  const s = set(base, undefined, { monthlyBudget: 90000 })
  const r = A.selectRace(s)
  const o = A.selectOverview(s)
  check('гонка: 19 прожитых дней, шкала 30, бюджет', r.fact.length === 19 && r.days === 30 && r.budget === 90000 && r.start === day(2026, 11, 1) && !r.complete, r)
  check('гонка: конец факта — потрачено, конец прогноза — прогноз', r.fact.at(-1) === o.spentToDate && Math.abs(r.ahead.at(-1) - o.projected) < 0.01 && r.ahead.length === 12 && r.ahead[0] === r.fact.at(-1), [r.fact.at(-1), r.ahead])
  check('гонка: веер начинается в факте, прогноз внутри, вниз не идёт', r.low[0] === r.fact.at(-1) && r.high[0] === r.fact.at(-1) && r.ahead.every((v, i) => r.low[i] <= v && v <= r.high[i]) && grows(r.low) && grows(r.high) && r.low.length === r.ahead.length && r.high.length === r.ahead.length, [r.low, r.high])
  const flexAhead = r.ahead.at(-1) - r.fact.at(-1)
  check('гонка: веер разумно узкий — не шире половины оставшегося и не нулевой', r.high.at(-1) - r.ahead.at(-1) <= flexAhead * 0.5 + 0.01 && r.high.at(-1) - r.ahead.at(-1) > flexAhead * 0.02, [r.high.at(-1) - r.ahead.at(-1), flexAhead])
  // Октябрь длиннее ноября: 31-е — в последней точке, итог месяца на месте.
  check('гонка: прошлый месяц — на всю шкалу, с полным итогом и тем же днём', r.prev.length === 30 && r.prev.at(-1) === o.prevSpentFull && r.prev[18] === o.prevSpent && r.prevStart === day(2026, 10, 1), [r.prev.length, r.prev.at(-1), o.prevSpentFull])

  at(2026, 3, 30, 22)
  const feb = A.selectRace(set(daily('2026-01-01', '2026-03-30', 1000)))
  check('гонка: февраль короче марта — держит свой итог до конца шкалы', feb.prev.length === 31 && feb.prev[27] === 28000 && feb.prev[30] === 28000, feb.prev.slice(26))

  at(2026, 11, 19, 22)
  const ahead = A.selectRace(set([...daily('2026-10-01', '2026-11-19', 1000), tx('2026-11-25', 30000, 'home')]))
  check('гонка: записанное наперёд — не в факте, но ниже него веер не опускается', ahead.logged === 30000 && ahead.fact.at(-1) === 19000 && ahead.low.at(-1) >= 49000 && ahead.low[6] >= 49000 && ahead.low[4] < 49000, [ahead.logged, ahead.low])
  check('гонка: ровные траты — веера почти нет', Math.abs(ahead.high.at(-1) - ahead.ahead.at(-1)) < 1, ahead.high.at(-1) - ahead.ahead.at(-1))

  const past = A.selectRace(set(base, month('2026-10-10')))
  check('гонка: прошлый месяц завершён — без прогноза', past.complete && past.fact.length === 31 && past.ahead.length === 0 && past.low.length === 0 && past.logged === 0, past.fact.length)
  check('гонка: день и всё время — нет', A.selectRace(set(base, { mode: 'day', anchor: '2026-11-19' })) === null && A.selectRace(set(base, { mode: 'all', anchor: '2026-11-19' })) === null)
  check('гонка: диапазон длиннее 400 дней — нет, будущий месяц — нет', A.selectRace(set(base, { mode: 'range', anchor: '2026-11-19', rangeStart: '2025-01-01', rangeEnd: '2026-11-19' })) === null && A.selectRace(set(base, month('2026-12-10'))) === null)
  const week = A.selectRace(set(base, { mode: 'week', anchor: '2026-11-19' }, { monthlyBudget: 90000 }))
  check('гонка: неделя — семь дней, бюджет месяца к ней не относится', week.days === 7 && week.fact.length === 4 && week.budget === 0 && week.prev.length === 7, week)
  const year = A.selectRace(set(base, { mode: 'year', anchor: '2026-11-19' }))
  check('гонка: год без полного прошлого — без призрака', year.days === 365 && year.prev === null && year.prevStart === null, [year.days, year.prev])
  check('гонка: октябрь начат 15-го — сравнивать не с чем', A.selectRace(set(daily('2026-10-15', '2026-11-19', 1000))).prev === null)
}

/* ---------- Мост ---------- */
{
  at(2026, 11, 7, 22)
  const s = set([
    ...monthly(2026, 8, 10, 5, 38000, 'home', 'Аренда'),
    ...daily('2026-08-01', '2026-11-07', 1000.1),
    ...daily('2026-10-01', '2026-10-07', 300.33, 'cafe'),
    ...daily('2026-11-01', '2026-11-07', 900.07, 'cafe'),
    tx('2026-10-03', 777.77, 'fun'),
  ])
  const b = A.selectBridge(s)
  check('мост: от «тогда» до «сейчас» сходится до копейки', Math.round((b.from + sum(b.steps.map((x) => x.delta))) * 100) === Math.round(b.to * 100), b)
  const o = A.selectOverview(s)
  check('мост: концы — те же числа, что в обзоре', Math.abs(b.from - o.prevSpent) < 0.01 && Math.abs(b.to - o.spentToDate) < 0.01, [b.from, o.prevSpent, b.to, o.spentToDate])
  const step = (id) => b.steps.find((x) => x.categoryId === id)
  check('мост: аренда ждёт записи — это не экономия', step('home').waiting === true && step('home').delta === -38000 && !step('cafe').waiting, b.steps)
  check('мост: исчезнувшая категория на месте', step('fun').now === 0 && step('fun').was === 777.77, step('fun'))
  check('мост: шаги по убыванию разницы', b.steps.every((x, i) => i === 0 || Math.abs(b.steps[i - 1].delta) >= Math.abs(x.delta)))
  check('мост: аренда вынесена за скобки, а причина разницы — кафе', b.drivers.join() === 'cafe' && JSON.stringify(b.held) === JSON.stringify([{ categoryId: 'home', kind: 'waiting', amount: 38000 }]), [b.drivers, b.held])

  // Аренду записали третьего, а в октябре — пятого: разница из-за календаря.
  at(2026, 11, 3, 22)
  const early = A.selectBridge(set([...monthly(2026, 8, 10, 5, 38000, 'home', 'Аренда'), ...daily('2026-08-01', '2026-11-03', 1000), tx('2026-11-03', 38000, 'home', 'Аренда')]))
  check('мост: платёж прошёл раньше, чем тогда, — помечен', early.steps[0].categoryId === 'home' && early.steps[0].early === true && !early.steps[0].waiting, early.steps)

  check('мост: сдвиг назван числом', early.steps[0].shift === 38000 && early.shifted === 38000 && b.shifted === -38000 && step('cafe').shift === undefined, [early.shifted, b.shifted])

  // В октябре аренду заплатили 28-го, в ноябре — 3-го, как обычно: не рост.
  at(2026, 11, 10, 22)
  const rent = (m, d) => tx(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, 32000, 'home', 'Аренда')
  const food = daily('2026-01-01', '2026-11-10', 1000)
  const usual = Array.from({ length: 9 }, (_, i) => rent(i + 1, 3))
  const moved = set([...food, ...usual, rent(10, 28), rent(11, 3)])
  const late = A.selectBridge(moved)
  check('мост: в октябре 28-го, в ноябре 3-го — платёж раньше, а не рост', late.steps[0].categoryId === 'home' && late.steps[0].early === true && late.shifted === 32000 && late.to - late.from - late.shifted === 0, late)
  check('аренда со сдвигом — всё ещё регулярная: не покупка, следующая 3 декабря', A.selectPurchases(moved).every((q) => q.tx.categoryId === 'food') && T.selectRecurring(moved)[0]?.nextDay === day(2026, 12, 3), T.selectRecurring(moved))
  // Второй месяц учёта: история аренду ещё не узнала, но сумма та же и крупная.
  const young = A.selectBridge(set([...daily('2026-10-01', '2026-11-10', 1000), rent(10, 28), rent(11, 3)]))
  check('мост: раньше срока — тоже в held', JSON.stringify(late.held) === JSON.stringify([{ categoryId: 'home', kind: 'early', amount: 32000 }]) && late.drivers.length === 0, late.held)
  check('мост: и на втором месяце учёта — раньше, а не рост', young.steps[0].early === true && young.shifted === 32000, young)
  // Обратный сдвиг: в октябре 3-го, а в ноябре ещё не записана.
  const later = A.selectBridge(set([...food, ...usual, rent(10, 3)]))
  check('мост: в октябре 3-го, сейчас не записана — ждём, а не экономия', later.steps[0].waiting === true && later.shifted === -32000, later)
  // Аренда выросла и сдвинулась: сдвиг — платёж целиком, а не «рост в два раза».
  const dearer = A.selectBridge(set([...food, ...usual, rent(10, 28), { ...rent(11, 3), amount: 34000 }]))
  check('мост: подорожала и сдвинулась — тоже раньше', dearer.steps[0].early === true, dearer.steps[0])
  const sofa = A.selectBridge(set([...food, ...usual, rent(10, 28), { ...rent(11, 3), amount: 34000, note: 'Диван' }]))
  check('мост: диван по цене аренды — не аренда', !sofa.steps[0].early, sofa.steps[0])
  // Аренду ждём, а в «Жильё» купили диван за 45 000: категория выросла, и шаг не «ждём»,
  // но аренда всё равно вынесена — экрану есть из чего это сказать.
  const both = A.selectBridge(set([...food, ...usual, rent(10, 3), tx('2026-11-07', 45000, 'home', 'Диван')]))
  const homeStep = both.steps.find((x) => x.categoryId === 'home')
  check('мост: аренда ждёт, но куплен диван — held есть, причина — «Жильё» на 45 000', !homeStep.waiting && homeStep.delta === 13000 && homeStep.shift === -32000 && both.held[0]?.kind === 'waiting' && both.held[0].amount === 32000 && both.drivers.join() === 'home' && both.to - both.from - both.shifted === 45000, both)
  // Диван почти по цене аренды её не закрывает.
  const priced = set([...food, ...usual, rent(10, 3), tx('2026-11-07', 34500, 'home', 'Диван')], undefined, { monthlyBudget: 90000 })
  check('диван 34 500 — не новая цена аренды: она ждёт', T.selectRecurring(priced)[0].amount === 32000 && T.selectRecurring(priced)[0].due && T.selectFixedMonth(priced).pending === 32000 && A.selectBridge(priced).held[0]?.kind === 'waiting' && A.selectPurchases(priced).some((q) => q.tx.note === 'Диван'), [T.selectRecurring(priced), A.selectBridge(priced).held])
  // Две подписки рядом: музыка пятого и тогда, и сейчас, кино — двадцатого.
  const subs = (m, d, v, n) => tx(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, v, 'phone', n)
  const pair = A.selectBridge(set([...food, ...[8, 9, 10, 11].map((m) => subs(m, 5, 349, 'Музыка')), ...[8, 9, 10].map((m) => subs(m, 20, 399, 'Кино'))]))
  check('мост: кино 20-го не объявляет музыку «раньше срока»', pair.held.length === 0 && pair.shifted === undefined, pair)
  // Интернет оплачен в обоих месяцах, музыку ждём 17-го — и тогда к этому дню её не было.
  const bills = A.selectBridge(set([...food, ...[8, 9, 10, 11].map((m) => subs(m, 3, 650, 'Интернет')), ...[8, 9, 10].map((m) => subs(m, 17, 399, 'Музыка'))]))
  check('мост: ждущая музыка не вычитается из оплаченного интернета', bills.held.length === 0 && bills.shifted === undefined && bills.steps.every((x) => x.shift === undefined), bills)

  // «Новое» — то, чего не было никогда, а не только к этому дню.
  const fresh = A.selectBridge(set([...food, tx('2026-10-20', 6100, 'clothes', 'Плащ'), tx('2026-11-08', 5000, 'clothes', 'Свитер'), tx('2026-11-08', 900, 'health'), tx('2026-03-08', 700, 'gift'), tx('2026-11-08', 800, 'gift')])).steps
  const isFresh = (id) => fresh.find((x) => x.categoryId === id).fresh
  check('мост: новое — здоровье; одежда была 20 октября, подарки — в марте', isFresh('health') === true && isFresh('clothes') === undefined && isFresh('gift') === undefined && isFresh('food') === undefined, fresh)
  // А кофе по 300 до и после — не платежи: рост остаётся ростом.
  const cups = A.selectBridge(set([...food, ...daily('2026-10-15', '2026-10-31', 300, 'cafe'), ...daily('2026-11-01', '2026-11-10', 300, 'cafe')]))
  check('мост: кофе той же цены — рост, а не сдвиг', !cups.steps[0].early && cups.shifted === undefined && cups.steps[0].categoryId === 'cafe', cups)

  at(2026, 11, 30, 22)
  const spread = ['food', 'cafe', 'fun', 'transport', 'health']
  const even = A.selectBridge(set(spread.flatMap((c) => [...daily('2026-10-01', '2026-10-31', 100, c), ...daily('2026-11-01', '2026-11-30', 150, c)])))
  check('мост: понемногу везде — причины нет', even.drivers.length === 0, even)
  const two = A.selectBridge(set([...daily('2026-10-01', '2026-11-30', 500), tx('2026-10-10', 1000, 'fun'), tx('2026-11-10', 21000, 'fun'), tx('2026-10-11', 1000, 'gift'), tx('2026-11-11', 19000, 'gift'), tx('2026-11-12', 4000, 'health')]))
  check('мост: двое объясняют разницу — двое и названы', two.drivers.join() === 'fun,gift', two.drivers)
  const same = A.selectBridge(set([...daily('2026-10-01', '2026-10-30', 500), ...daily('2026-11-01', '2026-11-30', 500)]))
  const almost = A.selectBridge(set([...daily('2026-10-01', '2026-10-31', 1000), ...daily('2026-11-01', '2026-11-30', 1020)]))
  check('мост: почти столько же — причины нет', lab.same(almost.to, almost.from) && almost.drivers.length === 0, almost)
  check('почти столько же: 2 % от большей, ноль — только с нулём', lab.SAME === 0.02 && lab.same(1000, 981) && lab.same(981, 1000) && !lab.same(1000, 979) && lab.same(0, 0) && !lab.same(1, 0) && !lab.same(0, 500), lab.SAME)
  check('мост: разницы нет — причины нет', same.from === same.to && same.drivers.length === 0, same)
  check('мост: неполный прошлый месяц, всё время — нет', A.selectBridge(set(daily('2026-10-15', '2026-11-30', 500))) === null && A.selectBridge(set(daily('2026-10-01', '2026-11-30', 500), { mode: 'all', anchor: '2026-11-30' })) === null)
}

/* ---------- Заметки и привычки ---------- */
{
  const k = (v) => lab.noteKey(v).key
  check('заметка: регистр, теги, числа и знаки не мешают', new Set(['Кофе', 'кофе', ' Кофе! ', 'кофе 300', 'Кофе #работа', 'Кофе 2шт', 'кофе, 0,3л', 'КОФЕ 250₽']).size === 8 && ['Кофе', 'кофе', ' Кофе! ', 'кофе 300', 'Кофе #работа', 'Кофе 2шт', 'кофе, 0,3л', 'КОФЕ 250₽'].every((v) => k(v) === 'кофе'), ['Кофе', ' Кофе! ', 'кофе, 0,3л', 'КОФЕ 250₽'].map(k))
  check('заметка: цифры в названии остаются', k('7-Eleven') === '7-eleven' && k('1С') === '1с' && k('5ка') === '5ка' && k('Б52') === 'б52', ['7-Eleven', '1С', '5ка', 'Б52'].map(k))
  check('заметка: ё = е, слова не склеиваем', k('Ёлка') === 'елка' && k('Метро С&С') !== k('Метро'), [k('Ёлка'), k('Метро С&С')])
  check('заметка: из одних чисел, эмодзи и тегов — пусто', ['300', '#еда', '🍕', '', '  ', '2 шт 300 р'].every((v) => k(v) === ''), ['300', '#еда', '🍕', '2 шт 300 р'].map(k))
  check('заметка: пишем, как человек', lab.noteKey('кофе с собой').title === 'Кофе с собой' && lab.noteKey('iCloud').title === 'iCloud', [lab.noteKey('кофе с собой').title, lab.noteKey('iCloud').title])

  const p = (list) => list.map((t) => ({ tx: t, day: +new Date(new Date(t.date).setHours(0, 0, 0, 0)) }))
  const coffee = ['2026-11-01', '2026-11-03', '2026-11-05', '2026-11-05', '2026-11-08'].map((d, i) => tx(d, 200 + i, 'cafe', i % 2 ? 'кофе' : 'Кофе'))
  const [h] = lab.findHabits(p(coffee))
  check('привычка: пять раз в четырёх днях, самое частое написание', h && h.count === 5 && h.days === 4 && h.total === 1010 && h.title === 'Кофе' && h.categoryId === 'cafe', h)
  check('привычка: четыре строки одного чека — не привычка', lab.findHabits(p(Array.from({ length: 5 }, () => tx('2026-11-05', 200, 'food', 'Молоко')))).length === 0)
  check('привычка: подписана одна трата из пяти — молчим', lab.findHabits(p([...coffee, ...daily('2026-10-01', '2026-10-20', 100)])).length === 0)
  check('привычка: меньше 2 % трат — молчим', lab.findHabits(p([...coffee, ...Array.from({ length: 4 }, (_, i) => tx(`2026-11-0${i + 1}`, 30000, 'fun', 'Билеты ' + 'абвг'[i]))])).length === 0)
}

/* ---------- Находки ---------- */
{
  at(2026, 11, 26, 22)
  const base = [
    ...monthly(2026, 8, 11, 5, 38000, 'home', 'Аренда'),
    ...monthly(2026, 8, 11, 12, 650, 'phone', 'Связь'),
    ...daily('2026-08-01', '2026-10-31', 700, 'food', 'Продукты'),
    ...daily('2026-11-01', '2026-11-26', 720, 'food', 'Продукты'),
    ...daily('2026-10-01', '2026-10-31', (d) => (d.getDate() % 4 ? 0 : 300), 'cafe', 'Кофе'),
    ...daily('2026-11-01', '2026-11-26', (d) => (d.getDate() % 2 ? 0 : 400), 'cafe', 'Кофе'),
  ]
  const find = (list, kind) => list.find((f) => f.kind === kind)
  // Главная причина — подарки: про них герой уже сказал.
  const s = set([...base, tx('2026-11-14', 18000, 'gift', 'Подарок маме'), tx('2026-10-14', 500, 'gift', 'Открытка')])
  const f = A.selectFinds(s)
  const cats = f.map((x) => x.categoryId ?? x.habit?.categoryId ?? x.tx?.categoryId).filter(Boolean)
  check('находки: не больше восьми, категория — один раз', f.length > 2 && f.length <= 8 && new Set(cats).size === cats.length, f.map((x) => x.kind))
  check('находки: причину из вывода героя не повторяют', A.selectBridge(s).drivers[0] === 'gift' && !cats.includes('gift'), cats)
  check('находки: привычка «Кофе» или «Кафе чаще» — одна карточка про кафе', cats.filter((c) => c === 'cafe').length === 1, f)
  const fixed = find(f, 'fixed_day')
  check('находки: день стоит 38 650 × 12 / 365 ещё до покупок', fixed && fixed.perMonth === 38650 && Math.abs(fixed.perDay - (38650 * 12) / 365) < 0.01, fixed)
  check('находки: одинаковые виды не стоят рядом', f.every((x, i) => i === 0 || x.kind !== f[i - 1].kind || f.slice(i).every((y) => y.kind === x.kind)), f.map((x) => x.kind))
  check('находки: бюджетных советов нет', A.selectFinds(set(base, undefined, { monthlyBudget: 30000 })).every((x) => !['budget', 'pace', 'overspend'].includes(x.kind)))

  // «Чаще» раскладывается ровно: 6 раз по 300 → 13 раз по 400.
  const often = find(A.selectFinds(set([...base.map((t) => (t.categoryId === 'cafe' ? { ...t, note: '' } : t)), ...daily('2026-11-01', '2026-11-26', 300, 'gift')])), 'often')
  check('находки: кафе чаще и дороже, части складываются в разницу', often && often.categoryId === 'cafe' && often.count.join() === '6,13' && often.check.join() === '300,400' && often.byCount === 2100 && often.byPrice === 1300, often)

  // Половина гибких трат — за три дня из двадцати шести.
  const half = find(A.selectFinds(set([...daily('2026-11-01', '2026-11-26', 400), tx('2026-11-07', 4000, 'fun'), tx('2026-11-14', 4000, 'clothes'), tx('2026-11-21', 4000, 'health')])), 'half')
  check('находки: половина трат — за три дня', half && half.days === 3 && half.of === 26 && half.keys.join() === [day(2026, 11, 7), day(2026, 11, 14), day(2026, 11, 21)].join(), half)
  const wide = [...daily('2026-09-01', '2026-11-26', 400), ...[5, 12, 19, 26].flatMap((d) => [9, 10, 11].map((m) => tx(`2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, 6000, 'fun')))]
  const span = (from) => A.selectFinds(set(wide, { mode: 'range', anchor: '2026-11-26', rangeStart: from, rangeEnd: '2026-11-26' }))
  check('находки: «половина» — у периода до 62 дней, дальше её место занимает другая', !!find(span('2026-09-26'), 'half') && !find(span('2026-09-25'), 'half'), [span('2026-09-26').map((x) => x.kind), span('2026-09-25').map((x) => x.kind)])
  check('находки: ровные траты — «половины» нет', !find(A.selectFinds(set(daily('2026-11-01', '2026-11-26', 400))), 'half'))

  // Привычка с именем категории — это сама категория, а не находка.
  const gifts = A.selectFinds(set([...daily('2026-10-01', '2026-11-26', 700, 'food', 'Рынок'), ...daily('2026-10-01', '2026-10-05', 1500, 'gift', 'Подарки'), ...daily('2026-11-01', '2026-11-05', 1500, 'gift', 'Подарки')]))
  check('находки: «Рынок» — привычка, а «Подарки» в «Подарках» — нет', gifts.some((x) => x.habit?.title === 'Рынок') && !gifts.some((x) => x.habit?.categoryId === 'gift'), gifts)
  const taxi = A.selectFinds(set([...daily('2026-10-01', '2026-11-26', 700, 'food', 'Рынок'), ...daily('2026-11-01', '2026-11-08', 900, 'transport', 'Такси')]))
  check('находки: такси и есть названная причина — второй раз не говорим', A.selectBridge(useStore.getState()).drivers[0] === 'transport' && !taxi.some((x) => x.habit?.categoryId === 'transport'), taxi)
  const quiet = [...daily('2026-10-01', '2026-11-20', 700)]
  check('находки: пять дней без трат — в идущем месяце да, в октябре такого не говорим', find(A.selectFinds(set(quiet)), 'no_spend')?.days === 5 && !find(A.selectFinds(set(quiet.filter((t) => new Date(t.date).getMonth() !== 9 || new Date(t.date).getDate() < 26), month('2026-10-05'))), 'no_spend'), find(A.selectFinds(set(quiet)), 'no_spend'))

  // Аренда ждёт записи — похвалы нет и здесь.
  at(2026, 11, 7, 22)
  const wait = A.selectFinds(set([...monthly(2026, 8, 10, 5, 38000, 'home', 'Аренда'), ...daily('2026-08-01', '2026-11-07', 1000)]))
  check('находки: незаписанная аренда — не «дешевле обычного»', !find(wait, 'drop'), wait)
  // Первые дни месяца: «на кафе не ушло ничего» — ещё не экономия.
  const calm = [...daily('2026-08-01', '2026-10-31', 700), ...daily('2026-08-01', '2026-10-31', 400, 'cafe')]
  for (const [d, seen] of [[1, false], [7, false], [8, true]]) {
    at(2026, 11, d, 22)
    // Подарок — главная причина разницы, чтобы кафе не ушло в вывод героя.
    const f = find(A.selectFinds(set([...calm, ...daily('2026-11-01', `2026-11-0${d}`, 700), tx('2026-11-01', 20000, 'gift')])), 'drop')
    check(`находки: ${d} ноября «дешевле обычного» ${seen ? 'уже можно' : 'рано'}`, seen ? f?.categoryId === 'cafe' : !f, f)
  }
  at(2026, 11, 7, 22)
  // Прошлый месяц: «сколько стоит день» — про сегодняшние обязательства.
  check('находки: в прошлом месяце цены дня нет', !find(A.selectFinds(set(base, month('2026-10-05'))), 'fixed_day'))
}

/* ---------- Покупки ---------- */
{
  at(2026, 11, 19)
  const s = set([tx('2026-11-10 18:00', 300, 'cafe'), ...monthly(2026, 8, 11, 5, 38000, 'home'), tx('2026-11-10 09:00', 100, 'transport'), tx('2026-11-02', 50.5, 'food'), income('2026-11-03', 1000), tx('2026-11-04', 777, 'other', '', { adjust: true }), tx('2026-10-30', 5, 'food')])
  eq('покупки: по дате и времени, без аренды, доходов и корректировок', A.selectPurchases(s).map((p) => p.tx.amount), [50.5, 100, 300])
  check('покупки: день — местная полночь, цвет — категории', A.selectPurchases(s)[0].day === day(2026, 11, 2) && A.selectPurchases(s)[0].color === '#E97373', A.selectPurchases(s)[0])
}

/* ---------- Карта года ---------- */
{
  at(2026, 11, 19)
  const s = set([...daily('2026-03-10', '2026-11-19', (d) => (d.getDate() === 20 ? 0 : 100 + d.getDate())), ...monthly(2026, 4, 11, 5, 38000, 'home')])
  const y = A.selectYearMap(s, 2026)
  check('год: 12 месяцев, числа — индексом', y.days.length === 12 && y.days.every((m) => m.length === 32) && y.days[2][10] === 110, y.days[2])
  check('год: до учёта, в будущем и 30 февраля — null, день без трат — 0', y.days[2][9] === null && y.days[10][20] === null && y.days[11][1] === null && y.days[1][30] === null && y.days[3][31] === null && y.days[4][20] === 0, [y.days[2][9], y.days[10][20], y.days[4][20]])
  check('год: аренда карту не красит', y.days[3][5] === 105, y.days[3][5])
  check('год: ступени растут, верхняя — максимум', grows(y.steps) && y.steps[3] === 131 && y.steps[0] > 0, y.steps)
  check('год: пустой год — нули и ничего не падает', A.selectYearMap(s, 2020).days.flat().every((v) => v === null) && A.selectYearMap(s, 2020).steps.join() === '0,0,0,0')
  eq('год: мало дней — ступени от максимума', lab.heatSteps([0, 400, 100]), [100, 200, 300, 400])
}

/* ---------- Месяцы, «а если», остаток ---------- */
{
  at(2026, 11, 19)
  const pay = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => income(`2026-${String(from + i).padStart(2, '0')}-01`, 100000))
  const list = [...pay(8, 11), ...monthly(2026, 7, 11, 5, 38000, 'home'), ...daily('2026-07-15', '2026-11-19', 1000), ...daily('2026-07-15', '2026-11-19', (d) => (d.getMonth() === 8 ? 0 : 200), 'cafe')].filter((t) => +new Date(t.date) >= day(2026, 7, 15))
  const s = set(list)
  const m = A.selectMonths(s, 12)
  eq('месяцы: пустое начало отрезано, старые первыми', m.map((x) => new Date(x.start).getMonth() + 1), [7, 8, 9, 10, 11])
  check('месяцы: июль неполный, ноябрь идёт', m[0].partial && !m[1].partial && m[4].current && !m[3].current, m)
  check('месяцы: суммы', m[1].income === 100000 && m[1].expense === 38000 + 31000 + 6200, m[1])
  const logged = A.selectMonths(set([...list, tx('2026-11-25', 7000, 'fun')]), 12)
  check('месяцы: записанное наперёд — в сумме и отдельно', logged[4].logged === 7000 && logged[4].expense === m[4].expense + 7000 && !('logged' in m[4]) && !('logged' in logged[3]), logged[4])
  set(list)
  check('месяцы: просили три — три последних', A.selectMonths(s, 3).length === 3 && A.selectMonths(s, 3)[2].current)
  const cut = A.selectCutBases(s)
  // Полные: август, сентябрь (кафе 0), октябрь. Медиана кафе — 6 200, еды — 31 000.
  eq('а если: обычный месяц — медиана полных, без аренды', cut.map((c) => [c.categoryId, c.typical]), [['food', 31000], ['cafe', 6200]])
  check('а если: имя, цвет и значок категории', cut[0].name === 'Еда' && cut[0].color === '#E97373' && cut[0].icon === 'food', cut[0])
  // Остаток: август 24 800, сентябрь 32 000, октябрь 24 800.
  check('остаётся в месяц: медиана полных месяцев', A.selectSavingPace(s) === 24800, A.selectSavingPace(s))
  check('один полный месяц — ни «а если», ни остатка', A.selectCutBases(set(daily('2026-10-01', '2026-11-19', 500))).length === 0 && A.selectSavingPace(useStore.getState()) === null)
  check('доходы не записаны — остаток не посчитать', A.selectSavingPace(set(daily('2026-07-01', '2026-11-19', 500))) === null)
}

/* ---------- Итоги месяца ---------- */
{
  at(2026, 11, 3)
  const list = [
    income('2026-10-01', 100000),
    ...monthly(2026, 7, 10, 5, 38000, 'home', 'Аренда'),
    ...daily('2026-07-01', '2026-11-03', (d) => (d.getDate() % 7 === 0 ? 0 : 900), 'food', 'Продукты'),
    ...daily('2026-10-01', '2026-10-31', (d) => (d.getDate() % 7 === 0 || d.getDate() % 3 ? 0 : 350), 'cafe', 'Кофе'),
    tx('2026-10-17', 12000, 'clothes', 'Куртка'),
  ]
  const s = set(list, { mode: 'week', anchor: '2026-11-03' }, { monthlyBudget: 90000, budgetMeta: { from: '2026-10-05' } })
  const f = A.selectMonthStory(s, day(2026, 10, 1))
  const of = (k) => f.find((x) => x.kind === k)
  const spent = 38000 + 27 * 900 + 9 * 350 + 12000
  eq('итоги: экраны по порядку', f.map((x) => x.kind), ['total', 'change', 'top', 'biggest', 'habit', 'free', 'left', 'budget'])
  check('итоги: всего', of('total').spent === spent && of('total').days === 31 && of('total').count === 1 + 27 + 9 + 1, of('total'))
  check('итоги: покупок столько же, сколько в «Покупках», остальное — платежи', of('total').bills === 1 && of('total').count - of('total').bills === A.selectPurchases(set(list, { mode: 'month', anchor: '2026-10-15' })).length, of('total'))
  check('итоги: разница с сентябрём и её причина — куртка', of('change').prevStart === day(2026, 9, 1) && of('change').driver.categoryId === 'clothes' && Math.abs(of('change').prev + of('change').diff - spent) < 0.01, of('change'))
  check('итоги: крупная покупка — куртка, а не аренда; самый дорогой день — её', of('biggest').tx.note === 'Куртка' && of('biggest').peakDay === day(2026, 10, 17) && of('biggest').peakAmount === 12900, of('biggest'))
  check('итоги: дни без трат и остаток', of('free').days === 4 && of('free').of === 31 && of('left').left === 100000 - spent, [of('free'), of('left')])
  check('итоги: бюджет стоял с 5-го — есть, с 20-го — нет', of('budget').budget === 90000 && !A.selectMonthStory(set(list, undefined, { monthlyBudget: 90000, budgetMeta: { from: '2026-10-20' } }), day(2026, 10, 1)).some((x) => x.kind === 'budget'))
  check('итоги: идущий месяц, пустой и начатый под конец — нет', A.selectMonthStory(s, day(2026, 11, 1)) === null && A.selectMonthStory(s, day(2026, 5, 1)) === null && A.selectMonthStory(set(daily('2026-10-25', '2026-11-03', 500)), day(2026, 10, 1)) === null)
  const first = A.selectMonthStory(set(daily('2026-10-12', '2026-11-03', 500)), day(2026, 10, 1))
  check('итоги: первый неполный месяц — без сравнения и с днями учёта', first[0].days === 20 && !first.some((x) => x.kind === 'change' || x.kind === 'free'), first)
}

/* ---------- Снимок для блоков: период, бюджет и новый день ---------- */
{
  at(2026, 11, 19)
  set(daily('2026-09-01', '2026-11-19', 1000))
  const a = A.selectDataState(useStore.getState())
  useStore.getState().track('test_tick')
  check('снимок: посторонний set() его не меняет', A.selectDataState(useStore.getState()) === a)
  const race = A.selectRace(a)
  check('повторный вызов — тот же объект', A.selectRace(useStore.getState()) === race && A.selectFinds(useStore.getState()) === A.selectFinds(a))
  useStore.setState({ period: month('2026-10-10') })
  check('сменили месяц: гонка от снимка — уже про октябрь', A.selectRace(A.selectDataState(useStore.getState())).start === day(2026, 10, 1))
  useStore.setState({ period: month('2026-11-10') })
  at(2026, 11, 20, 1)
  useStore.getState().track('test_tick')
  check('после полуночи: гонка на день длиннее', A.selectRace(A.selectDataState(useStore.getState())).fact.length === 20)
  check('после полуночи: и карта года', A.selectYearMap(useStore.getState(), 2026).days[10][20] === 0)
}

/* ---------- Новичок, демо, разные валюты: ничего не падает ---------- */
{
  at(2026, 11, 19)
  const modes = [month('2026-11-19'), month('2026-10-19'), { mode: 'day', anchor: '2026-11-19' }, { mode: 'week', anchor: '2026-11-19' }, { mode: 'year', anchor: '2026-11-19' }, { mode: 'all', anchor: '2026-11-19' }, { mode: 'range', anchor: '2026-11-19', rangeStart: '2026-11-19', rangeEnd: '2026-11-19' }, { mode: 'range', anchor: '2026-11-19', rangeStart: '2026-10-05', rangeEnd: '2026-11-15' }]
  const all = (s) => [A.selectRace(s), A.selectBridge(s), A.selectFinds(s), A.selectPurchases(s), A.selectYearMap(s, 2026), A.selectMonths(s, 12), A.selectCutBases(s), A.selectSavingPace(s), A.selectMonthStory(s, day(2026, 10, 1))]
  const finite = (v) => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true)
  const few = [tx('2026-11-19', 350, 'cafe', 'Кофе'), tx('2026-11-18', 1200, 'food'), tx('2026-11-18', 90, 'transport', 'Метро'), income('2026-11-17', 50000), tx('2026-11-17', 0.99, 'other'), tx('2026-11-16', 4_500_000, 'home', 'Квартира')]
  let bad = ''
  for (let n = 0; n <= few.length; n++) for (const p of modes) {
    try {
      if (!finite(all(set(few.slice(0, n), p)))) bad ||= `NaN: ${n} записей, ${p.mode}`
    } catch (e) {
      bad ||= `${n} записей, ${p.mode}: ${e.message}`
    }
  }
  check('0–6 записей во всех режимах: считается, без NaN', !bad, bad)
  check('одна запись: находок нет, гонка есть, моста нет', A.selectFinds(set(few.slice(0, 1))).length === 0 && A.selectRace(useStore.getState()).fact.at(-1) === 350 && A.selectBridge(useStore.getState()) === null, A.selectFinds(useStore.getState()))
  const mixed = set([...daily('2026-10-01', '2026-11-19', 100), ...daily('2026-10-01', '2026-11-19', 7).map((t) => ({ ...t, currency: 'EUR' }))], undefined, { account: 'EUR' })
  check('счёт в евро: всё только в евро', A.selectRace(mixed).fact.at(-1) === 133 && A.selectBridge(mixed).to === 133 && A.selectMonths(mixed, 2)[1].expense === 133 && A.selectYearMap(mixed, 2026).days[10][3] === 7)
}

/* ---------- Свойства на случайных данных ---------- */
{
  let seed = 5
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const cats = ['food', 'cafe', 'transport', 'fun', 'clothes', 'health', 'home', 'phone']
  const words = ['Кофе', 'кофе', 'Обед', 'Такси', '', '', 'Продукты 500', 'Кино', '#дом', 'Ёлка']
  const fails = new Map()
  const must = (name, ok, detail) => { if (!ok && !fails.has(name)) fails.set(name, detail) }
  let rounds = 0
  for (let k = 0; k < 40; k++) {
    at(2026, 1 + Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24))
    const from = new Date(2025, Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28))
    const list = []
    for (const d = new Date(from); +d <= NOW + 5 * 864e5; d.setDate(d.getDate() + 1)) {
      if (d.getDate() === 5) list.push(tx(iso(d), d.getMonth() < 5 ? 30000 : 32000, 'home', 'Аренда'))
      if (d.getDate() === 1) list.push(income(iso(d), 90000.55))
      for (let i = Math.floor(rnd() * 4); i > 0; i--) list.push(tx(`${iso(d)} ${8 + Math.floor(rnd() * 14)}:00`, Math.round(rnd() ** 3 * 500000) / 100 + 0.01, cats[Math.floor(rnd() * cats.length)], words[Math.floor(rnd() * words.length)]))
    }
    const now = iso(new Date())
    for (const p of [month(now), month(iso(new Date(NOW - 40 * 864e5))), { mode: 'week', anchor: now }, { mode: 'year', anchor: now }, { mode: 'day', anchor: now }, { mode: 'range', anchor: now, rangeStart: iso(new Date(NOW - 20 * 864e5)), rangeEnd: now }]) {
      rounds++
      const s = set(list, p, { monthlyBudget: 60000 })
      const o = A.selectOverview(s)
      const r = A.selectRace(s)
      const where = { now, p, from: iso(from) }
      if (r) {
        must('гонка: факт сходится с обзором', Math.abs(r.fact.at(-1) - o.spentToDate) < 0.02 && r.fact.length === o.daysPassed && grows(r.fact), where)
        must('гонка: прошлый период сходится с обзором', !r.prev || (Math.abs(r.prev.at(-1) - o.prevSpentFull) < 0.02 && r.prev.length === r.days && (o.complete || Math.abs(r.prev[o.daysPassed - 1] - o.prevSpent) < 0.02)), where)
        if (r.ahead.length) must('гонка: прогноз и веер', r.ahead.length === r.days - r.fact.length + 1 && grows(r.ahead) && grows(r.low) && grows(r.high) && r.ahead.every((v, i) => r.low[i] <= v + 1e-6 && v <= r.high[i] + 1e-6) && Math.abs(r.ahead.at(-1) - o.projected) < 0.02 && r.low.at(-1) >= o.spent - 0.02, { ...where, low: r.low.at(-1), spent: o.spent })
      }
      const b = A.selectBridge(s)
      if (b) {
        must('мост: сходится до копейки', Math.round((b.from + sum(b.steps.map((x) => x.delta))) * 100) === Math.round(b.to * 100) && Math.abs(b.from - o.prevSpent) < 0.02 && Math.abs(b.to - (o.complete ? o.spent : o.spentToDate)) < 0.02, where)
        const diff = b.to - b.from - (b.shifted ?? 0)
        const named = b.steps.filter((x) => b.drivers.includes(x.categoryId)).map((x) => x.delta - (x.shift ?? 0))
        must('мост: причины — того же знака и объясняют 60 %', b.drivers.length <= 2 && named.every((v) => v * diff > 0) && (!named.length || sum(named) / diff >= 0.6 - 1e-9), { ...where, b })
        const out = sum(b.held.map((h) => (h.kind === 'early' ? h.amount : -h.amount)))
        must('мост: вынесенное складывается в сдвиг', Math.abs(out - (b.shifted ?? 0)) < 0.01 && Math.abs(sum(b.steps.map((x) => x.shift ?? 0)) - (b.shifted ?? 0)) < 0.01 && b.held.every((h) => h.amount > 0), { ...where, b })
      }
      const f = A.selectFinds(s)
      const seen = f.map((x) => x.categoryId ?? x.habit?.categoryId ?? x.tx?.categoryId).filter(Boolean)
      must('находки: до восьми, категория один раз, привычек не больше двух', f.length <= 8 && new Set(seen).size === seen.length && f.filter((x) => x.kind === 'habit').length <= 2, { ...where, f })
      const half = f.find((x) => x.kind === 'half')
      if (half) must('находки: дни половины дают половину', sum(half.keys.map((d) => sum(A.selectPurchases(s).filter((q) => q.day === d).map((q) => q.tx.amount)))) >= sum(A.selectPurchases(s).filter((q) => q.day <= NOW).map((q) => q.tx.amount)) / 2 - 0.01, where)
      // Платёж узнаётся с третьего раза по одной цене — дальше и по соседней.
      const rent = list.filter((t) => t.note === 'Аренда')
      const known = [30000, 32000].some((v) => rent.filter((t) => t.amount === v).length >= 3)
      must('покупки: без аренды по любой цене', !known || !A.selectPurchases(s).some((q) => q.tx.note === 'Аренда'), where)
    }
    const s = useStore.getState()
    const y = A.selectYearMap(s, 2026)
    const months = A.selectMonths(s, 24)
    must('год: карта меньше месяцев ровно на аренду', months.filter((m) => !m.current && new Date(m.start).getFullYear() === 2026).every((m) => { const map = sum(y.days[new Date(m.start).getMonth()].filter((v) => v !== null)); return map <= m.expense + 0.02 }), {})
  }
  for (const [name, d] of fails) check(name, false, d)
  check(`свойства держатся на ${rounds} случайных срезах`, fails.size === 0)
}

console.log(`test-lab: ${passed} проверок${failed ? `, упало ${failed}` : ''} — гонка, мост, находки, привычки, карта года, месяцы, «а если», итоги, прежние ошибки`)
if (failed) process.exit(1)
