// Снимки «Итогов года» со стенда, лентой в одну картинку:
//   node scripts/lab/year-look.cjs out.png "who=big&scr=0@4600" "who=big&scr=1@1200,4600" … [--w 390 --h 760 --dpr 2 --k 0.5]
// После @ — мс от готовности; tap — коснуться справа, дальше мс от касания (часы страницы подменены: кадр точный).
// Страницы открываются по три сразу в одном браузере.
const { launch } = require('./turn.cjs')
const { writeFileSync } = require('fs')
const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : +args.splice(i, 2)[1] }
const w = opt('w', 390), h = opt('h', 760), dpr = opt('dpr', 2), k = opt('k', 0.5)
const [out, ...jobs] = args
;(async () => {
  const b = await launch()
  const shots = []
  const one = async (job, n) => {
    const [query, times = '4600'] = job.split('@')
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true })
    p.on('pageerror', (e) => console.log('ОШИБКА', query, e.message.slice(0, 400)))
    p.on('console', (m) => (m.type() === 'error' ? console.log('консоль:', query, m.text().slice(0, 300)) : 0))
    const film = times.includes('tap')
    if (film) await p.clock.install()
    await p.goto(`http://localhost:${process.env.PORT || 5311}/scripts/lab/year.html?${query}`)
    await p.waitForSelector('[data-ready], #share, #none, #card', { timeout: 40000 })
    let at = 0
    if (film) await p.clock.pauseAt(Date.now() + 1000)
    for (const [i, x] of times.split(',').entries()) {
      if (x === 'tap') { await p.mouse.click(w * 0.8, h * 0.6); at = 0; continue }
      const t = +x
      await (film ? p.clock.runFor(Math.max(1, t - at)) : p.waitForTimeout(Math.max(0, t - at)))
      at = t
      shots.push([n * 100 + i, await p.screenshot()])
    }
    await p.close()
  }
  const queue = jobs.map((j, n) => [j, n])
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(...queue.shift()) }))
  shots.sort((a, c) => a[0] - c[0])
  const p = await b.newPage({ viewport: { width: 400, height: 300 } })
  await p.setContent(`<body style="margin:0;background:#333;display:flex;align-items:flex-start;gap:8px;width:max-content">${shots.map((s) => `<img style="width:${w * dpr * k}px" src="data:image/png;base64,${s[1].toString('base64')}">`).join('')}</body>`)
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
  await p.setViewportSize({ width: Math.ceil(shots.length * (w * dpr * k + 8)) - 8, height: Math.ceil(h * dpr * k) })
  writeFileSync(out, await p.screenshot())
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
