// Выдуманные данные стенда: правдоподобные 14 месяцев учёта (аренда, зарплата двумя частями, отпуск в августе, подарки в декабре).
export const init = ({ now, theme, lang, months = 14, period, only }) => {
  if (now) { const D = Date, off = new D(now).getTime() - D.now(); globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } } }
  const f = () => {}
  window.Telegram = { WebApp: { initData: 'x=1', initDataUnsafe: { user: { id: 4242, first_name: 'Женя' } }, platform: 'ios', version: '8.0', colorScheme: theme, themeParams: {}, isInTelegram: true, isVersionAtLeast: () => true, ready: f, expand: f, onEvent: f, offEvent: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, enableClosingConfirmation: f, disableClosingConfirmation: f, HapticFeedback: { impactOccurred: f, notificationOccurred: f, selectionChanged: f }, BackButton: { show: f, hide: f, onClick: f, offClick: f }, MainButton: { hide: f, offClick: f } } }
  if (localStorage.getItem('finance-mini-app:v1')) return
  for (const k of ['onboarded', 'curAsked', 'tourDone', 'weekly', 'botWrite', 'homeNudge', 'remindAsked']) localStorage.setItem('koshel:' + k, '1')
  localStorage.setItem('koshel:lastVersion', '9.9.9'); localStorage.setItem('koshel:chNudge', '{"off":1}'); localStorage.setItem('koshel:celebratedLevel', '60')
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(r() * a.length)]
  const tx = [], end = new Date(); let n = 0
  const add = (d, type, amount, categoryId, note = '') => { if (d > end) return; n++; tx.push({ id: 'u' + (1000 + n).toString(36) + Math.floor(d.getTime()).toString(36), type, amount: Math.round(amount), categoryId, date: d.toISOString(), note, currency: 'RUB' }) }
  const start = new Date(end.getFullYear(), end.getMonth() - months, 1)
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const y = d.getFullYear(), m = d.getMonth(), q = d.getDate(), w = d.getDay(), at = (h, mi = 0) => new Date(y, m, q, h, mi), we = w === 0 || w === 6
    if (q === 5) add(at(11), 'income', 78000, 'salary', 'Зарплата')
    if (q === 20) add(at(11), 'income', 52000, 'salary', 'Аванс')
    if (q === 3) add(at(10), 'expense', 32000, 'home', 'Аренда')
    if (q === 12) add(at(9), 'expense', 650, 'phone', 'Интернет')
    if (q === 17) add(at(9), 'expense', 399, 'phone', 'Музыка')
    if (r() < 0.62) add(at(18 + Math.floor(r() * 4), 20), 'expense', 450 + r() * (we ? 2900 : 1400), 'food', pick(['', '', 'Продукты', 'Пятёрочка', 'Рынок']))
    if (r() < (we ? 0.7 : 0.45)) add(at(9 + Math.floor(r() * 6), 40), 'expense', 190 + r() * (we ? 1500 : 420), 'cafe', pick(['', 'Кофе', 'Кофе', 'Обед']))
    if (!we && r() < 0.6) add(at(8, 30), 'expense', 60 + r() * 480, 'transport', pick(['', 'Метро', 'Такси']))
    if (we && r() < 0.35) add(at(20), 'expense', 700 + r() * 2600, 'fun', pick(['Кино', 'Бар', 'Концерт']))
    if (r() < 0.06) add(at(15), 'expense', 900 + r() * 5200, 'clothes', pick(['Куртка', 'Кроссовки', 'Футболка']))
    if (r() < 0.05) add(at(12), 'expense', 300 + r() * 2400, 'health', pick(['Аптека', 'Стоматолог']))
    if (m === 7 && q > 9 && q < 20) add(at(13), 'expense', 2500 + r() * 5000, 'fun', 'Отпуск')
    if (m === 11 && q > 14 && r() < 0.4) add(at(16), 'expense', 900 + r() * 3800, 'gift', 'Подарки')
  }
  if (only) tx.splice(0, tx.length - only)
  tx.sort((a, b) => (a.date < b.date ? 1 : -1))
  localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state: { transactions: tx, currency: 'RUB', lang: lang || 'ru', themeMode: theme, coins: 595, bonusXp: 0, monthlyBudget: 90000, budgets: { cafe: 9000, food: 26000 }, goals: [{ id: 'g1', title: 'Отпуск', icon: '', createdAt: 1, target: 100000, saved: 20000, currency: 'RUB' }], debts: [], advent: ['2026-12-05'], owned: [], equipped: {}, streak: { count: 4, best: 9, lastClaim: null }, ...(period ? { period } : {}) } }))
}
