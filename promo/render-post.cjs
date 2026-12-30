/**
 * Ролик поста в канал (1080×1350, без звука): сцена post.html + монтаж posts/<версия>.js → mp4.
 * ffmpeg не нужен — кадры кодирует сам Chrome (WebCodecs), файл собирает сцена (moov впереди, как любит Telegram).
 *
 *   node promo/capture-analytics.cjs                       съёмка для 3.1 (vite preview --port 4180)
 *   node promo/capture-scenes.cjs && node promo/capture-progress.cjs         для 3.0
 *   node promo/render-post.cjs 3.1                         → promo/out/koshel-post-3.1-1080x1350.mp4
 *   node promo/render-post.cjs 3.1 --stills 0,3.2,8        → promo/out/still-*.jpg
 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const argv = process.argv.slice(2)
const flag = (name, def) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : def)
const ID = argv[0]
const POST = path.join(__dirname, 'posts', `${ID}.js`)
const dir = fs.readFileSync(POST, 'utf8').match(/dir: '(\w+)'/)[1]
const H = Number(fs.readFileSync(POST, 'utf8').match(/\bH: (\d+)/)?.[1] ?? 1350)
const FILE = path.join(__dirname, 'out', `koshel-${ID.startsWith('preview') ? '' : 'post-'}${ID}-1080x${H}.mp4`)
const stills = flag('--stills')?.split(',').map(Number)
const FPS = 30
/** Куски кодируются разом, каждый в своей вкладке: до какой секунды и сколько Мбит/с. Сцены с зерном (3.0) просят втрое больше экранов. */
const PARTS = { '3.0': [[6.5, 4], [13.5, 4], [Infinity, 1.2]], '3.1': [[8.5, 2], [17, 2], [Infinity, 2.4]] }[ID] ?? [[8.6, 3], [Infinity, 3]]
const FONT = path.join(__dirname, '..', 'node_modules', '@fontsource-variable', 'manrope')
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' }

;(async () => {
  // Свой Chrome: в сборке Playwright нет кодека H.264.
  const browser = await chromium.launch({ channel: 'chrome' })
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1080, height: H } })
    page.on('pageerror', (e) => console.error('[сцена]', e.message))
    // https — WebCodecs работает только в защищённом контексте; наружу запросы не идут.
    await page.route('https://promo.test/**', (r) => {
      const p = new URL(r.request().url()).pathname
      const f = p === '/post.js' ? POST : p === '/timeline.js' ? path.join(__dirname, 'out', dir, 'timeline.js') : p.startsWith('/font/') ? path.join(FONT, p.slice(6)) : path.join(__dirname, p)
      return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] }) : r.fulfill({ status: 404, body: '' })
    })
    await page.goto('https://promo.test/post.html')
    await page.evaluate(() => window.ready)
    return page
  }
  if (stills) {
    const page = await open()
    for (const t of stills) {
      fs.writeFileSync(path.join(__dirname, 'out', `still-${t.toFixed(2)}.jpg`), Buffer.from(await page.evaluate((t) => window.still(t), t), 'base64'))
    }
    console.log('кадров:', stills.length)
  } else {
    const pages = await Promise.all(PARTS.map(open))
    const n = Math.round((await pages[0].evaluate(() => window.LENGTH)) * FPS)
    const end = (j) => (j < 0 ? 0 : Math.min(n, Math.round(PARTS[j][0] * FPS)))
    const parts = await Promise.all(pages.map((p, j) => p.evaluate(([a, b, r]) => window.encode(a, b, r), [end(j - 1), end(j), PARTS[j][1] * 1e6])))
    const same = parts.every((p) => p.conf.avcC === parts[0].conf.avcC)
    if (!same) throw new Error('куски закодированы с разными настройками — файл не склеить')
    fs.writeFileSync(FILE, Buffer.from(await pages[0].evaluate((p) => window.join(p), parts), 'base64'))
    console.log(path.basename(FILE), n, 'кадров,', (fs.statSync(FILE).size / 1048576).toFixed(2), 'МБ', parts[0].conf.codec, JSON.stringify(parts[0].conf.color))
  }
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1) })
