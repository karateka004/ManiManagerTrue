// Серия записей 2.16 (vite preview :4180) — часы страницы подменены:
//   20 января 2027 — без серии: плитка «Серия дня» с «Забрать +5»; первая запись — тост «Серия началась» с
//                    пламенем, +5/+2 к монетам и опыту; плитка с галочкой;
//                    «Отменить» снимает день; запись снова — день засчитан;
//   21 января      — вчерашняя запись: «2-й день подряд»;
//   21 января      — запись бота за вчера (подменённый /inbox с at) двигает
//                    серию без монет задним числом, запись в приложении — 3-й день;
//   20 января      — «Пора записать» на Главной: тот же тост с «Отменить»;
//   21 декабря 2026 — адвент: плитка «Продли записью или окошком дня»,
//                    запись засчитывает день, окошко его уже не засчитывает;
//   320 px и светлая тема — плитка и тост.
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

  /* 1. 20 января: серии нет → первая запись, отмена, снова запись. */
  {
    const { ctx, page } = await newApp(browser, { date: '2027-01-20T10:00:00' })
    await progress(page)
    const t0 = await tile(page).innerText()
    ok(t0.includes('Серия дня') && /Забери день или запиши трату/.test(t0), 'плитка «Серия дня»: «Забери день или запиши трату»', t0)
    ok((await tile(page).getAttribute('data-streak-tile')) === 'wait' && /Забрать\s*\+\s*5/.test(t0), 'день не засчитан — бейдж «Забрать +5»', t0)
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    const tt = await toastText(page)
    ok(/^Серия началась/m.test(tt) && /Отменить/.test(tt), 'тост «Серия началась» с «Отменить»', tt)
    ok(/\+7 монет/.test(tt), 'в тосте монеты: 2 за запись + 5 за день серии', tt)
    ok(await toast(page).locator('svg.text-orange-400').count() === 1, 'в тосте — пламя')
    let st = await store(page)
    ok(st.streak.count === 1 && st.streak.lastClaim === '2027-01-20' && st.coins === 107 && st.bonusXp === 2, 'серия 1, +7 монет, +2 опыта', { s: st.streak, c: st.coins, x: st.bonusXp })
    ok((await tile(page).getAttribute('data-streak-tile')) === 'done' && /Пока один день/.test(await tile(page).innerText()), 'плитка: галочка и «Пока один день»', await tile(page).innerText())
    await page.screenshot({ path: path.join(OUT, 'streak-1-started.png') })
    // «Отменить» — день снят, монеты и опыт назад.
    await toast(page).getByRole('button', { name: 'Отменить' }).click()
    await page.waitForTimeout(700)
    st = await store(page)
    ok(st.streak.count === 0 && st.streak.lastClaim === null && st.coins === 100 && st.bonusXp === 0, 'отмена снимает день серии, монеты и опыт', { s: st.streak, c: st.coins, x: st.bonusXp })
    ok((await tile(page).getAttribute('data-streak-tile')) === 'wait', 'после отмены — снова «Забрать»')
    // Две записи подряд: день засчитывает только первая.
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page, ['1', '5', '0'], 'Кафе')
    ok(/Серия началась/.test(await toastText(page)), 'запись после отмены — день засчитан снова')
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page, ['5', '0'], 'Еда')
    const t2 = await toastText(page)
    ok(/^Записано\n/.test(t2) && !/подряд|серия/.test(t2), 'вторая запись за день — обычный «Записано»', t2)
    st = await store(page)
    ok(st.streak.count === 1 && st.coins === 107, 'вторая запись монет и дня не добавила', { s: st.streak, c: st.coins })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 1б. Касание плитки засчитывает день (как до 2.16); запись после — обычный «Записано». */
  {
    const { ctx, page } = await newApp(browser, {
      date: '2027-01-21T09:30:00',
      state: { streak: { count: 1, best: 1, lastClaim: '2027-01-20' } },
    })
    await progress(page)
    await tile(page).click()
    await page.waitForTimeout(900)
    let st = await store(page)
    ok(st.streak.count === 2 && st.streak.lastClaim === '2027-01-21' && st.coins > 100, 'касание плитки: день засчитан, монеты пришли', { s: st.streak, c: st.coins })
    ok((await tile(page).getAttribute('data-streak-tile')) === 'done' && /2 дня подряд/.test(await tile(page).innerText()), 'плитка после касания: галочка и «2 дня подряд»', await tile(page).innerText())
    const coins = st.coins
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    const tt = await toastText(page)
    ok(/^Записано\n/.test(tt) && !/подряд/.test(tt), 'запись после касания — обычный «Записано»', tt)
    st = await store(page)
    ok(st.streak.count === 2 && st.coins === coins + 2, 'запись после касания — только +2 за запись', { s: st.streak, c: st.coins, before: coins })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 2. 21 января: вчера была запись → «2-й день подряд». */
  {
    const y = new Date('2027-01-20T19:00:00+01:00').getTime()
    const { ctx, page } = await newApp(browser, {
      date: '2027-01-21T09:30:00',
      tx: [{ id: sid(y), type: 'expense', amount: 12, categoryId: 'food', date: new Date(y).toISOString(), currency: 'EUR' }],
      state: { streak: { count: 1, best: 1, lastClaim: '2027-01-20' } },
    })
    await progress(page)
    ok(/Пока один день/.test(await tile(page).innerText()) && (await tile(page).getAttribute('data-streak-tile')) === 'wait', 'утром: серия 1 жива, «Забрать» ждёт', await tile(page).innerText())
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    ok(/^2-й день подряд/m.test(await toastText(page)), 'тост «2-й день подряд»', await toastText(page))
    ok(/2 дня подряд/.test(await tile(page).innerText()) && (await tile(page).getAttribute('data-streak-tile')) === 'done', 'плитка: галочка и «2 дня подряд»', await tile(page).innerText())
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 3. Запись боту вчера вечером, приложение открыто сегодня: /inbox с at. */
  {
    const d19 = new Date('2027-01-19T20:00:00+01:00').getTime()
    const at = new Date('2027-01-20T21:15:00+01:00').getTime()
    const { ctx, page } = await newApp(browser, {
      date: '2027-01-21T09:30:00',
      telegram: true,
      tx: [{ id: sid(d19), type: 'expense', amount: 9, categoryId: 'cafe', date: new Date(d19).toISOString(), currency: 'EUR' }],
      state: { streak: { count: 1, best: 1, lastClaim: '2027-01-19' } },
      inbox: [{ id: 'in1', type: 'expense', amount: 450, categoryId: 'transport', note: 'такси', date: new Date(at).toISOString(), at }],
    })
    await page.waitForTimeout(1500)
    let st = await store(page)
    const bot = st.transactions.find((t) => t.note === 'такси')
    ok(!!bot && bot.id.endsWith(at.toString(36)), 'запись бота получила id из момента сообщения', bot?.id)
    ok(st.streak.count === 2 && st.streak.lastClaim === '2027-01-20', 'вчерашняя запись бота продлила серию до 2 (по вчера)', st.streak)
    ok(st.coins === 102 && st.bonusXp === 0, 'без наград серии задним числом (только +2 за запись дня)', { c: st.coins, x: st.bonusXp })
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    ok(/^3-й день подряд/m.test(await toastText(page)), 'запись в приложении — «3-й день подряд»', await toastText(page))
    st = await store(page)
    ok(st.streak.count === 3 && st.coins === 102 + 15, 'серия 3 — рубеж: +15 монет', { s: st.streak, c: st.coins })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 4. «Пора записать» на Главной: тот же тост с «Отменить». */
  {
    const tx = []
    for (const m of [8, 9, 10, 11]) {
      const d = new Date(2026, m, 17, 9, 0).getTime()
      tx.push({ id: sid(d, m), type: 'expense', amount: 13, categoryId: 'phone', note: 'Связь', date: new Date(d).toISOString(), currency: 'EUR' })
    }
    const { ctx, page } = await newApp(browser, { date: '2027-01-20T10:00:00', tx })
    const due = page.locator(`${ACTIVE} .card`).filter({ hasText: 'Пора записать' })
    ok(await due.count() === 1, 'карточка «Пора записать» на Главной')
    await due.getByRole('button', { name: 'Записать' }).first().click()
    await page.waitForTimeout(900)
    const tt = await toastText(page)
    ok(/^Серия началась/m.test(tt) && /Связь/.test(tt) && /Отменить/.test(tt), '«Пора записать» — тост записи с серией и «Отменить»', tt)
    let st = await store(page)
    const n = st.transactions.length
    ok(st.streak.count === 1, '«Пора записать» засчитала день', st.streak)
    await toast(page).getByRole('button', { name: 'Отменить' }).click()
    await page.waitForTimeout(700)
    st = await store(page)
    ok(st.transactions.length === n - 1 && st.streak.count === 0 && st.coins === 100, '«Отменить» убрала запись и день серии', { n: st.transactions.length, s: st.streak, c: st.coins })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 5. Адвент, 21 декабря 2026: запись засчитывает день, окошко — уже нет. */
  {
    const y = new Date('2026-12-20T19:00:00+01:00').getTime()
    const { ctx, page } = await newApp(browser, {
      date: '2026-12-21T10:00:00',
      tx: [{ id: sid(y), type: 'expense', amount: 12, categoryId: 'food', date: new Date(y).toISOString(), currency: 'EUR' }],
      state: { streak: { count: 2, best: 2, lastClaim: '2026-12-20' }, advent: ['2026-12-20', '2026-12-19'] },
    })
    await progress(page)
    const at = await page.locator(`${ACTIVE} [data-advent-tile]`).innerText()
    ok(/Продли записью или\s+окошком дня/.test(at), 'адвент: «Продли записью или окошком дня»', at)
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    ok(/^3-й день подряд/m.test(await toastText(page)), 'адвент: запись засчитала 3-й день', await toastText(page))
    let st = await store(page)
    const coins = st.coins
    await page.locator(`${ACTIVE} [data-advent-calendar] .adv-door[data-day="21"]`).click()
    await page.waitForTimeout(1200)
    st = await store(page)
    ok(st.streak.count === 3 && st.advent.includes('2026-12-21'), 'окошко открыто, день серии второй раз не засчитан', st.streak)
    ok(st.coins >= coins, 'монеты окошка пришли', { before: coins, after: st.coins })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 6. 320 px и светлая тема: плитка и тост. */
  {
    const { ctx, page } = await newApp(browser, { date: '2027-01-20T10:00:00', width: 320, scheme: 'light' })
    await progress(page)
    const box = await tile(page).boundingBox()
    ok(box && box.width < 320 && box.x >= 0, '320 px: плитка в экране', box)
    await page.screenshot({ path: path.join(OUT, 'streak-320-light-wait.png') })
    await page.locator('[data-tour="plus"]').click()
    await page.waitForTimeout(800)
    await spend(page)
    const tb = await toast(page).boundingBox()
    ok(tb && tb.x >= 0 && tb.x + tb.width <= 320, '320 px: тост в экране', tb)
    ok(/Серия началась/.test(await toastText(page)), '320 px: тост серии', await toastText(page))
    // Заголовок тоста влезает целиком (раньше «Записано · …» обрезалось многоточием).
    const fits = await toast(page).evaluate((el) => {
      const line = el.querySelector('[class*="line-clamp"]')
      return line ? { sw: line.scrollHeight, cw: line.clientHeight } : null
    })
    ok(fits && fits.sw <= fits.cw, '320 px: заголовок тоста без многоточия', fits)
    await page.screenshot({ path: path.join(OUT, 'streak-320-light-done.png') })
    const sw = await page.evaluate(() => document.documentElement.scrollWidth)
    ok(sw <= 320, 'нет прокрутки вбок', sw)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  await browser.close()
  console.log(`\nstreak: ${passes} OK, ${fails} FAIL`)
  process.exit(fails ? 1 : 0)
})()
