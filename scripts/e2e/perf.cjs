// Плавность под замедленным процессором: ~2 400 операций, худшая задача главного потока и сумма, мс.
//   node scripts/e2e/perf.cjs http://localhost:4191/ http://localhost:4180/     — «было» и «стало» по очереди
//   CPU=4 RUNS=3 OPS=2400 ONLY=sheet,type — множитель, прогоны, записи, часть сценариев
// Гонять, когда машину ничто не занимает: соседний прогон завышает всё в 1,5–2 раза.
const { chromium } = require('playwright')

const URLS = process.argv.slice(2).length ? process.argv.slice(2) : ['http://localhost:4180/']
const CPU = +(process.env.CPU || 4)
const RUNS = +(process.env.RUNS || 3)
const OPS = +(process.env.OPS || 2400)
const ONLY = process.env.ONLY?.split(',')
const ACTIVE = '.tab-panel:not([data-off])'

const seed = ({ n, theme }) => {
  if (localStorage.getItem('finance-mini-app:v1')) return
  for (const k of ['onboarded', 'curAsked', 'remindAsked', 'botWrite', 'tourDone', 'homeNudge']) localStorage.setItem('koshel:' + k, '1')
  localStorage.setItem('koshel:lastVersion', '9.9.9')
  localStorage.setItem('koshel:clarity', '0')
  localStorage.setItem('koshel:chNudge', '{"off":1}')
  const cats = ['food', 'cafe', 'transport', 'home', 'health', 'fun']
  const tx = Array.from({ length: n }, (_, i) => {
    const at = Date.now() - i * 5.2 * 3600e3
    const inc = i % 40 === 7
    return { id: 'p' + (1000 + i).toString(36) + Math.floor(at).toString(36), type: inc ? 'income' : 'expense', amount: inc ? 2400 : 3 + ((i * 37) % 90), categoryId: inc ? 'salary' : cats[i % 6], date: new Date(at).toISOString(), note: i % 3 ? '' : 'заметка ' + (i % 50), currency: 'EUR' }
  })
  const state = { transactions: tx, currency: 'EUR', lastTxCurrency: 'EUR', lang: 'ru', themeMode: theme, coins: 1200, bonusXp: 900, monthlyBudget: 1800, streak: { count: 3, best: 9, lastClaim: null } }
  localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state, version: 23 }))
}

/** Задачи главного потока страницы за время действия. */
async function measure(browser, page, act) {
  await browser.startTracing(page, { categories: ['disabled-by-default-devtools.timeline', '__metadata'] })
  await act()
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString())
  const mains = new Set(traceEvents.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map((e) => e.pid + ':' + e.tid))
  const by = {}
  for (const e of traceEvents) if (e.name === 'RunTask' && e.dur && mains.has(e.pid + ':' + e.tid)) (by[e.pid] ||= []).push(e.dur / 1000)
  const tasks = Object.values(by).sort((a, b) => b.length - a.length)[0] || []
  return { max: Math.max(0, ...tasks), sum: tasks.reduce((a, b) => a + b, 0), long: tasks.filter((t) => t > 50).length }
}

async function run(url) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(seed, { n: OPS, theme: 'dark' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(6000)
  const cdp = await ctx.newCDPSession(page)
  const out = {}
  const wait = (ms) => page.waitForTimeout(ms)
  const step = async (name, act) => {
    if (ONLY && !ONLY.includes(name)) return act()
    const t0 = Date.now()
    out[name] = await measure(browser, page, act)
    if (process.env.LOG) console.error(name, Date.now() - t0, 'мс', Math.round(out[name].max))
  }
  const tab = (id) => page.locator(`[data-tour="tab-${id}"]`).click()
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const swipe = async (from, to) => {
    await touch('touchStart', from, 420)
    for (let i = 1; i <= 14; i++) {
      await touch('touchMove', from + ((to - from) * i) / 14, 420)
      await wait(12)
    }
    await touch('touchEnd')
    await wait(500)
  }
  await page.goto(url)
  await wait(500)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
  await wait(7000)

  for (const id of ['analytics', 'rewards', 'profile']) await step('первый заход: ' + id, async () => { await tab(id); await wait(900) })
  await tab('home'); await wait(900)
  await step('вкладки по кругу', async () => { for (const id of ['analytics', 'rewards', 'profile', 'home']) { await tab(id); await wait(350) } })
  await step('листание пальцем', async () => { await swipe(330, 60); await swipe(60, 330); await swipe(330, 60); await swipe(60, 330) })
  await tab('home'); await wait(700)
  await step('открыть запись', async () => { await page.locator('[data-tour="plus"]').click(); await wait(900) })
  const keys = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[aria-modal=true] [data-tour="keypad"] button')].filter((b) => /^\d$/.test(b.textContent)).map((b) => { const r = b.getBoundingClientRect(); return [b.textContent, { x: r.x, y: r.y, width: r.width, height: r.height }] })))
  await step('набор суммы', async () => {
    for (const c of '1250753286') {
      const b = keys[c]
      await touch('touchStart', b.x + b.width / 2, b.y + b.height / 2)
      await touch('touchEnd')
      await wait(140)
    }
    await wait(300)
  })
  await page.locator('[aria-modal=true] [data-tour="categories"] button').first().click()
  await wait(400)
  if (process.env.LOG) console.error('сумма:', await page.locator('[aria-modal=true] [data-amount]').first().innerText())
  await step('записать', async () => { await page.locator('[aria-modal=true] [data-tour="save"]').first().click(); await wait(1200) })
  await tab('rewards'); await wait(900)
  const tiles = page.locator(`${ACTIVE} .stagger.grid-cols-2 > button`)
  await step('открыть Путь/Титулы', async () => { await tiles.nth(3).click(); await wait(1200) })
  await step('прокрутка Пути/Титулов', async () => { for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 260); await wait(60) } })
  await tab('rewards'); await wait(900)
  await step('открыть Магазин', async () => { await tiles.nth(0).click(); await wait(1200) })
  await step('прокрутка Магазина', async () => { for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 260); await wait(60) } })
  await tab('rewards'); await wait(900)
  await step('открыть рейтинг', async () => { await tiles.nth(1).click(); await wait(1200) })
  await browser.close()
  return out
}

const mid = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
;(async () => {
  const all = URLS.map(() => [])
  for (let r = 0; r < RUNS; r++) for (const [i, u] of URLS.entries()) all[i].push(await run(u))
  console.log(`CPU ×${CPU}, записей ${OPS}, прогонов ${RUNS}, медианы. Худшая задача / всего, мс`)
  console.log(' '.repeat(28) + URLS.map((u) => u.replace(/https?:\/\/localhost/, '').padStart(16)).join(''))
  for (const k of Object.keys(all[0][0])) {
    console.log(k.padEnd(28) + all.map((runs) => `${Math.round(mid(runs.map((r) => r[k].max)))} / ${Math.round(mid(runs.map((r) => r[k].sum)))}`.padStart(16)).join(''))
  }
})()
