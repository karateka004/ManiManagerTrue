// Данные для предпросмотра бота: стенд scripts/lab/seed.js, но в долларах, без примет одной страны и на языке карточек.
export const localize = (lang) => {
  if (lang === 'en') window.Telegram.WebApp.initDataUnsafe.user.first_name = 'Alex'
  const KEY = 'finance-mini-app:v1'
  const raw = localStorage.getItem(KEY)
  if (!raw || localStorage.getItem('film:usd')) return
  localStorage.setItem('film:usd', '1')
  localStorage.setItem('koshel:chNudge', '{"s":"in"}')
  localStorage.setItem('koshel:year', '{"y":2026,"x":1}')
  const EN = { Зарплата: 'Salary', Аванс: 'Paycheck', Аренда: 'Rent', Интернет: 'Internet', Музыка: 'Music', Продукты: 'Groceries', Пятёрочка: 'Supermarket', Рынок: 'Market', Кофе: 'Coffee', Обед: 'Lunch', Метро: 'Metro', Такси: 'Taxi', Кино: 'Movies', Бар: 'Bar', Концерт: 'Concert', Куртка: 'Jacket', Кроссовки: 'Sneakers', Футболка: 'T-shirt', Аптека: 'Pharmacy', Стоматолог: 'Dentist', Отпуск: 'Vacation', Подарки: 'Gifts' }
  const say = (s) => (lang === 'en' ? EN[s] ?? s : s === 'Пятёрочка' ? 'Супермаркет' : s)
  const usd = (v) => Math.max(2, Math.round(v / 40))
  const db = JSON.parse(raw)
  const s = db.state
  s.transactions = s.transactions.map((t) => ({ ...t, amount: usd(t.amount), note: say(t.note), currency: 'USD' }))
  Object.assign(s, {
    currency: 'USD', lastTxCurrency: 'USD', monthlyBudget: 2600, budgets: { cafe: 260, food: 700, fun: 250 },
    goals: [{ id: 'g1', title: say('Отпуск'), icon: '', createdAt: 1, target: 2500, saved: 1400, currency: 'USD' }],
    coins: 1240, bonusXp: 18702 - s.transactions.length * 12, advent: [],
    owned: ['accent_mint', 'title_sun', 'card_sun', 'frame_sun', 'card_moon', 'title_moon', 'frame_moon'],
    equipped: { accent: 'accent_mint', title: 'title_sun', frame: 'frame_sun', card: 'card_sun' },
    streak: { count: 12, best: 30, lastClaim: null },
  })
  localStorage.setItem(KEY, JSON.stringify(db))
}
