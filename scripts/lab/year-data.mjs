// Выдуманные годы для «Итогов года»: стенд, кадры, тест и e2e берут одни и те же данные.
// big — ведёт учёт весь год почти каждый день, mid — с июня через день, small — три недели декабря, none — две записи.
export const yearTx = (level, end = new Date(2026, 11, 30, 21), currency = 'RUB') => {
  let s = { big: 7, mid: 19, small: 5, none: 3 }[level]
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pick = (a) => a[Math.floor(r() * a.length)]
  const k = currency === 'USD' ? 1 / 80 : 1
  const Y = end.getFullYear()
  const from = { big: new Date(Y, 0, 1), mid: new Date(Y, 5, 8), small: new Date(Y, 11, 9), none: new Date(Y, 11, 28) }[level]
  const share = { big: 0.86, mid: 0.5, small: 0.62, none: 1 }[level]
  const tx = []
  let n = 0
  const add = (d, type, amount, categoryId, note = '') => {
    if (d > end) return
    n++
    const v = Math.max(1, Math.round(amount * k * (k < 1 ? 100 : 1)) / (k < 1 ? 100 : 1))
    tx.push({ id: 'u' + (1000 + n).toString(36) + Math.floor(+d).toString(36), type, amount: v, categoryId, date: d.toISOString(), note, currency })
  }
  if (level === 'none') {
    add(new Date(Y, 11, 28, 12), 'expense', 340, 'cafe', 'Кофе')
    add(new Date(Y, 11, 29, 12), 'expense', 1200, 'food', '')
    return tx
  }
  for (let d = new Date(from); d <= end; d.setDate(d.getDate() + 1)) {
    const m = d.getMonth(), q = d.getDate(), w = d.getDay()
    const at = (h, mi = 0) => new Date(Y, m, q, h, mi)
    const we = w === 0 || w === 6
    // Рекорд серии: с 3 октября по 13 ноября ни одного пропуска.
    const run = level === 'big' && ((m === 9 && q >= 3) || (m === 10 && q <= 13))
    if (level !== 'small') {
      if (q === 5) add(at(11), 'income', 78000, 'salary', 'Зарплата')
      if (q === 20) add(at(11), 'income', 52000, 'salary', 'Аванс')
      if (q === 3) add(at(10), 'expense', 32000, 'home', 'Аренда')
    }
    const spree = level !== 'small' && m === 10 && q === 21
    if (r() > share && !run && !spree) continue
    const mood = [0.8, 0.75, 0.9, 0.85, 1, 1.05, 1.5, 1.2, 0.85, 0.9, 1.3, 1.15][m]
    if (run || r() < 0.55) add(at(18, 20), 'expense', (450 + r() * (we ? 2900 : 1400)) * mood, 'food', pick(['', '', 'Продукты', 'Пятёрочка', 'Рынок']))
    if (r() < (we ? 0.7 : 0.55)) add(at(9 + Math.floor(r() * 6), 40), 'expense', 190 + r() * 260, 'cafe', pick(['Кофе', 'Кофе', 'Кофе', 'Обед', '']))
    if (!we && r() < 0.4) add(at(8, 30), 'expense', 60 + r() * 480, 'transport', pick(['', 'Метро', 'Такси']))
    if (we && r() < 0.4) add(at(20), 'expense', (700 + r() * 2600) * mood, 'fun', pick(['Кино', 'Бар', 'Концерт']))
    if (r() < 0.06) add(at(15), 'expense', (900 + r() * 5200) * mood, 'clothes', pick(['Куртка', 'Кроссовки', 'Футболка']))
    if (m === 6 && q > 9 && q < 20) add(at(13), 'expense', 2500 + r() * 5000, 'fun', 'Отпуск')
    if (spree) for (const [c, a, t] of [['phone', 24900, 'Телефон'], ['clothes', 8900, 'Куртка'], ['home', 6400, 'Лампа'], ['gift', 3900, 'Подарок маме'], ['cafe', 1850, 'Ужин'], ['food', 1420, 'Продукты']]) add(at(12 + Math.floor(r() * 7)), 'expense', a, c, t)
  }
  return tx
}
/** Дни с записью: месяц × 31 + число − 1. */
const lit = (level) => new Set(yearTx(level).map((t) => new Date(t.date)).map((d) => d.getMonth() * 31 + d.getDate() - 1))
export const SAMPLES = Object.fromEntries(['big', 'mid', 'small'].map((k) => [k, { year: 2026, lit: lit(k) }]))
