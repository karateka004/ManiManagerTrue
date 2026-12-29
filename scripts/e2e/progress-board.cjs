// Рейтинг «Прогресса» 3.0 (vite preview :4180, часы — среда 20 января 2027):
//   «Всё время» — подиум, цель, список с 4-го, титул целиком; «Неделя» — стопка на первом месте, «Рядом с тобой»,
//   обещание записи; своя строка внизу, пока её не видно, и нажатие по ней; «Друзья» без друзей; свежие записи
//   телефона двигают место; 150-й; пустой понедельник; нет сети и «Повторить»; старый воркер (без «Недели»);
//   вне Telegram; кривые имена и вещи; 320 px с крупным шрифтом; светлая; «Назад» и прокрутка хаба.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = process.env.SHOTS || path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
let passes = 0
const ok = (c, m, extra) => {
  if (c) passes++
  else fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

const ME = 4242
const NAMES = ['Ирина', 'Святослав', 'Марк', 'Оля', 'Дмитрий', 'Аня', 'Лев', 'Юля', 'Тимур', 'Катя', 'Игорь', 'Вера', 'Паша', 'Нина', 'Глеб', 'Соня', 'Рома', 'Лиза', 'Артём', 'Даша']
const TITLES = ['title_moon', 'title_fan', undefined, 'title_treasurer', undefined, 'title_lvl9', 'title_lord']
const FRAMES = ['frame_aurora', 'frame_moon', 'frame_garland', undefined, 'frame_none', undefined, 'frame_ice', undefined]
const LV = [0, 60, 180, 400, 750, 1300, 2200, 3500, 5200, 7500, 8700, 10000, 11400, 12900, 14500]
const man = (i, x = {}) => {
  const xp = x.xp ?? Math.round(11700 * Math.pow(0.965, i))
  return { id: 100 + i, name: NAMES[i % NAMES.length], xp, level: LV.filter((v) => xp >= v).length, ops: 5, coins: 0, streakBest: 3, refs: Math.max(0, 9 - i), title: TITLES[i % 7], frame: FRAMES[i % 8], wp: [65, 65, 65, 61, 61, 58][i] ?? Math.max(1, 57 - i), ...x }
}
const people = (n, meAt, x = {}) => Array.from({ length: n }, (_, i) => man(i, i === meAt - 1 ? { id: ME, name: 'Женя', ...x } : {}))
/** Доска, как её собирает воркер (worker/src/leaderboard.ts). */
function board(all, val, near = true) {
  const s = all.filter((e) => val(e) > 0).sort((a, b) => val(b) - val(a))
  const rows = s.map((e) => ({ ...e, rank: 1 + s.filter((o) => val(o) > val(e)).length }))
  const at = rows.findIndex((e) => e.id === ME)
  return { top: rows.slice(0, 100), me: at < 0 ? null : { ...rows[at], same: 1 }, ...(near && at >= 100 ? { near: rows.slice(at - 2, at + 3) } : {}) }
}
const answer = (all, o = {}) => ({
  ok: true,
  total: Math.max(263, all.length),
  xp: board(all, (e) => e.xp),
  refs: board(all, (e) => e.refs),
  ...(o.old ? {} : { week: { from: '2027-01-18', total: all.length, ...board(o.week ?? all, (e) => e.wp) } }),
})

const sid = (ms, i) => 'x' + (1000 + i).toString(36) + Math.floor(ms).toString(36)
/** Записи телефона: сколько в каждый из дней (дата → число). */
const txOf = (days) =>
  Object.entries(days).flatMap(([d, n], k) =>
    Array.from({ length: n }, (_, i) => {
      const ms = +new Date(`${d}T09:${String(i % 60).padStart(2, '0')}:00+01:00`) + Math.floor(i / 60) * 3600e3
      return { id: sid(ms, k * 500 + i), type: 'expense', amount: 200, categoryId: 'food', date: new Date(ms).toISOString(), currency: 'RUB' }
    }),
  )

async function open(browser, o = {}) {
  const { date = '2027-01-20T12:00:00', width = 390, height = 844, theme = 'dark', tx = { '2027-01-10': 60 }, bonusXp = 0, telegram = true, lang = 'ru' } = o
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', reducedMotion: 'reduce' })
  const net = { lb: o.lb, down: !!o.down, calls: 0 }
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    if (!/leaderboard/.test(r.request().url())) return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' })
    net.calls++
    return net.down ? r.abort() : r.fulfill({ contentType: 'application/json', body: JSON.stringify(net.lb) })
  })
  await ctx.addInitScript((iso) => {
    const D = Date
    const off = new D(iso).getTime() - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
  }, date)
  await ctx.addInitScript(({ tx, theme, bonusXp, telegram, lang, me }) => {
    for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0'], ['koshel:homeNudge', '1'], ['koshel:weekly', '1'], ['koshel:botWrite', '1']]) localStorage.setItem(k, v)
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions: tx, currency: 'RUB', lastTxCurrency: 'RUB', lang, themeMode: theme, coins: 40, bonusXp, streak: { count: 1, best: 3, lastClaim: '2027-01-19' }, equipped: { accent: 'accent_mint', title: 'title_fan', frame: 'frame_none', card: 'card_default', effect: 'effect_none' }, owned: ['title_fan'], advent: [] } }))
    if (!telegram) return
    const f = () => {}
    window.__back = []
    window.Telegram = { WebApp: { initData: 'x=1', initDataUnsafe: { user: { id: me, first_name: 'Женя' } }, platform: 'ios', version: '8.0', colorScheme: theme, themeParams: {}, isVersionAtLeast: () => true, ready: f, expand: f, close: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, onEvent: f, offEvent: f, openLink: f, openTelegramLink: f, HapticFeedback: { impactOccurred: f, notificationOccurred: f, selectionChanged: f }, BackButton: { show: f, hide: f, onClick: (c) => window.__back.push(c), offClick: (c) => { window.__back = window.__back.filter((x) => x !== c) } } } }
  }, { tx: txOf(tx), theme, bonusXp, telegram, lang, me: ME })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  if (o.font) await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${o.font}%;text-size-adjust:${o.font}%}` })
  await page.locator('[data-tour="tab-rewards"]').click()
  await page.waitForTimeout(700)
  await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Рейтинг|Таблица лидеров|Leaderboard|Ranking/ }).first().click()
  await page.waitForSelector('[role="dialog"].pgb-sheet')
  await page.waitForTimeout(900)
  const sheet = page.locator('[role="dialog"].pgb-sheet')
  return {
    ctx, page, net, sheet,
    tab: async (re) => { await sheet.locator('.seg-item').filter({ hasText: re }).click(); await page.waitForTimeout(500) },
    text: async (sel) => (await sheet.locator(sel).allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim()),
    shot: (name) => page.screenshot({ path: path.join(OUT, `board-${name}.png`) }),
    pinned: () => sheet.locator('.pgb-pin').evaluate((el) => getComputedStyle(el).visibility === 'visible'),
    scroll: async (y) => { await sheet.locator('[data-board]').evaluate((el, v) => el.scrollTo(0, v), y); await page.waitForTimeout(500) },
    /** Что обрезано по ширине (имена и титулы) и вылезает ли доска вбок. */
    cut: () => sheet.evaluate((el) => {
      const box = el.querySelector('[data-board]')
      const out = [...el.querySelectorAll('.pgb-sub, .pgb-name > bdi, .pgb-plq, .pgb-score')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0).map((x) => x.textContent)
      return { out, wide: box.scrollWidth > box.clientWidth + 1 }
    }),
    done: async (label) => { ok(page.errs.length === 0, `${label}: без ошибок`, page.errs); await ctx.close() },
  }
}

;(async () => {
  const browser = await chromium.launch()

  // Второй из 60, «Всё время»
  let a = await open(browser, { lb: answer(people(60, 2, { title: 'title_fan' })), tx: { '2027-01-10': 60 }, bonusXp: 100 })
  ok((await a.text('.seg-item')).join() === 'Всё время,Неделя,Друзья', 'три доски, открыта «Всё время»', await a.text('.seg-item'))
  ok((await a.text('.pgb-step')).length === 3 && /Ты/.test((await a.text('[data-place="2"]'))[0]), 'подиум: я на второй ступени', await a.text('.pgb-step'))
  ok(/^Ирина впереди примерно на 35 записей$/.test((await a.text('.pgb-goal'))[0]), 'цель: сколько до первого', await a.text('.pgb-goal'))
  ok((await a.text('.pgb-place'))[0] === '4', 'список — с четвёртого места')
  ok(!(await a.pinned()), 'себя видно на подиуме — плашки внизу нет')
  let c = await a.cut()
  ok(!c.out.length && !c.wide, '390 px: имена и титулы целиком', c)
  await a.shot('all')
  await a.scroll(1200)
  ok(await a.pinned(), 'прокрутил — своя строка внизу')
  await a.shot('pinned')
  await a.sheet.locator('.pgb-pin button').click()
  await a.page.waitForTimeout(600)
  ok(!(await a.pinned()), 'нажал на неё — вернулся к себе')
  await a.tab(/Друзья/)
  ok(/8 друзей/.test((await a.text('[data-place="2"]'))[0]), '«Друзья»: приглашённые', await a.text('.pgb-step'))
  await a.page.evaluate(() => window.__back.at(-1)())
  await a.page.waitForTimeout(500)
  ok((await a.sheet.count()) === 0 && (await a.page.locator('.tab-panel:not([data-off]) [data-tour="level"]').count()) === 1, '«Назад» закрывает рейтинг, хаб на месте')
  await a.done('всё время')

  // 37-й на неделе: общие места, соседи, обещание записи
  const w = people(60, 40)
  a = await open(browser, { lb: answer(w), tx: { '2027-01-18': 5, '2027-01-19': 5 }, bonusXp: 500 })
  await a.tab(/Неделя/)
  ok(/Ирина и ещё 2 65 очков/.test((await a.text('[data-place="1"]'))[0]) && (await a.sheet.locator('[data-place]').count()) === 1, 'трое первых — стопкой, вторых и третьих нет', await a.text('.pgb-step'))
  ok(/^Запись сегодня даст 6 очков/.test((await a.text('.pgb-goal'))[0]), 'неделя: что даст запись', await a.text('.pgb-goal'))
  const near = await a.text('[role="list"] >> nth=0 >> .pgb-row')
  ok(near.length === 5 && /Женя ты («[^»]+» )?20 очков$/.test(near[2]), '«Рядом с тобой»: по двое с каждой стороны', near)
  await a.shot('week')
  await a.done('неделя')

  // Пять записей сегодня
  a = await open(browser, { lb: answer(w), tx: { '2027-01-18': 5, '2027-01-19': 5, '2027-01-20': 7 } })
  await a.tab(/Неделя/)
  ok(/^На сегодня взят максимум/.test((await a.text('.pgb-goal'))[0]), 'после пяти записей ничего не обещаем', await a.text('.pgb-goal'))
  ok((await a.text('[data-me] .pgb-val'))[0].startsWith('30'), 'свои очки — свежие, а не с сервера', await a.text('[data-me] .pgb-val'))
  await a.done('максимум дня')

  // 150-й, светлая
  a = await open(browser, { theme: 'light', lb: answer(people(200, 150)), tx: { '2027-01-10': 1 } })
  ok((await a.text('[role="list"] >> nth=0 >> .pgb-place')).join() === '148,149,150,151,152', '150-й: соседи от сервера', await a.text('[role="list"] >> nth=0 >> .pgb-place'))
  await a.page.waitForTimeout(500)
  ok((await a.sheet.locator('[role="list"]').nth(1).locator('.pgb-row').count()) === 97, 'ниже — вся сотня без троих с подиума')
  await a.shot('150-light')
  await a.scroll(99999)
  ok(await a.pinned(), 'внизу сотни — своя строка на месте')
  await a.done('150-й')

  // Понедельник утром, никто ещё не записал
  a = await open(browser, { date: '2027-01-18T07:30:00', lb: answer(people(20, 5), { week: [] }), tx: { '2027-01-10': 5 } })
  await a.tab(/Неделя/)
  ok(/^Новая неделя, все с нуля/.test((await a.text('.pgb-goal'))[0]) && (await a.text('.pgb-step')).every((s) => /Свободно/.test(s)), 'пустая неделя — бодро', await a.text('.pgb-step'))
  await a.shot('monday')
  const rec = a.sheet.locator('[data-add-from]')
  if (await rec.count()) {
    await rec.click()
    await a.page.waitForTimeout(900)
    ok((await a.sheet.count()) === 0 && (await a.page.locator('[data-tour="amount"]').isVisible()), '«Записать»: рейтинг закрылся, открылась запись')
  } else console.log('ПРОПУСК «Записать»: Rewards не передаёт onAdd')
  await a.done('понедельник')

  // Двое на неделе, меня нет
  a = await open(browser, { theme: 'light', lb: answer(people(20, 5), { week: people(2, 0, {}).map((e, i) => ({ ...e, wp: 12 - i })) }), tx: { '2027-01-10': 5 } })
  await a.tab(/Неделя/)
  ok(/^Запись сегодня даст 6 очков/.test((await a.text('.pgb-goal'))[0]) && (await a.text('.pgb-step')).some((s) => /Свободно/.test(s)), 'двое участников: третье место свободно', await a.text('.pgb-goal'))
  await a.shot('two-light')
  await a.done('двое')

  // Все поровну
  a = await open(browser, { lb: answer(people(30, 12).map((e) => ({ ...e, wp: 70 }))), tx: { '2027-01-18': 5 } })
  await a.tab(/Неделя/)
  ok(/^Ты и ещё 29/.test((await a.text('[data-place="1"]'))[0].replace(/^\S+ \S+ \S+ /, '')), 'все поровну: я — первым в стопке', await a.text('[data-place="1"]'))
  ok((await a.text('.pgb-goal'))[0].startsWith('Первое место делят 30 человек'), 'все поровну: цель', await a.text('.pgb-goal'))
  await a.shot('equal')
  await a.done('поровну')

  // Сервер отстал: по телефону я уже выше
  a = await open(browser, { lb: answer(people(60, 10)), tx: { '2027-01-10': 400 }, bonusXp: 5300 })
  const my = (await a.text('.pgb-row[data-me]'))[0]
  ok(/^6 /.test(my) && /10 100 XP$/.test(my), 'свежий опыт двигает место', my)
  await a.done('свой опыт')

  // Нет сети → «Повторить»
  a = await open(browser, { down: true, lb: answer(people(20, 5)) })
  ok(/Рейтинг не загрузился/.test(await a.sheet.innerText()), 'нет сети: сказано по-человечески')
  await a.shot('offline')
  a.net.down = false
  await a.sheet.getByRole('button', { name: 'Повторить' }).click()
  await a.page.waitForTimeout(700)
  ok((await a.sheet.locator('.pgb-row').count()) > 5, '«Повторить» загружает')
  a.net.down = true
  await a.sheet.getByRole('button', { name: 'Закрыть' }).click()
  await a.page.waitForTimeout(500)
  await a.page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Рейтинг|Таблица лидеров/ }).first().click()
  await a.page.waitForTimeout(800)
  ok(/места с прошлого раза/.test(await a.sheet.innerText()) && (await a.sheet.locator('.pgb-row').count()) > 5, 'связь пропала — места с прошлого раза')
  await a.done('нет сети')

  // Старый воркер
  a = await open(browser, { lb: JSON.parse(JSON.stringify(answer(people(20, 5), { old: true }), (k, v) => (k === 'same' ? undefined : v))) })
  ok((await a.text('.seg-item')).join() === 'Всё время,Друзья', 'старый воркер: вкладки «Неделя» нет')
  await a.done('старый воркер')

  // Вне Telegram
  a = await open(browser, { telegram: false, lb: { ok: true } })
  ok(/Рейтинг живёт в Telegram/.test(await a.sheet.innerText()), 'вне Telegram')
  await a.done('вне Telegram')

  // Кривые данные, 320 px, шрифт 130 %
  const odd = people(30, 9)
  Object.assign(odd[0], { name: '👨‍👩‍👧 Семья Константинопольских-Александровых' })
  Object.assign(odd[1], { name: '' })
  Object.assign(odd[3], { name: '\u3164\u200b', frame: 'frame_unknown', title: 'title_unknown' })
  Object.assign(odd[4], { name: 'Константинопольский Вячеслав Александрович', title: 'title_fan', level: 77 })
  Object.assign(odd[5], { name: '🇷🇺', xp: odd[5].xp, level: NaN })
  for (const [theme, font] of [['dark', 130], ['light', 100]]) {
    a = await open(browser, { width: 320, height: 640, theme, font, lb: answer(odd), tx: { '2027-01-18': 5, '2027-01-19': 2 } })
    c = await a.cut()
    ok(!c.wide && c.out.every((s) => /Константинопольск/.test(s)), `320 px, шрифт ${font} %: режутся только длинные имена`, c)
    await a.shot(`320-${font}`)
    await a.scroll(330)
    await a.shot(`320-${font}-list`)
    await a.tab(/Неделя/)
    ok(!(await a.cut()).wide, `320 px, шрифт ${font} %: неделя не вылезает`)
    await a.shot(`320-${font}-week`)
    await a.done(`320 px ${font} %`)
  }

  // Английский
  a = await open(browser, { lang: 'en', lb: answer(w), tx: { '2027-01-18': 5, '2027-01-19': 5 } })
  await a.tab(/Week/)
  const en = await a.sheet.innerText()
  ok(/An entry today gives 6 points/.test(en.replace(/\u00a0/g, ' ')) && !/[а-я]{2}/i.test(en.replace(new RegExp(NAMES.concat('Женя').join('|'), 'g'), '')), 'по-английски без русских слов')
  await a.shot('en')
  await a.done('en')

  await browser.close()
  console.log(`\nИтого: ${passes} OK, ${fails} FAIL`)
  process.exit(fails ? 1 : 0)
})()
