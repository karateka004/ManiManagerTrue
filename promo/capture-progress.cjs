/**
 * Съёмка «Прогресса» 3.0 для поста в канале: четыре отрезка настоящего приложения
 * (хаб, «Путь», Магазин, рейтинг). Снимаем по кадрам, 30 в секунду: время анимаций страницы и
 * прокрутку ведём сами — ни рывков, ни пропусков, сколько бы ни рисовался кадр.
 *
 *   npx vite preview --port 4180   (в корне, после npm run build)
 *   node promo/capture-progress.cjs [url]   → promo/out/progress/<отрезок>/*.jpg и timeline.js
 *
 * Сцены рангов — promo/capture-scenes.cjs, склейка — promo/render-progress.cjs. Игроки рейтинга выдуманы, денег в кадре нет.
 */
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const URL = process.argv[2] || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'out', 'progress')
const W = 390
const H = 844
const PANEL = '.tab-panel:not([data-off])'

const NAMES = ['Марта', 'Лев', 'Оля', 'Тимур', 'Соня', 'Глеб', 'Вера', 'Рома', 'Даша', 'Игорь', 'Лиза', 'Артём']
const TITLES = ['title_moon', 'title_fan', undefined, 'title_treasurer', undefined, 'title_lvl9']
const FRAMES = ['frame_aurora', 'frame_gold', 'frame_garland', 'frame_moon', undefined, 'frame_ice']
const LV = [0, 60, 180, 400, 750, 1300, 2200, 3500, 5200, 7500, 8700, 10000, 11400, 12900, 14500, 16100, 17700, 19300, 20900, 22500, 24200]
const man = (i) => {
  const xp = Math.round(23600 * Math.pow(0.93, i))
  return { id: 100 + i, name: NAMES[i % NAMES.length], xp, level: LV.filter((v) => xp >= v).length, ops: 5, coins: 0, streakBest: 3, refs: Math.max(0, 9 - i), title: TITLES[i % 6], frame: FRAMES[i % 6] }
}
const people = Array.from({ length: 40 }, (_, i) => (i === 3 ? { ...man(i), xp: 18702, id: 4242, name: 'Женя', title: 'title_sun', frame: 'frame_sun' } : man(i)))
const board = (val) => {
  const rows = [...people].sort((a, b) => val(b) - val(a)).map((e, i) => ({ ...e, rank: i + 1 }))
  return { top: rows, me: { ...rows.find((e) => e.id === 4242), same: 1 } }
}
const LB = JSON.stringify({ ok: true, total: 263, xp: board((e) => e.xp), refs: board((e) => e.refs) })

const seed = () => {
  const noop = () => {}
  window.Telegram = { WebApp: { initData: 'x=1', initDataUnsafe: { user: { id: 4242, first_name: 'Женя' } }, platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {}, ready: noop, expand: noop, onEvent: noop, offEvent: noop, setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop, disableVerticalSwipes: noop, enableClosingConfirmation: noop, disableClosingConfirmation: noop, HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop }, BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop }, MainButton: { hide: noop, offClick: noop } } }
  if (localStorage.getItem('finance-mini-app:v1')) return
  for (const k of ['onboarded', 'curAsked', 'tourDone', 'weekly', 'botWrite', 'homeNudge', 'remindAsked']) localStorage.setItem('koshel:' + k, '1')
  localStorage.setItem('koshel:lastVersion', '9.9.9')
  localStorage.setItem('koshel:clarity', '0')
  localStorage.setItem('koshel:chNudge', '{"off":1}')
  localStorage.setItem('koshel:celebratedLevel', '30')
  const n = 240
  const cats = ['food', 'cafe', 'transport', 'home', 'health', 'fun']
  const transactions = Array.from({ length: n }, (_, i) => {
    const at = Date.now() - i * 12 * 3600e3 - 3600e3
    return { id: 's' + (1000 + i).toString(36) + Math.floor(at).toString(36), type: 'expense', amount: 5 + (i % 9), categoryId: cats[i % 6], date: new Date(at).toISOString(), currency: 'USD' }
  })
  const state = {
    transactions, currency: 'USD', lastTxCurrency: 'USD', lang: 'ru', themeMode: 'dark', coins: 1240, bonusXp: 18700 - n * 12,
    owned: ['accent_mint', 'title_sun', 'card_sun', 'frame_sun', 'card_moon', 'title_moon', 'frame_moon'],
    equipped: { accent: 'accent_mint', title: 'title_sun', frame: 'frame_sun', card: 'card_sun' },
    streak: { count: 12, best: 30, lastClaim: null },
  }
  localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state }))
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({ args: ['--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] })
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ru-RU' })
    await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
    await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: /leaderboard/.test(r.request().url()) ? LB : '{"ok":true}' }))
    // Январь после праздников: без гирлянды и адвента — ролик не устареет через два дня.
    await ctx.addInitScript(() => {
      const D = Date
      const off = new D('2027-01-20T12:00:00').getTime() - D.now()
      globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
    })
    await ctx.addInitScript(seed)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.error('[страница]', e.message))
    await page.goto(URL)
    await page.waitForTimeout(2500)
    await page.locator('[data-tour="tab-rewards"]').click()
    await page.waitForTimeout(2500)
    return page
  }
  const tile = (page, n) => page.locator(`${PANEL} .stagger.grid-cols-2 > button`).nth(n).click()
  const all = {}
  /** move(t) — на сколько прокручено от начала к секунде t. */
  const take = async (page, name, seconds, move) => {
    const dir = path.join(OUT, name)
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir)
    const y0 = await page.evaluate(() => scrollY)
    const frames = []
    for (let i = 0; i < seconds * 30; i++) {
      const t = i / 30
      await page.evaluate(async ([ms, y]) => {
        window.__at ??= new Map()
        for (const a of document.getAnimations()) {
          if (!window.__at.has(a)) { window.__at.set(a, (a.currentTime ?? 0) - ms); a.pause() }
          const end = a.effect.getComputedTiming().endTime
          const at = window.__at.get(a) + ms
          at >= end ? a.finish() : (a.currentTime = at)
        }
        if (y !== null) scrollTo(0, y)
        await new Promise((r) => requestAnimationFrame(r))
      }, [t * 1000, move ? y0 + move(t) : null])
      const file = String(i).padStart(4, '0') + '.jpg'
      await page.screenshot({ path: path.join(dir, file), type: 'jpeg', quality: 92, animations: 'allow' })
      frames.push([+t.toFixed(4), file])
    }
    all[name] = frames
    console.log(name, frames.length, 'кадров')
  }
  /** Прокрутка с мягким стартом и торможением: dy за [a, b] секунд. */
  const glide = (dy, a, b) => (t) => {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return dy * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
  }
  const jobs = {
    hub: async (page) => take(page, 'hub', 3, glide(150, 0.8, 2.2)),
    path: async (page) => {
      await tile(page, 3)
      await page.waitForTimeout(2600)
      await take(page, 'path', 4.2, glide(-1500, 0.45, 3.9))
    },
    shop: async (page) => {
      await tile(page, 0)
      await page.waitForTimeout(3500)
      await take(page, 'shop', 3.7, glide(1330, 1, 3.4))
    },
    board: async (page) => {
      await tile(page, 1)
      await page.waitForFunction(() => document.querySelector('[aria-modal="true"]')?.textContent.includes('Рейтинг'), null, { polling: 'raf' })
      await take(page, 'board', 2.9)
    },
  }
  await Promise.all(Object.values(jobs).map(async (run) => run(await open())))
  fs.writeFileSync(path.join(OUT, 'timeline.js'), 'window.TAKES=' + JSON.stringify(all))
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1) })
