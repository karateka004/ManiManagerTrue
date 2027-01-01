// Аналитика 3 (vite preview :4180): лента блоков. Проверяем, что всё живое: меню
// периода и стрелки, палец по графику-гонке, находки, шары и строки категорий →
// карточка, календарь (режимы, день → правка записи), карта года, покупки, месяцы,
// платежи, «а если» с лимитом, «Спроси Кошель» → ассистент с вопросом, итоги месяца.
// Каждая шторка обязана лежать НАД нижней панелью (`covers`).
// Плюс: пустая аналитика у новичка, 320 px без горизонтальной прокрутки, светлая
// тема, «меньше движения». Данные — свои, выдуманные, на любой день месяца.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
const ok = (c, m, extra) => {
  if (!c) fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

// Первые дни месяца: в месяце ещё нет трат, показывать нечего — и сценарий, и страница живут 18-м числом прошлого.
const EARLY = new Date().getDate() < 10
if (EARLY) {
  const D = Date, t = new D()
  const off = new D(t.getFullYear(), t.getMonth() - 1, 18, 12).getTime() - D.now()
  globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
}

/** Траты каждый день, аренда 5-го, связь 12-го, зарплата 10-го и 25-го. */
function makeTransactions(now = new Date()) {
  let s = 17
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
  const start = new Date(now.getFullYear(), now.getMonth() - 8, 1)
  const out = []
  let n = 0
  const add = (at, type, amount, categoryId, note = '') =>
    out.push({ id: 'e' + (+at).toString(36) + (n++).toString(36), type, amount, categoryId, date: at.toISOString(), note, currency: 'RUB' })
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const y = d.getFullYear()
    const m = d.getMonth()
    const day = d.getDate()
    const at = (h) => new Date(y, m, day, h, 15)
    if (at(9) > now) break
    add(at(9), 'expense', Math.round((300 + rnd() * 2500) / 10) * 10, 'food', rnd() < 0.6 ? 'Продукты' : '')
    if (rnd() < 0.5) add(at(13), 'expense', Math.round((150 + rnd() * 900) / 10) * 10, 'cafe', 'Кофе')
    if (rnd() < 0.4) add(at(18), 'expense', Math.round((60 + rnd() * 700) / 10) * 10, 'transport', 'Такси')
    if (rnd() < 0.05) add(at(16), 'expense', Math.round((2000 + rnd() * 9000) / 10) * 10, 'clothes', 'Кроссовки')
    if (day === 5) add(at(12), 'expense', 38000, 'home', 'Аренда')
    if (day === 12) add(at(12), 'expense', 650, 'phone', 'Связь')
    // Доход и 1-го: иначе в первые 9 дней месяца доходов в текущем периоде нет —
    // и «доходы — Зарплата», и «Оба» в календаре падали по дате, а не по коду.
    if (day === 1) add(at(9), 'income', 7000, 'salary', 'Подработка')
    if (day === 10) add(at(12), 'income', 62000, 'salary', 'Аванс')
    if (day === 25) add(at(12), 'income', 58000, 'salary', 'Зарплата')
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1))
}

const blob = (state) => JSON.stringify({ state: { currency: 'RUB', lastTxCurrency: 'RUB', themeMode: 'dark', ...state }, version: 18 })
const BASE_PRESET = { 'koshel:onboarded': '1', 'koshel:lastVersion': '9.9.9', 'koshel:curAsked': '1', 'koshel:tourDone': '1', 'koshel:remindAsked': '1' }

async function newApp(browser, { preset, scheme = 'dark', width = 390, height = 844, now = EARLY ? new Date() : undefined } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Moscow', colorScheme: scheme })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  const asked = []
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const url = r.request().url()
    if (url.includes('/ask')) {
      asked.push(r.request().postData() || '')
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, card: { title: 'Ответ', text: 'Проверочный ответ' } }) })
    }
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"referrals":0,"friends":[]}' })
  })
  if (now) await ctx.addInitScript((at) => {
    const D = Date, off = at - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
  }, +now)
  await ctx.addInitScript(({ preset }) => {
    if (preset && !sessionStorage.getItem('__preset_done')) {
      for (const [k, v] of Object.entries(preset)) localStorage.setItem(k, v)
      sessionStorage.setItem('__preset_done', '1')
    }
    const noop = () => {}
    window.Telegram = {
      WebApp: {
        initData: 'user=%7B%22id%22%3A4242%7D&hash=x',
        initDataUnsafe: { user: { id: 4242, first_name: 'Тест', allows_write_to_pm: true } },
        platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {},
        isVersionAtLeast: () => true,
        ready: noop, expand: noop, close: noop,
        setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
        disableVerticalSwipes: noop, enableVerticalSwipes: noop,
        onEvent: noop, offEvent: noop, openLink: noop, openTelegramLink: noop,
        showConfirm: (m, cb) => cb && cb(true),
        requestWriteAccess: (cb) => cb && cb(true),
        HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
      },
    }
  }, { preset })
  const page = await ctx.newPage()
  page.errs = []
  page.asked = asked
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForTimeout(1200)
  return { ctx, page }
}

/** Открытая вкладка (скрытые панели — с data-off). */
const panel = (page) => page.locator('.tab-panel:not([data-off])')
const sheet = (page) => page.locator('[aria-modal=true]').last()
const title = async (page) => ((await panel(page).locator('[data-period]').textContent()) ?? '').trim()
const block = (page, name) => panel(page).locator(`[data-an="${name}"]`)
const txt = async (l) => ((await l.textContent()) ?? '').replace(/\s+/g, ' ')

async function toAnalytics(page) {
  await page.locator('[data-tour="tab-analytics"]').click()
  await page.waitForTimeout(1700)
}

/** Меню периода: открыть и выбрать режим. */
async function mode(page, name) {
  await panel(page).locator('[data-tour="analytics-head"] button').first().click()
  await page.waitForTimeout(300)
  await panel(page).getByRole('menuitemradio', { name, exact: true }).click()
  await page.waitForTimeout(1300)
}

/** Довести блок до экрана: ниже первого экрана он считается лениво. */
async function to(page, name) {
  const b = block(page, name)
  await b.scrollIntoViewIfNeeded()
  await page.waitForTimeout(700)
  return b
}

/**
 * Лист закрывает нижнюю панель: под точками «+» и всех вкладок (верх и середина)
 * сверху лежит шторка. Раньше шторки Аналитики рисовались под панелью.
 */
async function covers(page, name) {
  const over = await page.evaluate(() =>
    [...document.querySelectorAll('[data-tour="plus"], [data-tour^="tab-"]')]
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return [r.top + 2, (r.top + r.bottom) / 2].some((y) => !document.elementFromPoint((r.left + r.right) / 2, y)?.closest('[aria-modal=true]'))
      })
      .map((b) => b.dataset.tour),
  )
  ok(over.length === 0, `${name}: лист закрывает нижнюю панель`, over)
}

async function closeSheet(page) {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
}

/** Число героя: пока ведут пальцем, его показывает «живой» слой. */
const heroSum = (page) => page.evaluate(() => {
  const r = document.querySelector('.tab-panel:not([data-off]) [data-tour="spent"]')
  return (r.hasAttribute('data-live') ? r.querySelector('.race-live') : r.querySelector('.race-rest')).textContent.replace(/\s/g, '')
})

;(async () => {
  const browser = await chromium.launch()
  const txs = makeTransactions()

  /* 1. Человек с историей: всё на месте, всё нажимается. */
  {
    const { ctx, page } = await newApp(browser, { preset: { ...BASE_PRESET, 'finance-mini-app:v1': blob({ transactions: txs }) } })
    await toAnalytics(page)
    const hero = panel(page).locator('[data-tour="spent"]')
    const heroText = await txt(hero)
    ok(/Потрачено/.test(heroText) && /\d/.test(await heroSum(page)) && (await heroSum(page))[0] !== '0', 'герой: сумма и вывод словами', heroText.slice(0, 120))

    // Палец по графику: само число становится суммой к этому дню, отпустил — возвращается.
    const rest = await heroSum(page)
    const chart = hero.locator('.race-box')
    const now = new Date().getDate()
    if (now >= 4) {
      const box = await chart.boundingBox()
      await page.mouse.move(box.x + 14, box.y + box.height * 0.6)
      await page.mouse.down()
      await page.mouse.move(box.x + 24, box.y + box.height * 0.6, { steps: 3 })
      await page.waitForTimeout(150)
      const held = await heroSum(page)
      ok(held !== rest && /\d/.test(held), 'герой: палец меняет крупное число', { rest, held })
      await page.mouse.up()
      await page.mouse.move(200, 10)
      await page.waitForTimeout(1000)
      ok((await heroSum(page)) === rest, 'герой: отпустил — снова сумма периода', { rest, now: await heroSum(page) })
    }

    // Меню периода и стрелки.
    const month0 = await title(page)
    await mode(page, 'Неделя')
    ok((await title(page)) !== month0, 'меню периода: неделя', await title(page))
    await mode(page, 'Год')
    ok(/^\d{4}$/.test(await title(page)), 'меню периода: год', await title(page))
    await mode(page, 'День')
    ok(!page.errs.length, 'меню периода: день — без ошибок', page.errs)
    await mode(page, /^(За )?всё время$/i)
    await mode(page, 'Месяц')
    ok((await title(page)) === month0, 'меню периода: снова месяц', await title(page))
    await panel(page).locator('[data-tour="analytics-head"] button').first().click()
    await page.waitForTimeout(300)
    await panel(page).getByRole('menuitemradio', { name: 'Свои даты', exact: true }).click()
    await page.waitForTimeout(1200)
    await covers(page, 'свой период')
    await closeSheet(page)
    await mode(page, 'Месяц')
    ok(await panel(page).getByRole('button', { name: 'Вперёд' }).isDisabled(), 'стрелка «вперёд» на текущем месяце выключена')
    await panel(page).getByRole('button', { name: 'Назад' }).click()
    await page.waitForTimeout(1300)
    ok((await title(page)) !== month0, 'стрелка «назад»: прошлый месяц', await title(page))

    // Завершённый месяц: первая находка — обложка итогов, история на весь экран;
    // планов («Платежи», «А если») у прошлого нет.
    const entry = block(page, 'story')
    ok((await entry.count()) === 1, 'завершённый месяц: первая карточка — итоги')
    ok((await block(page, 'payments').count()) + (await block(page, 'whatif').count()) === 0, 'завершённый месяц: без «Платежей» и «А если»')
    if (await entry.count()) {
      await entry.click()
      await page.waitForTimeout(1600)
      const first = await txt(sheet(page))
      await covers(page, 'итоги месяца')
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(900)
      ok((await txt(sheet(page))) !== first && first.length > 8, 'итоги месяца: листаются', first.slice(0, 80))
      await closeSheet(page)
      ok((await page.locator('[role=dialog].ms, .ms[aria-modal=true]').count()) === 0, 'итоги месяца: Escape закрывает')
    }
    await panel(page).getByRole('button', { name: 'Вперёд' }).click()
    await page.waitForTimeout(1300)
    ok((await title(page)) === month0, 'стрелка «вперёд»: вернулись')

    // Находки: карточки с фразой, ссылка внутри страницы.
    const finds = block(page, 'finds')
    if (await finds.count()) {
      await to(page, 'finds')
      ok((await finds.locator('svg').count()) >= 1 && /[а-я]/i.test(await txt(finds)), 'находки: карточки с рисунком', (await txt(finds)).slice(0, 100))
    } else ok(now < 6, 'находок нет только в начале месяца')

    // Категории: строка → карточка; полгода под пальцем; доходы вторым заголовком.
    const orbs = await to(page, 'orbs')
    const rows = await orbs.locator('.orbs-row').count()
    ok(rows >= 2, 'категории: строки', rows)
    await orbs.locator('.orbs-row').filter({ hasText: 'Еда' }).first().click()
    await page.waitForTimeout(1000)
    const card = await txt(sheet(page))
    ok(/Еда/.test(card) && (await sheet(page).locator('.cs-month').count()) === 6, 'категория → карточка: полгода столбиков', card.slice(0, 80))
    await covers(page, 'карточка категории')
    const m2 = await sheet(page).locator('.cs-month').nth(2).boundingBox()
    const before = await txt(sheet(page).locator('.money').first())
    await page.mouse.move(m2.x + m2.width / 2, m2.y + 40)
    await page.mouse.down()
    await page.waitForTimeout(250)
    ok((await txt(sheet(page).locator('.money').first())) !== before, 'карточка: палец по столбикам показывает месяц', before)
    await page.mouse.up()
    await page.waitForTimeout(250)
    ok((await txt(sheet(page).locator('.money').first())) === before, 'карточка: отпустил — снова сумма периода')
    await sheet(page).getByRole('button', { name: 'Поставить лимит' }).click()
    await page.waitForTimeout(1500)
    ok(/Лимиты/.test(await txt(sheet(page))), 'карточка → «Поставить лимит» открывает лимиты')
    await covers(page, 'планирование')
    await closeSheet(page)
    await orbs.getByRole('button', { name: 'Откуда пришло' }).click()
    await page.waitForTimeout(900)
    ok(/Зарплата/.test(await txt(orbs)), 'категории: «Откуда пришло» — «Зарплата»')
    await orbs.getByRole('button', { name: 'Куда ушло' }).click()
    await page.waitForTimeout(700)

    // Календарь: день с тратами → шторка дня → запись → правка.
    const when = await to(page, 'when')
    const day = when.locator('button[data-day]:not([disabled])').filter({ has: page.locator('.sr-only', { hasText: '−' }) }).first()
    await day.scrollIntoViewIfNeeded()
    // Подпись для диктора — текстом в .sr-only, не aria-label: его Clarity пишет как есть.
    ok(!(await when.locator('button[data-day][aria-label]').count()), 'календарь: суммы не в атрибутах клеток')
    await day.click()
    await page.waitForTimeout(900)
    ok(/\d/.test(await txt(sheet(page))), 'календарь → шторка дня', (await txt(sheet(page))).slice(0, 80))
    await covers(page, 'день')
    await sheet(page).locator('button.text-left').first().click()
    await page.waitForTimeout(1100)
    const amount = await page.locator('[data-tour="amount"]').last().getAttribute('data-value')
    ok(Number(amount) > 0, 'шторка дня → запись открывается на правку', amount)
    await closeSheet(page)

    // Режимы календаря — в меню.
    const cells = (sign) => page.evaluate((sign) =>
      [...document.querySelectorAll('.tab-panel:not([data-off]) [data-an="when"] button[data-day]:not([disabled])')]
        .filter((b) => (b.querySelector('.sr-only')?.textContent ?? '').includes(sign))
        .map((b) => [...b.querySelectorAll('.wh-sum')].map((c) => c.textContent).join(' ')), sign)
    const pickMode = async (name) => {
      await block(page, 'when-mode').click()
      await page.waitForTimeout(300)
      await when.getByRole('menuitemradio', { name, exact: true }).click()
      await page.waitForTimeout(500)
    }
    const spent = await cells('−')
    ok(spent.length > 0 && spent.every((t) => /^\d/.test(t)), 'календарь «Траты»: в клетках сумма дня', spent.slice(0, 4))
    await pickMode('Траты и доходы')
    const both = await cells('+')
    ok(both.length > 0 && both.every((t) => /\+\d/.test(t)), 'календарь «Траты и доходы»: доход и трата двумя строками', both.slice(0, 3))
    await pickMode('Итог')
    ok((await cells('−')).some((t) => /[+−]\d/.test(t)), 'календарь «Итог»: итог дня со знаком', (await cells('−')).slice(0, 3))
    await pickMode('Траты')
    const year = when.getByRole('button', { name: /^(Год|\d{4})$/ })
    if (await year.count()) {
      await year.click()
      await page.waitForTimeout(900)
      ok((await block(page, 'when-year').count()) === 1, 'календарь: «Год» — карта года')
      await when.getByRole('button', { name: 'Месяц', exact: true }).click()
      await page.waitForTimeout(500)
    }

    // Покупки, месяцы, платежи.
    if (await block(page, 'swarm').count()) {
      const swarm = await to(page, 'swarm')
      ok(/\d+ покуп/.test(await txt(swarm)), 'покупки точками: сколько их', (await txt(swarm)).slice(0, 60))
      await swarm.getByRole('button', { name: 'Списком' }).click()
      await page.waitForTimeout(500)
      ok((await swarm.locator('button').count()) >= 3, 'покупки: «Списком» раскрывает строки')
    } else ok(now < 6, 'покупок точками нет только в начале месяца')
    const yr = await to(page, 'year')
    ok(/янв|фев|мар|апр|май|июн|июл|авг|сен|окт|ноя|дек/.test(await txt(yr)), 'месяцы: подписи', (await txt(yr)).slice(0, 80))
    const pay = await to(page, 'payments')
    // Аренда 5-го и связь 12-го записаны — блок сворачивается в одну строку с суммой в месяц.
    ok((now > 12 ? /в месяц/ : /Аренда/).test(await txt(pay)), 'платежи: полоса месяца, а когда всё оплачено — строка', (await txt(pay)).slice(0, 100))
    await pay.locator('button').first().click()
    await page.waitForTimeout(1000)
    ok(/Аренда/.test(await txt(sheet(page))) && /год/.test(await txt(sheet(page))), 'платежи → весь список', (await txt(sheet(page))).slice(0, 100))
    await covers(page, 'платежи')
    await closeSheet(page)

    // «А если»: ползунок меняет сумму года, лимит ставится и отменяется.
    const wi = await to(page, 'whatif')
    const slider = wi.getByRole('slider')
    const s0 = await txt(wi)
    await slider.focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(700)
    ok((await txt(wi)) !== s0, '«а если»: ползунок меняет сумму', s0.slice(0, 90))
    const budgets = async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
      return page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('finance-mini-app:v1')).state.budgets ?? {}).length)
    }
    const b0 = await budgets()
    await wi.getByRole('button', { name: /лимит/i }).click()
    await page.waitForTimeout(500)
    ok((await budgets()) === b0 + 1, '«а если»: лимит поставлен')
    await page.locator('[data-toast]').getByRole('button', { name: 'Отменить' }).click()
    await page.waitForTimeout(500)
    ok((await budgets()) === b0, '«а если»: «Отменить» снимает лимит')

    // «Спроси Кошель»: вопрос уходит ассистенту сразу.
    const ask = block(page, 'ask')
    ok((await ask.count()) === 1, '«Спроси Кошель» есть в Telegram')
    if (await ask.count()) {
      const q = ask.locator('button').first()
      await q.scrollIntoViewIfNeeded()
      const question = ((await q.textContent()) ?? '').trim()
      await q.click()
      await page.waitForTimeout(1500)
      ok((await sheet(page).textContent()).includes(question) && page.asked.some((x) => x.includes(question.slice(0, 12))), '«Спроси Кошель» → ассистент сразу задаёт вопрос', { question, asked: page.asked.length })
      await covers(page, 'ассистент')
      await closeSheet(page)
    }

    // Ушли на Главную и вернулись — без ошибок; горизонтальной прокрутки нет.
    await page.locator('[data-tour="tab-home"]').click()
    await page.waitForTimeout(700)
    await toAnalytics(page)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(wide <= 0, 'нет горизонтальной прокрутки (390)', wide)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(300)
    ok((await heroSum(page)) === rest, 'вернулись на вкладку — сумма на месте', await heroSum(page))
    await page.screenshot({ path: path.join(OUT, 'analytics-390.png') })
    await ctx.close()
  }

  /* 2. 320 px, светлая тема, «меньше движения»: всё влезает. */
  for (const [width, scheme, calm] of [[320, 'dark', false], [375, 'light', true]]) {
    const { ctx, page } = await newApp(browser, { preset: { ...BASE_PRESET, 'finance-mini-app:v1': blob({ transactions: txs, themeMode: scheme }) }, width, height: 700, scheme })
    if (calm) await page.emulateMedia({ reducedMotion: 'reduce' })
    await toAnalytics(page)
    ok((await heroSum(page))[0] !== '0', `${width} px: сумма сразу настоящая`, await heroSum(page))
    // Текст не вылезает за экран ни в одном блоке (карусели прокручиваются сами).
    const out = await page.evaluate(() => {
      const bad = []
      for (const el of document.querySelectorAll('.tab-panel:not([data-off]) .an-page *')) {
        if (el.children.length || !el.textContent.trim() || el.closest('.sr-only, [aria-hidden=true], .an-asks, [data-an="finds"], .wi-chips')) continue
        const r = el.getBoundingClientRect()
        if (r.width && (r.right > innerWidth + 1 || r.left < -1)) bad.push(el.textContent.trim().slice(0, 30))
      }
      return bad.slice(0, 5)
    })
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ok(wide <= 0, `${width} px, ${scheme}: без горизонтальной прокрутки`, wide)
    ok(out.length === 0, `${width} px: текст не выходит за экран`, out)
    await to(page, 'orbs')
    await block(page, 'orbs').locator('.orbs-row').first().click()
    await page.waitForTimeout(900)
    await covers(page, `${width} px, карточка категории`)
    await closeSheet(page)
    ok(page.errs.length === 0, `${width} px: ошибок нет`, page.errs)
    await page.screenshot({ path: path.join(OUT, `analytics-${width}-${scheme}.png`) })
    await ctx.close()
  }

  /* 3. Новичок без записей: пустая аналитика ведёт к первой записи. */
  {
    const { ctx, page } = await newApp(browser, { preset: { ...BASE_PRESET, 'finance-mini-app:v1': blob({ transactions: [] }) } })
    await toAnalytics(page)
    ok(await panel(page).getByText('Здесь пока пусто', { exact: true }).count() === 1, 'пусто: заглушка')
    await panel(page).getByRole('button', { name: 'Записать трату' }).click()
    await page.waitForTimeout(1000)
    ok(await page.locator('[data-tour="amount"]').count() >= 1, 'пусто: «Записать трату» открывает шторку записи')
    ok(page.errs.length === 0, 'пусто: ошибок нет', page.errs)
    await ctx.close()
  }

  /* 4. Начало месяца: обложка итогов прошлого на Главной. Посмотрел — со следующего запуска её нет. */
  {
    const d = new Date()
    const now = new Date(d.getFullYear(), d.getMonth() + 1, 3, 12)
    // В январе первой зовёт карточка «Твой год» — здесь она уже просмотрена (порядок двух карточек — в year.cjs).
    const { ctx, page } = await newApp(browser, { now, preset: { ...BASE_PRESET, 'koshel:year': String(now.getFullYear() - 1), 'finance-mini-app:v1': blob({ transactions: makeTransactions(now) }) } })
    const cover = block(page, 'story')
    await cover.waitFor({ timeout: 5000 }).catch(() => {})
    ok(await cover.count() === 1, 'Главная, 3-е число: обложка итогов')
    const month = new Date(d.getFullYear(), d.getMonth(), 1).toLocaleString('ru', { month: 'long' })
    ok((await txt(cover)).toLowerCase().includes(month), 'Главная: итоги прошлого месяца', await txt(cover))
    await cover.click()
    await page.waitForTimeout(1600)
    ok(await page.locator('[aria-modal=true]').count() === 1, 'Главная: касание открывает историю')
    await page.screenshot({ path: path.join(OUT, 'home-recap.png') })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
    ok(await page.locator('[aria-modal=true]').count() === 0, 'Главная: Escape закрывает историю')
    await page.reload()
    await page.waitForTimeout(2500)
    ok(await block(page, 'story').count() === 0, 'Главная: посмотренные итоги не возвращаются')
    ok(page.errs.length === 0, 'Главная: ошибок нет', page.errs)
    await ctx.close()
  }

  await browser.close()
  console.log(fails ? `\n${fails} проверок упало` : '\nВсе проверки прошли')
  process.exit(fails ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
