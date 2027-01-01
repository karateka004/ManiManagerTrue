// Вещи в настоящем приложении: node scripts/lab/app-shots.cjs <папка> — Главная с карточками (длинные суммы, 320 px, светлая тема),
// Магазин и примерочная. Сборка на :4180 (vite preview).
const { chromium } = require('playwright')
const out = process.argv[2]
const BASE = process.env.BASE || 'http://127.0.0.1:4180/'
;(async () => {
  const b = await chromium.launch()
  const open = async ({ card, frame = 'frame_gold', title = 'title_lord', amount = 41, scheme = 'dark', width = 390, reduced }) => {
    const ctx = await b.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: scheme, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
    await ctx.route(/clarity\.ms/, (r) => r.abort())
    await ctx.route(/workers\.dev/, (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
    await ctx.addInitScript(({ card, frame, title, amount, scheme }) => {
      if (sessionStorage.getItem('s')) return
      sessionStorage.setItem('s', '1')
      for (const k of ['onboarded', 'curAsked', 'remindAsked', 'tourDone', 'year']) localStorage.setItem('koshel:' + k, '1')
      localStorage.setItem('koshel:lastVersion', '9.9.9'); localStorage.setItem('koshel:clarity', '0')
      const now = Date.now(), tx = []
      for (let i = 0; i < 24; i++) tx.push({ id: 'e' + i, type: i % 6 ? 'expense' : 'income', amount: (i % 6 ? 1 : 9) * amount + i / 7, categoryId: i % 6 ? 'food' : 'salary', date: new Date(now - i * 1000).toISOString(), currency: 'EUR' })
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions: tx, currency: 'EUR', lang: 'ru', themeMode: scheme, coins: 4000, bonusXp: 9000, owned: [card, frame, title], equipped: { accent: 'accent_mint', effect: 'effect_none', card, frame, title } } }))
    }, { card, frame, title, amount, scheme })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => console.log('ОШИБКА', e.message.slice(0, 200)))
    await p.goto(BASE); await p.waitForTimeout(1800)
    return { ctx, p }
  }
  const jobs = [
    ['home-newyear', { card: 'card_newyear' }], ['home-newyear-long', { card: 'card_newyear', amount: 48231 }], ['home-moon-long', { card: 'card_moon', amount: 48231 }],
    ['home-galaxy-320', { card: 'card_galaxy', amount: 4823, width: 320 }], ['home-holo-light', { card: 'card_holo', scheme: 'light', frame: 'frame_rainbow' }],
    ['home-classic-light', { card: 'card_classic', scheme: 'light' }], ['home-stars-still', { card: 'card_stars', reduced: true }], ['home-guilloche-long', { card: 'card_guilloche', amount: 48231 }],
  ]
  await Promise.all([0, 1].map(async (w) => { for (const [n, o] of jobs.filter((_, i) => i % 2 === w)) { const { ctx, p } = await open(o); await p.screenshot({ path: `${out}/${n}.png`, clip: { x: 0, y: 0, width: o.width ?? 390, height: 420 } }); await ctx.close() } }))
  for (const scheme of ['dark', 'light']) {
    const { ctx, p } = await open({ card: 'card_aurora', scheme })
    await p.locator('[data-tour="tab-rewards"]').click(); await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/hub-${scheme}.png` })
    await p.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Магазин/ }).first().click()
    await p.waitForSelector('[data-shop-collected]'); await p.waitForTimeout(2500)
    await p.screenshot({ path: `${out}/shop-${scheme}.png` })
    for (const y of [1, 2, 3]) { await p.mouse.wheel(0, 720); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/shop-${scheme}-${y}.png` }) }
    await p.locator('[data-item="frame_rainbow"]').first().click().catch(() => {}); await p.waitForTimeout(1200)
    await p.screenshot({ path: `${out}/item-${scheme}.png` })
    await ctx.close()
  }
  await b.close()
})()
