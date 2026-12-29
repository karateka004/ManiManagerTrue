// Первая трата без обходных путей (vite preview :4180): Главная человека без
// единой записи — «Записать первую трату» (та же шторка, что «+»), «Написать
// боту» (только в Telegram), демо — тихой ссылкой; своя запись в демо выключает
// демо и видна сразу (тост говорит почему), запись бота — тоже; демо не глушит
// повторное предложение обучения; пустой период у старого пользователя — по-
// старому; «Обновления» у новичка без счётчика 80+ версий, у обновившегося —
// со счётчиком; на предложении баланс уже в валюте региона (стор не тронут);
// 320 px и светлая тема.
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
const tourCard = (page) => page.locator('[data-tour-card]')
/** Отказаться от обучения новичка: «Сначала осмотрюсь» → «Всё равно пропустить». */
const declineTour = async (page) => {
  await tourCard(page).getByRole('button', { name: 'Сначала осмотрюсь' }).click()
  await page.waitForTimeout(500)
  await page.locator('[data-tour-quit]').getByRole('button', { name: 'Всё равно пропустить' }).click()
  await page.waitForTimeout(1000)
}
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

  /* 1. Новичок: отказался от обучения → пустая Главная с первой тратой. */
  {
    const { ctx, page } = await newApp(browser)
    // До ответа на предложение — валюта региона только на экране.
    const pre = { h: await hero(page), cur: (await store(page))?.state?.currency ?? null }
    ok(pre.h.includes('₽') && !pre.h.includes('$') && pre.cur !== 'RUB', 'предложение: баланс «0 ₽» по региону, стор не записан', pre)
    ok(/Записать первую трату/.test(await tourCard(page).textContent()), 'предложение: главная кнопка — «Записать первую трату»')
    await declineTour(page)
    ok((await store(page))?.state.currency === 'RUB' && (await hero(page)).includes('₽'), 'отказ от обучения: основная — RUB, «0 ₽»')
    ok(await first(page).isVisible(), 'пустая Главная новичка — карточка первой траты')
    const text = (await first(page).textContent()) || ''
    ok(/Начни с одной траты/.test(text) && /Какая была последняя покупка/.test(text), 'заголовок и короткий текст', text)
    ok(/Например: «Ушло\s300\sна\sкофе»/.test(text), 'подпись к боту — пример фразой', text)
    ok(!(await panel(page).getByText('Пусто, но это поправимо').count()), 'старого «Пусто, но это поправимо» нет')
    ok(!(await panel(page).getByText('Задать бюджет месяца').count()), 'без записей строки «Задать бюджет месяца» нет — первая трата главнее')
    ok((await first(page).getAttribute('data-clarity-unmask')) === 'true' && (await first(page).locator('[data-clarity-mask]').count()) === 1, 'Clarity: карточка открыта, пример с числом — под маской')
    const btns = await first(page).getByRole('button').allTextContents()
    ok(JSON.stringify(btns.map((s) => s.trim())) === JSON.stringify(['Записать первую трату', 'Написать боту', 'Посмотреть на примере']), 'кнопки: первая трата, бот, демо — по порядку', btns)
    const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ok(noScroll, 'без прокрутки вбок')
    await page.screenshot({ path: path.join(OUT, 'empty-1-home.png') })

    await first(page).getByRole('button', { name: 'Написать боту' }).click()
    await page.waitForTimeout(300)
    const links = await page.evaluate(() => window.__links)
    ok(links.length === 1 && links[0] === 'https://t.me/TrueManiManager_Bot', '«Написать боту» — openTelegramLink на бота', links)
    ok(await clarityHas(page, 'empty_bot'), 'Clarity: empty_bot')

    await first(page).getByRole('button', { name: 'Записать первую трату' }).click()
    await page.waitForTimeout(900)
    ok(await sheetOpen(page), '«Записать первую трату» — шторка записи открыта')
    ok(await clarityHas(page, 'empty_cta'), 'Clarity: empty_cta')
    await record(page, ['3', '5', '0'], 'Еда')
    const st = await store(page)
    ok(st?.state.transactions?.length === 1 && st.state.transactions[0].amount === 350 && st.state.transactions[0].categoryId === 'food', 'трата записана: 350, Еда', st?.state.transactions)
    ok(!(await first(page).count()), 'после записи карточки первой траты нет')
    ok(await panel(page).getByText('Еда', { exact: true }).first().isVisible(), 'запись видна на Главной: категория «Еда»')
    ok(await panel(page).getByText('Задать бюджет месяца').isVisible(), 'после первой записи строка бюджета вернулась')
    await page.screenshot({ path: path.join(OUT, 'empty-2-after-record.png') })

    const upd = await updatesRow(page)
    ok(upd.badge === 0 && /Обновления\s*v\d+\.\d+\.\d+/.test(upd.text), 'Профиль новичка: «Обновления» без счётчика, только версия', upd)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 2. Демо по ссылке → своя запись выключает демо и видна. */
  {
    const { ctx, page } = await newApp(browser)
    await declineTour(page)
    await first(page).getByRole('button', { name: 'Посмотреть на примере' }).click()
    await page.waitForTimeout(900)
    ok(await page.getByText('Демо-режим: примерные данные').isVisible(), '«Посмотреть на примере» — демо включено, плашка видна')
    ok(!(await first(page).count()), 'в демо карточки первой траты нет — демо-данные')
    ok(await clarityHas(page, 'empty_demo'), 'Clarity: empty_demo')
    await page.screenshot({ path: path.join(OUT, 'empty-3-demo.png') })
    await page.getByRole('button', { name: 'Добавить операцию' }).first().click()
    await page.waitForTimeout(900)
    await record(page, ['1', '2', '0'], 'Кафе')
    const toast = await toastText(page)
    await page.waitForTimeout(500)
    const st = await store(page)
    ok(st?.state.demoMode === false && st.state.transactions.length === 1, 'своя запись в демо — демо выключено, запись в сторе', { demo: st?.state.demoMode, n: st?.state.transactions?.length })
    ok(!(await page.getByText('Демо-режим: примерные данные').count()), 'плашки демо больше нет')
    ok(/Записано|Серия началась/.test(toast) && /Демо выключено/.test(toast) && /Отменить/.test(toast), 'тост записи — с «Отменить» и подстрокой «Демо выключено»', toast)
    ok(await panel(page).getByText('Кафе', { exact: true }).first().isVisible(), 'своя запись видна на Главной: «Кафе»')
    const h = await hero(page)
    ok(/−\s?120/.test(h) && /Доходы0(?!\d*[1-9])/.test(h), 'баланс — по своей записи (−120, доходов 0), не демо-данные', h)
    await page.screenshot({ path: path.join(OUT, 'empty-4-demo-off.png') })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 3. Бот записал, пока включено демо: демо выключено, тост говорит почему. */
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

  /* 4. Демо без своих записей не глушит повторное предложение обучения. */
  {
    const demoBlob = JSON.stringify({ state: { transactions: [], demoMode: true, currency: 'RUB', themeMode: 'dark' }, version: 18 })
    const { ctx, page } = await newApp(browser, { preset: { 'finance-mini-app:v1': demoBlob, 'koshel:onboarded': '1', 'koshel:curAsked': '1', 'koshel:lastVersion': '2.9.0' }, wait: 1000 })
    ok(!(await tourCard(page).count()), 'демо, своих записей нет: сразу при запуске — не мешаем')
    await page.waitForTimeout(2800)
    const text = (await tourCard(page).textContent().catch(() => '')) || ''
    ok(/Показать, как тут всё устроено/.test(text) && /Записать первую трату/.test(text), 'через пару секунд — повторное предложение, кнопка «Записать первую трату»', text)
    await tourCard(page).getByRole('button', { name: 'Записать первую трату' }).click()
    await page.waitForTimeout(1200)
    ok(/Нажми «\+»/.test((await tourCard(page).textContent()) || ''), 'первый шаг — по-прежнему «Нажми «+»» (без автонажатия)')
    const st = await store(page)
    ok(st?.state.demoMode === false, 'начали обучение — демо выключено (учебная запись не спрячется)', st?.state.demoMode)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 5. Старый пользователь: пусто только в этом периоде — так и сказано, без демо; «Обновления» со счётчиком. */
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

  /* 6. 320×568: новичок (тёмная) и светлая тема. */
  {
    const { ctx, page } = await newApp(browser, { width: 320, height: 568 })
    await page.screenshot({ path: path.join(OUT, 'empty-6-320-offer.png') })
    await declineTour(page)
    ok(await first(page).isVisible(), '320×568: карточка первой траты')
    const lay = await page.evaluate(() => {
      const r = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) } }
      const c = document.querySelector('.tab-panel:not([data-off]) [data-first-record]')
      const btn = c.querySelector('button')
      const bar = document.querySelector('[data-tour="tab-home"]')?.closest('nav') || document.querySelector('[data-tour="plus"]')
      return { card: r(c), main: r(btn), bar: bar ? r(bar) : null, sw: document.documentElement.scrollWidth, w: innerWidth, h: innerHeight }
    })
    ok(lay.sw <= lay.w && lay.card.left >= 12 && lay.card.right <= lay.w - 12, '320×568: без прокрутки вбок, поля по краям', lay)
    ok(lay.bar && lay.main.bottom <= lay.bar.top + 2, '320×568: «Записать первую трату» видна без прокрутки, над панелью вкладок', lay)
    await page.screenshot({ path: path.join(OUT, 'empty-7-320-home.png') })
    await first(page).getByRole('button', { name: 'Записать первую трату' }).scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(OUT, 'empty-8-320-scrolled.png') })
    await first(page).getByRole('button', { name: 'Записать первую трату' }).click()
    await page.waitForTimeout(900)
    ok(await sheetOpen(page), '320×568: «Записать первую трату» открывает шторку')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }
  {
    const blob = JSON.stringify({ state: { transactions: [], themeMode: 'light', currency: 'RUB' }, version: 18 })
    const { ctx, page } = await newApp(browser, { width: 320, height: 568, theme: 'light', preset: { 'finance-mini-app:v1': blob, 'koshel:onboarded': '1', 'koshel:curAsked': '1', 'koshel:tourAsk': JSON.stringify({ n: 3, d: 0 }) } })
    ok(await page.evaluate(() => !document.documentElement.classList.contains('dark')), 'светлая тема включена')
    ok(await first(page).isVisible(), 'светлая, 320 px: карточка первой траты')
    await first(page).getByRole('button', { name: 'Посмотреть на примере' }).scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(OUT, 'empty-9-320-light.png') })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  await browser.close()
  console.log(fails ? `\n${fails} FAIL из ${checks}` : `\nвсё OK (${checks} проверок)`)
  process.exit(fails ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
