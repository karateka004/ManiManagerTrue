// «Поделиться в истории» (vite preview :4180): Telegram 7.8+ подменён, воркер подменён.
// Проверяет: кнопка в Профиле, картинка — JPEG 1080×1920 без сумм в запросе,
// вызов shareToStory с адресом воркера и ссылкой на бота; старый Telegram — кнопки нет.
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')
const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }

async function app(browser, { version = '8.0', lang = 'ru' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const posted = []
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  await ctx.route('**/koshel-worker**', async (r) => {
    const u = r.request().url()
    if (u.endsWith('/story')) {
      posted.push(JSON.parse(r.request().postData()))
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, url: 'https://koshel-worker.karateka004.workers.dev/story/' + 'a'.repeat(32) + '.jpg' }) })
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  await ctx.addInitScript(({ version, lang }) => {
    const y = new Date().getFullYear()
    const cats = ['food', 'cafe', 'transport', 'home', 'clothes', 'health']
    const tx = []
    for (let i = 0; i < 140; i++) {
      const d = new Date(y, Math.min(new Date().getMonth(), i % 12), 1 + (i % 27), 12)
      if (d > new Date()) continue
      tx.push({ id: 'c' + i, type: 'expense', amount: 77777 + i * 13, categoryId: cats[(i * i) % cats.length], date: d.toISOString() })
    }
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB', lang, remindersEnabled: false, streak: { count: 3, best: 21, lastClaim: null } }, version: 20 }))
    for (const k of ['koshel:onboarded', 'koshel:tourDone']) localStorage.setItem(k, '1')
    localStorage.setItem('koshel:seenVersion', '99.0.0')
    localStorage.setItem('koshel:homeNudge', '{"done":1}'); localStorage.setItem('koshel:chNudge', '{"s":"in"}')
    window.__story = []
    window.Telegram = { WebApp: {
      ready() {}, expand() {}, close() {}, themeParams: {}, colorScheme: 'dark', setHeaderColor() {}, setBackgroundColor() {},
      onEvent() {}, offEvent() {}, HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} },
      MainButton: { show() {}, hide() {}, enable() {}, disable() {}, onClick() {}, offClick() {}, setParams() {} },
      BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
      platform: 'ios', version, initData: 'signed', initDataUnsafe: { user: { id: 7, first_name: 'T', allows_write_to_pm: true } },
      openLink() {}, openTelegramLink() {}, isVersionAtLeast: (v) => parseFloat(version) >= parseFloat(v),
      shareToStory(url, params) { window.__story.push({ url, params }) },
    } }
  }, { version, lang })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE); await page.waitForTimeout(1500)
  await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(900)
  return { ctx, page, posted }
}

;(async () => {
  const browser = await chromium.launch()
  for (const lang of ['ru', 'en']) {
    const { ctx, page, posted } = await app(browser, { lang })
    const btn = page.locator('.tab-panel:not([data-off])').getByRole('button', { name: lang === 'ru' ? 'Поделиться в истории' : 'Share to story' })
    ok(await btn.count() === 1, `${lang}: кнопка в Профиле`)
    await btn.scrollIntoViewIfNeeded(); await btn.click(); await page.waitForTimeout(2500)
    const img = posted[0]?.image ? Buffer.from(posted[0].image, 'base64') : null
    ok(!!img && img[0] === 0xff && img[1] === 0xd8 && img.length > 30000 && img.length < 700000, `${lang}: воркеру ушёл JPEG разумного размера`, img?.length)
    ok(posted[0]?.initData === 'signed' && Object.keys(posted[0]).length === 2, `${lang}: в запросе только подпись и картинка`)
    if (img) fs.writeFileSync(path.join(OUT, `story-${lang}.jpg`), img)
    const call = (await page.evaluate(() => window.__story))[0]
    ok(call?.url.includes('/story/') && /startapp=ref7_s\b/.test(call.params.text) && call.params.widget_link.url.includes('TrueManiManager_Bot'), `${lang}: shareToStory с адресом и ссылкой на бота`, call)
    ok(!/77\s?777|\d{5,}/.test(call?.params.text ?? ''), `${lang}: в подписи нет сумм`, call?.params.text)
    ok(page.errs.length === 0, `${lang}: ошибок нет`, page.errs)
    await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { version: '7.7' })
    ok(await page.getByRole('button', { name: 'Поделиться в истории' }).count() === 0, 'Telegram 7.7 — кнопки нет')
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `упало ${fails}` : 'всё OK'); process.exit(fails ? 1 : 0)
})()
