/**
 * Рейтинг (components/board/model): места при равном счёте, своё свежее значение
 * против отставшего сервера, соседи ниже сотни, цель и обещания недели.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/test-board.mjs`
 */
import { buildBoard, initialOf, shownName } from '../src/components/board/model.ts'
import { refsBoard, weekBoard, xpBoard } from '../worker/src/leaderboard.ts'

let n = 0
let bad = 0
const eq = (got, want, msg) => {
  n++
  const a = JSON.stringify(got)
  const b = JSON.stringify(want)
  if (a === b) return
  bad++
  console.error(`FAIL ${msg}\n  есть  ${a}\n  нужно ${b}`)
}
const ME = 1000
const card = (id, xp, x = {}) => ({ id, name: 'И' + id, xp, level: 1, ops: 1, coins: 0, streakBest: 0, refs: 0, at: 0, ...x })
const self = (x = {}) => ({ id: ME, name: 'Я', level: 1, xp: 0, week: null, ...x })
const ranks = (v) => [...v.steps.flatMap((s) => s.players), ...v.list].map((p) => p.rank)

/** Что в итоге показал бы сервер, знай он свежее значение, — эталон для всех случаев. */
const truth = (all, v) => 1 + all.filter((e) => e.id !== ME && e.xp > v).length

/* Места */
let v = buildBoard('xp', xpBoard([card(1, 50), card(2, 50), card(3, 30), card(4, 30), card(5, 10)], String(ME)), null)
eq(v.steps.map((s) => [s.place, s.players.length]), [[1, 2], [3, 2]], 'двое первых: ступени 1 и 3')
eq(v.list.map((p) => p.rank), [5], 'по двое на ступени: оба названы на подиуме — список с пятого')
eq([v.me, v.goal.t], [null, 'out'], 'меня нет')
v = buildBoard('xp', xpBoard([card(1, 50), card(2, 40), card(3, 30), card(4, 20)], '4'), null)
eq([v.list.map((p) => p.rank), v.me.rank, v.goal.t, v.goal.diff], [[4], 4, 'chase', 10], 'трое по одному — список с четвёртого')
eq(ranks(buildBoard('xp', { top: [card(1, 9), card(2, 9), card(3, 1)], me: null }, null)).slice(-3), [1, 1, 3], 'старый воркер без rank')

/* Своё значение против сервера — все сочетания против эталона */
for (const size of [5, 60, 99, 100, 150]) {
  for (const old of [0, 1, 37, 95, 101, 120, 149]) {
    if (old > size) continue
    const all = Array.from({ length: size }, (_, i) => card(i + 1, 3000 - Math.floor(i / 2) * 20))
    if (old) all[old - 1] = { ...all[old - 1], id: ME }
    const was = old ? all[old - 1].xp : 0
    for (const up of [0, 1, 20, 40, 45, 200, 5000]) {
      const mine = was + up
      if (!mine) continue
      const r = buildBoard('xp', xpBoard(all, String(ME)), self({ xp: mine }))
      const want = truth(all, mine)
      const known = r.me.rank === want
      const low = r.near.length > 0 && r.near[0].me // обошёл всех присланных соседей
      eq(known || low || (!old && r.me.rank === null), true, `место: ${size} чел., был ${old}, +${up}: ${r.me.rank} против ${want}`)
      if (!low) for (const p of r.near) if (!p.me) eq(p.rank, 1 + all.filter((e) => e.id !== ME && e.xp > p.v).length + (mine > p.v ? 1 : 0), `сосед ${p.e.id}: ${size}/${old}/+${up}`)
      const seq = [...r.near.map((p) => p.v)]
      eq(seq, [...seq].sort((a, b) => b - a), 'соседи по убыванию')
    }
  }
}

/* Рядом с тобой */
const hundred = Array.from({ length: 150 }, (_, i) => card(i + 1, 3000 - i * 10))
hundred[36].id = ME
v = buildBoard('xp', xpBoard(hundred, String(ME)), self())
eq([v.near.map((p) => p.rank), v.near[2].me, v.list.length], [[35, 36, 37, 38, 39], true, 97], '37-й: соседи и весь список')
hundred[36].id = 37
hundred[149].id = ME
v = buildBoard('xp', xpBoard(hundred, String(ME)), self())
eq([v.near.map((p) => p.rank), v.me.rank, v.list.some((p) => p.me)], [[148, 149, 150], 150, false], '150-й: соседи от сервера')
v = buildBoard('xp', { top: hundred.slice(0, 100), me: { ...hundred[149], rank: 150 } }, self())
eq([v.near.length, v.me.rank, v.goal.t], [1, 150, 'top'], '150-й у старого воркера: только своя строка')

/* Неделя */
const wk = (pts) => pts.map((p, i) => card(i + 1, 100 - i, p ? { wk: 0, wp: p } : {}))
const week = (pts, w, mineAt = 0) => {
  const all = wk(pts)
  if (mineAt) all[mineAt - 1].id = ME
  return buildBoard('week', weekBoard(all, String(ME), 0), self({ week: w }))
}
eq(week([], { points: 0, today: 0 }).goal, { t: 'out', gain: 6, place: 1 }, 'понедельник: первая запись — первое место')
eq(week([6, 7, 0], { points: 0, today: 0 }).goal, { t: 'out', gain: 6, place: 2 }, 'место делится, не обещаем лишнего')
v = week([31, 28, 24], { points: 28, today: 0 }, 2)
eq([v.goal.gain, v.goal.place], [6, 1], 'запись даёт 6 — хватает обойти')
v = week([31, 28, 24], { points: 28, today: 3 }, 2)
eq([v.goal.gain, v.goal.place, v.goal.diff], [1, null, 3], 'четвёртая запись — одно очко, места не обещаем')
v = week([31, 28, 24], { points: 28, today: 5 }, 2)
eq([v.goal.t, v.goal.diff], ['max', 3], 'пять записей — максимум дня')
v = week([31, 28, 24], { points: 10, today: 1 }, 2)
eq([v.goal.t, v.me.v], ['chase', 28], 'сервер знает больше телефона — ничего не обещаем')
v = week([31, 28, 24], { points: 32, today: 5 }, 2)
eq([v.me.rank, v.goal.t, v.goal.lead], [1, 'lead', 1], 'свежие очки подняли на первое')
v = week([70, 70, 70, 70], { points: 70, today: 5 }, 3)
eq([v.steps.length, v.steps[0].players[0].me, v.goal], [1, true, { t: 'lead', same: 4, next: null, lead: 0 }], 'у всех поровну: одно место, я — первым в стопке')
v = week([], { points: 6, today: 1 })
eq([v.steps[0].players.length, v.me.rank], [1, 1], 'сервер моих записей ещё не видел')
eq(week([31], null).goal, { t: 'out', gain: 0, place: null }, 'чужая неделя на доске — без обещаний')

/* Друзья и мусор */
v = buildBoard('refs', refsBoard([card(1, 9, { refs: 2 }), card(ME, 9), card(3, 9)], String(ME)), self({ xp: 9 }))
eq([v.me, v.goal.t, v.steps.length + v.list.length], [null, 'out', 1], 'без друзей на доске друзей не стоим')
v = buildBoard('xp', { top: [card(1, NaN), card(2, '7'), null, card(3, 5)], me: null }, self())
eq([...v.steps[0].players].map((p) => p.e.id), [3], 'битые числа не ломают доску')
eq([shownName('  '), shownName('\u200b\u3164'), shownName(null), shownName(' Аня ')], ['', '', '', 'Аня'], 'пустые имена')
eq([initialOf('аня'), initialOf('👨‍👩‍👧 семья'), initialOf('🇷🇺'), initialOf('')], ['А', '👨‍👩‍👧', '🇷🇺', ''], 'первый знак имени')

console.log(bad ? `Рейтинг: ${bad} из ${n} не прошли` : `Рейтинг: ${n} проверок прошли`)
process.exit(bad ? 1 : 0)
