// «На экран „Домой“»: манифест, иконки, заставки, полоса под часами — и что в обычной
// вкладке (и в Telegram) ничего этого не видно. Сборка — vite preview :4180.
// Окно приложения — настоящее (Chromium --app: display-mode standalone), вырезы — эмуляция
// CDP. Сам iPhone этим не проверяется.
const { mkdirSync, mkdtempSync, rmSync } = require('node:fs')
const { spawn } = require('node:child_process')
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({ chromium } = require('/opt/node-tools/node_modules/playwright'))
}
const BASE = process.env.BASE || 'http://localhost:4180/'
const SHOTS = __dirname + '/shots'
mkdirSync(SHOTS, { recursive: true })
let bad = 0
let n = 0
const ok = (name, cond, extra = '') => {
  n++
  if (!cond) bad++
  console.log((cond ? 'ок   ' : 'СБОЙ ') + name + (extra !== '' ? '  ' + extra : ''))
}
/** Размер PNG — из заголовка. */
const size = (b) => b.readUInt32BE(16) + 'x' + b.readUInt32BE(20)

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext()
  const get = async (p) => {
    const r = await ctx.request.get(new URL(p, BASE).href)
    return { ok: r.ok(), type: r.headers()['content-type'] || '', body: await r.body() }
  }
  const man = await get('manifest.webmanifest')
  const m = JSON.parse(man.body.toString())
  ok('манифест', m.display === 'standalone' && m.name === 'Кошель' && m.background_color === '#0E0F0E')
  for (const i of m.icons) {
    const f = await get(i.src)
    ok('иконка ' + i.src, f.ok && size(f.body) === i.sizes, size(f.body))
  }
  const html = (await get('')).body.toString()
  const tags = [...html.matchAll(/device-width:(\d+)px\) and \(device-height:(\d+)px\) and \(-webkit-device-pixel-ratio:(\d)\)" href="([^"]+)"/g)]
  let wrong = 0
  for (const [, w, h, d, href] of tags) {
    const f = await get(href)
    if (!f.ok || size(f.body) !== `${w * d}x${h * d}`) wrong++
  }
  ok('заставки ровно под экраны', tags.length === 11 && !wrong, tags.length)
  const touch = await get('pwa/apple-touch-icon.png')
  ok('apple-touch-icon 180', touch.ok && size(touch.body) === '180x180')

  const tx = []
  for (let i = 0; i < 40; i++) {
    const d = new Date(Date.now() - (i + 1) * 9 * 3600e3)
    tx.push({ id: 'pwa' + i, type: i % 13 ? 'expense' : 'income', amount: i % 13 ? 120 + (i % 7) * 90 : 40000, categoryId: i % 13 ? ['food', 'cafe', 'transport', 'fun'][i % 4] : 'salary', date: d.toISOString(), currency: 'RUB' })
  }
  /** Окно без адресной строки: matchMedia('(display-mode: standalone)') подменить нельзя. */
  async function appWindow() {
    const dir = mkdtempSync(require('node:os').tmpdir() + '/koshel-pwa-')
    const port = 9340
    // CHROME= — другой браузер, если Chromium из Playwright не запускается.
    const proc = spawn(process.env.CHROME || chromium.executablePath(), ['--headless=new', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--app=${BASE}manifest.webmanifest`], { stdio: 'ignore' })
    for (let i = 0; ; i++) {
      try {
        const b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
        const page = b.contexts()[0].pages()[0]
        if (page) return { page, c: b.contexts()[0], close: async () => {
          const gone = new Promise((r) => proc.once('exit', r))
          await b.close().catch(() => {})
          proc.kill()
          await gone
          // Chromium дописывает профиль и после выхода главного процесса — остаток не ошибка.
          try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) } catch { /* временная папка */ }
        } }
        await b.close()
      } catch (e) {
        if (i > 40) throw e
      }
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  async function open({ w, h, top, bottom, theme, standalone }) {
    const own = standalone ? await appWindow() : null
    const c = own ? own.c : await browser.newContext()
    const page = own ? own.page : await c.newPage()
    await c.route((u) => u.origin !== new URL(BASE).origin && /^https?:/.test(u.protocol), (r) => r.abort())
    await c.addInitScript(({ tx, theme }) => {
      if (localStorage.getItem('finance-mini-app:v1')) return
      for (const k of ['onboarded', 'curAsked', 'tourDone']) localStorage.setItem('koshel:' + k, '1')
      localStorage.setItem('koshel:lastVersion', '9.9.9')
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions: tx, currency: 'RUB', lang: 'ru', themeMode: theme } }))
    }, { tx, theme })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.message))
    const cdp = await c.newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true })
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    if (standalone) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } })
    await page.goto(BASE)
    await page.waitForSelector('[data-tour="plus"]')
    await page.waitForTimeout(1500)
    const cheer = page.getByRole('button', { name: 'Продолжить' })
    if (await cheer.count()) await cheer.click()
    await page.waitForTimeout(800)
    const strip = await page.evaluate(() => {
      const s = getComputedStyle(document.body, '::before')
      return { on: matchMedia('(display-mode: standalone)').matches, content: s.content, h: s.height, bg: s.backgroundColor }
    })
    return { page, strip, errs, close: own ? own.close : () => c.close() }
  }

  // iPhone 15 Pro Max, 13 mini и SE (без выреза), обе темы.
  for (const s of [
    { id: 'promax-dark', w: 430, h: 932, top: 59, bottom: 34, theme: 'dark', bg: 'rgb(14, 15, 14)' },
    { id: 'promax-light', w: 430, h: 932, top: 59, bottom: 34, theme: 'light', bg: 'rgb(60, 163, 123)' },
    { id: 'mini-dark', w: 375, h: 812, top: 50, bottom: 34, theme: 'dark', bg: 'rgb(14, 15, 14)' },
    { id: 'se-light', w: 375, h: 667, top: 20, bottom: 0, theme: 'light', bg: 'rgb(60, 163, 123)' },
  ]) {
    const t = await open({ ...s, standalone: true })
    ok(`${s.id}: полоса под часами`, t.strip.on && t.strip.h === s.top + 'px' && t.strip.bg === s.bg, JSON.stringify(t.strip))
    await t.page.screenshot({ path: `${SHOTS}/pwa-${s.id}.png` })
    await t.page.mouse.wheel(0, 420)
    await t.page.waitForTimeout(600)
    await t.page.screenshot({ path: `${SHOTS}/pwa-${s.id}-scroll.png` })
    await t.page.locator('[data-tour="plus"]').click()
    await t.page.waitForTimeout(900)
    await t.page.screenshot({ path: `${SHOTS}/pwa-${s.id}-sheet.png` })
    const save = await t.page.locator('[data-tour="save"]:visible').first().boundingBox()
    ok(`${s.id}: «Записать» выше полоски «Домой»`, save && save.y + save.height <= s.h - s.bottom + 1, save && Math.round(save.y + save.height))
    ok(`${s.id}: без ошибок`, t.errs.length === 0, t.errs.join())
    await t.close()
  }
  const tab = await open({ w: 430, h: 932, theme: 'dark', standalone: false })
  ok('в обычной вкладке полосы нет', !tab.strip.on && tab.strip.content === 'none', JSON.stringify(tab.strip))
  await tab.close()
  await browser.close()
  console.log(bad ? `\nСБОЕВ: ${bad} из ${n}` : `\nвсё OK — ${n}`)
  process.exit(bad ? 1 : 0)
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
