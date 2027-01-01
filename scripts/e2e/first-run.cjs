// Первая запись новичка 3.6 (vite preview :4180) — карточка-костёр на Главной вместо обучения с окнами:
// вопрос → категория → настоящая шторка с подсказкой → запись → костёр горит → напоминания; ничего не
// заперто; «Ещё», закрытая шторка, отмена, перезапуск; облако раньше и позже карточки; запись бота при
// открытой шторке; сбой загрузки файла; регион не узнан; демо → «Начать своё»; приглашение; Настройки →
// «Как записать трату» и ?tour=1; старое место в обучении; низкий и лежачий экран, светлая, en, «меньше
// движения»; что уходит в /qs. ONLY=cloud — разделы по слову. Разделы идут по четыре сразу.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
let passes = 0

const KEY = 'finance-mini-app:v1'
const tx = (id, over = {}) => ({ id, type: 'expense', amount: 450, currency: 'RUB', categoryId: 'transport', note: '', date: new Date().toISOString(), ...over })
const blob = (state) => JSON.stringify({ state: { transactions: [], currency: 'RUB', themeMode: 'dark', ...state }, version: 23 })
const OLD = { 'koshel:onboarded': '1', 'koshel:curAsked': '1', 'koshel:remindAsked': '1', 'koshel:lastVersion': '99.0.0', 'koshel:homeNudge': '1', 'koshel:weekly': '1', 'koshel:year': '2026' }

/** cloud: {blob, delay}; inbox — записи бота (отдаются, когда `app.inbox` заполнен); write: может ли бот писать; grant: [ответ, через мс]. */
async function open(browser, { tz = 'Europe/Moscow', locale = 'ru-RU', lang = 'ru', width = 390, height = 844, preset, url = '', wait = 1300, theme = 'dark', cloud, cloudDelay = 60, inbox = [], write = false, grant = [true, 60], noChunk = false, cloudDown = false, font = 0, still = false, start, ref } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: tz, locale, colorScheme: theme, reducedMotion: still ? 'reduce' : 'no-preference' })
  const app = { ctx, qs: [], posts: [], inbox: [...inbox], loads: 0 }
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  if (noChunk) await ctx.route('**/assets/FirstRecord-*.js', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', async (r) => {
    const u = r.request().url()
    const json = (o) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) }).catch(() => {})
    const body = JSON.parse(r.request().postData() || '{}')
    if (u.endsWith('/qs')) app.qs.push(body)
    if (u.endsWith('/reminders')) app.posts.push(body)
    if (u.endsWith('/data/get')) {
      await new Promise((res) => setTimeout(res, cloudDelay))
      if (cloudDown) return r.fulfill({ status: 500, body: '' })
      return json(cloud ? { ok: true, data: { blob: cloud, updatedAt: Date.now() - 5000, pid: 'x' } } : { ok: true, data: null })
    }
    if (u.endsWith('/inbox/get')) return json({ ok: true, items: app.inbox.splice(0) })
    if (ref && u.includes('/ref')) return json({ ok: true, ...ref })
    return json({ ok: true, referrals: 0, friends: [] })
  })
  await ctx.addInitScript(({ preset, theme, lang, write, grant, start }) => {
    if (preset && !sessionStorage.getItem('__p')) {
      for (const [k, v] of Object.entries(preset)) localStorage.setItem(k, v)
      sessionStorage.setItem('__p', '1')
    }
    const z = () => {}
    window.__links = []
    window.__asked = 0
    window.Telegram = { WebApp: {
      initData: 'user=%7B%22id%22%3A4242%7D&hash=x', initDataUnsafe: { user: { id: 4242, first_name: 'Тест', language_code: lang, allows_write_to_pm: write }, start_param: start },
      platform: 'ios', version: '8.0', colorScheme: theme, themeParams: {}, isVersionAtLeast: () => true,
      ready: z, expand: z, close: z, setHeaderColor: z, setBackgroundColor: z, setBottomBarColor: z, disableVerticalSwipes: z, enableVerticalSwipes: z,
      onEvent: z, offEvent: z, openLink: z, openTelegramLink: (u) => window.__links.push(u), showConfirm: (m, cb) => cb && cb(true),
      requestWriteAccess: (cb) => { window.__asked++; setTimeout(() => cb && cb(grant[0]), grant[1]) },
      HapticFeedback: { impactOccurred: z, notificationOccurred: z, selectionChanged: z },
      BackButton: { show: z, hide: z, onClick: z, offClick: z }, MainButton: { show: z, hide: z, enable: z, disable: z, onClick: z, offClick: z, setParams: z },
    } }
  }, { preset, theme, lang, write, grant, start })
  const page = await ctx.newPage()
  app.page = page
  app.errs = []
  page.on('pageerror', (e) => app.errs.push(e.message))
  page.on('load', () => app.loads++)
  await page.goto(BASE + url)
  if (font) await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${font}%;text-size-adjust:${font}%}` })
  await page.waitForTimeout(wait)

  const panel = '.tab-panel:not([data-off]) '
  app.card = page.locator(panel + '[data-first-record]')
  app.mode = () => app.card.getAttribute('data-first-record', { timeout: 300 }).catch(() => null)
  app.text = (l) => l.innerText({ timeout: 1500 }).then((t) => t.replace(/[\s\u00a0]+/g, ' ').trim()).catch(() => '')
  app.keyAt = async (d) => { const k = await page.locator('[data-tour="keypad"]').getByRole('button', { name: d, exact: true }).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2] }
  app.cat = (id) => app.card.locator(`[data-first-cat="${id}"]`)
  app.hint = () => app.text(page.locator('[data-sheet-hint]')).then((t) => t.replace(/ Готово — записывай$/, ''))
  app.digits = async (s) => { for (const d of s) await page.locator('[data-tour="keypad"]').getByRole('button', { name: d, exact: true }).click() }
  app.save = async (after = 1500) => { await page.locator('[data-tour="save"]').click(); await page.waitForTimeout(after) }
  app.sheet = () => page.locator('[data-tour="amount"]').count().then((n) => n > 0)
  app.store = () => page.evaluate((k) => (dispatchEvent(new Event('pagehide')), JSON.parse(localStorage.getItem(k) || 'null')?.state ?? null), KEY)
  app.saved = async () => { await page.waitForTimeout(900); return app.store() }
  app.shot = (n) => page.screenshot({ path: path.join(OUT, `first-${n}.png`) })
  app.steps = () => app.qs.map((q) => q.s).join()
  app.hero = () => app.text(page.locator('[data-tour="balance"]').first())
  app.unlit = () => page.locator(panel + '[data-first-record] .ts-a[data-unlit]').count()
  return app
}

const parts = {
  /* Весь путь: вопрос → категория → сумма → галочка → огонь → напоминания. */
  async path(b, ok) {
    const a = await open(b)
    const { page } = a
    ok((await a.mode()) === 'ask' && /Какая была последняя трата/.test(await a.text(a.card)), 'новичок сразу на Главной, вопрос — карточкой')
    ok(!(await page.locator('[aria-modal="true"]').count()), 'окон поверх приложения нет')
    ok((await a.hero()).includes('₽') && (await a.store())?.currency !== 'RUB', 'баланс «0 ₽» по региону — только показ, стор не тронут', [await a.hero(), (await a.store())?.currency])
    ok((await a.card.locator('[data-first-cat]').count()) === 6 && (await a.unlit()) === 1, 'пять категорий и «Ещё», костёр не горит')
    ok(!(await page.getByText('Задать бюджет месяца').count()), 'бюджет без записей не просим')
    await a.shot('1-ask')
    await page.waitForTimeout(2300)
    ok(a.steps() === '0', '/qs: увидел вопрос — шаг 0', a.qs)
    // Ничего не заперто: вкладки открываются, карточка ждёт.
    await page.locator('[data-tour="tab-analytics"]').click(); await page.waitForTimeout(700)
    ok((await page.locator('[data-tour="tab-analytics"][aria-current=page]').count()) === 1, 'Аналитика открывается сразу — экран не заперт')
    await page.locator('[data-tour="tab-home"]').click(); await page.waitForTimeout(700)
    await a.cat('cafe').click(); await page.waitForTimeout(800)
    ok((await a.sheet()) && (await page.locator('[data-tour="categories"]').getAttribute('data-value')) === 'cafe', 'касание «Кафе» — шторка записи, категория уже выбрана')
    ok((await a.hint()) === 'Сколько ушло?' && !(await page.getByRole('button', { name: 'Другая валюта' }).count()), 'подсказка «Сколько ушло?», строка валют свёрнута (регион узнан)', await a.hint())
    await a.digits('350')
    ok((await a.hint()) === 'Сколько ушло?', 'пока набирает — подсказка не дёргается')
    await page.waitForTimeout(1200)
    ok((await a.hint()) === 'Готово — жми галочку', 'замер на сумме — «жми галочку»', await a.hint())
    await a.shot('2-sheet')
    await a.save()
    ok((await a.mode()) === 'lit' && (await a.unlit()) === 0, 'записал — костёр в той же карточке горит')
    ok(/Костёр горит/.test(await a.text(a.card)) && /Напоминать вечером/.test(await a.text(a.card)), 'одна просьба: напоминания', await a.text(a.card))
    ok(!(await page.getByText('Задать бюджет месяца').count()) && (await page.locator('[data-first-record] ~ .card').count()) === 0, 'другие карточки Главной ждут')
    ok(/^Записано/.test(await a.text(page.locator('[data-toast]'))) && !/монет|Серия/.test(await a.text(page.locator('[data-toast]'))) && (await page.locator('[data-toast]').count()) === 1, 'тост — просто «Записано», про серию говорит костёр')
    await a.shot('3-lit')
    await a.card.getByRole('button', { name: 'Напоминать' }).click(); await page.waitForTimeout(500)
    ok((await page.evaluate(() => window.__asked)) === 1 && a.posts.some((p) => p.enabled === true), '«Напоминать» — окно Telegram и отметка на сервере', a.posts)
    ok(/Следующую запишешь через «\+»/.test(await a.text(a.card)), 'ответил — подсказка про «+»', await a.text(a.card))
    await page.waitForTimeout(4600)
    ok(await page.evaluate(() => document.activeElement?.tagName === 'H3'), 'фокус не упал на начало страницы — он на заголовке карточки')
    ok(a.steps() === '0,2,3,4' && a.qs.at(-1).d === true && a.qs.every((q) => q.v === 2 && !('amount' in q)), '/qs: 0 → 2 → 3 → 4, без сумм', a.qs)
    const s = await a.saved()
    ok(s.transactions.length === 1 && s.transactions[0].amount === 350 && s.transactions[0].currency === 'RUB' && s.currency === 'RUB', 'запись: 350 ₽, Кафе')
    await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(700); await a.digits('40'); await page.locator('[data-tour="categories"] [data-cat="food"]').click(); await a.save()
    ok((await a.mode()) === null, 'вторая запись — карточка своё сделала и ушла')
    await page.reload(); await page.waitForTimeout(1800)
    ok((await a.mode()) === null && (await page.getByText('Кафе').count()) > 0, 'следующий запуск — обычная Главная')
    ok(a.errs.length === 0, 'ошибок нет', a.errs)
    return a
  },

  /* «Ещё», закрыл шторку, перезапуск, отмена записи. */
  async back(b, ok) {
    const a = await open(b, { write: true })
    const { page } = a
    await a.cat('').click(); await page.waitForTimeout(700)
    ok((await page.locator('[data-tour="categories"]').getAttribute('data-value')) === '', '«Ещё» — шторка без категории')
    await page.keyboard.press('Escape'); await page.waitForTimeout(900)
    ok((await a.mode()) === 'ask' && !(await a.sheet()), 'закрыл шторку — вопрос на месте')
    await a.saved()
    await page.reload(); await page.waitForTimeout(1500)
    ok((await a.mode()) === 'ask', 'закрыл приложение, не записав, — вопрос снова на Главной')
    await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(700)
    await a.digits('90'); await page.waitForTimeout(1200)
    ok((await a.hint()) === 'На что?', 'через «+» без категории — «На что?»', await a.hint())
    await page.locator('[data-tour="categories"] [data-cat="food"]').click(); await page.waitForTimeout(200)
    ok(/^Готово/.test(await a.hint()), 'выбрал категорию — «Готово»')
    await a.save()
    ok((await a.mode()) === 'lit' && /фразой боту/.test(await a.text(a.card)) && !/Напоминать/.test(await a.text(a.card)), 'бот писать может — вместо напоминаний совет про фразу', await a.text(a.card))
    await a.card.getByRole('button', { name: 'Написать боту' }).click()
    ok((await page.evaluate(() => window.__links[0])) === 'https://t.me/TrueManiManager_Bot', '«Написать боту» — чат с ботом')
    await page.locator('[data-toast]').getByRole('button', { name: 'Отменить' }).click(); await page.waitForTimeout(900)
    ok((await a.mode()) === 'ask' && (await a.unlit()) === 1, 'отменил первую запись — костёр погас, вопрос вернулся')
    await page.waitForTimeout(5500)
    ok(!a.qs.some((q) => q.s === 4), '/qs: отменённая запись не считается пройденным путём', a.qs)
    await a.cat('food').click(); await page.waitForTimeout(700); await a.digits('7'); await a.save()
    ok((await a.mode()) === 'lit', 'записал снова — снова горит')
    ok(a.errs.length === 0, 'ошибок нет', a.errs)
    return a
  },

  /* Вернувшийся на новый телефон: облако до карточки, в ожидании и после неё. */
  async cloud(b, ok) {
    const data = blob({ transactions: [tx('c1'), tx('c2', { categoryId: 'food' })] })
    for (const delay of [10, 700]) {
      const a = await open(b, { cloud: data, cloudDelay: delay, wait: 0 })
      let seen = 0
      for (let i = 0; i < 14; i++) { seen += (await a.card.count()) ? 1 : 0; await a.page.waitForTimeout(150) }
      await a.page.waitForTimeout(3000)
      ok(seen === 0 && (await a.mode()) === null, `облако через ${delay} мс — вопроса не было`, seen)
      ok(a.qs.length === 0, `облако через ${delay} мс — в /qs ничего`, a.qs)
      await a.ctx.close()
    }
    const a = await open(b, { cloud: data, cloudDelay: 6000, wait: 2400 })
    ok((await a.mode()) === 'ask', 'облако медленное — через полторы секунды вопрос показан')
    await a.page.waitForTimeout(5600)
    ok((await a.mode()) === null && (await a.page.getByText('Транспорт').count()) > 0, 'облако пришло — карточка ушла, записи на месте', await a.mode())
    await a.page.waitForTimeout(700)
    ok(a.qs.length === 0, 'медленное облако — в /qs ничего', a.qs)
    ok(a.errs.length === 0, 'ошибок нет', a.errs)
    return a
  },

  /* Бот прислал запись, пока открыта шторка: раньше обучение принимало её за свою и запиралось. */
  async bot(b, ok) {
    const a = await open(b)
    const { page } = a
    await a.cat('food').click(); await page.waitForTimeout(600)
    a.inbox.push(tx('bot_1'))
    // Бота спрашиваем не чаще раза в полминуты — переводим часы.
    await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 120_000; document.dispatchEvent(new Event('visibilitychange')) }); await page.waitForTimeout(1500)
    ok((await a.store()).transactions.length === 1, 'запись бота пришла при открытой шторке')
    ok(await a.sheet(), 'шторка открыта, набирать можно')
    await a.digits('55'); await a.save()
    const s = await a.saved()
    ok(s.transactions.length === 2 && (await a.mode()) === 'lit', 'своя запись тоже на месте, костёр горит', [s.transactions.length, await a.mode()])
    await a.ctx.close()
    const c = await open(b, { inbox: [tx('bot_2')], wait: 2500 })
    ok((await c.mode()) !== 'ask', 'записал боту до первого открытия — вопроса нет', await c.mode())
    ok(c.errs.length + a.errs.length === 0, 'ошибок нет', [...a.errs, ...c.errs])
    return c
  },

  /* Файл карточки не загрузился: приложение живо, «+» работает. */
  async chunk(b, ok) {
    const a = await open(b, { noChunk: true, wait: 4200 })
    ok((await a.hero()).length > 0 && (await a.mode()) === null, 'файл карточки не загрузился — Главная на месте', await a.hero())
    await a.page.locator('[data-tour="plus"]').click(); await a.page.waitForTimeout(900)
    await a.digits('12'); await a.page.locator('[data-tour="categories"] [data-cat="food"]').click(); await a.save()
    const s = await a.saved()
    ok(s.transactions[0]?.currency === 'RUB' && s.currency === 'RUB', 'записал через «+» — сразу в рублях, а не в долларах', [s.transactions[0]?.currency, s.currency])
    ok(a.loads === 1, 'страница не перезагружается по кругу', a.loads)
    return a
  },

  /* Регион не узнан: валюту спрашивает сама шторка, метку «спросили» без ответа не ставим. */
  async region(b, ok) {
    const a = await open(b, { tz: 'UTC', locale: 'ru', write: true })
    await a.cat('food').click(); await a.page.waitForTimeout(800)
    ok(await a.page.getByRole('button', { name: 'Другая валюта' }).isVisible(), 'регион не узнан — выбор валюты раскрыт')
    ok((await a.page.evaluate(() => localStorage.getItem('koshel:curAsked'))) === null, 'метки «валюту спросили» нет, пока не ответил')
    await a.page.locator('[data-tour="form"]').getByRole('button', { name: /EUR/ }).first().click()
    await a.digits('5'); await a.save()
    const s = await a.saved()
    ok(s.currency === 'EUR' && s.transactions[0].currency === 'EUR', 'выбрал евро — основная и в записи', [s.currency, s.transactions[0].currency])
    return a
  },

  /* Пример → «Начать своё»; своя запись прямо в примере. */
  async demo(b, ok) {
    const a = await open(b)
    const { page } = a
    await a.card.getByRole('button', { name: 'Посмотреть пример' }).click(); await page.waitForTimeout(900)
    ok((await a.mode()) === null && (await page.getByText('Демо-режим').count()) === 1, 'пример: карточки нет, плашка есть')
    await page.getByRole('button', { name: 'Начать своё' }).click(); await page.waitForTimeout(800)
    ok((await a.mode()) === 'ask', '«Начать своё» — назад к вопросу')
    await a.card.getByRole('button', { name: 'Посмотреть пример' }).click(); await page.waitForTimeout(700)
    await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(700)
    await page.locator('[data-tour="categories"] [data-cat="cafe"]').click(); await a.digits('120'); await a.save()
    const s = await a.saved()
    ok(s.demoMode === false && s.transactions.length === 1 && (await a.mode()) === 'lit', 'записал прямо в примере — пример выключен, костёр горит', [s.demoMode, await a.mode()])
    ok(/Демо выключено/.test(await a.text(page.locator('[data-toast]'))), 'тост говорит, куда делся пример')
    ok(a.errs.length === 0, 'ошибок нет', a.errs)
    return a
  },

  /* Настройки → «Как записать трату» и ?tour=1 — у человека с записями. */
  async replay(b, ok) {
    const preset = { ...OLD, [KEY]: blob({ transactions: [tx('o1'), tx('o2')] }) }
    const a = await open(b, { preset, write: true })
    const { page } = a
    ok((await a.mode()) === null, 'у постоянного пользователя карточки нет')
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(700)
    await page.getByRole('button', { name: 'Настройки' }).first().click(); await page.waitForTimeout(900)
    await page.getByText('Как записать трату').click(); await page.waitForTimeout(1200)
    ok((await a.mode()) === 'ask' && (await page.locator('[data-tour="tab-home"][aria-current=page]').count()) === 1, 'Настройки → «Как записать трату» — Главная с вопросом', await a.mode())
    ok(!(await a.card.getByRole('button', { name: 'Посмотреть пример' }).count()), 'примера и бота тут не предлагаем')
    ok(/Запись будет настоящей/.test(await a.text(a.card)), 'сказано, что запись настоящая')
    await a.cat('food').click(); await page.waitForTimeout(700)
    ok((await a.hint()) === 'Сколько ушло?', 'подсказка в шторке — как у новичка')
    await a.digits('33'); await a.save()
    ok((await a.mode()) === 'lit', 'записал — костёр горит')
    await a.card.getByRole('button', { name: 'Закрыть' }).click(); await page.waitForTimeout(500)
    ok((await a.mode()) === null && (await a.saved()).transactions.length === 3, 'закрыл — обычная Главная, записи целы')
    ok(a.qs.length === 0, 'в /qs повтор не идёт', a.qs)
    await a.ctx.close()
    const c = await open(b, { preset, url: '?tour=1', write: true })
    ok((await c.mode()) === 'ask', '?tour=1 — карточка сразу')
    await c.card.getByRole('button', { name: 'Закрыть' }).click(); await c.page.waitForTimeout(400)
    ok((await c.mode()) === null, 'и закрывается')
    ok(c.errs.length + a.errs.length === 0, 'ошибок нет', [...a.errs, ...c.errs])
    return c
  },

  /* Застрял в старом обучении (место 2.10–3.5): с записями — молча закрыто, без записей — вопрос. */
  async legacy(b, ok) {
    const a = await open(b, { preset: { [KEY]: blob({ transactions: [tx('o1')] }), 'koshel:qs': '{"v":3,"s":6,"ids":["o1"]}' } })
    ok((await a.mode()) === null && (await a.page.evaluate(() => localStorage.getItem('koshel:qs') === null && localStorage.getItem('koshel:onboarded') === '1')), 'старое обучение с записью — закрыто молча')
    await a.ctx.close()
    const c = await open(b, { preset: { [KEY]: blob({}), 'koshel:qs': '{"v":3,"s":2,"ids":[]}' } })
    ok((await c.mode()) === 'ask', 'старое обучение без записей — вопрос')
    return c
  },

  /* Разрешение Telegram дали через 9 секунд: раньше после восьми это считалось отказом. */
  async slow(b, ok) {
    const a = await open(b, { grant: [true, 9000] })
    await a.cat('food').click(); await a.page.waitForTimeout(700); await a.digits('5'); await a.save()
    await a.card.getByRole('button', { name: 'Напоминать' }).click(); await a.page.waitForTimeout(9600)
    ok((await a.saved()).remindersEnabled !== false && a.posts.at(-1)?.enabled === true, 'думал 9 секунд и разрешил — напоминания включены', a.posts)
    await a.ctx.close()
    const c = await open(b, { grant: [false, 60] })
    await c.cat('food').click(); await c.page.waitForTimeout(700); await c.digits('5'); await c.save()
    await c.card.getByRole('button', { name: 'Напоминать' }).click(); await c.page.waitForTimeout(500)
    ok((await c.saved()).remindersEnabled === false && !c.posts.some((p) => p.enabled), 'отказал в окне Telegram — тумблер честно выключен', c.posts)
    return c
  },

  /* Кто зовёт — строкой над костром. */
  async invite(b, ok) {
    const a = await open(b, { start: 'ref100_c', ref: { name: 'Святослав', level: 13 }, wait: 1800 })
    ok(/(Святослав зовёт|Тебя зовут) в Кошель|зовёт тебя в Кошель/.test(await a.text(a.card.locator('[data-invite]'))), 'пришёл по приглашению — видно, кто зовёт', await a.text(a.card))
    return a
  },

  /* Чужую валюту не трогаем; выбор в шторке при медленном облаке не меняет основную. */
  async currency(b, ok) {
    const a = await open(b, { preset: { 'koshel:onboarded': '1', 'koshel:lastVersion': '99.0.0', [KEY]: blob({ currency: 'USD', monthlyBudget: 500 }) } })
    await a.page.locator('[data-tour="tab-analytics"]').click(); await a.page.waitForTimeout(600)
    await a.page.locator('[data-tour="tab-home"]').click(); await a.page.waitForTimeout(500)
    ok((await a.saved()).currency === 'USD' && /\$/.test(await a.hero()), 'был здесь раньше с долларом — касание его не меняет', [(await a.store()).currency, await a.hero()])
    await a.ctx.close()
    const e = await open(b, { cloud: blob({ currency: 'USD', monthlyBudget: 500 }), wait: 2000 })
    await e.page.locator('[data-tour="tab-analytics"]').click(); await e.page.waitForTimeout(600)
    ok((await e.saved()).currency === 'USD' && e.qs.length === 0, 'копия с долларом приехала из облака — доллар и остался', [(await e.store()).currency, e.qs])
    await e.ctx.close()
    const c = await open(b, { cloud: blob({ currency: 'EUR', lastTxCurrency: 'EUR', transactions: [tx('c1', { currency: 'EUR' }), tx('c2', { currency: 'EUR' })] }), cloudDelay: 4200, wait: 1900 })
    await c.cat('').click(); await c.page.waitForTimeout(3200)
    await c.page.locator('[data-tour="amount"]').getByRole('button', { name: /Валюта/ }).click(); await c.page.waitForTimeout(300)
    await c.page.locator('[data-tour="form"]').getByRole('button', { name: /USD/ }).first().click(); await c.page.waitForTimeout(400)
    ok((await c.saved()).currency === 'EUR', 'облако пришло при открытой шторке — валюта траты основную не меняет', (await c.store()).currency)
    return c
  },

  /* Записал с Аналитики: чужой экран не прокручиваем, костёр загорается, когда вернулся. */
  async away(b, ok) {
    const a = await open(b, { width: 320, height: 568 })
    const { page } = a
    await page.locator('[data-tour="tab-analytics"]').click(); await page.waitForTimeout(700)
    await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(700)
    await a.digits('9'); await page.locator('[data-tour="categories"] [data-cat="food"]').click(); await a.save(1900)
    ok((await page.evaluate(() => scrollY)) === 0, 'Аналитика не уехала сама', await page.evaluate(() => scrollY))
    await page.locator('[data-tour="tab-home"]').click(); await page.waitForTimeout(1400)
    ok((await a.mode()) === 'lit', 'вернулся на Главную — костёр загорелся при нём')
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(700)
    await page.locator('[data-tour="tab-home"]').click(); await page.waitForTimeout(700)
    ok((await a.mode()) === null, 'ушёл и вернулся — карточки уже нет')
    await a.ctx.close()
    const c = await open(b, { cloudDown: true, wait: 5200 })
    ok((await c.mode()) === 'ask' && c.qs.length === 0, 'облако ответило ошибкой — вопрос есть, в воронку не идёт', c.qs)
    return c
  },

  /* Задумался на секунду посреди суммы: следующая цифра попадает в цифру, а не в категорию. */
  async pause(b, ok) {
    for (const [width, height] of [[320, 568], [360, 740]]) {
      const a = await open(b, { width, height })
      await a.cat('').click(); await a.page.waitForTimeout(800)
      const at = await a.keyAt('5')
      await a.digits('1'); await a.page.waitForTimeout(1900)
      await a.page.touchscreen.tap(...at); await a.page.waitForTimeout(300)
      const v = await a.page.evaluate(() => [document.querySelector('[data-tour="amount"]').dataset.value, document.querySelector('[data-tour="categories"]').dataset.value])
      ok(v[0] === '15' && v[1] === '', `${width}×${height}: «1», пауза, «5» — сумма 15`, v)
      await a.ctx.close()
    }
  },

  /* Экраны: 320×568, лежачий, светлая и en, «меньше движения». */
  async screens(b, ok) {
    for (const o of [{ n: '320', width: 320, height: 568 }, { n: '320-en-light', width: 320, height: 568, theme: 'light', lang: 'en', locale: 'en-US', preset: { [KEY]: blob({ themeMode: 'light' }) } }, { n: '375', width: 375, height: 667 }, { n: '320-invite', width: 320, height: 568, start: 'ref100_c' }, { n: 'font130', font: 130 }, { n: 'land', width: 640, height: 360, still: true }]) {
      const a = await open(b, o)
      const { page } = a
      const box = await page.evaluate(() => {
        const c = document.querySelector('[data-first-record]'), bar = document.querySelector('[data-tour="tab-home"]').closest('nav') || document.querySelector('[data-tour="plus"]')
        const cats = [...c.querySelectorAll('[data-first-cat]')].filter((e) => e.offsetParent)
        return { bottom: Math.max(...cats.map((e) => e.getBoundingClientRect().bottom)), bar: bar.getBoundingClientRect().top, small: cats.some((e) => e.getBoundingClientRect().width < 44 || e.getBoundingClientRect().height < 44), cut: cats.some((e) => e.scrollWidth > e.clientWidth + 1), side: document.documentElement.scrollWidth > innerWidth }
      })
      const words = await page.evaluate(() => { const s = document.querySelector('.fr-scene').getBoundingClientRect(), w = [...document.querySelectorAll('.fr-words > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()); return { top: Math.min(...w.map((x) => x.top)) - s.top, bottom: s.bottom - Math.max(...w.map((x) => x.bottom)) } })
      ok(words.top >= 0 && words.bottom >= 0, `${o.n}: слова внутри рисунка`, words)
      if (o.height > 400) ok(box.bottom <= box.bar + 1, `${o.n}: категории с подписями видны над панелью`, box)
      ok(!box.side && !box.small && !box.cut, `${o.n}: вбок не едет, цели ≥ 44 px, подписи целые`, box)
      await a.shot(`screen-${o.n}`)
      await a.cat('').scrollIntoViewIfNeeded(); await a.cat('').click(); await page.waitForTimeout(800)
      await a.digits('12'); await page.waitForTimeout(1500)
      const food = page.locator('[data-tour="categories"] [data-cat="transport"]')
      const f = await food.evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[data-cat]') === e })
      ok(f, `${o.n}: «На что?» — категории видны и нажимаются`)
      await a.shot(`screen-${o.n}-cat`)
      await food.click(); await page.waitForTimeout(300)
      await page.locator('[data-tour="save"]:visible').click(); await page.waitForTimeout(1900)
      ok((await a.mode()) === 'lit' && (await a.unlit()) === 0, `${o.n}: костёр горит`)
      const r = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('[data-first-record="lit"] .fr-body button')].map((e) => e.getBoundingClientRect()), toast = document.querySelector('[data-toast]')?.getBoundingClientRect()
        return { b: Math.max(...btn.map((x) => x.bottom)), t: toast?.top ?? innerHeight, top: document.querySelector('.fr-scene').getBoundingClientRect().top }
      })
      if (o.height > 400) ok(r.b <= r.t && r.top >= -4, `${o.n}: огонь и кнопки не закрыты тостом`, r)
      await a.shot(`screen-${o.n}-lit`)
      ok(a.errs.length === 0, `${o.n}: ошибок нет`, a.errs)
      await a.ctx.close()
    }
  },
}

;(async () => {
  const browser = await chromium.launch()
  const todo = Object.entries(parts).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY))
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let p; (p = todo.shift()); ) {
      const [name, run] = p
      const lines = []
      const ok = (c, m, extra) => { c ? passes++ : fails++; lines.push((c ? 'OK   ' : 'FAIL ') + name + ': ' + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra))) }
      try { const a = await run(browser, ok); await a?.ctx.close() } catch (e) { ok(false, 'сценарий сорвался', String(e.message).slice(0, 400)) }
      console.log(lines.join('\n'))
    }
  }))
  await browser.close()
  console.log(fails ? `упало ${fails} из ${fails + passes}` : `всё OK (${passes})`)
  process.exit(fails ? 1 : 0)
})()
