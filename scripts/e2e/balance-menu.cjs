// Меню карточки баланса (vite preview :4180): касание открывает, повторное, мимо, Escape и уход на другую вкладку
// закрывают; «Расход» и «Доход» — шторка с нужным видом; смена карточки на месте; «Сверить»; «В Магазин»;
// новичку без записей — сразу шторка; 320 px, светлая, английский, «меньше движения», двойное касание.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0, n = 0
const ok = (c, m, extra) => { n++; if (!c) fails++; if (!c || process.env.V) console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra))) }
const OWNED = ['card_newyear', 'card_aurora', 'card_onyx']

async function app(browser, { w = 390, h = 844, theme = 'dark', lang = 'ru', tx = 12, two = false, motion = 'no-preference', cut = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, colorScheme: theme, reducedMotion: motion })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route(/workers\.dev/, (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(({ theme, lang, tx, two, OWNED }) => {
    if (sessionStorage.getItem('__p')) return
    sessionStorage.setItem('__p', '1')
    for (const k of ['onboarded', 'curAsked', 'remindAsked', 'tourDone', 'year']) localStorage.setItem('koshel:' + k, '1')
    localStorage.setItem('koshel:lastVersion', '99.0.0')
    localStorage.setItem('koshel:rates', JSON.stringify({ at: Date.now(), usd: { USD: 1, EUR: 0.9, UAH: 42 } }))
    const list = Array.from({ length: tx }, (_, i) => ({ id: 'a' + i, type: i ? 'expense' : 'income', amount: i ? 10 : 500, categoryId: i ? 'food' : 'salary', date: new Date().toISOString(), note: '', currency: two && i === 1 ? 'UAH' : 'EUR' }))
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions: list, currency: 'EUR', lang, themeMode: theme, owned: OWNED, equipped: { accent: 'accent_mint', title: 'title_newbie', frame: 'frame_none', card: 'card_newyear', effect: 'effect_none' } } }))
  }, { theme, lang, tx, two, OWNED })
  if (cut) await ctx.route(/BalanceMenu-.*\.js/, (r) => r.abort())
  const p = await ctx.newPage()
  p.errs = []
  p.on('pageerror', (e) => p.errs.push(e.message))
  await p.goto(BASE)
  await p.locator('.hero-surface[role=button]').first().waitFor()
  await p.waitForTimeout(900)
  return p
}
const hero = (p) => p.locator('.hero-surface[role=button]').first()
const tap = (p) => hero(p).click({ position: { x: 90, y: 40 } })
/** Меню доехало: иначе Playwright перед нажатием подкручивает страницу, а от прокрутки меню закрывается. */
const settled = (p) => p.locator('[data-balance-menu]').waitFor().then(() => p.waitForTimeout(600))
const menu = (p) => p.locator('[data-balance-menu]')
const gone = (p) => menu(p).waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false)
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('finance-mini-app:v1')).state)
const sheet = (p) => p.locator('[aria-modal=true]').filter({ has: p.locator('[data-tour="keypad"]') })

const SCENES = [
  async (b) => {
    const p = await app(b)
    ok((await hero(p).getAttribute('aria-haspopup')) === 'menu' && (await hero(p).getAttribute('aria-expanded')) === 'false', 'карточка объявляет меню')
    ok((await p.getByText('Сверить', { exact: true }).count()) === 0, 'на рисунке карточки кнопок нет')
    await tap(p); await menu(p).waitFor()
    ok((await hero(p).getAttribute('aria-expanded')) === 'true', 'касание — меню открыто')
    ok((await p.getByRole('menuitem').allTextContents()).join('|').startsWith('Расход|Доход|Сменить карточку'), 'пункты по порядку', await p.getByRole('menuitem').allTextContents())
    await p.waitForTimeout(450)
    const [c, m] = [await hero(p).boundingBox(), await menu(p).boundingBox()]
    ok(m.y >= c.y + c.height && m.y - c.y - c.height < 16 && Math.abs(m.x - c.x) < 1 && Math.abs(m.width - c.width) < 1, 'меню сразу под карточкой, той же ширины', { c, m })
    await tap(p); ok(await gone(p), 'повторное касание карточки закрывает')
    await tap(p); await menu(p).waitFor(); await p.mouse.click(195, 30); ok(await gone(p), 'касание мимо закрывает')
    ok((await p.locator('[aria-modal=true]').count()) === 0, 'касание мимо ничего под меню не открыло')
    await tap(p); await menu(p).waitFor(); await p.keyboard.press('Escape'); ok(await gone(p), 'Escape закрывает')
    ok(await p.evaluate(() => document.activeElement?.matches('.hero-surface[role=button]')), 'фокус вернулся карточке')
    await p.keyboard.press('Enter'); await menu(p).waitFor()
    ok(await p.evaluate(() => document.activeElement?.getAttribute('role') === 'menuitem'), 'с клавиатуры фокус — в меню')
    await p.keyboard.press('ArrowDown')
    ok((await p.evaluate(() => document.activeElement?.textContent)) === 'Доход', 'стрелка ведёт дальше')
    await p.keyboard.press('Escape'); await gone(p)
    await tap(p); await tap(p); await tap(p); await p.waitForTimeout(600)
    ok((await menu(p).count()) === 1, 'три быстрых касания — открыто, не зависло')
    await tap(p); await gone(p)
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b)
    await tap(p); await settled(p); await p.getByRole('menuitem', { name: 'Сменить карточку' }).click(); await p.waitForTimeout(450)
    const radios = p.getByRole('menuitemradio')
    ok((await radios.count()) >= OWNED.length && (await p.locator('[data-cover="card_newyear"]').getAttribute('aria-checked')) === 'true', 'свои карточки, надетая отмечена', await radios.allTextContents())
    await p.locator('[data-cover="card_aurora"]').click(); await p.waitForTimeout(900)
    ok(/skin-aurora/.test(await hero(p).getAttribute('class')) && (await menu(p).count()) === 1, 'карточка сменилась сразу, меню открыто')
    ok((await state(p)).equipped.card === 'card_aurora', 'выбор сохранён')
    await p.reload(); await hero(p).waitFor(); await p.waitForTimeout(500)
    ok(/skin-aurora/.test(await hero(p).getAttribute('class')), 'после перезапуска — та же карточка')
    await tap(p); await settled(p); await p.getByRole('menuitem', { name: 'Сменить карточку' }).click(); await p.waitForTimeout(400)
    await p.getByRole('menuitem', { name: /В Магазин/ }).click(); await p.waitForTimeout(1500)
    const shelf = await p.evaluate(() => document.getElementById('shop-card')?.getBoundingClientRect().top)
    ok(shelf > -20 && shelf < 200, '«В Магазин» — сразу к обложкам', shelf)
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b)
    for (const [name, go] of [['Расход', 'Записать расход'], ['Доход', 'Записать доход']]) {
      await tap(p); await settled(p); await p.getByRole('menuitem', { name }).click()
      await sheet(p).waitFor(); await p.waitForTimeout(600)
      ok((await sheet(p).getByRole('button', { name: go }).count()) === 1, `«${name}» — шторка «${go}»`)
      ok((await menu(p).count()) === 0, `«${name}» — меню ушло`)
      await sheet(p).getByRole('button', { name: 'Закрыть' }).click(); await p.waitForTimeout(700)
    }
    await tap(p); await settled(p); await p.getByRole('menuitem', { name: 'Сверить баланс' }).click(); await p.waitForTimeout(900)
    ok(await p.locator('[aria-modal=true]').getByText('По записям').isVisible(), '«Сверить баланс» — шторка сверки')
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b, { tx: 0 })
    await tap(p); await sheet(p).waitFor()
    ok((await menu(p).count()) === 0, 'новичок без записей — сразу шторка записи, без меню')
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b, { w: 320, h: 568, theme: 'light', lang: 'en', two: true, motion: 'reduce' })
    await tap(p); await menu(p).waitFor(); await p.waitForTimeout(500); await p.getByRole('menuitem', { name: 'Change card' }).click(); await p.waitForTimeout(500)
    const m = await menu(p).boundingBox()
    ok(m.y >= 0 && m.y + m.height <= 568 && m.x >= 0 && m.x + m.width <= 320, '320×568: меню с лентой целиком на экране', m)
    ok((await p.evaluate(() => document.documentElement.scrollWidth)) <= 320, 'страница вбок не едет')
    ok((await p.getByRole('menuitem').first().evaluate((e) => e.getAnimations().length)) === 0, '«меньше движения» — без анимаций')
    await p.mouse.click(160, 8); ok(await gone(p), 'закрывается')
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b, { two: true })
    const line = p.locator('[data-total-main]')
    ok(await line.isVisible(), 'строка «Все валюты» есть')
    const r = await p.evaluate(() => { const h = document.querySelector('.hero-surface[role=button]'); return { cb: getComputedStyle(h).getPropertyValue('--cb').trim(), cf: getComputedStyle(h).getPropertyValue('--cf').trim(), border: getComputedStyle(document.querySelector('[data-total-main]')).borderTopWidth } })
    ok(r.cb === '2.75rem' && r.cf && r.border === '0px', 'рисунок поднят и тает в цвет карты, черты нет', r)
    await tap(p); await menu(p).waitFor(); await p.evaluate(() => [...document.querySelectorAll('nav button, [role=tab]')].find((x) => /Аналитика/.test(x.textContent))?.click()); await p.waitForTimeout(900)
    ok((await menu(p).count()) === 0, 'ушли на другую вкладку — меню закрыто')
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  // Нашла приёмка 3.4: поворот, дрожащий палец, клавиатура, прокрутка, оборванная загрузка.
  async (b) => {
    const p = await app(b, { two: true })
    await tap(p); await settled(p); await p.getByRole('menuitem', { name: 'Сменить карточку' }).click(); await p.waitForTimeout(450)
    await p.setViewportSize({ width: 640, height: 360 }); await p.waitForTimeout(600)
    const m = await menu(p).boundingBox()
    ok(m.y >= 0 && m.y + m.height <= 360, 'повернули экран — меню целиком на нём', m)
    await p.keyboard.press('Escape'); await gone(p)
    await hero(p).scrollIntoViewIfNeeded()
    const c = await hero(p).boundingBox(), x = c.x + c.width / 2, y = Math.min(c.y + c.height - 24, 250) // выше нижней панели
    await p.touchscreen.tap(x, y); await p.waitForTimeout(250); await p.touchscreen.tap(x, y); await p.waitForTimeout(700)
    ok((await menu(p).count()) === 0 && (await p.locator('[aria-modal=true]').count()) === 0, 'низкий экран: второе касание в ту же точку закрывает, пункт не жмёт')
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400)
    // Второе касание может попасть в клавиши шторки — каждый раз начинаем с чистой страницы.
    for (const gap of [15, 40, 90]) {
      await tap(p); await p.waitForTimeout(500)
      const e = await p.getByRole('menuitem', { name: 'Расход' }).boundingBox()
      await p.touchscreen.tap(e.x + 40, e.y + 20); await p.waitForTimeout(gap); await p.touchscreen.tap(e.x + 40, e.y + 20); await p.waitForTimeout(900)
      ok(await sheet(p).count() === 1, `двойное касание «Расход» (${gap} мс) — шторка одна и открыта`)
      await p.reload(); await hero(p).waitFor(); await p.waitForTimeout(900)
    }
    await hero(p).focus(); await p.keyboard.down('Enter'); await p.keyboard.down('Enter'); await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); await p.waitForTimeout(500)
    ok((await menu(p).count()) === 1 && (await p.locator('[aria-modal=true]').count()) === 0, 'Enter удержан — меню открыто, пункт не нажат')
    await p.keyboard.press('Tab'); await gone(p)
    ok(await p.evaluate(() => document.activeElement?.matches('.hero-surface[role=button]')), 'Tab закрывает, фокус на карточке')
    await p.setViewportSize({ width: 390, height: 500 }); await p.waitForTimeout(300)
    await tap(p); await menu(p).waitFor(); await p.evaluate(() => window.scrollBy(0, 60))
    ok(await gone(p), 'страницу прокрутили — меню закрылось')
    ok(!p.errs.length, 'ошибок нет', p.errs)
  },
  async (b) => {
    const p = await app(b, { cut: true })
    await tap(p); await p.waitForTimeout(1500)
    ok(await sheet(p).count() === 1, 'файл меню не загрузился — касание открывает запись')
  },
]
;(async () => {
  const browser = await chromium.launch()
  const res = await Promise.allSettled(SCENES.map((s) => s(browser)))
  res.forEach((r, i) => r.status === 'rejected' && ok(false, 'сцена ' + (i + 1) + ' упала', String(r.reason).slice(0, 400)))
  await browser.close()
  console.log(fails ? `\n${fails} FAIL из ${n}` : `всё OK (${n})`)
  process.exit(fails ? 1 : 0)
})()
