// Иконки и заставки из аватарки бота (promo/avatar.html): приложению и «На экран „Домой“».
//   node native/scripts/icons.cjs     (нужен playwright, как у scripts/e2e)
// Результат лежит в git: запускать, только если поменялся рисунок.
const fs = require('node:fs')
const path = require('node:path')
let chromium
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) {
  try {
    ;({ chromium } = require(p))
    break
  } catch {}
}
if (!chromium) throw new Error('Нужен playwright: npm i --no-save playwright')

const ROOT = path.join(__dirname, '../..')
const RES = path.join(ROOT, 'native/android/app/src/main/res')
const IOS = path.join(ROOT, 'native/ios/App/App/Assets.xcassets')
const PWA = path.join(ROOT, 'public/pwa')
const SURFACE = '#0E0F0E'
/** Экраны iPhone: ширина × высота в точках и плотность (developer.apple.com, HIG → Layout). */
const SCREENS = require('../../scripts/pwa-screens.json')

;(async () => {
  const browser = await chromium.launch()
  /** Слой 1280×1280: full — знак на мятном, back — фон, glyph — знак на прозрачном. */
  const layer = async (kind) => {
    const page = await browser.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 2 })
    await page.goto(`file://${ROOT}/promo/avatar.html#mint`)
    await page.addStyleTag({
      content:
        kind === 'glyph' ? 'html,body{background:none!important}.a{background:none!important}' : kind === 'back' ? 'svg{display:none}' : '/* */',
    })
    const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: 640, height: 640 } })
    await page.close()
    return 'data:image/png;base64,' + png.toString('base64')
  }
  const src = { full: await layer('full'), back: await layer('back'), glyph: await layer('glyph') }
  const canvas = await browser.newPage()

  /** Картинка w×h: слои [имя, доля меньшей стороны], под ними — фон, форма — circle или rect. */
  async function draw(file, w, h, layers, { bg = null, round = 0 } = {}) {
    const url = await canvas.evaluate(
      async ({ src, w, h, layers, bg, round }) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const g = c.getContext('2d', { alpha: true })
        g.imageSmoothingQuality = 'high'
        if (round) {
          g.beginPath()
          g.roundRect(0, 0, w, h, Math.min(w, h) * round)
          g.clip()
        }
        if (bg) {
          g.fillStyle = bg
          g.fillRect(0, 0, w, h)
        }
        for (const [name, k] of layers) {
          const img = new Image()
          img.src = src[name]
          await img.decode()
          const s = Math.min(w, h) * k
          g.drawImage(img, (w - s) / 2, (h - s) / 2, s, s)
        }
        return c.toDataURL('image/png')
      },
      { src, w, h, layers, bg, round },
    )
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
  }

  // iPhone: иконка без прозрачности и скруглений (их делает система); заставка — знак на фоне страницы.
  // Снимком, а не холстом: у PNG из холста есть альфа-канал, а с ним App Store иконку не берёт.
  const icon = await browser.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1.6 })
  await icon.goto(`file://${ROOT}/promo/avatar.html#mint`)
  await icon.screenshot({ path: `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, clip: { x: 0, y: 0, width: 640, height: 640 } })
  await draw(`${IOS}/Splash.imageset/splash.png`, 1366, 1366, [['glyph', 0.17]], { bg: SURFACE })

  // Android: адаптивная иконка — 108dp, видно 72, знак держим в круге 66.
  for (const [dpi, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await draw(`${RES}/mipmap-${dpi}/ic_launcher_foreground.png`, 108 * k, 108 * k, [['glyph', 0.84]])
    await draw(`${RES}/mipmap-${dpi}/ic_launcher_background.png`, 108 * k, 108 * k, [['back', 1]])
  }
  // Заставка Android 12+: холст 288dp, видно круг 192.
  await draw(`${RES}/drawable-xxhdpi/splash_icon.png`, 864, 864, [['glyph', 0.62]])

  // «На экран „Домой“».
  await draw(`${PWA}/apple-touch-icon.png`, 180, 180, [['full', 1]], { bg: '#2f9d75' })
  await draw(`${PWA}/icon-192.png`, 192, 192, [['full', 1]], { round: 0.225 })
  await draw(`${PWA}/icon-512.png`, 512, 512, [['full', 1]], { round: 0.225 })
  await draw(`${PWA}/icon-maskable-512.png`, 512, 512, [['back', 1], ['glyph', 0.88]])
  for (const [w, h, d] of SCREENS)
    await draw(`${PWA}/splash-${w * d}x${h * d}.png`, w * d, h * d, [['glyph', 0.4]], { bg: SURFACE })

  await browser.close()
})()
