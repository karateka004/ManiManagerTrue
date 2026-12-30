/**
 * «Итоги года» (src/lib/yearStory.ts): какие экраны достаются большой, средней и
 * малой активности, кому истории нет, и на чём легко соврать — корректировки,
 * чужая валюта, записи наперёд, аренда, прошлый год, новогодняя ночь.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-year.mjs`
 */
process.env.TZ = 'Asia/Yerevan'
const { buildYearStory } = await import('../src/lib/yearStory.ts')
const { storyYear } = await import('../src/lib/season.ts')
const { recordDays } = await import('../src/lib/streakHistory.ts')
const { regularKeysEver, regularTest } = await import('../shared/recurring.ts')
const { thingOf } = await import('../src/components/year/px/things.ts')
const { yearTx } = await import('./lab/year-data.mjs')

let passed = 0
let failed = 0
const check = (name, ok, detail) => {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name, detail ?? '')
  }
}
const NOW = +new Date(2026, 11, 30, 21)
const story = (transactions, more = {}) =>
  buildYearStory({ transactions, year: 2026, now: NOW, currency: 'RUB', best: 0, recordDays: recordDays(transactions, NOW), level: 9, isRegular: regularTest(regularKeysEver(transactions)), ...more })
const kinds = (s) => s?.facts.map((f) => f.kind).join(' ')
const get = (s, k) => s?.facts.find((f) => f.kind === k)
const tx = (day, amount, categoryId = 'food', note = '', more = {}) => ({ id: 'x' + Math.random(), type: 'expense', amount, categoryId, note, currency: 'RUB', date: new Date(day).toISOString(), ...more })

/* ---------- Сколько экранов ---------- */
const big = story(yearTx('big'))
const mid = story(yearTx('mid'))
const small = story(yearTx('small'))
check('большая активность — шесть экранов', big.facts.length === 6, kinds(big))
check('порядок: первый и последний на месте', big.facts[0].kind === 'open' && big.facts.at(-1).kind === 'end', kinds(big))
check('средняя — от четырёх до шести', mid.facts.length >= 4 && mid.facts.length <= 6, kinds(mid))
check('малая — меньше, но не меньше трёх', small.facts.length >= 3 && small.facts.length < big.facts.length, kinds(small))
check('две записи — истории нет', story(yearTx('none')) === null)
check('пусто — истории нет', story([]) === null)
check('пять записей за два дня — рано', story([1, 1, 1, 2, 2].map((d) => tx(+new Date(2026, 4, d, 12), 100))) === null)
check('пять записей за три дня — есть', story([1, 1, 2, 2, 3].map((d) => tx(+new Date(2026, 4, d, 12), 100)))?.facts.length >= 2)

/* ---------- Числа сходятся с записями ---------- */
const all = yearTx('big')
const days = new Set(all.map((t) => new Date(t.date).toDateString()))
check('дней — столько окон', get(big, 'open').lit.length === days.size)
check('окна без повторов и в пределах года', new Set(get(big, 'open').lit).size === days.size && get(big, 'open').lit.every((v) => v >= 0 && v < 372))
check('записей — все', get(big, 'open').records === all.length)
const coffee = all.filter((t) => t.note === 'Кофе')
check('привычка — кофе, число и сумма', get(big, 'habit')?.title === 'Кофе' && get(big, 'habit').count === coffee.length && Math.abs(get(big, 'habit').total - coffee.reduce((a, t) => a + t.amount, 0)) < 0.01, get(big, 'habit'))
const month = get(big, 'month')
const byMonth = Array(12).fill(0)
for (const t of all) if (t.type === 'expense') byMonth[new Date(t.date).getMonth()] += t.amount
check('самый дорогой месяц', !month || (month.month === byMonth.indexOf(Math.max(...byMonth)) && month.months[month.month] === 1 && month.months.length === 12), month)
const left = get(big, 'left')
const sum = (type) => all.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0)
check('осталось — доходы минус траты', Math.abs(left.left - (sum('income') - sum('expense'))) < 0.01 && left.share > 0 && left.share < 1, left)
check('рекорд серии — 42 дня подряд', get(big, 'end').streak >= 42, get(big, 'end'))

/* ---------- На чём легко соврать ---------- */
const plain = (n, more) => Array.from({ length: n }, (_, i) => tx(+new Date(2026, i % 12, 1 + (i % 27), 12), 100 + i, 'food', '', more))
check('корректировки — не записи', get(story([...plain(20), tx(+new Date(2026, 5, 29, 12), 9e6, 'other', '', { adjust: true })]), 'open').records === 20)
check('прошлый год не считаем', get(story([...plain(20), ...Array.from({ length: 9 }, (_, i) => tx(+new Date(2025, 3, i + 1, 12), 5e5))]), 'open').records === 20)
check('записанное наперёд — ещё не прожито', get(story([...plain(20), tx(+new Date(2026, 11, 31, 12), 5e5)]), 'open').records === 20)
check('31 декабря, 23:59 — этот год', get(story([...plain(20), tx(+new Date(2026, 11, 31, 23, 59), 50)], { now: +new Date(2027, 0, 3) }), 'open').lit.includes(11 * 31 + 30))
check('1 января, 00:10 — уже следующий', get(story([...plain(20), tx(+new Date(2027, 0, 1, 0, 10), 50)], { now: +new Date(2027, 0, 3) }), 'open').records === 20)
const usd = story([...plain(20), ...plain(4, { currency: 'USD' })])
check('чужая валюта в суммы не идёт', usd.currency === 'RUB' && Math.abs(get(usd, 'month').spent - get(story(plain(20)), 'month').spent) < 0.01)
check('пишут в другой валюте — считаем в ней', story([...plain(20, { currency: 'AMD' }), ...plain(3)]).currency === 'AMD')
const rent = [...plain(40), ...Array.from({ length: 12 }, (_, m) => tx(+new Date(2026, m, 3, 10), 32000, 'home', 'Аренда'))]
check('аренда — не щедрый день и не привычка', get(story(rent), 'day')?.spent < 32000 && get(story(rent), 'habit')?.title !== 'Аренда', story(rent).facts)
check('в минусе — экрана «осталось» нет', !get(story([...plain(30), ...[1, 2, 3].map((m) => tx(+new Date(2026, m, 5), 10, 'salary', '', { type: 'income' }))]), 'left'))
check('доход без трат — тоже нет', !get(story(Array.from({ length: 12 }, (_, m) => tx(+new Date(2026, m, 5), 5000, 'salary', '', { type: 'income' }))), 'left'))
check('два месяца — хребта нет', !get(story(Array.from({ length: 30 }, (_, i) => tx(+new Date(2026, 10 + (i % 2), 1 + (i % 28), 12), 100))), 'month'))
check('без заметок — самая частая категория', get(story(plain(30)), 'habit')?.title === '' && get(story(plain(30)), 'habit').categoryId === 'food')
check('рекорд прошлых лет в год не идёт', get(story([...plain(20), tx(+new Date(2025, 3, 1, 12), 5)], { best: 300 }), 'end').streak < 300)
check('пришёл в этом году — рекорд стора', get(story(plain(20), { best: 12 }), 'end').streak === 12)

/* ---------- Когда показываем ---------- */
const at = (y, m, d) => storyYear(new Date(y, m - 1, d, 12))
check('26 декабря рано, 27-го пора', at(2026, 12, 26) === null && at(2026, 12, 27) === 2026)
check('январь — прошлый год, до 20-го', at(2027, 1, 1) === 2026 && at(2027, 1, 20) === 2026 && at(2027, 1, 21) === null)

/* ---------- Предмет на полке ---------- */
for (const [title, icon, want] of [['Кофе', 'cafe', 'cup'], ['Раф', 'cafe', 'cup'], ['Чай с собой', 'cafe', 'cup'], ['Случайное', 'food', 'bag'], ['Метро', 'transport', 'metro'], ['Такси', 'transport', 'taxi'], ['Зал', 'sport', 'ball'], ['', 'clothes', 'shirt'], ['Что-то', 'нет такой', 'coin']]) check(`«${title || icon}» — ${want}`, thingOf(title, icon) === want, thingOf(title, icon))

console.log(`Итоги года: ${passed} проверок${failed ? `, упало ${failed}` : ''}`)
console.log('  большая: ' + kinds(big) + '\n  средняя: ' + kinds(mid) + '\n  малая: ' + kinds(small))
process.exit(failed ? 1 : 0)
