/**
 * Экраны настоящего приложения для предпросмотра в профиле бота (карточки 1080×1920, ru и en).
 *
 *   npx vite preview --port 4180            (в корне, после npm run build)
 *   node promo/capture-previews.cjs [ru|en] [экран…]   → promo/out/previews/<язык>/<экран>.png
 *
 * Данные выдуманы (preview-seed.js), ноябрь — без новогоднего вида: карточки висят месяцами. Дальше — render-previews.cjs.
 */
const fs = require('node:fs')
const path = require('node:path')
const { launch } = require('../scripts/lab/turn.cjs')

const args = process.argv.slice(2)
const LANGS = args.filter((a) => a === 'ru' || a === 'en')
const only = args.filter((a) => a !== 'ru' && a !== 'en')
const URL = 'http://localhost:4180/'
const [W, H] = [390, 844]
const PANEL = '.tab-panel:not([data-off])'

;(async () => {
  const { init } = await import('../scripts/lab/seed.js')
  const { localize } = await import('./preview-seed.js')
  const browser = await launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] })
  for (const lang of LANGS.length ? LANGS : ['ru', 'en']) {
    const OUT = path.join(__dirname, 'out', 'previews', lang)
    fs.mkdirSync(OUT, { recursive: true })
    const open = async (now, tab) => {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: lang === 'en' ? 'en-US' : 'ru-RU' })
      await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
      await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
      await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
      await ctx.addInitScript(init, { now, theme: 'dark', lang })
      await ctx.addInitScript(localize, lang)
      const page = await ctx.newPage()
      page.on('pageerror', (e) => console.error('[страница]', e.message.slice(0, 200)))
      await page.goto(URL)
      await page.waitForTimeout(2500)
      if (tab) {
        await page.locator(`[data-tour="tab-${tab}"]`).click()
        await page.waitForTimeout(3500)
      }
      return page
    }
    const place = async (page, sel, y) => {
      for (let i = 0; i < 3; i++) {
        await page.evaluate(([s, y]) => scrollBy(0, document.querySelector(s).getBoundingClientRect().top - y), [sel, y])
        await page.waitForTimeout(500)
      }
    }
    const NOW = '2026-11-18T19:30:00'
    const shots = {
      home: () => open(NOW),
      add: async () => {
        const p = await open(NOW)
        await p.locator('[data-tour="plus"]').click()
        await p.waitForTimeout(1200)
        for (const k of ['1', '8']) await p.locator('[data-tour="keypad"] button').filter({ hasText: new RegExp(`^${k}$`) }).first().click()
        await p.locator('[data-tour="categories"] button').nth(1).click()
        await p.waitForTimeout(900)
        return p
      },
      race: () => open(NOW, 'analytics'),
      orbs: async () => { const p = await open(NOW, 'analytics'); await place(p, `${PANEL} [data-an="orbs"]`, 6); await p.waitForTimeout(3500); return p },
      when: async () => {
        const p = await open(NOW, 'analytics')
        await place(p, `${PANEL} [data-an="when"]`, 6)
        await p.locator(`${PANEL} [data-an="when"] button`).filter({ hasText: /^(Год|Year)$/ }).click()
        await p.waitForTimeout(2500)
        return p
      },
      finds: async () => { const p = await open(NOW, 'analytics'); await place(p, `${PANEL} [data-an="finds"]`, 6); return p },
      progress: () => open(NOW, 'rewards'),
      // «Итоги месяца»: экраны истории по порядку, story0…story5.
      ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [`story${n}`, async () => {
        const p = await open('2026-11-03T12:00:00')
        await p.locator(`${PANEL} [data-an="story"]`).first().tap()
        await p.waitForTimeout(n ? 1800 : 3600)
        for (let i = 0; i < n; i++) { await p.touchscreen.tap(340, 600); await p.waitForTimeout(i === n - 1 ? 2600 : 500) }
        return p
      }])),
    }
    for (const n of only.length ? only : ['home', 'add', 'race', 'orbs', 'when', 'progress', lang === 'en' ? 'finds' : 'story0', 'story0'].filter((n, i, a) => a.indexOf(n) === i)) {
      const page = await shots[n]()
      await page.screenshot({ path: path.join(OUT, `${n}.png`) })
      await page.context().close()
      console.log(lang, n)
    }
  }
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 800)); process.exit(1) })
