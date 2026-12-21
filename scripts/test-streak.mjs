/**
 * Серия записей (2.16): src/lib/streak.ts и src/lib/streakCredit.ts — чистые
 * функции без браузера.
 *
 * День серии засчитывает первая за местные сутки НОВАЯ запись (по моменту
 * создания — хвосту id) или касание плитки — что раньше. Проверяем: первая запись дня —
 * +5 монет и +2 опыта, вторая — ничего; корректировка, импорт и правка (старый
 * id) — ничего; вчера+сегодня — +1, пропуск — заново, пропуск под заморозкой
 * адвента — серия жива; рубежи и подарок; вчерашняя запись бота, слитая ПОСЛЕ
 * сегодняшней записи, продлевает серию; запись бота после пропуска сшивает серию
 * неистраченной заморозкой; если сегодня засчитано коротким счётом до слива —
 * доплата за рубеж; refreshStreak идемпотентен и поднимает серию давно пишущим без
 * монет задним числом; отмена; граница суток — местная.
 *
 * Все «сейчас» — явные (часы фикстуры), тест не зависит от настоящей даты.
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-streak.mjs`
 */
process.env.TZ = 'Europe/Moscow'

const { recordDays, derivedStreak, longestRun, localDay, refreshStreakPatch, undoCreditPatch } = await import('../src/lib/streakHistory.ts')
const { creditToday } = await import('../src/lib/streakCredit.ts')
const { createdAtOf } = await import('../shared/stamp.ts')

let failed = 0
let passed = 0
const check = (name, ok, detail) => {
  if (ok) passed++
  else {
    failed++
    console.error('✗ ' + name + (detail !== undefined ? ' — ' + JSON.stringify(detail) : ''))
  }
}

/** Местный момент: d('2027-01-20', 10) — 20 января, 10:00 по Москве. */
const d = (day, h = 12, m = 0) => {
  const [y, mo, dd] = day.split('-').map(Number)
  return new Date(y, mo - 1, dd, h, m)
}
let seq = 0
/** Операция, созданная в момент `at` (хвост id — момент создания, как у cuid стора). */
const rec = (at, extra = {}) => ({ id: 'r' + (seq++).toString(36).padStart(5, '0') + (+at).toString(36), ...extra })
const empty = { count: 0, best: 0, lastClaim: null }
const slice = (over = {}) => ({ transactions: [], streak: empty, advent: [], coins: 0, bonusXp: 0, owned: [], ...over })
const rnd = () => 0

// --- Дни записи ---
{
  const at = d('2027-01-20', 10)
  check('хвост id — момент создания', createdAtOf(rec(at).id, +at + 1000) === +at)
  const days = recordDays(
    [rec(at), rec(d('2027-01-19', 9), { adjust: true }), { id: 'imp_' + rec(d('2027-01-18')).id }, { id: 'demo-1' }],
    +at,
  )
  check('корректировка, импорт и чужой id — не дни записи', days.size === 1 && days.has('2027-01-20'), [...days])
  // Граница суток — местная полночь: 23:59 и 00:01 — разные дни.
  const late = d('2027-01-20', 23, 59)
  const early = d('2027-01-21', 0, 1)
  const two = recordDays([rec(late), rec(early)], +early)
  check('23:59 и 00:01 по местным часам — два дня', two.has('2027-01-20') && two.has('2027-01-21') && two.size === 2, [...two])
  check('localDay — по местным часам', localDay(+early) === '2027-01-21' && localDay(+late) === '2027-01-20')
  check('самый длинный отрезок', longestRun(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06']) === 3)
  check('отрезок через конец месяца и года', longestRun(['2026-12-30', '2026-12-31', '2027-01-01']) === 3)
}

// --- Первая запись дня ---
{
  const now = d('2027-01-20', 10)
  const s = slice({ transactions: [rec(now)], coins: 7 })
  const c = creditToday(s, now, rnd)
  check('первая запись дня: +5 монет и +2 опыта', c && c.patch.coins === 12 && c.patch.bonusXp === 2, c?.patch)
  check('первая запись дня: серия началась (1)', c?.patch.streak.count === 1 && c.patch.streak.lastClaim === '2027-01-20', c?.patch.streak)
  check('итог засчёта для тоста', c?.credit.count === 1 && c.credit.coins === 5 && c.credit.xp === 2 && c.credit.gift === null)
  const after = { ...s, ...c.patch, transactions: [rec(d('2027-01-20', 15)), ...s.transactions] }
  check('вторая запись за день — ничего', creditToday(after, d('2027-01-20', 15), rnd) === null)
  check('и refreshStreak после неё — ничего', refreshStreakPatch(after, d('2027-01-20', 15), rnd) === null)
}

// --- Правка, корректировка, импорт ---
{
  const now = d('2027-01-21', 10)
  const st = { count: 1, best: 1, lastClaim: '2027-01-20' }
  // Правка вчерашней операции: id прежний (создана вчера) — сегодня не засчитывается.
  const edited = slice({ transactions: [{ ...rec(d('2027-01-20', 10)), date: now.toISOString() }], streak: st })
  check('правка (id вчерашний) — дня не засчитывает', refreshStreakPatch(edited, now, rnd) === null)
  const adj = slice({ transactions: [rec(now, { adjust: true })], streak: st })
  check('«Сверить баланс» — дня не засчитывает', refreshStreakPatch(adj, now, rnd) === null)
  const imp = slice({ transactions: [{ id: 'imp_' + rec(now).id }], streak: st })
  check('импорт файла — дня не засчитывает', refreshStreakPatch(imp, now, rnd) === null)
}

// --- Вчера + сегодня, пропуск ---
{
  const now = d('2027-01-21', 9)
  const yes = slice({ transactions: [rec(now), rec(d('2027-01-20'))], streak: { count: 1, best: 1, lastClaim: '2027-01-20' } })
  const c = creditToday(yes, now, rnd)
  check('вчера + сегодня — второй день', c?.patch.streak.count === 2 && c.credit.count === 2, c?.patch.streak)
  const gap = slice({ transactions: [rec(now), rec(d('2027-01-19'))], streak: { count: 5, best: 5, lastClaim: '2027-01-19' } })
  const g = creditToday(gap, now, rnd)
  check('пропуск дня — заново с 1, рекорд остаётся', g?.patch.streak.count === 1 && g.patch.streak.best === 5, g?.patch.streak)
}

// --- Заморозка адвента ---
{
  const now = d('2026-12-10', 10)
  const s = slice({
    transactions: [rec(now), rec(d('2026-12-08')), rec(d('2026-12-07')), rec(d('2026-12-06'))],
    streak: { count: 3, best: 3, lastClaim: '2026-12-08' },
    advent: ['2026-12-07'],
  })
  const c = creditToday(s, now, rnd)
  check('пропуск под заморозкой — серия жива', c?.patch.streak.count === 4, c?.patch.streak)
  check('заморозка потрачена ключом дня', c?.patch.advent?.includes('2026-frz-2026-12-09') && c.credit.frozen === 1, c?.patch.advent)
  // Мост заморозки в истории: в счёт не идёт, но и не рвёт.
  const der = derivedStreak(new Set(['2026-12-06', '2026-12-08', '2026-12-10']), ['2026-12-07', '2026-12-frz-x', '2026-frz-2026-12-09'], (await import('dayjs')).default(now))
  check('серия по истории: окошко — день, заморозка — мост', der?.count === 4 && der.last === '2026-12-10', der)
  const late = derivedStreak(new Set(['2026-12-10']), ['2026-12-09:late'], (await import('dayjs')).default(now))
  check('окошко, открытое позже за монеты, днём серии не считается', late?.count === 1, late)
}

// --- Рубежи и подарок ---
{
  const now = d('2027-01-21', 9)
  const three = creditToday(slice({ transactions: [rec(now)], streak: { count: 2, best: 2, lastClaim: '2027-01-20' } }), now, rnd)
  check('рубеж 3: +15 монет, без вещи', three?.credit.milestone === 3 && three.credit.coins === 15 && three.credit.gift === null, three?.credit)
  const seven = creditToday(slice({ transactions: [rec(now)], streak: { count: 6, best: 6, lastClaim: '2027-01-20' }, coins: 10 }), now, rnd)
  check('рубеж 7: +30 монет и +22 опыта', seven?.patch.coins === 40 && seven.patch.bonusXp === 22, seven?.patch)
  check('рубеж 7: вещь-подарок в купленном', !!seven?.credit.gift && seven.patch.owned?.includes(seven.credit.gift), seven?.credit)
}

// --- Бот: вчерашняя запись, слитая после сегодняшней ---
{
  const today = d('2027-01-21', 9)
  // Записи 18 и 19-го, серия 2 (по 19-е). 20-го писал только боту — приложение не открывал.
  let s = slice({ transactions: [rec(d('2027-01-19')), rec(d('2027-01-18'))], streak: { count: 2, best: 2, lastClaim: '2027-01-19' } })
  s = { ...s, transactions: [rec(today), ...s.transactions] }
  const c = creditToday(s, today, rnd)
  check('сегодняшняя запись до слива бота — серия с 1', c?.patch.streak.count === 1, c?.patch.streak)
  s = { ...s, ...c.patch }
  const coinsBefore = s.coins
  // Слив: запись с моментом сообщения вчера (createdAt → хвост id).
  s = { ...s, transactions: [rec(d('2027-01-20', 21)), ...s.transactions] }
  const r = refreshStreakPatch(s, d('2027-01-21', 9, 5), rnd)
  check('вчерашняя запись бота продлила серию до 4', r?.patch.streak?.count === 4 && r.patch.streak.lastClaim === '2027-01-21', r?.patch)
  check('без наград задним числом', r && r.patch.coins === undefined && r.patch.bonusXp === undefined && r.credit === null)
  s = { ...s, ...r.patch }
  check('повторный refreshStreak — без изменений', refreshStreakPatch(s, d('2027-01-21', 9, 6), rnd) === null)
  check('монеты не тронуты', s.coins === coinsBefore)
}

// --- Бот: сегодняшняя запись, слитая при открытии — засчитать с наградой ---
{
  const now = d('2027-01-21', 18)
  const s = slice({ transactions: [rec(d('2027-01-21', 8)), rec(d('2027-01-20'))], streak: { count: 1, best: 1, lastClaim: '2027-01-20' } })
  const r = refreshStreakPatch(s, now, rnd)
  check('сегодняшняя запись бота — день засчитан с наградой', r?.credit?.count === 2 && r.patch.coins === 5, r)
}

// --- Засев давно пишущим ---
{
  const now = d('2027-01-21', 9)
  const tx = []
  for (let i = 1; i <= 10; i++) tx.push(rec(new Date(2027, 0, 21 - i, 20)))
  // Давняя серия длиннее: 15 дней в ноябре.
  for (let i = 0; i < 15; i++) tx.push(rec(new Date(2026, 10, 1 + i, 20)))
  const s = slice({ transactions: tx, streak: { count: 2, best: 3, lastClaim: '2027-01-19' }, coins: 40 })
  const r = refreshStreakPatch(s, now, rnd)
  check('давно пишущий: серия по истории (10 по вчера)', r?.patch.streak?.count === 10 && r.patch.streak.lastClaim === '2027-01-20', r?.patch.streak)
  check('давно пишущий: рекорд — самый длинный отрезок (15)', r?.patch.streak?.best === 15, r?.patch.streak)
  check('давно пишущий: без монет задним числом', r?.patch.coins === undefined && r.credit === null)
  const s2 = { ...s, ...r.patch }
  check('засев идемпотентен', refreshStreakPatch(s2, d('2027-01-21', 9, 30), rnd) === null)
  // Сегодня запись — продолжение серии по истории, награда только за сегодня.
  const s3 = { ...s2, transactions: [rec(d('2027-01-21', 10)), ...s2.transactions] }
  const c = creditToday(s3, d('2027-01-21', 10), rnd)
  check('после засева: сегодня — 11-й день, +5/+2', c?.credit.count === 11 && c.patch.coins === 45 && c.patch.bonusXp === 2, c?.credit)
  check('серия по истории: новичок без записей — ничего', refreshStreakPatch(slice(), now, rnd) === null)
}

// --- Окошко адвента сегодня, запись вчера ---
{
  const now = d('2026-12-21', 20)
  const s = slice({ transactions: [rec(d('2026-12-20')), rec(d('2026-12-19'))], streak: { count: 3, best: 3, lastClaim: '2026-12-21' }, advent: ['2026-12-21'] })
  check('окошко сегодня + записи — серия по истории не ломает засчитанное', refreshStreakPatch(s, now, rnd) === null)
}

// --- Бот после пропуска: заморозка адвента сшивает серию (как запись в приложении) ---
{
  // Записи 8–17 декабря, окошки 1–17 открыты в свой день (заморозка за 7-е не потрачена).
  const base = []
  for (let i = 8; i <= 17; i++) base.push(rec(new Date(2026, 11, i, 20)))
  const doors = Array.from({ length: 17 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
  const st = { count: 17, best: 17, lastClaim: '2026-12-17' }
  // 18-го пропуск, 19-го — запись только боту; приложение открыто 20-го утром.
  const s = slice({ transactions: [rec(d('2026-12-19', 21)), ...base], streak: st, advent: doors })
  const r = refreshStreakPatch(s, d('2026-12-20', 9), rnd)
  check('бот после пропуска: заморозка закрыла 18-е, серия 18 по 19-е', r?.patch.streak?.count === 18 && r.patch.streak.lastClaim === '2026-12-19', r?.patch.streak)
  check('бот после пропуска: заморозка потрачена ключом за 18-е', r?.patch.advent?.includes('2026-frz-2026-12-18'), r?.patch.advent)
  check('бот после пропуска: без наград задним числом', r && r.patch.coins === undefined && r.credit === null)
  const s2 = { ...s, ...r.patch }
  check('сшивка идемпотентна', refreshStreakPatch(s2, d('2026-12-20', 9, 5), rnd) === null)
  const c = creditToday({ ...s2, transactions: [rec(d('2026-12-20', 10)), ...s2.transactions] }, d('2026-12-20', 10), rnd)
  check('после сшивки запись сегодня — 19-й день', c?.credit.count === 19, c?.credit)

  // То же, но и сегодня писал только боту: засчитать сегодня сразу сшитой серией, с наградой.
  const sT = slice({ transactions: [rec(d('2026-12-20', 8)), rec(d('2026-12-19', 21)), ...base], streak: st, advent: doors, coins: 100 })
  const rT = refreshStreakPatch(sT, d('2026-12-20', 9), rnd)
  check('бот вчера и сегодня: сегодня — 19-й день с наградой', rT?.credit?.count === 19 && rT.patch.streak.lastClaim === '2026-12-20' && rT.patch.coins === 105, rT && { streak: rT.patch.streak, coins: rT.patch.coins })
  check('бот вчера и сегодня: заморозка за 18-е потрачена', rT?.patch.advent?.includes('2026-frz-2026-12-18') && rT.credit.frozenKeys.includes('2026-frz-2026-12-18'), rT?.patch.advent)

  // Без заморозки (окошко 7-го не открыто) — серия по истории начинается заново.
  const sN = slice({ transactions: s.transactions, streak: st, advent: doors.filter((k) => k !== '2026-12-07') })
  const rN = refreshStreakPatch(sN, d('2026-12-20', 9), rnd)
  check('без заморозки пропуск рвёт серию', rN?.patch.streak?.count === 1 && !rN.patch.advent, rN?.patch)
}

// --- Запись в приложении раньше, чем пришла вчерашняя запись бота: награда за сегодня по настоящей длине ---
{
  const tx = []
  for (let i = 14; i <= 18; i++) tx.push(rec(new Date(2027, 0, i, 20)))
  let s = slice({ transactions: tx, streak: { count: 5, best: 5, lastClaim: '2027-01-18' }, coins: 100, bonusXp: 10 })
  // 19-го — только бот (ещё не слит); 20-го запись в приложении: серия с 1.
  s = { ...s, transactions: [rec(d('2027-01-20', 9)), ...s.transactions] }
  const c = creditToday(s, d('2027-01-20', 9), rnd)
  check('до слива бота — «серия началась» (+5/+2)', c?.credit.count === 1 && c.patch.coins === 105, c?.credit)
  s = { ...s, ...c.patch }
  s = { ...s, transactions: [rec(d('2027-01-19', 21)), ...s.transactions] }
  const r = refreshStreakPatch(s, d('2027-01-20', 9, 2), rnd)
  check('слив: сегодня — 7-й день', r?.patch.streak?.count === 7 && r.patch.streak.lastClaim === '2027-01-20', r?.patch.streak)
  check('слив: доплата за рубеж 7 (30−5 монет, 22−2 опыта)', r?.patch.coins === 130 && r.patch.bonusXp === 32, r?.patch)
  check('слив: подарок за 7 дней', r?.patch.owned?.length === 1, r?.patch.owned)
  check('после доплаты refreshStreak — без изменений', refreshStreakPatch({ ...s, ...r.patch }, d('2027-01-20', 9, 3), rnd) === null)
}

// --- Касание плитки (claimDailyStreak = creditToday без записи): запись в тот же день не платит второй раз ---
{
  const now = d('2027-01-20', 9)
  const tap = creditToday(slice({ streak: { count: 2, best: 2, lastClaim: '2027-01-19' } }), now, rnd)
  check('касание плитки засчитывает день без записи', tap && tap.patch.streak.count === 3 && tap.patch.streak.lastClaim === '2027-01-20' && tap.patch.coins > 0, tap?.patch)
  const after = { ...slice({ ...tap.patch, transactions: [rec(d('2027-01-20', 18))] }) }
  check('запись после касания — второй награды нет', creditToday(after, d('2027-01-20', 18), rnd) === null)
  const r = refreshStreakPatch(after, d('2027-01-20', 18), rnd)
  check('refreshStreak после касания и записи — ни монет, ни счёта сверху', !r || ((r.patch.coins ?? after.coins) === after.coins && (r.patch.streak?.count ?? 3) === 3), r?.patch)
}

// --- Отмена ---
{
  const now = d('2027-01-21', 9)
  const prev = { count: 2, best: 2, lastClaim: '2027-01-20' }
  const s = slice({ transactions: [rec(now)], streak: prev, coins: 10, bonusXp: 4 })
  const c = creditToday(s, now, rnd)
  const after = { ...s, ...c.patch }
  const back = undoCreditPatch(after, c.credit)
  check('отмена снимает день: серия как была', back?.streak === prev, back?.streak)
  check('отмена возвращает монеты и опыт дня', back?.coins === 10 && back.bonusXp === 4, back)
  // С подарком — не снимаем.
  const s7 = slice({ transactions: [rec(now)], streak: { count: 6, best: 6, lastClaim: '2027-01-20' } })
  const c7 = creditToday(s7, now, rnd)
  check('день с вещью-подарком отмена не снимает', undoCreditPatch({ ...s7, ...c7.patch }, c7.credit) === null)
  // День засчитан заново другим путём — не снимаем.
  check('серия уже другая — не снимаем', undoCreditPatch({ ...after, streak: { ...after.streak, count: 9 } }, c.credit) === null)
  // Заморозка возвращается.
  const nowD = d('2026-12-10', 10)
  const sf = slice({ transactions: [rec(nowD)], streak: { count: 3, best: 3, lastClaim: '2026-12-08' }, advent: ['2026-12-07'] })
  const cf = creditToday(sf, nowD, rnd)
  const bf = undoCreditPatch({ ...sf, ...cf.patch }, cf.credit)
  check('отмена возвращает потраченную заморозку', bf?.advent?.length === 1 && bf.advent[0] === '2026-12-07', bf?.advent)
}

if (failed) {
  console.error(`test-streak: ${failed} из ${failed + passed} не прошли`)
  process.exit(1)
}
console.log(`test-streak: ${passed} проверок — серия записей: первая запись дня, бот, заморозки, засев, отмена`)
