/**
 * Карточки предпросмотра в профиле бота: 1080×1920, ru и en → promo/media/preview-<язык>/NN-<имя>.jpg.
 *
 *   node promo/capture-previews.cjs && node --import ./worker/scripts/ts-resolve.mjs promo/replies-preview.mjs
 *   node promo/render-previews.cjs
 *
 * Ставятся руками или через Telegram Desktop: профиль бота → «Предпросмотр» (в Bot API этого нет, только аккаунт владельца).
 * В английском наборе чата с ботом нет: на английские записи бот отвечает по-русски.
 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const C = {
  orange: { bg: ['#351204', '#c4601c'], glow: '#ffb163' },
  blue: { bg: ['#04172e', '#1b6ab3'], glow: '#6fc0ff' },
  green: { bg: ['#041d16', '#128058'], glow: '#58e0a8' },
  violet: { bg: ['#150a36', '#5a2fb4'], glow: '#a184ff' },
  gold: { bg: ['#291902', '#ab7614'], glow: '#ffd166' },
  crimson: { bg: ['#2b0610', '#a32843'], glow: '#ff8a9c' },
  indigo: { bg: ['#080f3c', '#2c47d0'], glow: '#8aa0ff' },
  teal: { bg: ['#03212a', '#0e7d8a'], glow: '#5fe3ea' },
}
const CARDS = {
  ru: [
    ['add', 'Сумма, категория —\nготово', C.orange],
    ['bot', 'Можно просто\nнаписать боту', C.blue],
    ['race', 'Видно, куда\nидёт месяц', C.green],
    ['orbs', 'Куда ушли\nденьги', C.violet],
    ['home', 'Знаешь, сколько\nможно потратить', C.gold],
    ['when', 'Весь год\nна одной карте', C.crimson],
    ['story0', 'Итоги месяца —\nкороткой историей', C.indigo, '#2c1283'],
    ['progress', 'Веди учёт\nи расти в уровне', C.teal],
  ],
  en: [
    ['add', 'Amount, category,\ndone', C.orange],
    ['home', 'What you can\nspend today', C.gold],
    ['race', 'See where the\nmonth is going', C.green],
    ['orbs', 'Where the\nmoney went', C.violet],
    ['finds', 'Things you\nwouldn’t notice', C.blue],
    ['when', 'Your whole year\non one map', C.crimson],
    ['story0', 'Your month\nas a story', C.indigo, '#2c1283'],
    ['progress', 'Keep track,\nlevel up', C.teal],
  ],
}
const FONT = path.join(__dirname, '..', 'node_modules', '@fontsource-variable', 'manrope')
const TYPE = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' }

;(async () => {
  const chat = JSON.parse(fs.readFileSync(path.join(__dirname, 'out', 'previews', 'chat.json'), 'utf8'))
  const browser = await chromium.launch()
  for (const lang of ['ru', 'en']) {
    const OUT = path.join(__dirname, 'media', `preview-${lang}`)
    fs.mkdirSync(OUT, { recursive: true })
    for (const [i, [name, head, color, bar]] of CARDS[lang].entries()) {
      const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } })
      page.on('pageerror', (e) => console.error('[карточка]', e.message))
      await page.route('https://promo.test/**', (r) => {
        const p = new URL(r.request().url()).pathname
        const f = p.startsWith('/font/') ? path.join(FONT, p.slice(6)) : path.join(__dirname, p)
        return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] }) : r.fulfill({ status: 404, body: '' })
      })
      await page.addInitScript((c) => { window.CARD = c }, { lang, head, ...color, bar, src: `/out/previews/${lang}/${name}.png`, chat: name === 'bot' ? chat[lang] : null })
      await page.goto('https://promo.test/preview.html')
      await page.evaluate(() => window.ready)
      await page.screenshot({ path: path.join(OUT, `${String(i + 2).padStart(2, '0')}-${name.replace('0', '')}.jpg`), type: 'jpeg', quality: 94 })
      await page.close()
    }
    console.log(lang, CARDS[lang].length)
  }
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1) })
