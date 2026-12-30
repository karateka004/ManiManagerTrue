// Снимок стенда: node scripts/lab/shot.cjs "b=Race&theme=light" out.png [ширина] [высота] [мс до снимка]
// Флаг --film: шесть кадров появления в одну картинку-ленту (out.png = папка).
const { chromium } = require('playwright')
const [query, out, w = '390', h = '844', wait = '1800'] = process.argv.slice(2).filter((a) => a !== '--film')
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  p.on('pageerror', (e) => console.log('ОШИБКА', e.message.slice(0, 300)))
  p.on('console', (m) => (m.type() === 'error' ? console.log('консоль:', m.text().slice(0, 300)) : 0))
  await p.goto(`http://localhost:${process.env.PORT || 5199}/scripts/lab/an.html?${query}`)
  await p.waitForSelector('.an-page > :nth-child(2)', { timeout: 20000 })
  if (process.argv.includes('--film')) {
    require('fs').mkdirSync(out, { recursive: true })
    for (let i = 0; i < 6; i++) { await p.screenshot({ path: `${out}/${i}.png` }); await p.waitForTimeout(140) }
  } else {
    await p.waitForTimeout(+wait)
    await p.screenshot({ path: out })
  }
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (wide > 0) console.log('ШИРЕ ЭКРАНА на', wide)
  await b.close()
})()
