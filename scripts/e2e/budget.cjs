// Подсказка бюджета 2.16 (vite preview :4180) — часы 21.12.2026: бюджета нет, учёт с 1 октября
//   (октябрь 40 000, ноябрь 50 000 ₽) → на Главной «Обычно за месяц уходит около 45 000 ₽»,
//   вкладка «Бюджет»: готовые суммы (обычный месяц, −10 %, −20 %), «Осталось на декабрь», темп с засечкой,
//   «Куда уходит», «Изменить» → Enter, «Лимиты», «Убрать бюджет», 320 px.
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
  const ed = sheet(page).locator('[data-budget-editor]')
  const et = (await ed.innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
  ok(/Как обычный месяц\s*45 000/.test(et) && /Сэкономить 10%\s*41 000/.test(et) && /Сэкономить 20%\s*36 000/.test(et), 'редактор: готовые суммы — обычный месяц, −10 %, −20 %', et)
  ok(await ed.locator('[data-budget-save]').isDisabled(), '«Сохранить» неактивна без суммы')
  await page.screenshot({ path: path.join(OUT, 'budget-1-editor.png') })
  await ed.locator('[data-budget-preset="1"]').click()
  await page.waitForTimeout(600)
  let st = await store(page)
  ok(st.monthlyBudget === 41000, 'выбор «−10 %» ставит 41 000 (круглая сумма)', st.monthlyBudget)
  const tab = sheet(page).locator('[data-budget-tab]')
  const tt = (await tab.innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
  ok(/Осталось на декабрь/.test(tt) && /38 000/.test(tt), 'главное: «Осталось на декабрь 38 000»', tt.slice(0, 200))
  ok(/Потрачено 3 000 ₽ из 41 000 ₽/.test(tt) && /С запасом/.test(tt), 'полоса и темп: «С запасом»', tt.slice(0, 300))
  ok(/Можно в день/.test(tt) && /Прогноз месяца/.test(tt), 'показатели: «можно в день» и прогноз')
  ok(/Куда уходит/.test(tt) && await tab.locator('[data-budget-cat="food"]').count() === 1 && !/% бюджета/.test(tt), '«Куда уходит»: еда — строкой с полосой, без подписи', tt)
  await page.screenshot({ path: path.join(OUT, 'budget-2-tab.png') })
  // Изменить → своя сумма → «Сохранить» (Enter).
  await tab.locator('[data-budget-edit]').click()
  await page.waitForTimeout(300)
  const input = sheet(page).locator('[data-budget-editor] input')
  ok((await input.inputValue()).replace(/\D/g, '') === '41000', 'правка: в поле текущий бюджет')
  await input.fill('50000')
  await input.press('Enter')
  await page.waitForTimeout(500)
  st = await store(page)
  ok(st.monthlyBudget === 50000 && await sheet(page).locator('[data-budget-tab]').count() === 1, 'своя сумма — Enter сохраняет и закрывает редактор', st.monthlyBudget)
  // «Лимиты» ведёт на вкладку лимитов.
  await sheet(page).locator('[data-budget-tab]').getByRole('button', { name: 'Лимиты', exact: true }).click()
  await page.waitForTimeout(400)
  ok(await sheet(page).locator('[data-budget-tab]').count() === 0, '«Лимиты» открывает вкладку лимитов')
  await sheet(page).getByRole('button', { name: 'Бюджет', exact: true }).click()
  await page.waitForTimeout(400)
  await sheet(page).locator('[data-budget-edit]').click()
  await sheet(page).locator('[data-budget-remove]').click()
  await page.waitForTimeout(400)
  st = await store(page)
  ok(st.monthlyBudget === 0 && await sheet(page).locator('[data-budget-editor]').count() === 1, '«Убрать бюджет» — снова редактор', st.monthlyBudget)
  // 320 px — без горизонтальной прокрутки.
  await page.setViewportSize({ width: 320, height: 640 })
  await sheet(page).locator('[data-budget-preset="0"]').click()
  await page.waitForTimeout(500)
  const wide = await page.evaluate(() => [...document.querySelectorAll('[data-budget-tab] *')].some((e) => e.getBoundingClientRect().right > window.innerWidth + 1))
  ok(!wide, '320 px: ничего не вылезает за край')
  await page.screenshot({ path: path.join(OUT, 'budget-3-320.png') })
  ok(page.errs.length === 0, 'без ошибок на странице', page.errs)
  await ctx.close()
  // Светлая тема: та же вкладка с бюджетом.
  {
    const { ctx, page } = await newApp(browser, { date: '2026-12-21T12:00:00', tx, scheme: 'light', state: { currency: 'RUB', lastTxCurrency: 'RUB', monthlyBudget: 41000 } })
    await page.locator(ACTIVE).locator('button').filter({ hasText: /Можно потратить|сегодня/i }).first().click().catch(() => {})
    await page.waitForTimeout(1000)
    const tab = sheet(page).locator('[data-budget-tab]')
    ok(await tab.count() === 1, 'светлая: карточка бюджета на Главной ведёт во вкладку «Бюджет»')
    await page.screenshot({ path: path.join(OUT, 'budget-4-light.png') })
    ok(page.errs.length === 0, 'светлая: без ошибок', page.errs)
    await ctx.close()
  }
  // 2.18: 5 декабря — итог ноября и перенос остатка, аренда отмечена ⟳ на 25-е (впереди).
  {
    const nov = (d, amount, i) => ({ id: 'n' + i, type: 'expense', amount, categoryId: 'food', date: new Date(2026, 10, d, 12).toISOString(), currency: 'RUB' })
    const rent = { id: 'rent1', categoryId: 'home', amount: 30000, day: 25, title: 'Аренда', createdAt: new Date(2026, 9, 1).getTime() }
    const goal = { id: 'g1', title: 'Отпуск', target: 100000, saved: 1000, icon: '', createdAt: 0 }
    const { ctx, page } = await newApp(browser, {
      date: '2026-12-05T12:00:00',
      tx: [nov(3, 20000, 1), nov(15, 30000, 2), { ...nov(2, 2000, 3), date: new Date(2026, 11, 2, 12).toISOString() }],
      state: { currency: 'RUB', lastTxCurrency: 'RUB', monthlyBudget: 62000, recurringManual: [rent], goals: [goal] },
    })
    const homeLine = (await page.locator(`${ACTIVE} [data-fixed-ahead]`).innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
    ok(/Впереди платежи на 30 000/.test(homeLine), 'Главная: «впереди платежи на 30 000»', homeLine)
    await page.locator(ACTIVE).locator('button').filter({ hasText: /сегодня/i }).first().click()
    await page.waitForTimeout(1000)
    const res = sheet(page).locator('[data-budget-result]')
    const rt = (await res.innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
    ok(/Итог: ноябрь/i.test(rt) && /Бюджет выдержан, осталось 12 000/.test(rt), 'итог ноября: «Бюджет выдержан, осталось 12 000»', rt)
    ok(await res.locator('[data-close-goal="g1"]').count() === 1, 'остаток можно отложить в цель «Отпуск»')
    let tt = (await sheet(page).locator('[data-budget-tab]').innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
    ok(/Свободно на траты/.test(tt) && /30 000/.test(tt), 'главное: «Свободно на траты» (62 000 − 2 000 − 30 000)', tt.slice(0, 300))
    ok(/Осталось 60 000 ₽, из них 30 000 ₽ — платежи впереди/.test(tt), 'подпись: сколько из остатка — платежи впереди', tt.slice(0, 400))
    const fx = sheet(page).locator('[data-budget-fixed]')
    const ft = (await fx.innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
    ok(/Аренда/.test(ft) && /25 декабря/.test(ft) && /30 000/.test(ft), '«Регулярные платежи»: аренда 25 декабря', ft)
    await page.screenshot({ path: path.join(OUT, 'budget-5-result.png') })
    await res.locator('[data-close-carry]').click()
    await page.waitForTimeout(800)
    const st = await store(page)
    ok(st.budgetMeta?.carry?.m === '2026-12' && st.budgetMeta.carry.v === 12000 && st.budgetMeta.closed === '2026-11', 'перенос: +12 000 к декабрю, ноябрь закрыт', st.budgetMeta)
    ok(/12 000.*декабрь/.test((await toastText(page)).replace(/\u00A0|\u202F/g, ' ')), 'тост про перенос', await toastText(page))
    ok(await sheet(page).locator('[data-budget-result]').count() === 0, 'итог закрыт — карточка ушла')
    tt = (await sheet(page).locator('[data-budget-tab]').innerText().catch(() => '')).replace(/\u00A0|\u202F/g, ' ')
    ok(/\+12 000 ₽ перенесено/.test(tt) && /Потрачено 2 000 ₽ из 74 000 ₽/.test(tt) && /42 000/.test(tt), 'бюджет декабря 74 000, свободно 42 000', tt.slice(0, 400))
    await page.screenshot({ path: path.join(OUT, 'budget-6-carry.png') })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.waitForTimeout(300)
    const wide = await page.evaluate(() => [...document.querySelectorAll('[data-budget-tab] *')].some((e) => e.getBoundingClientRect().right > window.innerWidth + 1))
    ok(!wide, '320 px: платежи и перенос не вылезают за край')
    ok(page.errs.length === 0, 'итог месяца: без ошибок', page.errs)
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `budget: упало ${fails} из ${fails + passes}` : `budget: ${passes} проверок OK`)
  process.exit(fails ? 1 : 0)
})()
