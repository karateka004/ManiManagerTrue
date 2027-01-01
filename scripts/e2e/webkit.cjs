// Движок Safari (WebKit — на нём Telegram на iPhone): все картинки экранов загружаются, рамки нарисованы, ошибок нет,
// двойное касание в меню карточки не проваливается. Остальные сценарии ходят в Chromium и такого не видят:
// 3.3–3.4 вышли с рамками, которых на iPhone не было, — адрес из CSS-переменной Safari ищет рядом со страницей.
// node scripts/e2e/webkit.cjs (vite preview :4180; BASE=… — другой адрес). Нет движка: npx playwright install webkit
const { webkit } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:4180/'
let n = 0, bad = 0
const ok = (c, name, d) => { n++; if (!c) bad++; console.log(c ? 'OK  ' : 'FAIL', name, c || d === undefined ? '' : JSON.stringify(d)) }
const ACTIVE = '.tab-panel:not([data-off])'

const app = async (browser, { theme = 'dark', xp = 9000, w = 390, h = 844 } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ru-RU' })
  const own = new URL(BASE).origin
  await ctx.route((u) => u.protocol === 'https:' && u.origin !== own, (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.addInitScript(({ theme, xp }) => {
    if (sessionStorage.getItem('seed')) return
    sessionStorage.setItem('seed', '1')
    for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:tourDone', '1'], ['koshel:lastVersion', '99.0.0'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:clarity', '0'], ['koshel:homeNudge', '1'], ['koshel:weekly', '1'], ['koshel:celebratedLevel', '30']]) localStorage.setItem(k, v)
    const tx = Array.from({ length: 40 }, (_, i) => ({ id: 'w' + i, type: 'expense', amount: 200 + i, categoryId: i % 3 ? 'food' : 'transport', date: new Date(Date.now() - (i + 1) * 4e7).toISOString(), currency: 'RUB' }))
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state: { transactions: tx, currency: 'RUB', lang: 'ru', themeMode: theme, coins: 900, bonusXp: xp, streak: { count: 1, best: 30, lastClaim: null }, owned: ['frame_gold', 'card_aurora'], equipped: { accent: 'accent_mint', frame: 'frame_gold', card: 'card_aurora', effect: 'effect_none', title: 'title_lvl3' }, prizes: [], advent: [], questStatus: {} } }))
  }, { theme, xp })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() === 'image') errs.push(r.status() + ' ' + r.url().split('/').slice(-2).join('/')) })
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  await page.waitForTimeout(900)
  return { ctx, page, errs }
}
/** Все адреса картинок, как их понял сам движок: фон, маска, рамка — и у псевдоэлементов; каждый обязан открыться картинкой. */
const pictures = (page) => page.evaluate(async () => {
  const urls = new Set()
  for (const el of document.querySelectorAll('*')) {
    if (el.tagName === 'IMG' && el.currentSrc) urls.add(el.currentSrc)
    for (const p of [null, '::before', '::after']) {
      const c = getComputedStyle(el, p)
      if (p && c.content === 'none') continue
      for (const v of [c.backgroundImage, c.webkitMaskImage, c.borderImageSource]) for (const m of (v || '').matchAll(/url\("([^"]+)"\)/g)) if (!/^(data:|blob:|#)/.test(m[1])) urls.add(m[1])
    }
  }
  const load = (u) => new Promise((done) => { const i = new Image(); i.onload = () => done(null); i.onerror = () => done(u.split('/').slice(-3).join('/')); i.src = u })
  return { total: urls.size, lost: (await Promise.all([...urls].map(load))).filter(Boolean) }
})
const scroll = async (page) => {
  for (let i = 0; i < 24; i++) {
    const end = await page.evaluate(() => { scrollBy(0, innerHeight * 0.9); return scrollY + innerHeight >= document.documentElement.scrollHeight - 2 })
    await page.waitForTimeout(140)
    if (end) break
  }
}

;(async () => {
  const browser = await webkit.launch().catch((e) => { console.log('Нет движка Safari: npx playwright install webkit\n' + e.message.split('\n')[0]); process.exit(1) })
  const look = async (page, name, least = 1) => { const r = await pictures(page); ok(r.total >= least && r.lost.length === 0, `${name}: картинки на месте (${r.total})`, r) }

  const walk = async (theme, size) => {
    const { ctx, page, errs } = await app(browser, { theme, ...size })
    const tag = theme === 'dark' ? 'тёмная' : 'светлая'
    await look(page, `Главная, ${tag}`)
    await page.locator('[data-tour="tab-analytics"]').click(); await page.waitForTimeout(700); await scroll(page)
    await look(page, `Аналитика, ${tag}`, 0)
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(700)
    await look(page, `Профиль, ${tag}`)
    await page.locator('[data-tour="tab-rewards"]').click(); await page.waitForTimeout(900); await scroll(page)
    await look(page, `«Прогресс», ${tag}`, 5)
    await page.evaluate(() => scrollTo(0, 0))
    await page.locator(ACTIVE).getByRole('button', { name: /Путь/ }).first().click()
    await page.waitForSelector(`${ACTIVE} [data-path]`); await page.waitForTimeout(700)
    await look(page, `«Путь», ${tag}`, 20)
    await page.locator(ACTIVE).getByRole('button', { name: 'Назад' }).first().click(); await page.waitForTimeout(600)
    await page.locator(ACTIVE).getByRole('button', { name: /Магазин/ }).first().click(); await page.waitForTimeout(900)
    // Полки дорисовываются порциями: листаем, пока рамки не встанут.
    for (let i = 0; i < 12 && (await page.locator(`${ACTIVE} .frame-ring`).count()) < 15; i++) { await scroll(page); await page.waitForTimeout(400) }
    await look(page, `Магазин, ${tag}`, 30)
    const rings = await page.evaluate(() => [...document.querySelectorAll('.tab-panel:not([data-off]) .frame-ring')].map((e) => [e.dataset.ring, getComputedStyle(e, '::before').backgroundImage]))
    const flat = rings.filter(([, bg]) => !/url\(/.test(bg)).map(([id]) => id)
    ok(rings.length >= 15 && flat.length <= 1, `рамки Магазина нарисованы (${rings.length}), ${tag}`, { all: rings.length, flat })
    ok(errs.length === 0, `ошибок нет, ${tag}`, [...new Set(errs)].slice(0, 6))
    await ctx.close()
  }
  const twice = async () => {
    for (const gap of [40, 90]) {
      const { ctx, page } = await app(browser)
      const c = await page.locator('.hero-surface[role=button]').boundingBox()
      await page.waitForTimeout(1200)
      await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height - 24); await page.waitForTimeout(700)
      const e = await page.getByRole('menuitem', { name: 'Расход' }).boundingBox()
      await page.touchscreen.tap(e.x + 40, e.y + 20); await page.waitForTimeout(gap); await page.touchscreen.tap(e.x + 40, e.y + 20)
      await page.waitForTimeout(1300)
      const sheets = await page.locator('[aria-modal=true]').count()
      ok(sheets === 1, `двойное касание «Расход» (${gap} мс) — открыта одна шторка`, sheets)
      await ctx.close()
    }
  }
  await Promise.all([walk('dark'), walk('light', { w: 320, h: 568 })])
  await twice()
  await browser.close()
  console.log(bad ? `${bad} FAIL из ${n}` : `всё OK (${n})`)
  process.exit(bad ? 1 : 0)
})().catch((e) => { console.log('FAIL', e.message); process.exit(1) })
