// Движение (vite preview :4180), касаниями CDP: шторку хватают на лету, бросок продолжает скорость
// пальца, резина вверху, затемнение едет вместе с листом, тянуть можно за содержимое; короткое нажатие
// доходит до дна; листание не проскакивает место; «меньше движения»; «Мастерская движения» — только
// владельцу (Настройки), меняет живое приложение, сохраняет, отвечает на «отправлено».
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
const OWNER = 439944083
let fails = 0
const ok = (c, m, extra) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra))) }

async function open(browser, { user = 7, theme = 'dark', width = 390, height = 844, reducedMotion = 'no-preference' } = {}) {
  const tx = Array.from({ length: 60 }, (_, i) => ({ id: 'm' + i, type: i % 6 ? 'expense' : 'income', amount: 100 + i, categoryId: i % 6 ? 'food' : 'salary', date: new Date(Date.now() - i * 5400e3).toISOString(), note: '', currency: 'RUB' }))
  const blob = JSON.stringify({ state: { transactions: tx, currency: 'RUB', lastTxCurrency: 'RUB', lang: 'ru', themeMode: theme }, version: 18 })
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(({ blob, user }) => {
    if (!sessionStorage.getItem('__p')) {
      sessionStorage.setItem('__p', '1')
      localStorage.setItem('finance-mini-app:v1', blob)
      for (const k of ['onboarded', 'curAsked', 'remindAsked', 'botWrite', 'tourDone', 'homeNudge', 'weekly']) localStorage.setItem('koshel:' + k, '1')
      localStorage.setItem('koshel:clarity', '0')
      localStorage.setItem('koshel:lastVersion', '9.9.9')
    }
    const f = () => {}
    window.Telegram = { WebApp: { initData: '', initDataUnsafe: { user: { id: user, first_name: 'Тест' } }, platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {}, isVersionAtLeast: () => true, ready: f, expand: f, close: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, enableClosingConfirmation: f, disableClosingConfirmation: f, onEvent: f, offEvent: f, openLink: f, openTelegramLink: f, HapticFeedback: { impactOccurred: f, notificationOccurred: f, selectionChanged: f }, BackButton: { show: f, hide: f, onClick: f, offClick: f } } }
    // Положение листа по кадрам: [мс, доля пути вниз, прозрачность затемнения].
    window.__rec = () => {
      const out = []
      window.__track = out
      const loop = (t) => {
        const d = [...document.querySelectorAll('[role=dialog]')].pop()
        const w = d?.parentElement
        if (w) out.push([t, new DOMMatrix(getComputedStyle(w).transform).m42 / w.offsetHeight, +getComputedStyle(w.previousElementSibling).opacity])
        if (window.__track === out) requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    }
  }, { blob, user })
  const page = await ctx.newPage()
  page.errs = []
  page.files = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  page.on('request', (r) => page.files.push(r.url()))
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  await page.waitForTimeout(1500)
  const cdp = await ctx.newCDPSession(page)
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const at = () => page.evaluate(() => {
    const d = [...document.querySelectorAll('[role=dialog]')].pop()
    if (!d) return null
    const w = d.parentElement
    return { y: new DOMMatrix(getComputedStyle(w).transform).m42, h: w.offsetHeight, o: +getComputedStyle(w.previousElementSibling).opacity, modal: d.getAttribute('aria-modal') }
  })
  /** Палец: от (x, y) на dy за n шагов с паузой gap; hold — постоять перед отпусканием. */
  const drag = async (x, y, dy, n, gap, hold = 0, up = true) => {
    await touch('touchStart', x, y)
    for (let i = 1; i <= n; i++) { await touch('touchMove', x, y + (dy * i) / n); await page.waitForTimeout(gap) }
    if (hold) await page.waitForTimeout(hold)
    if (up) await touch('touchEnd')
  }
  const rec = () => page.evaluate(() => window.__rec())
  const track = () => page.evaluate(() => { const t = window.__track; window.__track = null; return t })
  return { ctx, page, touch, at, drag, rec, track }
}

;(async () => {
  const browser = await chromium.launch()
  const { ctx, page, touch, at, drag, rec, track } = await open(browser)
  const plus = page.locator('[data-tour="plus"]')
  const sheet = async () => { await plus.click(); await page.waitForTimeout(700); return at() }

  // 1. Выезд: лист и затемнение — одно движение, без перескоков.
  await rec()
  await plus.click()
  await page.waitForTimeout(800)
  let t = await track()
  const moving = t.filter((r) => r[1] > 0.002 && r[1] < 0.998)
  ok(moving.length > 5, 'шторка едет, а не появляется', moving.length)
  ok(t.every((r) => Math.abs(1 - r[1] - r[2]) < 0.02), 'затемнение идёт за листом', t.find((r) => Math.abs(1 - r[1] - r[2]) >= 0.02))
  ok(t.every((r, i) => !i || r[1] <= t[i - 1][1] + 0.001), 'выезд — без возвратов и мигания')
  let s = await at()
  ok(s.y === 0 && s.o === 1, 'стоит на месте', s)
  const grip = 844 - s.h + 12

  // 2. За пальцем 1:1, затемнение — тоже; недотянул — вернулся.
  await drag(195, grip, 80, 8, 16, 0, false)
  s = await at()
  ok(s.y > 60 && s.y <= 80 && Math.abs(s.o - (1 - s.y / s.h)) < 0.01, 'лист под пальцем, затемнение по его положению', s)
  await page.waitForTimeout(150)
  await touch('touchEnd')
  await page.waitForTimeout(600)
  s = await at()
  ok(s.y === 0 && s.modal === 'true', 'недотянул — вернулся на место', s)

  // 3. Вверх — резина: поддаётся всё хуже, под листом нет дыры.
  await drag(195, grip, -200, 12, 12, 0, false)
  s = await at()
  ok(s.y < -20 && s.y > -90, 'вверх — резина', s.y)
  const hole = await page.evaluate(() => { const e = document.elementFromPoint(195, innerHeight - 3); return !!e?.closest('.fixed')?.querySelector('[role=dialog]') })
  ok(hole, 'под поднятым листом — его продолжение')
  await page.screenshot({ path: path.join(OUT, 'motion-1-rubber.png') })
  await touch('touchEnd')
  await page.waitForTimeout(600)
  ok((await at()).y === 0, 'резину отпустили — на месте')

  // 4. Бросок: короткий и быстрый закрывает, лист продолжает скорость пальца.
  await touch('touchStart', 195, grip)
  for (let i = 1; i <= 7; i++) { await touch('touchMove', 195, grip + i * 24); await page.waitForTimeout(12) }
  const v0 = await page.evaluate(() => { window.__rec(); return performance.now() })
  await touch('touchEnd')
  await page.waitForTimeout(700)
  t = await track()
  const go = t.filter((r) => r[0] >= v0 && r[1] > 0.02)
  const speed = go.length > 3 ? (go[3][1] - go[0][1]) / ((go[3][0] - go[0][0]) / 1000) : 0
  ok((await at()) === null, 'бросок закрыл шторку')
  ok(speed > 0.8 && go.every((r, i) => !i || r[1] >= go[i - 1][1] - 0.001), 'после броска не притормаживает и не возвращается', { speed, go: go.slice(0, 5) })

  // 5. За содержимое: вверху прокрутки лист идёт за пальцем; клавиатура — своя.
  await sheet()
  const amount = await page.locator('[data-tour="amount"]').boundingBox()
  await drag(60, amount.y + 16, 90, 9, 16, 150, false)
  s = await at()
  ok(s.y > 60 && s.y < 90, 'лист тянется за карточку суммы', s)
  await touch('touchEnd')
  await page.waitForTimeout(600)
  ok((await at()).y === 0, 'отпустил — вернулся')
  const pad = await page.locator('.keypad-fold').boundingBox()
  await drag(100, pad.y + 20, 90, 8, 14)
  await page.waitForTimeout(600)
  s = await at()
  ok(s && s.y === 0 && (await page.locator('.keypad-fold.is-folded').count()) === 1, 'свайп по клавиатуре сворачивает её, а не тянет лист', s)

  // 6. Перехват на лету: закрывается — открыли снова, едет с того же места.
  await rec()
  await page.evaluate(() => {
    [...document.querySelectorAll('[role=dialog] button')].find((b) => b.getAttribute('aria-label') === 'Закрыть').click()
    setTimeout(() => document.querySelector('[data-tour="plus"]').click(), 110)
  })
  await page.waitForTimeout(900)
  t = await track()
  const jump = Math.max(...t.map((r, i) => (i ? Math.abs(r[1] - t[i - 1][1]) / Math.max(1, (r[0] - t[i - 1][0]) / 17) : 0)))
  s = await at()
  ok(s?.y === 0 && s.modal === 'true' && Math.max(...t.map((r) => r[1])) > 0.05, 'передумал закрывать — шторка вернулась', { s, far: Math.max(...t.map((r) => r[1])) })
  ok(jump < 0.24, 'разворот без скачка', jump)
  // Поймали пальцем, пока выезжает.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  ok((await at()) === null, 'Escape закрыл')
  await page.evaluate(() => document.querySelector('[data-tour="plus"]').click())
  const caught = await page.evaluate(() => new Promise((done) => {
    const wait = () => {
      const d = [...document.querySelectorAll('[role=dialog]')].pop()
      const y = d ? new DOMMatrix(getComputedStyle(d.parentElement).transform).m42 / d.parentElement.offsetHeight : 1
      if (!d || y > 0.6 || y < 0.05) return requestAnimationFrame(wait)
      const g = d.querySelector('.cursor-grab')
      g.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'touch', clientX: 100, clientY: 500 }))
      const y0 = new DOMMatrix(getComputedStyle(d.parentElement).transform).m42
      setTimeout(() => {
        const y1 = new DOMMatrix(getComputedStyle(d.parentElement).transform).m42
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'touch', clientX: 100, clientY: 500 }))
        done([y0, y1])
      }, 200)
    }
    wait()
  }))
  ok(caught[0] > 20 && Math.abs(caught[0] - caught[1]) < 0.5, 'схватил на лету — лист замер под пальцем', caught)
  await page.waitForTimeout(700)

  // Шапки коснулись без движения, пока лист выезжает, — это не бросок вниз.
  if (await at()) { await page.keyboard.press('Escape'); await page.waitForTimeout(700) }
  await page.evaluate(() => {
    document.querySelector('[data-tour="plus"]').click()
    const tick = () => {
      const w = [...document.querySelectorAll('[role=dialog]')].pop()?.parentElement
      if (!w || new DOMMatrix(getComputedStyle(w).transform).m42 / w.offsetHeight > 0.7) return requestAnimationFrame(tick)
      const o = { bubbles: true, pointerId: 5, isPrimary: true, pointerType: 'touch', clientX: 100, clientY: 500 }
      w.querySelector('.cursor-grab').dispatchEvent(new PointerEvent('pointerdown', o))
      setTimeout(() => window.dispatchEvent(new PointerEvent('pointerup', o)), 60)
    }
    tick()
  })
  await page.waitForTimeout(900)
  s = await at()
  ok(s && s.y === 0, 'касание шапки на выезде лист не закрывает', s)
  // «Назад», пока палец держит лист: он уходит, а не ждёт пальца.
  await drag(195, 844 - s.h + 12, 60, 5, 16, 0, false)
  await page.keyboard.press('Escape')
  for (let i = 1; i <= 6; i++) { await touch('touchMove', 195, 844 - s.h + 72 - i * 5); await page.waitForTimeout(16) }
  s = await at()
  ok(!s || s.y > 120, '«Назад» под пальцем — лист уходит', s)
  await touch('touchEnd')
  await page.waitForTimeout(700)
  ok((await at()) === null, '…и закрыт')

  // 7. Нажатие: 30 мс касания — кнопка всё равно доходит до дна и возвращается.
  if (await at()) { await page.keyboard.press('Escape'); await page.waitForTimeout(600) }
  await page.evaluate(() => window.scrollTo(0, 0))
  const icon = page.locator('.tab-panel:not([data-off]) .press-icon').first()
  const box = await icon.boundingBox()
  await icon.evaluate((el) => {
    window.__low = 1
    window.__high = 1
    el.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault() }, true)
    const loop = () => { const v = parseFloat(getComputedStyle(el).scale) || 1; window.__low = Math.min(window.__low, v); window.__high = Math.max(window.__high, v); requestAnimationFrame(loop) }
    loop()
  })
  await touch('touchStart', box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForTimeout(30)
  await touch('touchEnd')
  await page.waitForTimeout(700)
  const dip = await icon.evaluate((el) => ({ low: window.__low, high: window.__high, now: getComputedStyle(el).scale, n: el.getAnimations().length }))
  ok(dip.low < 0.945 && dip.high > 1.001 && dip.now === 'none' && dip.n === 0, 'короткое нажатие доходит до дна и пружинит', dip)

  // 8. Листание: экран доезжает и не проскакивает.
  await page.evaluate(() => {
    window.__x = []
    const el = document.querySelector('.tab-panel:not([data-off])')
    const loop = () => { window.__x.push(new DOMMatrix(getComputedStyle(el).transform).m41); if (window.__x.length < 90) requestAnimationFrame(loop) }
    loop()
  })
  await touch('touchStart', 320, 420)
  for (let i = 1; i <= 8; i++) { await touch('touchMove', 320 - i * 18, 420); await page.waitForTimeout(14) }
  await touch('touchEnd')
  await page.waitForTimeout(900)
  const xs = await page.evaluate(() => window.__x)
  ok(Math.min(...xs) >= -390.5 && Math.min(...xs) < -330, 'листание: экран доехал и не проскочил', Math.min(...xs))
  ok(await page.locator('[data-tour="tab-analytics"][aria-current]').count() === 1, 'листание переключило вкладку')

  // Обычному человеку мастерская не грузится и не видна.
  await page.locator('[data-tour="tab-profile"]').click()
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: /Настройки/ }).first().click()
  await page.waitForTimeout(900)
  ok((await page.getByText('Мастерская движения').count()) === 0 && !page.files.some((f) => /\/Lab-/.test(f)), 'обычному человеку мастерской нет: ни строки, ни запроса')
  ok(page.errs.length === 0, 'ошибок нет', page.errs)
  await ctx.close()

  // 9. «Меньше движения»: лист встаёт сразу.
  {
    const r = await open(browser, { reducedMotion: 'reduce' })
    await r.rec()
    await r.page.locator('[data-tour="plus"]').click()
    await r.page.waitForTimeout(500)
    const q = await r.track()
    ok(q.length > 5 && q.every((x) => x[1] === 0), '«меньше движения»: лист встаёт сразу', q.find((x) => x[1] !== 0))
    await r.page.keyboard.press('Escape')
    await r.page.waitForTimeout(500)
    ok((await r.at()) === null, '«меньше движения»: и уходит сразу')
    await r.ctx.close()
  }

  // 10. Мастерская у владельца: обе темы, 390 и 320.
  for (const [width, height, theme] of [[390, 844, 'dark'], [320, 640, 'light']]) {
    const o = await open(browser, { user: OWNER, width, height, theme })
    const p = o.page
    await p.locator('[data-tour="tab-profile"]').click()
    await p.waitForTimeout(900)
    await p.getByRole('button', { name: /Настройки/ }).first().click()
    await p.waitForTimeout(900)
    await p.getByText('Мастерская движения').click()
    await p.waitForSelector('[data-motion-lab]')
    await p.waitForTimeout(600)
    await p.screenshot({ path: path.join(OUT, `motion-2-lab-${width}.png`) })
    const fit = await p.evaluate(() => { const b = document.querySelector('[data-motion-lab]'); return { over: document.documentElement.scrollWidth - innerWidth, cut: [...b.querySelectorAll('.mlab-actions > *, .mlab-head > *, .mlab-slider')].filter((e) => e.getBoundingClientRect().right > innerWidth - 8).length } })
    ok(fit.over <= 0 && fit.cut === 0, `${width}: пульт помещается`, fit)

    const set = (f, v) => p.locator(`[data-lab=${f}]`).evaluate((el, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, String(v))
    await p.locator('[data-move=tab]').click()
    await set('ms', 500)
    await set('b', 0.4)
    const css = await p.evaluate(() => ({ ms: getComputedStyle(document.documentElement).getPropertyValue('--mo-tab').trim(), text: document.getElementById('koshel-motion').textContent }))
    ok(css.ms === '500ms' && /@keyframes tab-in-r\{/.test(css.text), `${width}: ползунки меняют живое приложение`, css.ms)
    await p.getByRole('button', { name: 'Было', exact: true }).click()
    ok((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mo-tab').trim())) === '200ms', `${width}: «Было» возвращает прежнее`)
    await p.getByRole('button', { name: 'Стало', exact: true }).click()
    await p.getByRole('button', { name: 'Медленнее в 10 раз' }).click()
    ok((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mo-tab').trim())) === '5000ms', `${width}: замедление вдесятеро`)
    await p.getByRole('button', { name: 'Обычная скорость' }).click()

    // Показ каждого движения не падает и заканчивается, шторка за собой закрыта.
    await p.waitForTimeout(1200)
    for (const id of ['sheetIn', 'sheetBack', 'deep', 'press', 'odo', 'fold', 'toast', 'swipe']) {
      await p.locator(`[data-move=${id}]`).click()
      await p.waitForTimeout(id.startsWith('sheet') ? 3600 : 1500)
    }
    ok((await o.at()) === null && !(await p.locator('.mlab.is-away').count()), `${width}: показы закончились, пульт на месте`)
    ok(/к\/с/.test(await p.locator('.mlab-fps').textContent()), `${width}: счётчик кадров считает`)

    // Сохранить: событие наружу, ответ, после перезапуска — на месте.
    await p.getByRole('button', { name: 'Как iOS' }).click()
    await p.evaluate(() => addEventListener('koshel:motion-save', (e) => { window.__saved = e.detail }))
    await p.getByRole('button', { name: 'Сохранить' }).click()
    const saved = await p.evaluate(() => window.__saved)
    ok(saved?.preset === 'Как iOS' && saved.moves.sheetIn.ms === 500, `${width}: «Сохранить» отдаёт настройки событием`, saved)
    await p.evaluate(() => dispatchEvent(new CustomEvent('koshel:motion-saved', { detail: { ok: true } })))
    ok(await p.getByText('Отправлено', { exact: true }).isVisible(), `${width}: ответ «отправлено» показан`)
    await p.evaluate(() => dispatchEvent(new CustomEvent('koshel:motion-saved', { detail: { ok: false } })))
    ok(await p.getByText(/Не отправилось/).isVisible(), `${width}: отказ показан`)
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('нет')) })
    await p.getByRole('button', { name: 'Скопировать', exact: true }).click()
    ok(JSON.parse(await p.locator('.mlab-json').inputValue()).preset === 'Как iOS', `${width}: буфер закрыт — текст для выделения`)
    await p.getByRole('button', { name: 'Закрыть мастерскую' }).click()
    await p.waitForTimeout(300)
    ok((await p.locator('[data-motion-lab]').count()) === 0, `${width}: закрылась`)
    ok((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mo-deep').trim())) === '420ms', `${width}: накрученное осталось в приложении`)
    await p.reload()
    await p.waitForTimeout(2500)
    ok((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--mo-deep').trim())) === '420ms', `${width}: после перезапуска настройки на месте`)
    ok(p.errs.length === 0, `${width}: ошибок нет`, p.errs)
    await o.ctx.close()
  }

  await browser.close()
  console.log(fails ? `\n${fails} FAIL` : '\nвсё OK')
  process.exit(fails ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
