// Пустая Главная (vite preview :4180): новичок записывает через «+», бюджет просим со следующего запуска;
// запись бота в демо выключает демо; пустой период у старого пользователя — по-старому; «Обновления» у
// новичка без счётчика 80+ версий, у обновившегося — со счётчиком. Сама карточка-костёр — first-run.cjs.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
let checks = 0
const ok = (c, m, extra) => { checks++; if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra))) }

async function newApp(browser, { tz = 'Europe/Moscow', width = 390, height = 844, preset, wait = 1500, theme = 'dark', inbox } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: tz, colorScheme: theme })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  let inboxLeft = inbox ? [...inbox] : []
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const u = r.request().url()
    // Записи бота: отдаём один раз (подтверждение снимает их с очереди).
    if (u.endsWith('/inbox/get')) {
      const items = inboxLeft
      inboxLeft = []
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, items }) })
    }
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"referrals":0,"friends":[]}' })
  })
  await ctx.addInitScript(({ preset, theme }) => {
    if (preset && !sessionStorage.getItem('__p')) {
      for (const [k, v] of Object.entries(preset)) localStorage.setItem(k, v)
      sessionStorage.setItem('__p', '1')
    }
    const noop = () => {}
    window.__links = []
    window.Telegram = {
      WebApp: {
        initData: 'user=%7B%22id%22%3A4242%7D&hash=x',
        initDataUnsafe: { user: { id: 4242, first_name: 'Тест', allows_write_to_pm: true } },
        platform: 'ios', version: '8.0', colorScheme: theme, themeParams: {},
        isVersionAtLeast: () => true,
        ready: noop, expand: noop, close: noop,
        setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
        disableVerticalSwipes: noop, enableVerticalSwipes: noop,
        onEvent: noop, offEvent: noop, openLink: noop,
        openTelegramLink: (u) => window.__links.push(u),
        showConfirm: (m, cb) => cb && cb(true),
        requestWriteAccess: (cb) => cb && cb(true),
        HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
      },
    }
  }, { preset, theme })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForTimeout(wait)
  return { ctx, page }
}

const panel = (page) => page.locator('.tab-panel:not([data-off])')
const first = (page) => panel(page).locator('[data-first-record]')
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('finance-mini-app:v1') || 'null'))
const hero = (page) => page.locator('[data-tour="balance"]').first().textContent().then((t) => t || '')
const sheetOpen = (page) => page.evaluate(() => { const b = document.querySelector('[data-tour=save]'); return !!b && b.getBoundingClientRect().bottom <= innerHeight + 4 })
const toastText = (page) => page.locator('[data-toast]').textContent().catch(() => '')
const clarityHas = (page, name) => page.evaluate((name) => ((window.clarity && window.clarity.q) || []).some((a) => a[0] === 'event' && a[1] === name), name)
/** Записать трату через открытую шторку: цифры → категория → «Записать». */
const record = async (page, digits, cat) => {
  for (const d of digits) await page.locator('[data-tour="keypad"]').getByRole('button', { name: d, exact: true }).click()
  await page.locator('[data-tour="categories"]').getByRole('button', { name: cat, exact: true }).click()
  await page.locator('[data-tour="save"]').click()
  await page.waitForTimeout(1300)
}
/** Строка «Обновления» в Профиле: текст и есть ли кружок-счётчик. */
const updatesRow = async (page) => {
  await page.locator('[data-tour="tab-profile"]').click()
  await page.waitForTimeout(900)
  return panel(page).evaluate((root) => {
    const title = [...root.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === 'Обновления')
    const row = title && (title.closest('button') || title.parentElement.parentElement)
    const badge = row && [...row.querySelectorAll('span')].find((s) => /^\d+$/.test(s.textContent.trim()) && s.className.includes('rounded-full'))
    return { text: row ? row.textContent.replace(/\s+/g, ' ').trim() : '', badge: badge ? Number(badge.textContent) : 0 }
  })
}

;(async () => {
  const browser = await chromium.launch()

  /* 1. Новичок: своя запись → Главная с категорией, бюджет — со следующего запуска; «Обновления» без счётчика. */
  {
    const { ctx, page } = await newApp(browser)
    ok(await first(page).isVisible(), 'пустая Главная новичка — вопрос про последнюю трату')
    ok((await first(page).getAttribute('data-clarity-unmask')) === 'true', 'Clarity: карточка открыта')
    ok(!(await panel(page).getByText('Пусто, но это поправимо').count()), 'старого «Пусто, но это поправимо» нет')
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(900)
    ok(await sheetOpen(page), '«+» — шторка записи открыта')
    await record(page, ['3', '5', '0'], 'Еда')
    const st = await store(page)
    ok(st?.state.transactions?.length === 1 && st.state.transactions[0].amount === 350 && st.state.transactions[0].categoryId === 'food', 'трата записана: 350, Еда', st?.state.transactions)
    ok(await panel(page).getByText('Еда', { exact: true }).first().isVisible(), 'запись видна на Главной: категория «Еда»')
    ok(!(await panel(page).getByText('Задать бюджет месяца').count()), 'пока горит костёр, бюджет не просим')
    const upd = await updatesRow(page)
    ok(upd.badge === 0 && /Обновления\s*v\d+\.\d+\.\d+/.test(upd.text), 'Профиль новичка: «Обновления» без счётчика, только версия', upd)
    await page.reload()
    await page.waitForTimeout(1500)
    ok(!(await first(page).count()) && await panel(page).getByText('Задать бюджет месяца').isVisible(), 'следующий запуск: карточки нет, строка бюджета вернулась')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 2. Бот записал, пока включено демо: демо выключено, тост говорит почему. */
  {
    const demoBlob = JSON.stringify({ state: { transactions: [], demoMode: true, currency: 'RUB', themeMode: 'dark' }, version: 18 })
    const item = { id: 'bot-1', type: 'expense', amount: 450, currency: 'RUB', categoryId: 'transport', note: 'Такси', date: new Date().toISOString() }
    const { ctx, page } = await newApp(browser, { preset: { 'finance-mini-app:v1': demoBlob, 'koshel:onboarded': '1', 'koshel:curAsked': '1', 'koshel:lastVersion': '2.9.0' }, inbox: [item], wait: 1800 })
    const toast = await toastText(page)
    await page.waitForTimeout(500)
    const st = await store(page)
    ok(st?.state.demoMode === false && st.state.transactions.length === 1 && st.state.transactions[0].amount === 450, 'запись бота в демо — демо выключено, запись в сторе', { demo: st?.state.demoMode, tx: st?.state.transactions })
    ok(/Демо выключено/.test(toast) && /Здесь теперь твои записи/.test(toast), 'тост: «Демо выключено · Здесь теперь твои записи»', toast)
    ok(!(await page.getByText('Демо-режим: примерные данные').count()) && (await panel(page).getByText('Транспорт', { exact: true }).first().isVisible()), 'плашки демо нет, запись бота видна')
    await page.screenshot({ path: path.join(OUT, 'empty-5-bot-demo-off.png') })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 3. Старый пользователь: пусто только в этом периоде — так и сказано, без демо; «Обновления» со счётчиком. */
  {
    const DAY = 86_400_000
    const blob = JSON.stringify({ state: { transactions: [{ id: 'o1', type: 'expense', amount: 10, categoryId: 'food', date: new Date(Date.now() - 45 * DAY).toISOString(), note: '', currency: 'RUB' }], currency: 'RUB', themeMode: 'dark' }, version: 18 })
    const { ctx, page } = await newApp(browser, { preset: { 'finance-mini-app:v1': blob, 'koshel:onboarded': '1', 'koshel:curAsked': '1', 'koshel:lastVersion': '2.9.0' } })
    ok(!(await first(page).count()) && (await panel(page).getByText('За этот период записей нет').isVisible()) && !(await panel(page).getByText(/демо/i).count()), 'записи есть, период пуст — «За этот период записей нет», без демо')
    const upd = await updatesRow(page)
    ok(upd.badge > 0, 'обновившийся с 2.9.0 — счётчик обновлений на месте', upd)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  await browser.close()
  console.log(fails ? `\n${fails} FAIL из ${checks}` : `\nвсё OK (${checks} проверок)`)
  process.exit(fails ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
