/**
 * Съёмка настоящего приложения для анимации поста в канале: сборка из dist/
 * (vite preview), аккуратные данные в $, тёмная тема. Кадры — screencast
 * Chromium с временем каждого кадра; касания — отдельной дорожкой, их рисует
 * сцена (promo/channel.html), а не приложение.
 *
 *   npx vite preview --port 4173   (в корне, после npm run build)
 *   node promo/capture.cjs [url] [--scenario add|analytics|advent|sheet]
 *                                   → promo/out/capture/: кадры *.jpg, timeline.json и .js (для сцены)
 *
 * Сценарии: add (пост 2.7.1) — Аналитика свайпом туда-обратно и запись траты;
 * analytics (пост 2.11) — новая Аналитика: палец по графику «Потрачено»,
 * подсказки, категории, день календаря, палец по динамике.
 * advent (пост 2.13) — часы на 8 декабря: карточка Главной → шкатулка на
 * «Прогрессе», окошко дня (титул «Бюджетный эльф»), «Взять титул», рамка из
 * открытого раньше окошка.
 * sheet (пост 2.14) — новая шторка записи: «+», сумма, «Кафе» красит карточку,
 * заметка, долгое нажатие и перетаскивание категории, «Записать».
 */
const fs = require('node:fs')
const path = require('node:path')

function loadPlaywright() {
  for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) {
    try {
      return require(p)
    } catch {}
  }
  throw new Error('Нужен playwright: npm i -g playwright')
}

const args = process.argv.slice(2)
const flagAt = args.findIndex((a) => a.startsWith('--scenario'))
const SCENARIO = flagAt < 0 ? 'add' : args[flagAt].includes('=') ? args[flagAt].split('=')[1] : args[flagAt + 1]
const URL = args.find((a, i) => !a.startsWith('--') && i !== flagAt + 1) || 'http://localhost:4173/'
if (!['add', 'analytics', 'advent', 'sheet'].includes(SCENARIO)) throw new Error('сценарий: add, analytics, advent или sheet')
const OUT = path.join(__dirname, 'out', 'capture')
const W = 390
const H = 844
const DPR = 2

/** Telegram без Telegram: пользователь есть, тема тёмная, всё остальное — пустышки. */
const TG_STUB = `
(() => {
  const noop = () => {}
  const deep = () => new Proxy(function () {}, { get: (t, k) => (k === 'isVisible' ? false : deep()), apply: () => undefined })
  const wa = {
    initData: '', initDataUnsafe: { user: { id: 1001, first_name: 'Алекс', language_code: 'ru' } },
    colorScheme: 'dark', themeParams: {}, platform: 'ios', version: '8.0',
    isVersionAtLeast: () => true, ready: noop, expand: noop, setHeaderColor: noop, setBackgroundColor: noop,
    onEvent: noop, offEvent: noop, disableVerticalSwipes: noop, enableVerticalSwipes: noop,
    HapticFeedback: { impactOccurred: noop, selectionChanged: noop, notificationOccurred: noop },
    BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
  }
  window.Telegram = { WebApp: new Proxy(wa, { get: (t, k) => (k in t ? t[k] : deep()) }) }
})()`

/**
 * Данные: обычная жизнь в долларах, без привязки к стране. Для Аналитики —
 * четыре с лишним месяца: подсказкам нужны три прошлых периода к тому же дню.
 */
function seed({ days, version, extra }) {
  if (sessionStorage.getItem('seeded')) return
  sessionStorage.setItem('seeded', '1')
  localStorage.clear()
  for (const [k, v] of [
    ['koshel:onboarded', '1'],
    ['koshel:lastVersion', version],
    ['koshel:tourDone', '1'],
    ['koshel:curAsked', '1'],
    ['koshel:remindAsked', '1'],
    ['koshel:botWrite', '1'],
  ])
    localStorage.setItem(k, v)
  let s = 11
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
  const pick = (a) => a[Math.floor(rnd() * a.length)]
  const money = (lo, hi, cents = true) => {
    const v = lo + rnd() * (hi - lo)
    return cents ? Math.round(v * 2) / 2 : Math.round(v)
  }
  const tx = []
  const now = new Date()
  const at = (daysAgo, hour) => {
    const d = new Date(now)
    d.setDate(d.getDate() - daysAgo)
    d.setHours(hour, Math.floor(rnd() * 60), 0, 0)
    return d
  }
  let n = 0
  const add = (d, type, amount, categoryId, note) =>
    tx.push({ id: 'c' + d.getTime().toString(36) + (n++).toString(36), type, amount, categoryId, date: d.toISOString(), ...(note ? { note } : {}) })
  for (let day = days; day >= 1; day--) {
    const d = at(day, 9)
    const dom = d.getDate()
    if (dom === 1) add(at(day, 10), 'income', 4200, 'salary', 'Зарплата')
    if (dom === 15 && rnd() > 0.3) add(at(day, 18), 'income', money(450, 900, false), 'freelance', 'Проект')
    if (dom === 2) add(at(day, 12), 'expense', 980, 'home', 'Аренда')
    if (dom === 5) add(at(day, 13), 'expense', 25, 'phone', 'Связь')
    if (dom === 7) add(at(day, 19), 'expense', 45, 'sport', 'Зал')
    if (rnd() < 0.8) add(at(day, 8), 'expense', money(3.5, 6), 'cafe', pick(['Кофе', 'Капучино', 'Кофе']))
    if (rnd() < 0.45) add(at(day, 13), 'expense', money(10, 17), 'cafe', 'Обед')
    if (day % 3 === 0) add(at(day, 18), 'expense', money(28, 86), 'food', 'Продукты')
    if (rnd() < 0.35) add(at(day, 20), 'expense', money(9, 19), 'transport', 'Такси')
    else if (rnd() < 0.5) add(at(day, 8), 'expense', 2.5, 'transport', 'Метро')
    if (rnd() < 0.08) add(at(day, 21), 'expense', money(14, 40), 'fun', pick(['Кино', 'Концерт', 'Игра']))
    if (rnd() < 0.06) add(at(day, 17), 'expense', money(12, 34), 'health', 'Аптека')
    if (rnd() < 0.05) add(at(day, 16), 'expense', money(45, 120, false), 'clothes', pick(['Кроссовки', 'Куртка', 'Джинсы']))
  }
  tx.sort((a, b) => b.date.localeCompare(a.date))
  localStorage.setItem(
    'finance-mini-app:v1',
    JSON.stringify({
      state: {
        transactions: tx,
        currency: 'USD',
        lastTxCurrency: 'USD',
        lang: 'ru',
        themeMode: 'dark',
        monthlyBudget: 2600,
        coins: 340,
        bonusXp: 600,
        ...(extra || {}),
      },
      version: 17,
    }),
  )
}

;(async () => {
  const { chromium } = loadPlaywright()
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, locale: 'ru-RU' })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: TG_STUB }))
  if (SCENARIO === 'advent') {
    // Часы страницы — утро 8 декабря: окошки 1–7 открыты, восьмое ждёт.
    await ctx.addInitScript(() => {
      const T = new Date('2026-12-08T10:00:00').getTime()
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
    })
  }
  const ADVENT = {
    days: 70,
    version: '2.13.0',
    extra: {
      advent: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'],
      owned: ['accent_mint', 'title_newbie', 'title_snowman', 'frame_icerim', 'accent_frost'],
      streak: { count: 7, best: 12, lastClaim: '2026-12-07' },
    },
  }
  await ctx.addInitScript(seed, SCENARIO === 'analytics' ? { days: 130, version: '2.11.0' } : SCENARIO === 'advent' ? ADVENT : SCENARIO === 'sheet' ? { days: 70, version: '2.14.0' } : { days: 70, version: '2.7.1' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error('[страница]', e.message))
  await page.goto(URL, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2600) // шрифты, соседние вкладки в простое

  const cdp = await ctx.newCDPSession(page)
  const frames = []
  const touches = []
  let t0 = null
  cdp.on('Page.screencastFrame', (f) => {
    const t = f.metadata.timestamp
    if (t0 === null) t0 = t
    const file = `${String(frames.length).padStart(4, '0')}.jpg`
    fs.writeFileSync(path.join(OUT, file), Buffer.from(f.data, 'base64'))
    frames.push({ file, t: t - t0 })
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: W * DPR, maxHeight: H * DPR, everyNthFrame: 1 })
  // Первый кадр — точка отсчёта и для касаний.
  while (t0 === null) await page.waitForTimeout(20)
  const wall0 = Date.now() / 1000 - (frames.at(-1)?.t ?? 0)
  const mark = (kind, x, y) => touches.push({ t: Date.now() / 1000 - wall0, kind, x, y })
  const touch = async (type, x, y) => {
    mark(type === 'touchStart' ? 'down' : type === 'touchEnd' ? 'up' : 'move', x, y)
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  }
  // Бросок пальцем: разгон и отпускание на ходу — как живой жест. Палец, который
  // замирает перед отпусканием (ease-out), на видео выглядел зависанием экрана.
  // Каждое касание через CDP — уже десятки миллисекунд, поэтому шагов немного.
  const swipe = async (x1, x2, y, steps = 8) => {
    await touch('touchStart', x1, y)
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', x1 + (x2 - x1) * Math.pow(i / steps, 1.35), y)
      await page.waitForTimeout(6)
    }
    await touch('touchEnd', x2, y)
  }
  const tapAt = async (x, y) => {
    await touch('touchStart', x, y)
    await page.waitForTimeout(70)
    await touch('touchEnd', x, y)
  }
  const tapEl = async (locator) => {
    const b = await locator.boundingBox()
    if (!b) throw new Error('нет элемента для касания')
    await tapAt(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2))
  }
  const modal = '[aria-modal="true"]'
  // Палец ведёт по графику: плавно, с разгоном и торможением — как живая рука.
  const hdrag = async (x1, x2, y, steps = 26) => {
    await touch('touchStart', x1, y)
    await page.waitForTimeout(90)
    for (let i = 1; i <= steps; i++) {
      const k = i / steps
      await touch('touchMove', x1 + (x2 - x1) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2), y)
      await page.waitForTimeout(34)
    }
    await page.waitForTimeout(120)
    await touch('touchEnd', x2, y)
  }
  // Прокрутка «пальцем»: страницу ведём сами (scrollTo по кадрам), а палец
  // рисуем по той же дорожке. Настоящие касания здесь не годятся: начало жеста
  // на строке категории браузер иногда засчитывал как нажатие — открывалась
  // карточка категории, а за ней и правка записи. Без инерции: лист встаёт
  // ровно там, куда довели.
  const vdrag = async (dy, x = 195, from = 660) => {
    const y0 = await page.evaluate(() => scrollY)
    const steps = 16
    mark('down', x, from)
    await page.waitForTimeout(70)
    for (let i = 1; i <= steps; i++) {
      const k = i / steps
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
      await page.evaluate((y) => window.scrollTo(0, y), y0 + dy * e)
      mark('move', x, from - dy * e)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(110)
    mark('up', x, from - dy)
  }
  /** Довести заголовок раздела до y на экране — одним-двумя движениями пальца. */
  const bringTitle = async (title, y = 92) => {
    for (let i = 0; i < 3; i++) {
      const top = await page.evaluate((title) => {
        const h = [...document.querySelectorAll('.tab-panel:not([data-off]) h2')].find((e) => e.textContent.trim() === title)
        return h ? h.getBoundingClientRect().top : null
      }, title)
      if (top === null) throw new Error('нет раздела ' + title)
      const dy = Math.round(top - y)
      if (Math.abs(dy) < 12) return
      await vdrag(Math.max(-430, Math.min(430, dy)))
      await page.waitForTimeout(260)
    }
  }

  // Долгое нажатие и перетаскивание: палец держит, потом плавно ведёт.
  const holdDrag = async (x1, y1, x2, y2, steps = 18) => {
    await touch('touchStart', x1, y1)
    await page.waitForTimeout(700)
    for (let i = 1; i <= steps; i++) {
      const k = i / steps
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
      await touch('touchMove', x1 + (x2 - x1) * e, y1 + (y2 - y1) * e)
      await page.waitForTimeout(40)
    }
    await page.waitForTimeout(250)
    await touch('touchEnd', x2, y2)
  }
  const centerOf = async (locator) => {
    const b = await locator.boundingBox()
    return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]
  }

  if (SCENARIO === 'sheet') {
    await page.waitForTimeout(900)
    await tapEl(page.locator('button[aria-label="Добавить операцию"]'))
    await page.waitForTimeout(1100)
    for (const d of ['4', '8', ',', '5']) {
      await tapEl(page.locator(`${modal} [data-tour="keypad"] button[aria-label="${d}"]`))
      await page.waitForTimeout(300)
    }
    await page.waitForTimeout(350)
    await tapEl(page.locator(`${modal} [data-cat="cafe"]`))
    await page.waitForTimeout(1500)
    // Другая категория — карточка перекрашивается.
    await tapEl(page.locator(`${modal} [data-cat="fun"]`))
    await page.waitForTimeout(1300)
    // «Развлечения» — нужнее всего: зажать и перетащить в начало.
    const [fx, fy] = await centerOf(page.locator(`${modal} [data-cat="fun"]`))
    const first = await page.evaluate((m) => document.querySelector(`${m} [data-cat]`).dataset.cat, modal)
    const [tx, ty] = await centerOf(page.locator(`${modal} [data-cat="${first}"]`))
    await holdDrag(fx, fy, tx, ty)
    await page.waitForTimeout(900)
    await tapEl(page.locator(`${modal} button`, { hasText: /^Готово$/ }))
    await page.waitForTimeout(800)
    // День: вчера — чип на карточке.
    await tapEl(page.locator(`${modal} [data-tour="amount"] button[aria-expanded]`).nth(1))
    await page.waitForTimeout(700)
    await tapEl(page.locator(`${modal} button`, { hasText: /^Вчера$/ }))
    await page.waitForTimeout(900)
    await tapEl(page.locator(`${modal} [data-tour="save"]`))
    await page.waitForTimeout(2600)
  } else if (SCENARIO === 'advent') {
    const CAL = '.tab-panel:not([data-off]) [data-advent-calendar]'
    await page.waitForTimeout(1100)
    // Главная: карточка «Окошко адвента ждёт» ведёт прямо к шкатулке.
    await tapEl(page.locator('[data-advent-nudge]'))
    await page.waitForTimeout(2300)
    // Окошко дня: крышка откидывается, внутри титул.
    await tapEl(page.locator(`${CAL} .adv-door[data-day="8"]`))
    await page.waitForTimeout(2900)
    await tapEl(page.locator(`${CAL} [data-advent-wear]`))
    await page.waitForTimeout(1300)
    // Открытое раньше окошко — рамка для аватара.
    await vdrag(-260)
    await page.waitForTimeout(500)
    await tapEl(page.locator(`${CAL} .adv-door[data-day="3"]`))
    await page.waitForTimeout(2600)
  } else if (SCENARIO === 'analytics') {
    const P = '.tab-panel:not([data-off])'
    await page.waitForTimeout(900)
    await tapEl(page.locator('[data-tour="tab-analytics"]'))
    await page.waitForTimeout(1500)
    // «Потрачено»: палец по прошедшим дням — пузырь с датой и суммой.
    let b = await page.locator(`${P} [data-tour="spent"] [data-swipe-ignore]`).first().boundingBox()
    await hdrag(b.x + b.width * 0.08, b.x + b.width * 0.56, b.y + b.height * 0.55)
    await page.waitForTimeout(900)
    // Подсказки.
    await bringTitle('Подсказки')
    await page.waitForTimeout(1700)
    // Категории.
    await bringTitle('Категории')
    await page.waitForTimeout(1500)
    // Календарь: день с тратами — шторка дня со списком.
    await bringTitle('Календарь')
    await page.waitForTimeout(800)
    const day = await page.evaluate((P) => {
      const all = [...document.querySelectorAll(`${P} button[data-day]:not([disabled])`)].filter((b) => (b.querySelector('.sr-only')?.textContent ?? '').includes('−'))
      const seen = all.filter((e) => { const r = e.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 140 })
      const e = seen[Math.min(seen.length - 1, 9)]
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
    }, P)
    if (!day) throw new Error('нет дня с тратами на экране')
    await tapAt(day.x, day.y)
    await page.waitForTimeout(1900)
    await tapEl(page.locator(`${modal} button[aria-label="Закрыть"]`).last())
    await page.waitForTimeout(800)
    // Динамика: палец по столбикам месяцев.
    await bringTitle('Динамика')
    await page.waitForTimeout(700)
    b = await page.locator(`${P} [data-swipe-ignore][style*="pan-y"]`).nth(1).boundingBox()
    await hdrag(b.x + b.width * 0.12, b.x + b.width * 0.9, b.y + b.height * 0.6)
    await page.waitForTimeout(1400)
  } else {
  await page.waitForTimeout(1000)
  await swipe(318, 108, 470) // Главная → Аналитика
  await page.waitForTimeout(1900)
  await swipe(72, 282, 470) // и назад
  await page.waitForTimeout(900)
  await tapEl(page.locator('button[aria-label="Добавить операцию"]'))
  await page.waitForTimeout(750)
  for (const d of ['2', '4']) {
    await tapEl(page.locator(`${modal} button`, { hasText: new RegExp(`^${d}$`) }).first())
    await page.waitForTimeout(330)
  }
  await page.waitForTimeout(200)
  await tapEl(page.locator(`${modal} button[aria-pressed]`, { hasText: 'Кафе' }).first())
  await page.waitForTimeout(550)
  await tapEl(page.locator(`${modal} button`, { hasText: /^Записать/ }).first())
  await page.waitForTimeout(2600)
  }

  await cdp.send('Page.stopScreencast')
  const duration = Date.now() / 1000 - wall0
  const timeline = { viewport: { w: W, h: H }, dpr: DPR, duration, frames, touches }
  fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify(timeline, null, 1))
  // Сцена открывается с диска (file://), а fetch туда не ходит — даём скриптом.
  fs.writeFileSync(path.join(OUT, 'timeline.js'), `window.TIMELINE = ${JSON.stringify(timeline)}\n`)
  const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((a, b) => a - b)
  console.log(`кадров ${frames.length} за ${duration.toFixed(2)} с; шаг кадров: медиана ${(gaps[gaps.length >> 1] * 1000).toFixed(0)} мс, худший ${(gaps.at(-1) * 1000).toFixed(0)} мс; касаний ${touches.length}`)
  await browser.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
