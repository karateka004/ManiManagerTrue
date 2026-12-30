// Ручной регулярный платёж 2.16 (vite preview :4180) — часы подменены на 21.12.2026:
//   трата «Зал» 7 декабря (одна — расчёт её не узнаёт) → правка → ⟳ «Сделать регулярным»
//   → тост «Каждый месяц, 7-го» → Аналитика «Платежи» → шторка: строка «отмечен тобой»
//   и «×» (снять, «Вернуть»); повтор в правке — кнопка нажата, второе касание снимает.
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
  const at = new Date('2026-12-07T18:00:00').getTime()
  const tx = [{ id: sid(at), type: 'expense', amount: 2500, categoryId: 'health', note: 'Зал', date: new Date(at).toISOString(), currency: 'EUR' }]
  const { ctx, page } = await newApp(browser, { date: '2026-12-21T12:00:00', tx, state: { recurringManual: [] } })
  // Открыть трату: строка категории → строка операции.
  const openTx = async () => {
    await page.locator('[data-tour="tab-home"]').click()
    await page.waitForTimeout(700)
    const row = page.locator(`${ACTIVE}`).getByText('Зал', { exact: true }).first()
    if (!(await row.isVisible().catch(() => false))) {
      await page.locator(`${ACTIVE}`).getByText('Здоровье', { exact: true }).first().click()
      await page.waitForTimeout(600)
    }
    await page.locator(`${ACTIVE}`).getByText('Зал', { exact: true }).first().click()
    await page.waitForTimeout(900)
  }
  await openTx()
  const btn = sheet(page).locator('[data-repeat]')
  ok(await btn.count() === 1 && (await btn.getAttribute('aria-pressed')) === 'false', 'в правке траты — кнопка ⟳ «Сделать регулярным платежом»')
  await btn.click()
  await page.waitForTimeout(500)
  const tt = await toastText(page)
  ok(/Регулярный платёж/.test(tt) && /7-го/.test(tt), 'тост «Регулярный платёж · Каждый месяц, 7-го»', tt)
  ok((await btn.getAttribute('aria-pressed')) === 'true', 'кнопка нажата')
  let st = await store(page)
  ok(st.recurringManual?.length === 1 && st.recurringManual[0].day === 7 && st.recurringManual[0].title === 'Зал' && st.recurringManual[0].amount === 2500, 'в сторе — ручной платёж 7-го', st.recurringManual)
  await page.screenshot({ path: path.join(OUT, 'recurring-1-sheet.png') })
  await sheet(page).getByRole('button', { name: 'Закрыть' }).click()
  await page.waitForTimeout(700)
  // Главная: «Пора записать» — срок 7-го прошёл, а платёж отмечен сегодня: не просрочка.
  const home = await page.locator(ACTIVE).innerText()
  ok(!/Пора записать/i.test(home), 'отметили после срока — «Пора записать» не зовёт', home.slice(0, 300))
  await page.locator('[data-tour="tab-analytics"]').click()
  await page.waitForTimeout(1500)
  // Платежи — шарами на полосе месяца; весь список — в шторке.
  const strip = page.locator(`${ACTIVE} [data-an="payments"]`)
  await strip.scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(600)
  ok(/в\sмесяц/.test(await strip.innerText()), 'единственный платёж уже записан — блок в одну строку')
  await strip.locator('button').first().click()
  await page.waitForTimeout(1000)
  const w = page.locator('[data-an="payments-sheet"]')
  const wt = (await w.innerText().catch(() => '')).replace(/\u00A0/g, ' ')
  ok(/Зал/.test(wt) && /отмечен тобой/.test(wt) && /7 января/.test(wt), 'шторка платежей: «Зал», «отмечен тобой», следующий — 7 января', wt)
  await w.screenshot({ path: path.join(OUT, 'recurring-2-widget.png') }).catch(() => {})
  await w.locator('[data-rec-remove]').click()
  await page.waitForTimeout(500)
  ok(/Больше не регулярный/.test(await toastText(page)), 'снять — тост «Больше не регулярный»')
  st = await store(page)
  ok(st.recurringManual.length === 0, 'снят из стора')
  await toast(page).getByRole('button', { name: 'Вернуть' }).click()
  await page.waitForTimeout(400)
  st = await store(page)
  ok(st.recurringManual.length === 1, '«Вернуть» — снова в списке')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  // Правка: второе касание снимает.
  await openTx()
  await sheet(page).locator('[data-repeat]').click()
  await page.waitForTimeout(400)
  st = await store(page)
  ok(st.recurringManual.length === 0 && (await sheet(page).locator('[data-repeat]').getAttribute('aria-pressed')) === 'false', 'повторное касание ⟳ снимает')
  ok(page.errs.length === 0, 'без ошибок на странице', page.errs)
  await ctx.close()
  await browser.close()
  console.log(fails ? `recurring: упало ${fails} из ${fails + passes}` : `recurring: ${passes} проверок OK`)
  process.exit(fails ? 1 : 0)
})()
