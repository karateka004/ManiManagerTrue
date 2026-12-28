/**
 * «Прогресс» 3.0: «Путь» (награды за уровни), дни учёта, «Неделя» с испытанием,
 * выдача одним патчем и её слияние между двумя телефонами. Стор — настоящий.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-prizes.mjs`
 */
process.env.TZ = 'Europe/Berlin'

const RealDate = Date
const at = (y, m, d, h = 12, min = 0) => +new RealDate(y, m - 1, d, h, min)
let NOW = at(2026, 12, 30)
globalThis.Date = class extends RealDate {
  constructor(...a) {
    if (a.length === 0) super(NOW)
    else super(...a)
  }
  static now() {
    return NOW
  }
}

const mem = new Map()
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.document = { documentElement: { classList: { add() {}, remove() {}, toggle() {} }, style: {} }, addEventListener() {}, visibilityState: 'visible' }
globalThis.requestIdleCallback = (f) => setTimeout(f, 0)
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

const X = await import('../shared/xp.ts')
const W = await import('../shared/week.ts')
const { LEVELS, MAX_LEVEL, levelFor, recordsFor } = await import('../src/lib/levels.ts')
const { RANKS, rankOf, rankStep, isRankEntry } = await import('../src/lib/ranks.ts')
const P = await import('../src/lib/prizes.ts')
const { getReward, PATH_REWARDS, SHOP_REWARDS, rewardPrice, discountedPrice } = await import('../src/lib/rewards.ts')
const { useStore, selectXp, selectBudgetMonthKept } = await import('../src/store/transactions.ts')
const { claimPrizes, selectPath } = await import('../src/lib/usePrizes.ts')
const { doubledRewards, makeBase, mergeStates } = await import('../src/lib/syncMerge.ts')

let n = 0
let failed = 0
const check = (name, ok, extra) => {
  n++
  if (ok) return
  failed++
  console.error('✗ ' + name + (extra === undefined ? '' : ' — ' + JSON.stringify(extra)))
}
const eq = (name, a, b) => check(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b })

let seq = 0
/** Операция, записанная в момент `when` (хвост id — момент создания). */
const rec = (when, o = {}, prefix = '') => ({
  id: `${prefix}${(seq++).toString(36).padStart(6, 'a')}_${when.toString(36)}`,
  type: 'expense',
  amount: 10,
  categoryId: 'food',
  date: new RealDate(when).toISOString(),
  ...o,
})
const slice = (o = {}) => ({ transactions: [], streak: { count: 0, best: 0, lastClaim: null }, prizes: [], owned: [], coins: 0, bonusXp: 0, ...o })

/* ---------- Уровни и ранги ---------- */
eq('30 уровней', [LEVELS.length, MAX_LEVEL], [30, 30])
check('пороги растут', LEVELS.every((l, i) => i === 0 || l.minXp > LEVELS[i - 1].minXp))
check('каждый порог открывает свой уровень, на единицу меньше — ещё нет', LEVELS.every((l) => levelFor(l.minXp).level === l.level && (l.level === 1 || levelFor(l.minXp - 1).level === l.level - 1)))
eq('8 890 опыта — 11-й уровень', levelFor(8890).level, 11)
check('последний уровень: полоса полная, дальше нуль', levelFor(1e6).isMax && levelFor(1e6).ratio === 1 && levelFor(1e6).toNext === 0)
eq('«около N записей» — вверх', [recordsFor(1), recordsFor(12), recordsFor(13), recordsFor(0)], [1, 1, 2, 0])
eq('ранги', RANKS.map((r) => [r.id, r.from, r.to]), [['trail', 1, 5], ['summit', 6, 10], ['moon', 11, 15], ['sun', 16, 20], ['stars', 21, 25], ['galaxy', 26, 30]])
eq('ранг и ступень', [rankOf(10).id, rankOf(11).id, rankStep(11), rankStep(30), rankOf(99).id, rankOf(NaN).id], ['summit', 'moon', 1, 5, 'galaxy', 'trail'])
eq('вход в ранг', LEVELS.filter((l) => isRankEntry(l.level)).map((l) => l.level), [11, 16, 21, 26])

/* ---------- Таблица «Пути» ---------- */
eq('вещи 11–30', P.PATH.slice(10).map((d) => d.reward ?? d.coins), [
  'card_moon', 80, 'title_moon', 100, 'frame_moon', 'card_sun', 80, 'title_sun', 100, 'frame_sun',
  'card_stars', 80, 'title_stars', 100, 'frame_stars', 'card_galaxy', 80, 'title_galaxy', 100, 'frame_galaxy',
])
eq('дни учёта', P.PATH.map((d) => d.needDays), [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 0, 90, 100, 110, 120, 0, 140, 150, 160, 170, 0, 190, 200, 210, 220, 0, 240, 250, 260, 270])
eq('монет на всём «Пути»', [P.PATH.slice(0, 10), P.PATH.slice(10)].map((l) => l.reduce((a, d) => a + d.coins, 0)), [200, 1080])
check('уровень вещи в каталоге = ступень «Пути»', P.PATH.every((d) => !d.reward || getReward(d.reward)?.unlockLevel === d.level))
check('все вещи path стоят на «Пути»', PATH_REWARDS.length === 12 && PATH_REWARDS.every((r) => P.PATH.some((d) => d.reward === r.id)))
check('вещи «Пути» не продаются', !SHOP_REWARDS.some((r) => r.source === 'path'))
eq('товары со своей ценой', ['card_leather', 'card_velvet', 'card_guilloche', 'frame_stitch', 'frame_milled', 'effect_coins'].map((id) => rewardPrice(getReward(id))), [200, 300, 900, 200, 350, 300])
eq('витрина — от своей цены', discountedPrice(getReward('card_guilloche')), 630)
eq('новинки — только новые товары', SHOP_REWARDS.filter((r) => r.fresh).length, 6)

/* ---------- Состояние «Пути» ---------- */
{
  const days = Array.from({ length: 7 }, (_, i) => rec(at(2026, 12, 18 + i)))
  const s = slice({ transactions: [...days, rec(at(2026, 12, 26), {}, 'imp_'), rec(at(2026, 12, 27), { adjust: true }), rec(at(2026, 12, 28), {}, 'bot_')], bonusXp: 200 })
  eq('дни учёта: без импорта и сверки, с ботом', P.trackedDays(s), 8)
  eq('дни учёта: рекорд серии больше', P.trackedDays({ ...s, streak: { count: 1, best: 40, lastClaim: null } }), 40)
  const p = P.pathState(s)
  eq('уровень, готово', [p.level, p.ready], [levelFor(320).level, ['l:1']])
  eq('не хватает дней — «days», опыта — «locked»', [p.steps[1].state, p.steps[1].daysLeft, p.steps[10].state], ['days', 2, 'locked'])
  eq('следующая', [p.next.level, p.next.xpLeft, p.nextDays.level], [p.level + 1, LEVELS[p.level].minXp - p.xp, 2])
  eq('титул уже есть — монеты без дней', P.pathState({ ...s, owned: ['title_lvl2'] }).ready, ['l:1', 'l:2'])
  eq('пауза в днях', [P.pauseDays(s), P.pauseDays(slice())], [2, null])
}

/* ---------- Владелец при первом запуске 3.0 ---------- */
{
  const owned = P.PATH.slice(0, 10).map((d) => d.reward)
  useStore.setState({ transactions: [rec(at(2026, 10, 1))], bonusXp: 8890 - 12, owned, coins: 5, prizes: [], streak: { count: 1, best: 38, lastClaim: null } })
  eq('опыт — из одного источника', selectXp(useStore.getState()), 8890)
  eq('готово одиннадцать, 230 монет', [selectPath(useStore.getState()).ready.length, selectPath(useStore.getState()).readyCoins], [11, 230])
  let sets = 0
  const un = useStore.subscribe(() => sets++)
  const g = claimPrizes()
  eq('забрал всё одним изменением', [sets, g.coins, g.xp, g.rewards, g.levels.length], [1, 230, 0, ['card_moon'], 11])
  const again = claimPrizes()
  un()
  eq('повтор — ничего', [again, sets, useStore.getState().coins], [null, 1, 235])
  check('grantReward вещь «Пути» не отдаёт', useStore.getState().grantReward('title_moon') === false)
  eq('не готовое по ключу — нет', claimPrizes(['l:12', 'l:99', 'w:2027-01-04:3', '__proto__']), null)
}

/* ---------- Импорт и опыт ---------- */
eq('импорт до 04.01 даёт опыт, после — нет, бот даёт', [
  X.xpRecords([rec(Date.parse('2027-01-03T23:59:59Z'), {}, 'imp_')]),
  X.xpRecords([rec(Date.parse('2027-01-04T00:00:00Z'), {}, 'imp_')]),
  X.xpRecords([rec(at(2027, 1, 18), {}, 'bot_'), rec(at(2027, 1, 18))]),
], [1, 0, 2])

/* ---------- «Неделя» ---------- */
eq('потолок недели = shared XP_WEEK', P.WEEK_TOTAL_XP, X.XP_WEEK)
eq('до 04.01 недели нет', P.weekState(slice(), new Date(at(2027, 1, 3, 23, 59))), null)
eq('с полуночи 4-го есть', P.weekState(slice(), new Date(at(2027, 1, 4, 0, 0))).monday, '2027-01-04')
eq('понедельник: воскресенье, Новый год, 53-я неделя', ['2027-01-10', '2028-01-01', '2026-12-20', '2027-01-04'].map(W.mondayOf), ['2027-01-04', '2027-12-27', '2026-12-14', '2027-01-04'])
eq('испытания по кругу', [0, 1, 2, 3, 4, 50].map((i) => P.challengeOf(W.addDays('2027-01-04', 7 * i)).id), ['fresh', 'cats', 'notes', 'bot', 'fresh', 'notes'])
{
  NOW = at(2027, 1, 6)
  const tx = [
    rec(at(2027, 1, 3, 23, 59)), // воскресенье прошлой недели — до старта
    rec(at(2027, 1, 4, 0, 5)),
    rec(at(2027, 1, 4, 23, 50), {}, 'bot_'),
    rec(at(2027, 1, 5), { date: new RealDate(at(2027, 1, 1)).toISOString() }), // трата задним числом
    rec(at(2027, 1, 6), {}, 'imp_'),
    rec(at(2027, 1, 6), { adjust: true }),
  ]
  const s = slice({ transactions: tx, streak: { count: 3, best: 3, lastClaim: '2027-01-06' } })
  const w = P.weekState(s, new Date(NOW))
  eq('дни: запись, запись, касание, будущее', w.days.map((d) => d.state), ['record', 'record', 'tap', 'future', 'future', 'future', 'future'])
  eq('записей в понедельник, сегодня', [w.days[0].records, w.days[2].today, w.recorded], [2, true, 2])
  eq('испытание «в тот же день» — задним числом не в счёт', [w.challenge.id, w.challenge.have, w.challenge.need], ['fresh', 1, 4])
  eq('готового нет', w.ready, [])
  const s2 = { ...s, transactions: [...tx, rec(at(2027, 1, 6, 0, 1))] }
  eq('три дня — первая отметка', P.weekState(s2, new Date(NOW)).ready, ['w:2027-01-04:3'])
  // Неделя закрыта, не забирал; наступила следующая.
  const full = Array.from({ length: 7 }, (_, i) => rec(at(2027, 1, 4 + i)))
  const next = P.weekState(slice({ transactions: full }), new Date(at(2027, 1, 11, 0, 1)))
  eq('прошлое не сгорает', [next.monday, next.past], ['2027-01-11', { keys: ['3', '5', '7', 'c'].map((k) => 'w:2027-01-04:' + k), xp: 130, coins: 70 }])
  NOW = at(2027, 1, 11)
  const r = P.prizePatch(slice({ transactions: full }), undefined, new Date(NOW))
  eq('забрать прошлую неделю', [r.gain.xp, r.patch.bonusXp, r.gain.keys.length], [130, 130, 5])
  eq('повтор — нет', P.prizePatch(slice({ transactions: full, prizes: r.patch.prizes }), undefined, new Date(at(2027, 1, 11))), null)
  const half = P.prizePatch(slice({ transactions: full }), ['w:2027-01-04:5'], new Date(at(2027, 1, 10)))
  eq('по одной: ровно одна', [half.gain.keys, half.gain.xp, half.gain.coins], [['w:2027-01-04:5'], 30, 15])
  check('всё забрано — closed', P.weekState(slice({ transactions: full, prizes: r.patch.prizes }), new Date(at(2027, 1, 10))).closed)
  // Удалил запись после награды: отметка остаётся забранной.
  check('забранная отметка не гаснет', P.weekState(slice({ transactions: full.slice(0, 1), prizes: r.patch.prizes }), new Date(at(2027, 1, 10))).marks[2].done)
}
{
  // Опыт недели поднял уровень — награда уровня в той же выдаче.
  const need = LEVELS[10].minXp
  const full = Array.from({ length: 7 }, (_, i) => rec(at(2027, 1, 4 + i)))
  const r = P.prizePatch(slice({ transactions: full, bonusXp: need - 84 - 100 }), undefined, new Date(at(2027, 1, 11)))
  check('неделя подняла до 11-го — «Луна» сразу', r.gain.rewards.includes('card_moon'), r.gain)
}
{
  // Перевод часов в Берлине 28.03.2027: неделя 22–28 марта, воскресенье — 23 часа.
  const tx = [22, 23, 24, 25, 26, 27, 28].map((d) => rec(at(2027, 3, d, d === 28 ? 23 : 0, d === 28 ? 59 : 1)))
  const w = P.weekState(slice({ transactions: tx }), new Date(at(2027, 3, 28, 23, 59)))
  eq('перевод часов: семь дней — неделя', [w.monday, w.recorded, w.days[6].today], ['2027-03-22', 7, true])
  eq('и следующая — с понедельника', P.weekState(slice({ transactions: tx }), new Date(at(2027, 3, 29, 0, 1))).monday, '2027-03-29')
  // Неделя через Новый год.
  const ny = [27, 28, 29, 30, 31].map((d) => rec(at(2027, 12, d))).concat(rec(at(2028, 1, 1)), rec(at(2028, 1, 2)))
  eq('через Новый год — одна неделя', P.weekState(slice({ transactions: ny }), new Date(at(2028, 1, 2))).recorded, 7)
}
{
  const run = (monday, txs) => P.weekState(slice({ transactions: txs }), new Date(at(...monday, 23))).challenge
  const cats = ['food', 'cafe', 'home', 'fun', 'pets'].map((categoryId, i) => rec(at(2027, 1, 11, 8 + i), { categoryId }))
  eq('пять категорий', [run([2027, 1, 11], cats).done, run([2027, 1, 11], cats.slice(1)).have], [true, 4])
  const notes = [18, 19, 20].map((d) => rec(at(2027, 1, d), { note: d === 20 ? 'ёж' : 'кофе' }))
  eq('заметка — от трёх букв, цифры не в счёт', [run([2027, 1, 20], notes).have, run([2027, 1, 20], [rec(at(2027, 1, 20), { note: '12 345' })]).have], [2, 0])
  eq('две записи боту', run([2027, 1, 25], [rec(at(2027, 1, 25), {}, 'bot_'), rec(at(2027, 1, 25), {}, 'bot_')]).ready, true)
}

/* ---------- Часовой пояс ---------- */
for (const tz of ['America/New_York', 'Asia/Tokyo', 'Pacific/Kiritimati']) {
  process.env.TZ = tz
  const tx = [4, 5, 6].map((d) => rec(at(2027, 1, d, 0, 1)))
  const w = P.weekState(slice({ transactions: tx }), new Date(at(2027, 1, 6)))
  eq(`${tz}: дни по местным часам`, [w.recorded, w.challenge.have], [3, 3])
  eq(`${tz}: счёт как у рейтинга`, W.weekCounts(tx, 0), w.days.map((d) => d.records))
}
process.env.TZ = 'Europe/Berlin'

/* ---------- Два телефона ---------- */
{
  const R = { quest: () => undefined, streak: () => ({ xp: 0, coins: 0 }), referral: { xp: 0, coins: 0 }, prize: P.prizeGift }
  const old = { transactions: [], coins: 100, bonusXp: 500, owned: ['a'] } // основа до 3.0 — без prizes
  const a = { ...old, prizes: ['l:1', 'w:2027-01-04:3'], coins: 130, bonusXp: 520, owned: ['a', 'title_lvl1'] }
  const b = { ...old, prizes: ['w:2027-01-04:3', 'l:1', 'l:2'], coins: 150, bonusXp: 520, owned: ['a', 'title_lvl1', 'title_lvl2'] }
  for (const [name, L, C] of [['туда', a, b], ['обратно', b, a]]) {
    const { merged } = mergeStates(L, C, makeBase(old, 1), (t) => t.id, R)
    eq(`два телефона ${name}: одна награда`, [merged.coins, merged.bonusXp, [...merged.prizes].sort()], [150, 520, ['l:1', 'l:2', 'w:2027-01-04:3']])
    eq(`два телефона ${name}: вещи все`, [...merged.owned].sort(), ['a', 'title_lvl1', 'title_lvl2'])
  }
  // Разные награды одной цены: числа на телефонах совпали, но забрано два разных.
  const only = (key, coins, xp, extra) => ({ ...old, prizes: [key], coins: 100 + coins, bonusXp: 500 + xp, ...extra })
  const two = (L, C) => {
    const m = mergeStates(L, C, makeBase(old, 1), (t) => t.id, R).merged
    return [m.coins, m.bonusXp, m.prizes.length]
  }
  eq('два разных уровня по 20 монет — сорок', two(only('l:1', 20, 0), only('l:2', 20, 0)), [140, 500, 2])
  eq('вся неделя и испытание — по 40 опыта каждое', two(only('w:2027-01-04:7', 20, 40), only('w:2027-01-04:c', 25, 40)), [145, 580, 2])
  eq('одно и то же на обоих — один раз', two(only('l:1', 20, 0), only('l:1', 20, 0)), [120, 500, 1])
  // На одном забрали и тут же потратили ровно столько же: монеты «не изменились».
  eq('забрали на обоих, там ещё и потратили — награда одна', two(only('l:12', 80, 0), only('l:12', 0, 0)), [100, 500, 1])
  eq('в основе уже есть — не вычитаем', doubledRewards(a, a, a, R), { xp: 0, coins: 0 })
  // Старый клиент записал трату и отправил снимок: prizes он хранит как есть.
  const stale = { ...a, transactions: [rec(at(2027, 1, 5))] }
  eq('старый клиент рядом: награды целы', mergeStates({ ...a, prizes: [...a.prizes, 'l:2'], coins: 150 }, stale, makeBase(a, 1), (t) => t.id).merged.prizes, ['l:1', 'w:2027-01-04:3', 'l:2'])
  eq('чужие ключи ничего не дают', [P.prizeGift('w:2027-01-04:9'), P.prizeGift('l:31'), P.prizeGift('constructor')], [undefined, undefined, undefined])
}

/* ---------- Миграция v24 ---------- */
{
  const { migrate, merge } = useStore.persist.getOptions()
  eq('v23 → prizes пустой', migrate({ transactions: [] }, 23).prizes, [])
  eq('старый клиент сохранил версию 23 — награды не стираем', migrate({ transactions: [], prizes: ['l:1'] }, 23).prizes, ['l:1'])
  eq('мусор в списке отброшен', merge({ prizes: ['l:1', 5, null] }, useStore.getState()).prizes, ['l:1'])
}

/* ---------- «В рамках бюджета» ---------- */
{
  const kept = (o) => (useStore.setState({ monthlyBudget: 100, budgetMeta: {}, transactions: [], ...o }), selectBudgetMonthKept(useStore.getState()))
  const exp = (y, m, d, amount) => rec(at(y, m, d), { amount })
  NOW = at(2027, 2, 2)
  eq('2-го числа с тратами этого месяца — ещё нет', kept({ transactions: [exp(2027, 2, 1, 5)] }), 0)
  eq('прошлый месяц в бюджете — да', kept({ transactions: [exp(2027, 1, 9, 90)] }), 1)
  eq('прошлый месяц — перерасход', kept({ transactions: [exp(2027, 1, 9, 190)] }), 0)
  eq('бюджет поставили в конце месяца — нет', kept({ transactions: [exp(2027, 1, 9, 90)], budgetMeta: { from: '2027-01-25' } }), 0)
}

if (failed) {
  console.error(`test-prizes: ${failed} из ${n} не прошли`)
  process.exit(1)
}
console.log(`test-prizes: ${n} проверок — «Путь», «Неделя», дни учёта, выдача, два телефона`)
process.exit(0)
