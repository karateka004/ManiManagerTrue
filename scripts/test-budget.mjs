/**
 * Бюджет месяца в сторе: «Можно в день» и «сегодня» (selectDailyAllowance) —
 * то же число показывают Главная и Планирование.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-budget.mjs`
 */
process.env.TZ = 'Europe/Moscow'

// Часы — 21 декабря 2026, полдень: расчёт берёт «сейчас» сам (dayjs()).
let NOW = new Date(2026, 11, 21, 12, 0, 0).getTime()
const RealDate = Date
class FixedDate extends RealDate {
  constructor(...a) {
    if (a.length === 0) super(NOW)
    else super(...a)
  }
  static now() {
    return NOW
  }
}
globalThis.Date = FixedDate

// Стор пишет в localStorage и слушает окно — хватает заглушек.
const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.document = { documentElement: { classList: { add() {}, remove() {}, toggle() {} }, style: {} }, addEventListener() {}, visibilityState: 'visible' }
globalThis.requestIdleCallback = (f) => setTimeout(f, 0)

// Пакеты без расширения в пути (`dayjs/locale/ru`) Vite берёт как есть, а Node
// требует «.js» — достраиваем только для этого теста (стор тянет форматирование дат).
const { registerHooks } = await import('node:module')
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (err) {
      if (/^dayjs\/(locale|plugin)\/[\w-]+$/.test(spec)) return next(spec + '.js', ctx)
      throw err
    }
  },
})

const { useStore, selectDailyAllowance, selectTypicalMonthSpend, selectFixedMonth, effectiveBudget } = await import('../src/store/transactions.ts')
const { selectBudgetLastMonth } = await import('../src/store/analytics.ts')

let n = 0
let failed = 0
function check(name, cond, extra) {
  n++
  if (!cond) {
    failed++
    console.error('FAIL', name, extra === undefined ? '' : JSON.stringify(extra))
  }
}
const near = (a, b) => Math.abs(a - b) < 0.01

const at = (day, h = 12) => new Date(2026, 11, day, h).toISOString()
const spend = (id, day, amount, extra = {}) => ({ id, type: 'expense', amount, categoryId: 'food', date: at(day), currency: 'RUB', ...extra })
function allowance(transactions, budget = 62000) {
  useStore.setState({ transactions, currency: 'RUB', account: null, monthlyBudget: budget, demoMode: false })
  return selectDailyAllowance(useStore.getState())
}

// По 1 000 в каждый день с 1-го по 21-е — 21 000; бюджет 62 000; осталось 11 дней (с сегодняшним).
const daily = Array.from({ length: 21 }, (_, i) => spend('d' + i, i + 1, 1000))
{
  const a = allowance(daily)
  check('без записей наперёд: в день — (62 000 − 21 000 + 1 000) / 11', near(a.perDay, 42000 / 11), a)
  check('сегодня потрачено 1 000', a.spentToday === 1000, a)
  check('остаток месяца 41 000', a.monthLeft === 41000, a)
}
{
  // Аренда 30 000 записана наперёд на 25-е — трата месяца, а не сегодняшняя.
  const a = allowance([...daily, spend('rent', 25, 30000)])
  check('запись наперёд: сегодня — только сегодняшнее', a.spentToday === 1000, a)
  check('запись наперёд вычитается из «в день»: (62 000 − 51 000 + 1 000) / 11', near(a.perDay, 12000 / 11), a)
  check('«сегодня» не уходит в минус из-за записи наперёд', a.leftToday > 0, a)
}
{
  // Запись на следующий месяц в этот бюджет не входит вовсе.
  const a = allowance([...daily, spend('jan', 21, 0), { ...spend('next', 1, 50000), date: new Date(2027, 0, 3, 12).toISOString() }])
  check('следующий месяц — мимо бюджета', near(a.perDay, 42000 / 11) && a.spentToday === 1000, a)
}
{
  // Корректировка «Сверить баланс» — не трата бюджета.
  const a = allowance([...daily, spend('adj', 21, 5000, { adjust: true })])
  check('корректировка — не трата', a.spentToday === 1000 && near(a.perDay, 42000 / 11), a)
}
{
  // Бюджет кончился: «в день» не отрицательное.
  const a = allowance(daily, 10000)
  check('перерасход: в день 0, не минус', a.perDay === 0 && a.monthLeft === -11000, a)
}

{
  // Обычный месяц для подсказки бюджета: только полные месяцы учёта.
  const on = (m, d, amount, id) => ({ id, type: 'expense', amount, categoryId: 'food', date: new Date(2026, m, d, 12).toISOString(), currency: 'RUB' })
  const typical = (tx) => { useStore.setState({ transactions: tx, currency: 'RUB', account: null, demoMode: false }); return selectTypicalMonthSpend(useStore.getState()) }
  check('нет полного месяца — 0', typical([on(11, 2, 500, 'a'), on(10, 20, 900, 'b')]) === 0)
  check('учёт с 2 октября: октябрь и ноябрь, неполный — нет', typical([on(9, 2, 40000, 'a'), on(10, 5, 60000, 'b'), on(11, 3, 9999, 'c')]) === 50000)
  check('сентябрь начат 20-го — не в счёт', typical([on(8, 20, 1000, 'a'), on(9, 10, 30000, 'b'), on(10, 10, 50000, 'c')]) === 40000)
  check('корректировка — не расход', typical([on(9, 1, 30000, 'a'), on(10, 1, 30000, 'b'), on(10, 2, 99999, 'c') && { ...on(10, 2, 99999, 'c'), adjust: true }]) === 30000)
}

{
  // Обязательные платежи (2.18): аренда 30 000 отмечена ⟳ на 25-е и ещё не оплачена —
  // «можно в день» вычитает её заранее.
  const rent = { id: 'r1', categoryId: 'housing', amount: 30000, day: 25, createdAt: new Date(2026, 10, 1).getTime() }
  useStore.setState({ recurringManual: [rent] })
  const a = allowance(daily)
  const f = selectFixedMonth(useStore.getState())
  check('платёж впереди: pending 30 000', f.pending === 30000 && f.paid === 0, f)
  check('платёж впереди вычтен: (62 000 − 21 000 + 1 000 − 30 000) / 11', near(a.perDay, 12000 / 11) && a.fixedAhead === 30000, a)
  // Оплатил сегодня — это не сегодняшняя «гибкая» трата.
  const b = allowance([...daily, spend('rent-paid', 21, 30000, { categoryId: 'housing' })])
  const g = selectFixedMonth(useStore.getState())
  check('оплачен сегодня: в зачёт платежа', g.paid === 30000 && g.pending === 0, g)
  check('оплаченный сегодня платёж не тратит «сегодня»', b.spentToday === 1000 && b.leftToday > 0 && near(b.perDay, 12000 / 11), b)
  // Подорожал на 10 % — тот же платёж.
  allowance([...daily, spend('rent-paid', 20, 33000, { categoryId: 'housing' })])
  check('подорожавший платёж узнаётся', selectFixedMonth(useStore.getState()).paid === 33000)
  useStore.setState({ recurringManual: [] })
}
{
  // Перенос остатка: +5 000 к декабрю, к ноябрю — нет.
  useStore.setState({ budgetMeta: { carry: { m: '2026-12', v: 5000 } } })
  const a = allowance(daily)
  check('перенос добавлен к бюджету месяца', a.monthLeft === 46000, a)
  check('перенос — только своему месяцу', effectiveBudget(useStore.getState(), new Date(2026, 10, 5).getTime()) === 62000)
  useStore.setState({ budgetMeta: {} })
}
{
  // Итог ноября — первые две недели декабря.
  const nov = (d, amount, id) => ({ id, type: 'expense', amount, categoryId: 'food', date: new Date(2026, 10, d, 12).toISOString(), currency: 'RUB' })
  const tx = [nov(3, 20000, 'n1'), nov(15, 30000, 'n2')]
  useStore.setState({ transactions: tx, monthlyBudget: 62000, budgetMeta: {}, goals: [{ id: 'g1', title: 'Отпуск', target: 100000, saved: 1000, icon: '', createdAt: 0 }] })
  check('после 14-го итога нет', selectBudgetLastMonth(useStore.getState()) === null)
  NOW = new Date(2026, 11, 5, 12).getTime()
  useStore.setState({}) // новое состояние: селектор помнит прошлое по ссылке на него
  const r = selectBudgetLastMonth(useStore.getState())
  check('5 декабря: итог ноября 50 000 из 62 000', r && r.m === '2026-11' && r.spent === 50000 && r.budget === 62000, r)
  useStore.setState({ budgetMeta: { from: '2026-11-20' } })
  check('бюджет поставлен 20 ноября — итога нет', selectBudgetLastMonth(useStore.getState()) === null)
  useStore.setState({ budgetMeta: { from: '2026-11-05' } })
  useStore.getState().closeBudgetMonth('2026-11', { carry: 12000 })
  const m = useStore.getState().budgetMeta
  check('перенос: +12 000 к декабрю, ноябрь закрыт', m.carry?.m === '2026-12' && m.carry.v === 12000 && m.closed === '2026-11' && m.from === '2026-11-05', m)
  check('закрытый итог больше не показывается', selectBudgetLastMonth(useStore.getState()) === null)
  useStore.getState().closeBudgetMonth('2026-11', { goalId: 'g1', amount: 12000 })
  check('повторное закрытие ничего не делает', useStore.getState().goals[0].saved === 1000)
  useStore.setState({ budgetMeta: {} })
  useStore.getState().closeBudgetMonth('2026-11', { goalId: 'g1', amount: 12000 })
  check('остаток в цель', useStore.getState().goals[0].saved === 13000 && !useStore.getState().budgetMeta.carry)
  // Бюджет с нуля помечает день; снятие — забывает перенос.
  useStore.setState({ monthlyBudget: 0, budgetMeta: { closed: '2026-11', carry: { m: '2026-12', v: 1 } } })
  useStore.getState().setMonthlyBudget(50000)
  check('бюджет с нуля: from = сегодня', useStore.getState().budgetMeta.from === '2026-12-05', useStore.getState().budgetMeta)
  useStore.getState().setMonthlyBudget(0)
  check('снятие бюджета: перенос забыт, закрытый месяц помнится', JSON.stringify(useStore.getState().budgetMeta) === '{"closed":"2026-11"}', useStore.getState().budgetMeta)
  NOW = new Date(2026, 11, 21, 12, 0, 0).getTime()
}

{
  // Смена дня без смены данных: селекторы «сегодня» и текущего месяца держат день
  // в зависимостях (todayKey) — открытое через полночь приложение пересчитывает их
  // на первом же set() (тут — track()), а между днями чужие set() их не будят.
  useStore.setState({ transactions: daily, currency: 'RUB', account: null, monthlyBudget: 62000, budgetMeta: {}, demoMode: false })
  const a = selectDailyAllowance(useStore.getState())
  useStore.getState().track('test_tick')
  check('тот же день: track() не пересчитывает «можно в день»', selectDailyAllowance(useStore.getState()) === a)
  NOW = new Date(2026, 11, 22, 0, 30, 0).getTime()
  useStore.getState().track('test_tick')
  const b = selectDailyAllowance(useStore.getState())
  check('после полуночи: новый день — 10 дней, сегодня 0', b !== a && b.daysLeft === 10 && b.spentToday === 0 && near(b.perDay, 41000 / 10), b)
  const m = selectTypicalMonthSpend(useStore.getState())
  NOW = new Date(2027, 0, 1, 0, 30, 0).getTime()
  useStore.getState().track('test_tick')
  const c = selectDailyAllowance(useStore.getState())
  check('новый месяц: потрачено с 1-го — 0', c.daysLeft === 31 && c.monthLeft === 62000, c)
  check('новый месяц: «обычный месяц» — полный декабрь', m === 0 && selectTypicalMonthSpend(useStore.getState()) === 21000, [m, selectTypicalMonthSpend(useStore.getState())])
  NOW = new Date(2026, 11, 21, 12, 0, 0).getTime()
}

{
  // Persist (стор): снимок на диске — байт в байт JSON.stringify состояния, хотя
  // списки склеиваются из JSON элементов по кэшу (stringifyList).
  const { flushPersist } = await import('../src/store/transactions.ts')
  const KEY = 'finance-mini-app:v1'
  const disk = () => {
    flushPersist()
    return localStorage.getItem(KEY)
  }
  const expected = () => JSON.stringify({ state: useStore.getState(), version: useStore.persist.getOptions().version })
  const tricky = [
    spend('p1', 3, 100, { note: 'Ушло "300" на кофе 😀\u2028', tags: ['работа', 'x\\y'] }),
    spend('p2', 4, 0.1, { note: undefined }),
    spend('p3', 5, 1e21),
  ]
  useStore.setState({ transactions: tricky, owned: ['a', 'b'], goals: [], budgets: { food: 1 } })
  check('persist: снимок = JSON.stringify', disk() === expected())
  useStore.getState().commitTransaction({ type: 'expense', amount: 5, categoryId: 'cafe', date: at(21), currency: 'RUB' }, null, { focus: false })
  check('persist: после записи (элементы из кэша) = JSON.stringify', disk() === expected())
  useStore.setState((s) => ({ transactions: s.transactions.map((t) => (t.id === 'p2' ? { ...t, amount: 7 } : t)) }))
  check('persist: правка записи — новый объект, новый JSON', disk() === expected() && disk().includes('"amount":7'))
}

console.log(`test-budget: ${n} проверок — «можно в день», запись наперёд, следующий месяц, корректировка, обычный месяц, платежи впереди, перенос, итог месяца, смена дня, persist`)
if (failed) process.exit(1)
