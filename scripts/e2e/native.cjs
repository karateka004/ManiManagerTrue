// Сборка для телефона (native/www) в браузере: оболочка, вторая копия данных, «Назад»,
// выгрузка файла, полоса под часами. Плагины Capacitor здесь — их веб-версии
// (файлы — в IndexedDB), сами телефоны этим не проверяются.
//   npm run build:native → npx vite preview --outDir native/www --port 4190
//   node scripts/e2e/native.cjs   (BASE= — другой адрес)
const { mkdirSync } = require('node:fs')
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({ chromium } = require('/opt/node-tools/node_modules/playwright'))
}
const BASE = process.env.BASE || 'http://localhost:4190/'
const SHOTS = __dirname + '/shots'
mkdirSync(SHOTS, { recursive: true })
let bad = 0
let n = 0
const ok = (name, cond, extra = '') => {
  n++
  if (!cond) bad++
  console.log((cond ? 'ок   ' : 'СБОЙ ') + name + (extra !== '' ? '  ' + extra : ''))
}
const STORE = 'finance-mini-app:v1'

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: 'dark' })
  const outside = []
  await ctx.route((u) => !u.href.startsWith(BASE) && /^https?:/.test(u.protocol), (r) => {
    outside.push(new URL(r.request().url()).host)
    return r.abort()
  })
  await ctx.addInitScript(() => {
    window.__shared = []
    navigator.share = async (d) => void window.__shared.push(d)
    navigator.canShare = () => true
    window.__vibes = 0
    navigator.vibrate = () => ++window.__vibes
  })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  const cdp = await ctx.newCDPSession(page)
  // Вырезы iPhone 15 Pro Max: 59 сверху, 34 снизу.
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34, left: 0, right: 0 } })

  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  ok('открылось без Telegram', await page.evaluate(() => window.Telegram.WebApp.platform === 'native' && !window.Telegram.WebApp.initDataUnsafe.user))
  await page.waitForSelector('[data-first-record]')
  await page.screenshot({ path: SHOTS + '/native-first.png' })

  // Данные: 60 записей, обучение пройдено.
  await page.evaluate((key) => {
    const tx = []
    for (let i = 0; i < 60; i++) {
      const d = new Date()
      d.setDate(d.getDate() - Math.floor(i / 3) - 1)
      d.setHours(10, i % 60, 0, 0)
      tx.push({ id: 'e' + d.getTime().toString(36) + 'x', type: i % 20 ? 'expense' : 'income', amount: i % 20 ? 150 + (i % 7) * 130 : 60000, categoryId: i % 20 ? ['food', 'cafe', 'transport', 'fun'][i % 4] : 'salary', date: d.toISOString(), currency: 'RUB' })
    }
    for (const k of ['onboarded', 'curAsked', 'tourDone']) localStorage.setItem('koshel:' + k, '1')
    localStorage.setItem('koshel:lastVersion', '9.9.9')
    localStorage.setItem(key, JSON.stringify({ version: 23, state: { transactions: tx, currency: 'RUB', lang: 'ru', themeMode: 'dark', coins: 100 } }))
  }, STORE)
  // Перезагрузка мимо стора: он бы записал поверх своё пустое состояние.
  await page.evaluate(() => {
    window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true)
  })
  await page.waitForTimeout(1200)
  await page.goto('about:blank')
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  const count = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{"state":{"transactions":[]}}').state.transactions.length, STORE)
  ok('данные на месте', (await count()) === 60, await count())

  await page.screenshot({ path: SHOTS + '/native-home.png' })
  // Полоса под часами: страница прокручена, под вырезом — цвет фона, а не карточки.
  await page.mouse.wheel(0, 500)
  await page.waitForTimeout(700)
  const strip = await page.evaluate(() => {
    const s = getComputedStyle(document.body, '::before')
    return { h: s.height, bg: s.backgroundColor }
  })
  ok('полоса под часами', strip.h === '59px' && strip.bg === 'rgb(14, 15, 14)', JSON.stringify(strip))
  await page.screenshot({ path: SHOTS + '/native-scrolled.png' })
  await page.mouse.wheel(0, -900)
  // Уровень подняли засеянные записи — праздник закрываем.
  const cheer = page.getByRole('button', { name: 'Продолжить' })
  if (await cheer.count()) await cheer.click()
  await page.waitForTimeout(700)

  // Запись операции — настоящими нажатиями.
  await page.locator('[data-tour="plus"]').click()
  await page.waitForSelector('[data-amount]')
  await page.waitForTimeout(700)
  await page.screenshot({ path: SHOTS + '/native-sheet.png' })
  for (const d of ['3', '5', '0']) await page.locator('[data-tour="keypad"] button', { hasText: new RegExp(`^${d}$`) }).first().click()
  await page.locator('[data-tour="categories"] button').first().click()
  await page.locator('[data-tour="save"]:visible').first().click()
  await page.waitForTimeout(2200)
  ok('записалось', (await count()) === 61, await count())
  ok('вибрация пошла в плагин', await page.evaluate(() => window.__vibes > 0))

  // «Назад» Android: шторка → Главная.
  const back = () => page.evaluate(() => window.Capacitor.Plugins.App.notifyListeners('backButton', { canGoBack: false }))
  await page.evaluate(() => document.querySelector('[data-tour="tab-analytics"]').click())
  await page.waitForTimeout(500)
  await page.locator('[data-tour="plus"]').click()
  await page.waitForTimeout(600)
  await back()
  await page.waitForTimeout(700)
  const tabNow = () => page.evaluate(() => document.querySelector('[aria-current="page"]')?.getAttribute('data-tour'))
  await page.screenshot({ path: SHOTS + '/native-back.png' })
  ok('«Назад» закрыла шторку, вкладка та же', !(await page.locator('[aria-modal="true"]:visible').count()) && (await tabNow()) === 'tab-analytics', await tabNow())
  await back()
  await page.waitForTimeout(500)
  ok('«Назад» со вкладки — на Главную', (await tabNow()) === 'tab-home', await tabNow())

  // Система стёрла хранилище WebView — данные возвращает файл.
  await page.goto('about:blank')
  await page.goto(BASE + 'index.html?wipe')
  await page.waitForSelector('[data-tour="plus"]')
  await page.waitForTimeout(1500)
  const before = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('koshel:')).sort())
  const wipe = await ctx.newPage()
  await wipe.route('**/*.js', (r) => r.abort())
  await wipe.goto(BASE)
  await page.close()
  await wipe.evaluate(() => localStorage.clear())
  await wipe.close()
  const p2 = await ctx.newPage()
  p2.on('pageerror', (e) => errs.push(e.message))
  await p2.goto(BASE)
  await p2.waitForSelector('[data-tour="plus"]')
  await p2.waitForTimeout(1500)
  const after = await p2.evaluate((k) => ({ n: JSON.parse(localStorage.getItem(k)).state.transactions.length, keys: Object.keys(localStorage).filter((x) => x.startsWith('koshel:')).sort(), tour: !!document.querySelector('[data-first-record]') }), STORE)
  ok('хранилище стёрли — записи вернулись', after.n === 61, after.n)
  ok('и отметки тоже, обучение не выскочило', before.every((k) => after.keys.includes(k)) && !after.tour, before.filter((k) => !after.keys.includes(k)).join())

  // Выгрузка CSV — в «Поделиться».
  await p2.evaluate(() => document.querySelector('[data-tour="tab-profile"]').click())
  await p2.waitForTimeout(600)
  await p2.locator('.tab-panel:not([data-off]) button', { hasText: 'Настройки' }).first().click()
  await p2.waitForTimeout(700)
  await p2.locator('.tab-panel:not([data-off]) button', { hasText: /Выгрузить|Экспорт|Скачать/ }).first().click()
  await p2.waitForTimeout(800)
  // Веб-версия Share файлы не принимает — смотрим, что «Поделиться» позвали и какой файл лёг.
  const shared = await p2.evaluate(async () => {
    const db = await new Promise((r) => (indexedDB.open('Disc').onsuccess = (e) => r(e.target.result)))
    const all = await new Promise((r) => (db.transaction('FileStorage').objectStore('FileStorage').getAll().onsuccess = (e) => r(e.target.result)))
    const f = all.find((x) => x.path.endsWith('.csv'))
    const bytes = f && Uint8Array.from(atob(f.content), (c) => c.charCodeAt(0))
    return { calls: window.__shared.length, path: f?.path, bom: !!bytes && bytes[0] === 0xef && bytes[1] === 0xbb, rows: bytes && new TextDecoder().decode(bytes).trim().split('\n').length }
  })
  ok('файл ушёл в «Поделиться»: BOM и все строки', shared.calls === 1 && shared.bom && shared.rows === 62, JSON.stringify(shared))
  const words = await p2.locator('.tab-panel:not([data-off])').innerText()
  ok('тексты — про телефон, не про бота', words.includes('Телефон напомнит') && words.includes('только на этом телефоне') && !words.includes('Бот напишет'))
  await p2.screenshot({ path: SHOTS + '/native-settings.png' })

  ok('Clarity и скрипта Telegram нет', !outside.some((h) => /clarity|telegram/.test(h)), [...new Set(outside)].join())
  ok('ошибок на странице нет', errs.length === 0, errs.join(' | '))
  await browser.close()
  console.log(bad ? `\nСБОЕВ: ${bad} из ${n}` : `\nвсё OK — ${n}`)
  process.exit(bad ? 1 : 0)
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
