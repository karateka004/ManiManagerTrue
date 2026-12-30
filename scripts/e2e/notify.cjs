// Итог недели отдельно от напоминаний (2.16): тумблер в Настройках, карточка на Главной,
// три ответа на итоге обучения. Telegram и воркер подменены (vite preview :4180).
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots')
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }
const CORS = { 'Access-Control-Allow-Origin': '*' }

/**
 * days — в скольких разных днях записи (id с меткой момента создания, как у настоящих);
 * weekly — выбор итога на «сервере»; write — может ли бот писать; qs — место в обучении.
 */
async function app(browser, { days = 2, reminders = false, weekly = null, write = true, qs = null, theme = 'dark', width = 390 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: theme })
  const posts = []
  const server = { weekly, enabled: reminders, hour: null }
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const u = r.request().url()
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { ...CORS, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } })
    const body = JSON.parse(r.request().postData() || '{}')
    if (u.endsWith('/reminders/get')) return r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify({ ok: true, enabled: server.enabled, weekly: server.weekly, hour: server.hour }) })
    if (u.endsWith('/reminders')) {
      const { initData, ...rest } = body
      posts.push(rest)
      if (typeof rest.weekly === 'boolean') server.weekly = rest.weekly
      if (typeof rest.enabled === 'boolean') server.enabled = rest.enabled
      if ('hour' in rest) server.hour = rest.hour
      return r.fulfill({ contentType: 'application/json', headers: CORS, body: JSON.stringify({ ok: true, ...rest }) })
    }
    return r.fulfill({ contentType: 'application/json', headers: CORS, body: '{"ok":true}' })
  })
  await ctx.addInitScript(({ days, reminders, write, qs, theme }) => {
    if (!sessionStorage.getItem('__p')) {
      sessionStorage.setItem('__p', '1')
      const now = Date.now()
      // Записи «сегодня» и в прошлые дни; метка момента — хвост id (8 знаков base36).
      const tx = []
      for (let d = 0; d < Math.max(days, 1); d++) {
        const at = now - d * 86400e3 - 3600e3
        for (let k = 0; k < (qs ? 1 : 2); k++) tx.push({ id: 'c' + d + k + 'x' + (at - k * 60e3).toString(36), type: 'expense', amount: 120 + d, categoryId: 'food', date: new Date(at).toISOString() })
      }
      // «Итоги года» в конце декабря и в январе занимают место карточек — здесь они уже просмотрены.
      localStorage.setItem('koshel:year', String(new Date(now).getFullYear() - (new Date(now).getMonth() < 6 ? 1 : 0)))
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB', remindersEnabled: reminders, advent: [new Date().toLocaleDateString('sv')] }, version: 21 }))
      localStorage.setItem('koshel:seenVersion', '99.0.0')
      localStorage.setItem('koshel:curAsked', '1')
      if (qs) localStorage.setItem('koshel:qs', JSON.stringify({ v: 3, s: 8, ids: [tx[0].id] }))
      else { localStorage.setItem('koshel:onboarded', '1'); localStorage.setItem('koshel:tourDone', '1') }
    }
    const noop = () => {}
    window.__writeAsked = 0
    window.__links = []
    window.Telegram = { WebApp: {
      initData: 'user=%7B%22id%22%3A4242%7D&hash=x',
      initDataUnsafe: { user: { id: 4242, first_name: 'Тест', allows_write_to_pm: write } },
      platform: 'ios', version: '8.0', colorScheme: theme, themeParams: {},
      isVersionAtLeast: () => true,
      ready: noop, expand: noop, close: noop,
      setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
      disableVerticalSwipes: noop, enableVerticalSwipes: noop, enableClosingConfirmation: noop, disableClosingConfirmation: noop,
      onEvent: noop, offEvent: noop, openLink: noop, openTelegramLink: (u) => window.__links.push(u),
      showConfirm: (m, cb) => cb && cb(true),
      requestWriteAccess: (cb) => { window.__writeAsked++; setTimeout(() => cb && cb(true), 50) },
      HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
      BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
      MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
    } }
  }, { days, reminders, write, qs, theme })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForTimeout(1800)
  return { ctx, page, posts, server }
}
const mark = (page) => page.evaluate(() => localStorage.getItem('koshel:weekly'))
const remindersLocal = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('finance-mini-app:v1')).state.remindersEnabled)

;(async () => {
  const browser = await chromium.launch()
  const CARD = 'Присылать итог недели?'

  /* 1. Карточка по правилу → «Присылать». */
  {
    const { ctx, page, posts } = await app(browser)
    const card = page.getByText(CARD)
    ok(await card.count() === 1, 'карточка: напоминания выключены, записи в 2 днях, выбора нет')
    await page.screenshot({ path: path.join(SHOTS, 'notify-card.png') })
    await page.getByRole('button', { name: 'Присылать', exact: true }).click(); await page.waitForTimeout(600)
    ok(posts.length === 1 && posts[0].weekly === true && posts[0].enabled === undefined, '«Присылать» шлёт weekly: true, напоминания не трогает', posts)
    ok(await card.count() === 0 && (await mark(page)) === '1', 'карточка ушла, метка «1»')
    ok(await remindersLocal(page) === false, 'напоминания остались выключены')
    await page.reload(); await page.waitForTimeout(1500)
    ok(await card.count() === 0, 'после перезапуска не возвращается')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 2. «×» — навсегда, на сервер ничего. */
  {
    const { ctx, page, posts } = await app(browser, { theme: 'light', width: 320 })
    const card = page.getByText(CARD)
    ok(await card.count() === 1, '320 px, светлая — карточка есть')
    await page.screenshot({ path: path.join(SHOTS, 'notify-card-320-light.png') })
    await page.locator('.card', { hasText: CARD }).getByRole('button', { name: 'Скрыть' }).click(); await page.waitForTimeout(300)
    ok(await card.count() === 0 && (await mark(page)) === 'x' && posts.length === 0, '«×» — карточка ушла, метка «x», запроса нет', posts)
    await page.reload(); await page.waitForTimeout(1500)
    ok(await card.count() === 0, '«×» — после перезапуска нет')
    await ctx.close()
  }

  /* 3. Когда карточки нет. */
  for (const [name, opts] of [
    ['записи в одном дне', { days: 1 }],
    ['напоминания включены', { reminders: true }],
    ['выбор уже есть на сервере', { weekly: false }],
  ]) {
    const { ctx, page } = await app(browser, opts)
    ok(await page.getByText(CARD).count() === 0, name + ' — карточки нет')
    if (opts.weekly === false) ok((await mark(page)) === '0', 'выбор с сервера запомнен (метка «0»)')
    await ctx.close()
  }

  /* 4. Бот писать не может — сначала разрешение Telegram. */
  {
    const { ctx, page, posts } = await app(browser, { write: false })
    await page.getByRole('button', { name: 'Присылать', exact: true }).click(); await page.waitForTimeout(700)
    ok(await page.evaluate(() => window.__writeAsked) === 1 && posts.some((p) => p.weekly === true), 'сначала окно «разрешить писать», потом weekly: true', posts)
    await ctx.close()
  }

  /* 5а. Настройки → «Время напоминаний»: только при включённых, выбор уходит на сервер. */
  {
    const { ctx, page, posts } = await app(browser, { days: 1, reminders: true })
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(800)
    await page.getByRole('button', { name: /Настройки/ }).first().click(); await page.waitForTimeout(1000)
    const sel = page.locator('[data-reminder-hour] select')
    ok(await sel.count() === 1, 'строка «Время напоминаний» есть при включённых')
    ok((await sel.inputValue()) === '', 'по умолчанию — «Вечером, 18–21»')
    await sel.scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(SHOTS, 'notify-hour.png') })
    await sel.selectOption('20'); await page.waitForTimeout(600)
    ok(posts.some((p) => p.hour === 20) && (await page.evaluate(() => localStorage.getItem('koshel:remHour'))) === '20', 'выбор 20:00 ушёл на сервер и запомнен', posts)
    const box = await page.locator('[data-reminder-hour]').boundingBox()
    ok(box && box.x >= 0 && box.x + box.width <= 390, 'строка в экране', box)
    await page.getByRole('switch', { name: /Напоминания записывать/ }).first().click(); await page.waitForTimeout(600)
    ok(await sel.count() === 0, 'напоминания выключены — строки часа нет')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 5. Настройки → «Итог недели» — отдельный тумблер, при выключенных напоминаниях. */
  {
    const { ctx, page, posts } = await app(browser, { days: 1 })
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(800)
    await page.getByRole('button', { name: /Настройки/ }).first().click(); await page.waitForTimeout(1000)
    const row = page.getByRole('switch', { name: /Итог недели/ })
    ok(await row.count() === 1, 'строка «Итог недели» есть')
    ok(/По воскресеньям/.test(await row.innerText()), 'подпись — по воскресеньям', await row.innerText())
    ok((await row.getAttribute('aria-checked')) === 'false', 'напоминания выключены, выбора нет — выключен')
    await row.scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(SHOTS, 'notify-settings.png') })
    await row.click(); await page.waitForTimeout(600)
    ok(posts.length === 1 && posts[0].weekly === true && posts[0].enabled === undefined, 'включение шлёт только weekly: true', posts)
    ok((await row.getAttribute('aria-checked')) === 'true' && (await mark(page)) === '1', 'тумблер включён, метка «1»')
    const rem = page.getByRole('switch', { name: /Напоминания записывать/ }).first()
    ok((await rem.getAttribute('aria-checked')) === 'false', 'напоминания по-прежнему выключены')
    await row.click(); await page.waitForTimeout(600)
    ok(posts.length === 2 && posts[1].weekly === false && (await row.getAttribute('aria-checked')) === 'false', 'выключение шлёт weekly: false', posts)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 6. Итог обучения: три ответа, советы — кнопки. */
  const done = async (opts) => {
    const r = await app(browser, { days: 1, reminders: true, write: false, qs: true, ...opts })
    await r.page.waitForTimeout(800)
    return r
  }
  {
    const { ctx, page, posts } = await done()
    const sheet = page.locator('.tour-sheet')
    ok(/Ты в деле/.test(await sheet.innerText().catch(() => '')), 'итог обучения открыт', await page.locator('body').innerText().then((t) => t.slice(0, 200)))
    for (const b of ['Напоминать вечером', 'Только итог недели', 'Не нужно']) ok(await sheet.getByRole('button', { name: b, exact: true }).count() === 1, 'ответ «' + b + '»')
    ok(await sheet.getByRole('button', { name: /Напиши боту/ }).count() === 1 && await sheet.getByRole('button', { name: /Спроси ассистента/ }).count() === 1, 'советы бот и ассистент — кнопки')
    await page.screenshot({ path: path.join(SHOTS, 'notify-tour-done.png') })
    await sheet.getByRole('button', { name: 'Только итог недели', exact: true }).click(); await page.waitForTimeout(1200)
    ok(await page.evaluate(() => window.__writeAsked) === 1, '«Только итог недели» — окно «разрешить писать»')
    ok(posts.some((p) => p.weekly === true && p.enabled === false), 'на сервер — weekly: true и enabled: false', posts)
    ok(await remindersLocal(page) === false && (await mark(page)) === '1', 'напоминания выключены, итог — метка «1»')
    ok(await page.locator('.tour-sheet').count() === 0, 'итог закрыт')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }
  {
    const { ctx, page, posts } = await done()
    await page.locator('.tour-sheet').getByRole('button', { name: 'Не нужно', exact: true }).click(); await page.waitForTimeout(900)
    ok(await remindersLocal(page) === false && posts.every((p) => p.weekly === undefined) && (await mark(page)) === null, '«Не нужно» — напоминания выключены, итог не включён')
    await ctx.close()
  }
  {
    const { ctx, page, posts } = await done()
    await page.locator('.tour-sheet').getByRole('button', { name: 'Напоминать вечером', exact: true }).click(); await page.waitForTimeout(1200)
    ok(posts.some((p) => p.enabled === true) && posts.every((p) => p.weekly === undefined) && await remindersLocal(page) === true, '«Напоминать вечером» — напоминания включены', posts)
    await ctx.close()
  }
  {
    const { ctx, page } = await done({ theme: 'light', width: 320 })
    await page.screenshot({ path: path.join(SHOTS, 'notify-tour-done-320-light.png') })
    await page.locator('.tour-sheet').getByRole('button', { name: /Напиши боту/ }).click(); await page.waitForTimeout(900)
    ok((await page.evaluate(() => window.__links)).some((u) => /t\.me\//.test(u)) && await page.locator('.tour-sheet').count() === 0, '«Напиши боту» — чат с ботом, обучение закрыто')
    ok(await remindersLocal(page) === true, 'совет не трогает напоминания')
    await ctx.close()
  }

  await browser.close()
  console.log(fails ? `упало ${fails}` : 'всё OK'); process.exit(fails ? 1 : 0)
})()
