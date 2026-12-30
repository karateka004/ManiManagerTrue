// «Итоги года» (vite preview, BASE= — адрес): часы страницы — 30 декабря и позже.
//   активный год: карточка на Главной вместо остальных → история из шести экранов, листание
//   касанием, назад, само, удержание — пауза, «×», Escape; после — карточки нет, вход в Профиле;
//   средний и малый — экранов меньше или столько же, две записи — ничего; демо — ничего;
//   3 января — сначала год, потом итоги декабря; 17-го — ещё зовёт, 25-го — нет; ссылка ?startapp=year; en, 320 px, «меньше движения»;
//   суммы не попадают в атрибуты DOM.
// ONLY=активный,малый — только эти разделы. Разделы независимы: идут по два сразу.
const path = require('node:path')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { launch } = require('../lab/turn.cjs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean)
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
let fails = 0
let passes = 0
const ok = (c, m, extra) => {
  if (c) passes++
  else fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

let yearTx
async function open(browser, { who = 'big', date = '2026-12-30T21:00:00', lang = 'ru', width = 390, height = 760, calm = false, start = '', state = {}, seen } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', colorScheme: 'dark', reducedMotion: calm ? 'reduce' : 'no-preference' })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  const cur = lang === 'en' ? 'USD' : 'RUB'
  const tx = who === 'empty' ? [] : yearTx(who, new Date(2026, 11, 30, 21), cur)
  await ctx.addInitScript(
    ({ date, tx, lang, cur, start, state, seen }) => {
      const off = new Date(date).getTime() - Date.now()
      const D = Date
      class FD extends D {
        constructor(...a) {
          super(...(a.length ? a : [D.now() + off]))
        }
        static now() {
          return D.now() + off
        }
      }
      globalThis.Date = FD
      if (!sessionStorage.getItem('__seeded')) {
        sessionStorage.setItem('__seeded', '1')
        localStorage.clear()
        for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:botWrite', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0'], ...(seen ? [['koshel:year', seen]] : [])]) localStorage.setItem(k, v)
        localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: Object.assign({ transactions: tx, currency: cur, lastTxCurrency: cur, lang, themeMode: 'dark', coins: 100, bonusXp: 2200, streak: { count: 0, best: 0, lastClaim: null } }, state), version: 24 }))
      }
      const noop = () => {}
      const back = []
      window.__back = back
      window.Telegram = {
        WebApp: {
          initData: 'signed', initDataUnsafe: { user: { id: 4242, first_name: 'Тест' }, start_param: start || undefined },
          platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {},
          isVersionAtLeast: () => true, ready: noop, expand: noop, close: noop, shareToStory: noop,
          setHeaderColor: (c) => (window.__head = c), setBackgroundColor: noop, setBottomBarColor: noop,
          disableVerticalSwipes: noop, enableVerticalSwipes: noop, onEvent: noop, offEvent: noop, openLink: noop, openTelegramLink: noop,
          HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
          BackButton: { show: noop, hide: noop, onClick: (f) => back.push(f), offClick: (f) => back.splice(back.indexOf(f), 1) },
        },
      }
    },
    { date, tx, lang, cur, start, state, seen },
  )
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.locator('[data-tour="balance"]').first().waitFor()
  return page
}
const CARD = '[data-year-card]'
const STORY = '[data-year-story]'
const at = (p) => p.locator(STORY).getAttribute('data-year-story').then(Number)
const ready = (p) => p.locator(`${STORY}[data-ready]`).waitFor({ timeout: 15000 })
const step = async (p, side = 0.8) => {
  const { width, height } = p.viewportSize()
  await p.touchscreen.tap(width * side, height * 0.62)
  await p.waitForTimeout(350)
}
const gone = (p) => p.locator(STORY).waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false)
/** Сколько разных цветов на холсте: пустой или одноцветный рисунок — не рисунок. */
const colors = (p, sel) => p.locator(sel).evaluate((c) => new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size)
const body = (p) => p.locator(`${STORY} .ys-copy:not(.is-out)`).innerText()

const parts = {
  async активный(b) {
    const p = await open(b)
    await p.locator(CARD).waitFor({ timeout: 8000 })
    ok(true, 'активный: карточка «Твой год» на Главной')
    ok(await p.locator('[data-year-card] canvas[data-on]').waitFor({ timeout: 8000 }).then(() => true, () => false), 'карточка: рисунок готов')
    await p.waitForTimeout(5200)
    ok((await colors(p, CARD + ' canvas')) > 60, 'карточка: дом с горящими окнами', await colors(p, CARD + ' canvas'))
    await p.screenshot({ path: path.join(OUT, 'year-home.png') })
    await p.locator(CARD).tap()
    await ready(p)
    ok((await p.locator('.ys-bar').count()) === 6, 'шесть экранов', await p.locator('.ys-bar').count())
    ok(await p.evaluate(() => document.querySelector('[data-year-story]').contains(document.activeElement)), 'фокус внутри истории')
    ok(/с записями в 2026-м/.test((await body(p)).replace(/\u00a0/g, ' ')), 'экран 1: дни с записями', await body(p))
    const seen = [await body(p)]
    for (let i = 1; i < 6; i++) {
      await step(p)
      seen.push(await body(p))
      ok((await at(p)) === i, `касание справа — экран ${i + 1}`, await at(p))
      await p.waitForTimeout(700)
      ok((await colors(p, '.ys-art')) > 60, `экран ${i + 1}: рисунок на месте`, await colors(p, '.ys-art'))
    }
    ok(new Set(seen).size === 6, 'на каждом экране свой факт', seen)
    ok(await p.getByRole('button', { name: 'Поделиться' }).isVisible(), 'в конце — «Поделиться»')
    await step(p)
    ok((await at(p)) === 5, 'с последнего экрана касание не уводит')
    await step(p, 0.1)
    ok((await at(p)) === 4, 'касание слева — назад')
    // Суммы и названия — не в атрибутах: их Clarity пишет как есть.
    const leak = await p.evaluate(() => [...document.querySelectorAll('[data-year-story], [data-year-story] *')].filter((e) => !e.closest('svg')).flatMap((e) => [...e.attributes].map((a) => a.value)).filter((v) => /₽|\d[\d\u00a0\u202f ]{4,}\d/.test(v) && !/px|polygon|rgb/.test(v)))
    ok(leak.length === 0, 'в атрибутах нет сумм', leak)
    ok(await p.evaluate(() => [...document.querySelectorAll('.ys-copy, .ys .sr-only')].every((e) => e.closest('[data-clarity-mask]'))), 'текст с данными под маской')
    await p.locator('.ys-x').tap()
    ok(await gone(p), '«×» закрывает')
    ok((await p.evaluate(() => localStorage.getItem('koshel:year'))) === '2026', 'просмотр запомнен')
    await p.reload()
    await p.locator('[data-tour="balance"]').first().waitFor()
    await p.waitForTimeout(1500)
    ok((await p.locator(CARD).count()) === 0, 'со следующего запуска на Главной не зовём')
    await p.locator('[data-tour="tab-profile"]').tap()
    const again = p.locator('.tab-panel:not([data-off]) [data-year-again]')
    await again.waitFor({ timeout: 5000 })
    await again.scrollIntoViewIfNeeded()
    await p.waitForTimeout(500)
    await p.screenshot({ path: path.join(OUT, 'year-profile.png') })
    await again.tap()
    await ready(p)
    ok(true, 'Профиль: «Смотреть итоги 2026 года» открывает историю')
    await p.keyboard.press('Escape')
    ok(await gone(p), 'Escape закрывает')
    ok((await p.locator('.tab-panel:not([data-off]) [data-year-again]').count()) === 1, 'под историей — тот же Профиль')
    ok(p.errs.length === 0, 'без ошибок', p.errs)
  },
  async время(b) {
    const p = await open(b, { start: 'year', seen: '2026' })
    await ready(p)
    ok(true, 'ссылка ?startapp=year открывает и просмотренную')
    // Удержание: полоска стоит.
    const cdp = await p.context().newCDPSession(p)
    const bar = () => p.evaluate(() => document.querySelector('.ys-bar i').getAnimations()[0]?.currentTime ?? -1)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 450 }] })
    await p.waitForTimeout(400)
    const t1 = await bar()
    await p.waitForTimeout(900)
    const t2 = await bar()
    ok(Math.abs(t2 - t1) < 30 && t1 > 0, 'удержание — пауза', [t1, t2])
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await p.waitForTimeout(300)
    ok((await at(p)) === 0, 'после удержания экран тот же')
    ok((await bar()) > t2, 'отпустил — идёт дальше')
    ok(await p.locator(STORY + '[data-year-story="1"]').waitFor({ timeout: 9000 }).then(() => true, () => false), 'дальше листается само')
    await p.evaluate(() => window.__back[window.__back.length - 1]?.())
    ok(await gone(p), '«Назад» Telegram закрывает')
    ok(p.errs.length === 0, 'без ошибок', p.errs)
  },
  async средний(b) {
    const p = await open(b, { who: 'mid', lang: 'en', width: 320, height: 568 })
    await p.locator(CARD).tap({ timeout: 8000 })
    await ready(p)
    const n = await p.locator('.ys-bar').count()
    ok(n >= 4 && n <= 6, 'средний: 4–6 экранов', n)
    for (let i = 0; i < n; i++) {
      const wide = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.ys-copy')].map((e) => e.scrollWidth - e.clientWidth)))
      ok(wide <= 0 && !/[а-яё]/i.test((await body(p)).replace(/Кофе|Такси/g, '')), `en 320: экран ${i + 1} влезает и по-английски`, [wide, await body(p)])
      if (i < n - 1) await step(p)
    }
    await p.getByRole('button', { name: 'Done' }).tap()
    ok(await gone(p), '«Done» закрывает')
    ok(p.errs.length === 0, 'без ошибок', p.errs)
  },
  async малый(b) {
    const p = await open(b, { who: 'small', date: '2027-01-17T12:00:00', calm: true })
    await p.locator(CARD).tap({ timeout: 8000 })
    await ready(p)
    const n = await p.locator('.ys-bar').count()
    ok(n >= 3 && n <= 5, 'малый, 17 января: 3–5 экранов', n)
    ok((await p.locator(STORY).getAttribute('data-still')) === '', '«меньше движения»: стоячие кадры')
    const a = await p.locator('.ys-art').evaluate((c) => c.toDataURL().length)
    await p.waitForTimeout(400)
    ok(a === (await p.locator('.ys-art').evaluate((c) => c.toDataURL().length)), 'кадр не двигается')
    await step(p)
    ok((await at(p)) === 1 && (await colors(p, '.ys-art')) > 100, 'листается')
    await p.keyboard.press('Escape')
    ok(await gone(p), 'Escape закрывает')
  },
  async тихо(b) {
    let p = await open(b, { who: 'none' })
    await p.waitForTimeout(1500)
    ok((await p.locator(CARD).count()) === 0, 'две записи: карточки нет')
    await p.context().close()
    p = await open(b, { who: 'big', state: { demoMode: true } })
    await p.waitForTimeout(1500)
    ok((await p.locator(CARD).count()) === 0, 'демо: карточки нет')
    await p.context().close()
    p = await open(b, { who: 'big', date: '2027-01-25T12:00:00' })
    await p.waitForTimeout(1500)
    ok((await p.locator(CARD).count()) === 0, '25 января: карточки нет')
    await p.context().close()
    // Начало января: сначала год, закрыли — на том же месте итоги декабря.
    p = await open(b, { who: 'big', date: '2027-01-03T12:00:00' })
    const month = p.locator('.tab-panel:not([data-off]) [data-an="story"]')
    await p.locator(CARD).waitFor({ timeout: 8000 })
    ok((await month.count()) === 0, '3 января: сначала год, итоги декабря ждут')
    await p.getByRole('button', { name: 'Закрыть' }).first().tap()
    ok(await month.waitFor({ timeout: 5000 }).then(() => true, () => false), '3 января: год закрыли — на его месте итоги декабря')
    await p.context().close()
    p = await open(b)
    await p.locator(CARD).waitFor({ timeout: 8000 })
    ok((await p.getByText('Окошко').count()) + (await p.getByText('главный экран').count()) === 0, 'другие карточки ждут')
    await p.getByRole('button', { name: 'Закрыть' }).first().tap()
    ok(await p.locator(CARD).waitFor({ state: 'detached', timeout: 2000 }).then(() => true, () => false), '«×» на карточке убирает её')
    ok(p.errs.length === 0, 'без ошибок', p.errs)
  },
}

;(async () => {
  ;({ yearTx } = await import(pathToFileURL(path.join(__dirname, '../lab/year-data.mjs')).href))
  const b = await launch()
  const list = Object.keys(parts).filter((k) => !ONLY.length || ONLY.includes(k))
  const run = async () => {
    for (let k; (k = list.shift()); ) {
      try {
        await parts[k](b)
      } catch (e) {
        ok(false, `${k}: ${String(e.message).split('\n')[0]}`)
      }
    }
  }
  await Promise.all([run(), run()])
  await b.close()
  console.log(`\nИтоги года: ${passes} проверок, ошибок ${fails}`)
  process.exit(fails ? 1 : 0)
})()
