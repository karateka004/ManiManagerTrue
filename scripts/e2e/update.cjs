// Автообновление сборки (lib/updateCheck) на vite preview :4180: новая сборка → одна перезагрузка в спокойный
// момент; после касания, при открытой шторке и повторно — нет; та же сборка — ничего.
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }
const html = fs.readFileSync(path.join(__dirname, '../../dist/index.html'), 'utf8')
const NEWER = html.replace(/assets\/index-[\w-]+\.js/, 'assets/index-NEWBUILD1.js')

async function open(browser, { newer, seed = true }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  const state = { newer, asked: 0 }
  await ctx.route((u) => u.search.startsWith('?v='), (r) => { state.asked++; return r.fulfill({ body: state.newer ? NEWER : html, contentType: 'text/html' }) })
  if (seed) await ctx.addInitScript(() => {
    if (localStorage.getItem('koshel:onboarded')) return
    const tx = [{ id: 'a', type: 'expense', amount: 300, categoryId: 'food', date: new Date().toISOString() }]
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB' }, version: 21 }))
    for (const k of ['koshel:onboarded', 'koshel:tourDone', 'koshel:curAsked']) localStorage.setItem(k, '1')
    localStorage.setItem('koshel:seenVersion', '99.0.0')
  })
  const page = await ctx.newPage()
  let loads = 0
  page.on('load', () => loads++)
  await page.goto(BASE)
  return { ctx, page, state, loads: () => loads }
}
const resume = (page) => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  document.dispatchEvent(new Event('visibilitychange'))
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  document.dispatchEvent(new Event('visibilitychange'))
})

;(async () => {
  const browser = await chromium.launch()

  { // Та же сборка.
    const { ctx, page, state, loads } = await open(browser, { newer: false })
    await page.waitForTimeout(3500)
    ok(state.asked === 1 && loads() === 1, 'та же сборка: один запрос, перезагрузки нет', { asked: state.asked, loads: loads() })
    await resume(page); await page.waitForTimeout(800)
    ok(state.asked === 1, 'возврат раньше чем через 10 минут — второго запроса нет', state.asked)
    await ctx.close()
  }
  { // Новая сборка при запуске.
    const { ctx, page, state, loads } = await open(browser, { newer: true })
    await page.waitForTimeout(4500)
    ok(loads() === 2, 'новая сборка: одна перезагрузка', loads())
    ok(await page.evaluate(() => sessionStorage.getItem('koshel:updTried')) === 'index-NEWBUILD1.js', 'попытка запомнена')
    await resume(page); await page.waitForTimeout(1500)
    ok(loads() === 2, 'сеть отдала прежний index — второй раз не перезагружаемся', loads())
    ok(await page.locator('[data-tour="balance"]').count() === 1, 'приложение живо после перезагрузки')
    await ctx.close()
  }
  { // Вернулись с открытой шторкой — ждём; закрыли её касанием — ждём следующего возврата.
    const { ctx, page, state, loads } = await open(browser, { newer: false })
    await page.waitForTimeout(2500)
    state.newer = true
    await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 11 * 60_000 })
    await page.locator('[data-tour="plus"]').tap(); await page.waitForTimeout(900)
    await resume(page); await page.waitForTimeout(1200)
    ok(loads() === 1 && state.asked === 2, 'новая сборка, но открыта шторка — не перезагружаемся', { loads: loads(), asked: state.asked })
    await resume(page); await page.waitForTimeout(800)
    ok(loads() === 1, 'возврат при открытой шторке — всё ещё нет', loads())
    await page.keyboard.press('Escape'); await page.waitForTimeout(900)
    ok(loads() === 1, 'закрыли шторку (касались экрана) — без перезагрузки посреди работы', loads())
    await resume(page); await page.waitForTimeout(1500)
    ok(loads() === 2, 'следующий возврат, всё закрыто — перезагрузка', loads())
    await ctx.close()
  }
  { // Новичок на Главной с вопросом: терять нечего — новая сборка ставится как у всех, вопрос на месте.
    const { ctx, page, loads } = await open(browser, { newer: true, seed: false })
    await page.waitForTimeout(4500)
    ok(loads() <= 2 && await page.locator('[data-first-record]').count() === 1, 'перезагрузка не больше одной, вопрос про первую трату на месте', loads())
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `упало: ${fails}` : 'всё OK')
  process.exit(fails ? 1 : 0)
})()
