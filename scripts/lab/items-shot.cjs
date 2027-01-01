// Снимок стенда вещей: node scripts/lab/items-shot.cjs "s=cards" out.png [ширина] [плотность]
const { chromium } = require('playwright')
const [query, out, w = '1180', dpr = '2'] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({ channel: process.env.CHANNEL || undefined })
  const p = await b.newPage({ viewport: { width: +w, height: 900 }, deviceScaleFactor: +dpr })
  p.on('pageerror', (e) => console.log('ОШИБКА', e.message.slice(0, 300)))
  await p.goto(`http://127.0.0.1:${process.env.PORT || 5199}/scripts/lab/items.html?${query}&w=${w}`)
  await p.waitForSelector('[data-cell]', { timeout: 30000 })
  await p.waitForLoadState('networkidle').catch(() => {})
  await p.waitForTimeout(1200)
  await p.screenshot({ path: out, fullPage: true })
  await b.close()
})()
