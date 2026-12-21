// Подсказка бюджета 2.16 (vite preview :4180) — часы 21.12.2026: бюджета нет, учёт с 1 октября
//   (октябрь 40 000, ноябрь 50 000 ₽) → на Главной «Обычно за месяц уходит около 45 000 ₽»,
//   в Планировании «Поставить 45 000 ₽ — как обычный месяц» ставит бюджет; новичку подсказки нет.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = process.env.SHOTS || path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
let passes = 0
const ok = (c, m, extra) => {
  if (c) passes++
  else fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

/** id операции, созданной в момент `ms` (хвост — момент создания, как у стора). */
const sid = (ms, i = 0) => 'x' + (1000 + i).toString(36) + Math.floor(ms).toString(36)

async function newApp(browser, { date, state = {}, tx = [], width = 390, scheme = 'dark', inbox = null, telegram = false }) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', colorScheme: scheme })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  const calls = []
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const url = r.request().url()
    calls.push(url)
    if (url.endsWith('/inbox/get') && inbox) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, items: inbox }) })
    if (url.endsWith('/data/get')) return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"data":null}' })
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' })
  })
  await ctx.addInitScript((iso) => {
    const T = new Date(iso).getTime()
    const D = Date
    const off = T - D.now()
    class FD extends D {
      constructor(...a) {
        super(...(a.length ? a : [D.now() + off]))
      }
      static now() {
        return D.now() + off
      }
    }
    globalThis.Date = FD
  }, date)
  await ctx.addInitScript(({ state, tx, scheme, telegram }) => {
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1')
      localStorage.clear()
      for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:botWrite', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0'], ['koshel:homeNudge', '1'], ['koshel:chNudge', JSON.stringify({ off: 1 })]]) localStorage.setItem(k, v)
      // Обжитое приложение: операции месяц назад, id не нашего формата — серии по истории нет.
      const base = []
      const now = new Date()
      for (let i = 0; i < 12; i++) {
        const d = new Date(now)
        d.setDate(d.getDate() - 30 - i)
        d.setHours(10, 0, 0, 0)
        base.push({ id: 'old-' + i, type: 'expense', amount: 7 + i, categoryId: ['food', 'cafe', 'transport'][i % 3], date: d.toISOString(), currency: 'EUR' })
      }
      const st = Object.assign({ transactions: [...tx, ...base], currency: 'EUR', lastTxCurrency: 'EUR', lang: 'ru', themeMode: scheme, coins: 100, bonusXp: 0, streak: { count: 0, best: 0, lastClaim: null } }, state)
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: st, version: 21 }))
    }
    const noop = () => {}
    window.Telegram = {
      WebApp: {
        initData: telegram ? 'query_id=e2e' : '', initDataUnsafe: { user: { id: 4242, first_name: 'Тест' } },
        platform: 'ios', version: '8.0', colorScheme: scheme, themeParams: {},
        isVersionAtLeast: () => true, ready: noop, expand: noop, close: noop,
        setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
        disableVerticalSwipes: noop, enableVerticalSwipes: noop, onEvent: noop, offEvent: noop,
        openLink: noop, openTelegramLink: noop, enableClosingConfirmation: noop, disableClosingConfirmation: noop,
        HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
      },
    }
  }, { state, tx, scheme, telegram })
  const page = await ctx.newPage()
  page.errs = []
  page.calls = calls
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForTimeout(1400)
  return { ctx, page }
}

const store = async (page) => {
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
  return page.evaluate(() => JSON.parse(localStorage.getItem('finance-mini-app:v1') || 'null')?.state)
}
const ACTIVE = '.tab-panel:not([data-off])'
const progress = (page) => page.locator('[data-tour="tab-rewards"]').click().then(() => page.waitForTimeout(1300))
const tile = (page) => page.locator(`${ACTIVE} [data-streak-tile]`)
const sheet = (page) => page.locator('[aria-modal=true]').last()
const toast = (page) => page.locator('[data-toast]')
const toastText = (page) => toast(page).innerText().catch(() => '')
const keys = async (page, digits) => {
  for (const d of digits) await sheet(page).getByRole('button', { name: d, exact: true }).click()
}
/** Записать трату в открытой шторке. */
async function spend(page, digits = ['3', '0', '0'], cat = 'Еда') {
  await keys(page, digits)
  await sheet(page).getByRole('button', { name: cat, exact: true }).click()
  await sheet(page).getByRole('button', { name: 'Записать расход' }).click()
  await page.waitForTimeout(1100)
}



;(async () => {
  const browser = await chromium.launch()
  const day = (m, d, amount, i) => ({ id: 'b' + i, type: 'expense', amount, categoryId: 'food', date: new Date(2026, m, d, 12).toISOString(), currency: 'RUB' })
  const tx = [day(9, 1, 20000, 1), day(9, 15, 20000, 2), day(10, 3, 30000, 3), day(10, 20, 20000, 4), day(11, 5, 3000, 5)]
  const { ctx, page } = await newApp(browser, { date: '2026-12-21T12:00:00', tx, state: { currency: 'RUB', lastTxCurrency: 'RUB', monthlyBudget: 0 } })
  const hint = page.locator(`${ACTIVE} [data-budget-typical]`)
  const ht = await hint.innerText().catch(() => '')
  ok(/Обычно за месяц уходит около 45\s000/.test(ht.replace(/\u00A0|\u202F/g, ' ')), 'Главная: «Обычно за месяц уходит около 45 000»', ht)
  await page.locator(ACTIVE).getByText('Задать бюджет месяца').click()
  await page.waitForTimeout(1000)
  const b = sheet(page).locator('[data-budget-typical]')
  const bt = await b.innerText().catch(() => '')
  ok(/Поставить 45\s000/.test(bt.replace(/\u00A0|\u202F/g, ' ')), 'Планирование: «Поставить 45 000 — как обычный месяц»', bt)
  await page.screenshot({ path: path.join(OUT, 'budget-typical.png') })
  await b.click()
  await page.waitForTimeout(500)
  const st = await store(page)
  ok(st.monthlyBudget === 45000, 'бюджет поставлен: 45 000', st.monthlyBudget)
  ok(await sheet(page).locator('[data-budget-typical]').count() === 0, 'с бюджетом подсказки нет')
  ok(page.errs.length === 0, 'без ошибок на странице', page.errs)
  await ctx.close()
  await browser.close()
  console.log(fails ? `budget: упало ${fails} из ${fails + passes}` : `budget: ${passes} проверок OK`)
  process.exit(fails ? 1 : 0)
})()
