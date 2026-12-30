// Проверка карточки «на главный экран»: Telegram 8.0 подменён.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }
async function app(browser, { status = 'missed', n = 6, version = '8.0' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  await ctx.route('**/koshel-worker**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"updates":true}' }))
  await ctx.addInitScript(({ status, n, version }) => {
    const now = Date.now()
    // Окошко адвента за сегодня открыто: в декабре его карточка идёт раньше этой (одна за раз).
    const tx = Array.from({ length: n }, (_, i) => ({ id: 'c' + i, type: 'expense', amount: 100 + i, categoryId: 'food', date: new Date(now - i * 3600e3).toISOString() }))
    // «Итоги года» в конце декабря и в январе занимают место карточек — здесь они уже просмотрены.
    localStorage.setItem('koshel:year', String(new Date(now).getFullYear() - (new Date(now).getMonth() < 6 ? 1 : 0)))
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB', remindersEnabled: false, advent: [new Date().toLocaleDateString('sv')] }, version: 20 }))
    localStorage.setItem('koshel:onboarded', '1'); localStorage.setItem('koshel:tourDone', '1'); localStorage.setItem('koshel:seenVersion', '99.0.0')
    const ev = {}
    window.__added = 0
    window.Telegram = { WebApp: {
      ready() {}, expand() {}, close() {}, themeParams: {}, colorScheme: 'dark', setHeaderColor() {}, setBackgroundColor() {},
      onEvent(e, cb) { (ev[e] ||= []).push(cb) }, offEvent(e, cb) { ev[e] = (ev[e] || []).filter((x) => x !== cb) },
      HapticFeedback: { impactOccurred() {}, notificationOccurred() {}, selectionChanged() {} },
      MainButton: { show() {}, hide() {}, enable() {}, disable() {}, onClick() {}, offClick() {}, setParams() {} },
      BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
      platform: 'ios', version, initData: 'x', initDataUnsafe: { user: { id: 7, first_name: 'T', allows_write_to_pm: true } },
      openLink() {}, openTelegramLink() {}, isVersionAtLeast: (v) => parseFloat(version) >= parseFloat(v),
      checkHomeScreenStatus(cb) { setTimeout(() => cb(status), 50) },
      addToHomeScreen() { window.__added++; setTimeout(() => (ev.homeScreenAdded || []).slice().forEach((f) => f()), 100) },
    } }
  }, { status, n, version })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE); await page.waitForTimeout(1800)
  return { ctx, page }
}
;(async () => {
  const browser = await chromium.launch()
  {
    const { ctx, page } = await app(browser)
    const card = page.getByText('Кошель — на главный экран')
    ok(await card.count() === 1, 'карточка показана (5+ записей, ярлыка нет)', await page.locator('body').innerText().then((t) => t.slice(0, 300)))
    await page.screenshot({ path: require('path').join(__dirname, 'shots', 'home-icon.png') })
    await page.getByRole('button', { name: 'Добавить иконку' }).click(); await page.waitForTimeout(500)
    ok(await page.evaluate(() => window.__added) === 1 && await card.count() === 0, 'нажатие зовёт Telegram, после добавления карточка ушла')
    ok(/"done":1/.test(await page.evaluate(() => localStorage.getItem('koshel:homeNudge'))), 'метка «готово»')
    await page.reload(); await page.waitForTimeout(1500)
    ok(await card.count() === 0, 'после перезапуска не возвращается')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }
  for (const [name, opts] of [['ярлык уже стоит', { status: 'added' }], ['телефон не умеет', { status: 'unsupported' }], ['старый Telegram', { version: '7.9' }], ['мало записей', { n: 3 }]]) {
    const { ctx, page } = await app(browser, opts)
    ok(await page.getByText('Кошель — на главный экран').count() === 0, name + ' — карточки нет')
    await ctx.close()
  }
  {
    const { ctx, page } = await app(browser)
    await page.getByRole('button', { name: 'Скрыть' }).first().click(); await page.waitForTimeout(300)
    await page.reload(); await page.waitForTimeout(1500)
    ok(await page.getByText('Кошель — на главный экран').count() === 0, '«×» — пауза, после перезапуска нет')
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `упало ${fails}` : 'всё OK'); process.exit(fails ? 1 : 0)
})()
