/**
 * Съёмка сцен рангов по кадрам (30 в секунду, 780×1688) для ролика 3.0: время сцены
 * ставим сами, поэтому кадры ровные на любом компьютере.
 *
 *   npx vite preview --port 4180   (в корне, после npm run build)
 *   node promo/capture-scenes.cjs [11,16,21,26] [секунд]   → promo/out/scenes/<уровень>/0000.jpg…
 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const LEVELS = (process.argv[2] ?? '11,16,21,26').split(',').map(Number)
const SECONDS = Number(process.argv[3] ?? 6.5)
const URL = process.env.BASE || 'http://localhost:4180/'
const TABS = 3 // одну сцену снимают три вкладки, каждая свою треть
/** Опыт, с которым человек только что вошёл в ранг. */
const XP = { 11: 8890, 16: 16200, 21: 24300, 26: 33000 }

const seed = ({ xp, level }) => {
  const D = Date
  const off = new D('2027-01-02T12:00:00').getTime() - D.now()
  globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
  // Предохранитель сцены по настоящим часам съёмке мешает: кадры идут медленнее.
  const st = window.setTimeout
  window.setTimeout = (f, ms, ...a) => (ms > 5000 ? 0 : st(f, ms, ...a))
  /** Анимации самой сцены: одна на 2–20 секунд; короткие и вечные идут сами. */
  window.__scene = () => (document.querySelector('.rs')?.getAnimations({ subtree: true }) ?? []).filter((a) => { const d = a.effect.getTiming(); return d.iterations === 1 && d.duration > 2000 && d.duration < 20000 })
  const f = () => {}
  window.Telegram = { WebApp: { initData: '', initDataUnsafe: { user: { id: 4242, first_name: 'Женя' } }, platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {}, isVersionAtLeast: () => true, ready: f, expand: f, close: f, onEvent: f, offEvent: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, enableClosingConfirmation: f, disableClosingConfirmation: f, HapticFeedback: { impactOccurred: f, notificationOccurred: f, selectionChanged: f }, BackButton: { show: f, hide: f, onClick: f, offClick: f }, MainButton: { hide: f, offClick: f } } }
  if (localStorage.getItem('finance-mini-app:v1')) return
  for (const [k, v] of [['onboarded', '1'], ['tourDone', '1'], ['lastVersion', '99.0.0'], ['curAsked', '1'], ['weekly', '1'], ['celebratedLevel', String(level - 1)]]) localStorage.setItem('koshel:' + k, v)
  const transactions = Array.from({ length: 120 }, (_, i) => { const d = new Date(Date.now() - (Math.floor(i / 3) + 1) * 864e5); return { id: 'e' + d.getTime().toString(36) + i, type: 'expense', amount: 200 + i, categoryId: 'food', date: d.toISOString(), currency: 'RUB' } })
  localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state: { transactions, currency: 'RUB', lang: 'ru', themeMode: 'dark', coins: 400, bonusXp: xp - 120 * 12, streak: { count: 0, best: 200, lastClaim: '2026-12-20' }, owned: [], prizes: [] } }))
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] })
  const third = async (level, dir, part) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
    await ctx.route('**/koshel-worker**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
    await ctx.addInitScript(seed, { xp: XP[level], level })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.error('[страница]', e.message))
    await page.goto(URL)
    await page.waitForSelector('.rs', { timeout: 15000 })
    if (level === 11) {
      // Ракету запускает человек — нажатием.
      await page.waitForSelector('.rs[data-phase="ask"]')
      await page.waitForTimeout(1500)
      await page.touchscreen.tap(195, 600)
    }
    await page.waitForFunction(() => window.__scene().some((a) => a.playState === 'running'), null, { timeout: 15000 })
    const n = Math.round(SECONDS * 30)
    for (let i = Math.floor((n * part) / TABS); i < Math.floor((n * (part + 1)) / TABS); i++) {
      await page.evaluate(async (ms) => {
        for (const a of window.__scene()) { a.pause(); a.currentTime = ms }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }, (i * 1000) / 30)
      await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 90, animations: 'allow' })
    }
    await ctx.close()
  }
  for (const level of LEVELS) {
    const dir = path.join(__dirname, 'out', process.env.OUT ?? 'scenes', String(level))
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir, { recursive: true })
    await Promise.all(Array.from({ length: TABS }, (_, p) => third(level, dir, p)))
    console.log(level, fs.readdirSync(dir).length, 'кадров')
  }
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1) })
