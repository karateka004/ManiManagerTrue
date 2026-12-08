// Общий итог по курсу на карточке баланса (vite preview :4180), воркер подменён.
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }

async function app(browser, { rates = true, multi = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  let asked = 0
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  await ctx.route('**/koshel-worker**', (r) => {
    if (r.request().url().endsWith('/rates')) {
      asked++
      return rates
        ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, at: Date.now(), usd: { USD: 1, EUR: 0.5, RUB: 100 } }) })
        : r.fulfill({ status: 503, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":false}' })
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  await ctx.addInitScript(({ multi }) => {
    const now = new Date()
    const at = (h) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), h).toISOString()
    const tx = [
      { id: 'a', type: 'income', amount: 1000, categoryId: 'salary', date: at(1), currency: 'EUR' },
      { id: 'b', type: 'expense', amount: 200, categoryId: 'food', date: at(2), currency: 'EUR' },
      ...(multi ? [{ id: 'c', type: 'expense', amount: 5000, categoryId: 'food', date: at(3), currency: 'RUB' }, { id: 'd', type: 'income', amount: 100, categoryId: 'salary', date: at(3), currency: 'USD' }] : []),
    ]
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'EUR', remindersEnabled: false }, version: 20 }))
    for (const k of ['koshel:onboarded', 'koshel:tourDone', 'koshel:curAsked']) localStorage.setItem(k, '1')
    localStorage.setItem('koshel:seenVersion', '99.0.0')
  }, { multi })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE); await page.waitForTimeout(2600)
  return { ctx, page, asked: () => asked }
}

;(async () => {
  const browser = await chromium.launch()
  {
    // 800 € − 5000 ₽ (= 25 €) + 100 $ (= 50 €) = 825 €
    const { ctx, page, asked } = await app(browser)
    const total = page.locator('[data-total-main]')
    const text = (await total.textContent().catch(() => '')) ?? ''
    ok(/≈/.test(text) && /825/.test(text) && /€/.test(text), 'несколько валют: «≈ 825 €» по курсу', text)
    ok(/Все валюты, курс на/.test(text), 'подпись с датой курса', text)
    ok(asked() === 1, 'курсы запрошены один раз', asked())
    await page.screenshot({ path: path.join(__dirname, 'shots', 'rates.png') })
    await page.reload(); await page.waitForTimeout(1500)
    ok(asked() === 1 && /825/.test((await total.textContent()) ?? ''), 'после перезапуска — из сохранённого, без сети', asked())
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }
  {
    const { ctx, page, asked } = await app(browser, { multi: false })
    ok(await page.locator('[data-total-main]').count() === 0 && asked() === 0, 'одна валюта: итога нет и курсы не запрашиваются', asked())
    await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { rates: false })
    ok(await page.locator('[data-total-main]').count() === 0, 'курсы недоступны: валюты по отдельности, как раньше')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `упало ${fails}` : 'всё OK'); process.exit(fails ? 1 : 0)
})()
