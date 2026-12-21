/**
 * Бюджет месяца в сторе: «Можно в день» и «сегодня» (selectDailyAllowance) —
 * то же число показывают Главная и Планирование.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-budget.mjs`
 */
process.env.TZ = 'Europe/Moscow'

// Часы — 21 декабря 2026, полдень: расчёт берёт «сейчас» сам (dayjs()).
const NOW = new Date(2026, 11, 21, 12, 0, 0).getTime()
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

const { useStore, selectDailyAllowance, selectTypicalMonthSpend } = await import('../src/store/transactions.ts')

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

console.log(`test-budget: ${n} проверок — «можно в день», запись наперёд, следующий месяц, корректировка, обычный месяц`)
if (failed) process.exit(1)
