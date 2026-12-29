/**
 * Катсцена входа в ранг (часы страницы — 2.01.2027): полный проход Луны с запуском,
 * сам запуск (касание, смахивание, клавиатура, «не заметил»), пропуск в разные
 * моменты, двойное касание, Escape, сворачивание посреди, Солнце · Созвездие ·
 * Галактика, «меньше движения», 320 px, альбомная, шрифт 130 %, один раз.
 * Запуск: vite preview --port 4180 → CHANNEL=chrome node scripts/e2e/rank-scene.cjs  (SHOTS=1 — снимки в shots/).
 * Полёту нужна видеокарта — обычный Chrome: на программной отрисовке сцена сама уходит сразу в итог.
 */
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
const XP = { 11: 8890, 16: 16200, 21: 24300, 26: 33000 }
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }

async function app(browser, level, { width = 390, height = 844, lang = 'ru', theme = 'dark', reduced = false, font, signed = false, slow = 0, early = -1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', reducedMotion: reduced ? 'reduce' : 'no-preference' })
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  await ctx.route('**/koshel-worker**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(({ xp, level, lang, theme, font, signed }) => {
    const D = Date, off = new D('2027-01-02T12:00:00').getTime() - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
    const f = () => {}
    window.__h = []
    const h = (k) => (v) => window.__h.push(k + ':' + (v || ''))
    window.Telegram = { WebApp: { initData: signed ? 'x=1' : '', initDataUnsafe: { user: { id: 4242, first_name: 'Проба' } }, platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {}, isVersionAtLeast: () => true, ready: f, expand: f, close: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, onEvent: f, offEvent: f, openLink: f, openTelegramLink: f, HapticFeedback: { impactOccurred: h('hit'), notificationOccurred: h('note'), selectionChanged: h('sel') }, BackButton: { show: f, hide: f, onClick: (cb) => { window.__back = cb }, offClick: f } } }
    if (font) document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = font })
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:tourDone', '1'], ['koshel:lastVersion', '99.0.0'], ['koshel:curAsked', '1'], ['koshel:weekly', '1'], ['koshel:celebratedLevel', String(level - 1)]]) localStorage.setItem(k, v)
    const n = 120
    const tx = Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (Math.floor(i / 3) + 1) * 864e5); return { id: 'e' + d.getTime().toString(36) + i, type: 'expense', amount: 200 + i, categoryId: 'food', date: d.toISOString(), currency: 'RUB' } })
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state: { transactions: tx, currency: 'RUB', lang, themeMode: theme, coins: 400, bonusXp: xp - n * 12, streak: { count: 0, best: 200, lastClaim: '2026-12-20' }, owned: [], prizes: [], advent: [], questStatus: {} } }))
  }, { xp: XP[level], level, lang, theme, font, signed })
  // Медленная сеть: сцена (отдельный файл) приходит через slow мс.
  if (slow) await ctx.route(/assets\/scene-/, async (r) => { await new Promise((q) => setTimeout(q, slow)); await r.continue().catch(() => {}) })
  // «Пропустить» через early мс после появления кнопки, на медленном процессоре.
  if (early >= 0) await ctx.addInitScript((ms) => {
    const mo = new MutationObserver(() => { const k = document.querySelector('.rs-skip'); if (k) { mo.disconnect(); setTimeout(() => k.click(), ms) } })
    mo.observe(document, { childList: true, subtree: true })
  }, early)
  const page = await ctx.newPage()
  page.errs = []
  if (early >= 0) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 })
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForSelector('.rs', { timeout: 15000 })
  return { ctx, page }
}
const phase = (page, p, ms = 12000) => page.waitForSelector(`.rs[data-phase="${p}"]`, { timeout: ms }).then(() => true, () => false)
const now = (page) => page.evaluate(() => document.querySelector('.rs')?.dataset.phase ?? null)
const hits = (page) => page.evaluate(() => window.__h.splice(0))
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(__dirname, 'shots', `scene-${name}.png`) }) }
/** Итог целый: знак на месте и виден, слоёв и анимаций сцены не осталось, кнопки живые. */
const settled = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s)
  const seat = q('.rs-seat').getBoundingClientRect(), body = q('.rs-body').getBoundingClientRect()
  const see = (s) => [...document.querySelectorAll(s)].every((e) => getComputedStyle(e).opacity === '1')
  return Math.abs(seat.x - body.x) < 1 && Math.abs(seat.width - body.width) < 1 && see('.rs-in, .rs-face, .rs-num, .rs-plate') &&
    document.querySelectorAll('.rs-l').length === 1 && !q('.rs-skip') && !q('.rs-foot').hasAttribute('inert') &&
    // Своё тихое движение знака (лучи, спутник — .rs-part) остаётся и в итоге.
    ![...document.querySelectorAll('.rs *:not(.rs-part)')].some((e) => e.getAnimations().length)
})

;(async () => {
  // Полёт рисует видеокарта: без неё (SwiftShader) сцена честно уходит сразу в итог — проверять нечего.
  const browser = await chromium.launch({ channel: process.env.CHANNEL, args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] })
  {
    const { ctx, page } = await app(browser, 11)
    ok(await phase(page, 'ask'), 'Луна: ракета на старте, приглашение')
    await page.waitForTimeout(1500); await shot(page, 'ask')
    ok(/Ракета готова/.test(await page.locator('.rs-ask').innerText()) && await page.getByRole('button', { name: 'Запустить ракету' }).count() === 1, 'слова и кнопка для диктора')
    ok(await page.locator('.rs-foot').evaluate((e) => e.hasAttribute('inert')), 'невидимые кнопки итога недоступны клавиатуре')
    await hits(page)
    const y0 = await page.evaluate(() => scrollY)
    const t0 = Date.now()
    await page.touchscreen.tap(195, 600)
    ok(await phase(page, 'play', 1000), 'касание запускает ракету')
    ok((await hits(page)).join().startsWith('hit:light,hit:medium'), 'палец чувствует нажатие и пуск')
    await page.mouse.wheel(0, 500)
    ok(await phase(page, 'done', 12000), 'полёт дошёл до итога')
    const took = Date.now() - t0
    ok(took > 6000 && took < 9000, 'полёт — 6–8 секунд', took)
    const h = await hits(page)
    ok(h.join() === 'hit:light,hit:heavy,hit:soft,hit:rigid,hit:heavy,hit:rigid', 'вибрация: зажигание, отрыв, облака, разделение, число, табличка', h)
    ok(await settled(page), 'итог собран: слои сцены убраны, анимаций не осталось')
    ok(await page.evaluate(() => scrollY) === y0, 'страница под сценой не прокрутилась')
    const txt = await page.locator('.rs').innerText()
    ok(/11-й уровень/.test(txt) && /Луна/.test(txt) && /Проба/.test(txt) && /Звездочёт/.test(txt) && /Обложка «Луна»/.test(txt), 'имя, табличка под ником, вещи', txt)
    const label = await page.evaluate(() => { const d = document.querySelector('.rs'); return d.contains(document.activeElement) && document.getElementById(d.getAttribute('aria-labelledby')).textContent })
    ok(label === 'Луна', 'диктор читает итог', label)
    await page.getByRole('button', { name: 'Позже' }).click(); await page.waitForTimeout(400)
    ok(await now(page) === null, '«Позже» закрывает')
    await page.reload(); await page.waitForTimeout(3000)
    ok(await now(page) === null, 'второй раз не показываем'); ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  for (const at of [250, 1500, 3000, 4500, 5400]) {
    const { ctx, page } = await app(browser, 11)
    await phase(page, 'ask'); await page.waitForTimeout(1400)
    await page.touchscreen.tap(195, 600); await phase(page, 'play')
    await page.waitForTimeout(at)
    if (at < 600) {
      await page.touchscreen.tap(195, 600); await page.waitForTimeout(1200)
      ok(await now(page) === 'play' && await page.locator('.rs').evaluate((e) => !e.hasAttribute('data-live')), 'двойное касание полёт не обрывает')
      await page.locator('.rs-skip').click()
    } else await page.touchscreen.tap(195, 500)
    ok(await phase(page, 'done', 2600) && await settled(page), `пропуск касанием через ${at} мс — чистый итог`)
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, 11)
    await phase(page, 'ask'); await page.locator('.rs-skip').click()
    ok(await phase(page, 'done', 2600) && await settled(page), '«Пропустить» прямо с приглашения')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, 11)
    await phase(page, 'ask'); await page.waitForTimeout(1300)
    const cdp = await ctx.newCDPSession(page)
    const T = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] })
    await T('touchStart', 640); for (let y = 625; y > 560; y -= 15) await T('touchMove', y)
    ok(await phase(page, 'play', 500), 'смахивание вверх запускает, не дожидаясь отпускания'); await T('touchEnd')
    await page.waitForTimeout(700); await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    ok(await now(page) === null, 'Escape («Назад») посреди полёта закрывает'); ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, 11)
    await phase(page, 'ask'); await page.waitForTimeout(1300)
    await page.getByRole('button', { name: 'Запустить ракету' }).focus(); await page.keyboard.press('Enter')
    ok(await phase(page, 'play', 600), 'Enter на кнопке запускает'); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, 11)
    await phase(page, 'ask')
    ok(await phase(page, 'play', 10000), 'не нажал — ракета стартует сама')
    // Свернули посреди: сцена стоит, вернулись — продолжилась.
    const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, v)
    const at = () => page.evaluate(() => document.querySelector('.rs-body').getAnimations()[0]?.currentTime)
    await page.waitForTimeout(1200); await hide('hidden')
    const a = await at(); await page.waitForTimeout(1500); const b = await at()
    ok(Math.abs(b - a) < 60, 'свернули — сцена замерла', [a, b])
    await hide('visible'); ok(await phase(page, 'done', 8000) && await settled(page), 'вернулись — долетела')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  for (const [level, name] of [[16, 'Солнце'], [21, 'Созвездие'], [26, 'Галактика']]) {
    const { ctx, page } = await app(browser, level)
    await phase(page, 'play'); const t0 = Date.now(); await hits(page)
    ok(await phase(page, 'done', 11000) && await settled(page), `${name}: сцена дошла до итога`)
    const took = Date.now() - t0, h = await hits(page)
    ok(took > 6000 && took < 9500, `${name}: 6–8 секунд вместе с подготовкой`, took)
    ok(h.slice(-2).join() === 'hit:heavy,hit:rigid', `${name}: вибрация числа и таблички`, h)
    ok(new RegExp(name).test(await page.locator('#lvlup-title').innerText()), `${name}: имя`)
    await page.evaluate(() => window.__back?.()); await page.waitForTimeout(400)
    ok(await now(page) === null, `${name}: «Назад» Telegram закрывает`)
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  { // сцену не дождались: итог на 4-й секунде, поздно пришедшая сцена его не прерывает
    const { ctx, page } = await app(browser, 11, { slow: 6000 })
    ok(await phase(page, 'done', 6000), 'сцена не пришла — итог через 4 секунды')
    await page.waitForTimeout(4000)
    ok(await now(page) === 'done' && !await page.locator('.rs-toss').count(), 'сцена пришла после итога — итог на месте', await now(page)); await ctx.close()
  }
  { // «Пропустить», пока сцена не пришла
    const { ctx, page } = await app(browser, 11, { slow: 6000 })
    await page.locator('.rs-skip').click()
    ok(await phase(page, 'done', 1000), '«Пропустить» до прихода сцены — сразу итог'); await ctx.close()
  }
  for (const [level, early] of [[11, 0], [11, 200], [16, 0], [21, 60], [26, 0]]) { // …и пока её слои ещё рисуются
    const { ctx, page } = await app(browser, level, { early })
    await page.waitForTimeout(3500)
    ok(await now(page) === 'done' && await settled(page), `${level}: «Пропустить» через ${early} мс — итог, сцена не продолжается`, await now(page))
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  for (const level of [11, 21]) {
    const { ctx, page } = await app(browser, level, { reduced: true, theme: 'light' })
    ok(await now(page) === 'done' && !await page.locator('.rs-toss').count(), '«меньше движения» — сразу итог')
    await page.waitForTimeout(500); ok(await settled(page), 'звёзды на месте, движения нет'); await shot(page, `still-${level}`); await ctx.close()
  }
  for (const o of [{}, { width: 320, height: 568, font: '130%', lang: 'en' }]) {
    const { ctx, page } = await app(browser, 11, { ...o, signed: true, reduced: true })
    const share = page.getByRole('button', { name: /Показать другу|Show a friend/ })
    await page.evaluate(() => window.addEventListener('koshel:title-card', () => { window.__card = true }))
    await share.click()
    ok(await page.evaluate(() => window.__card === true) && await now(page) === 'done', `«Показать другу» зовёт карточку титула, праздник остаётся (${o.width || 390} px)`)
    ok(await share.evaluate((e) => e.scrollWidth <= e.clientWidth && e.offsetHeight < 60), 'надпись в одну строку'); await shot(page, `share-${o.width || 390}`)
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  for (const [o, m] of [[{ width: 320, height: 568, font: '130%', lang: 'en' }, '320 px, шрифт 130 %, en'], [{ width: 640, height: 360 }, 'альбомная'], [{ theme: 'light', font: '130%' }, '390 px, светлая, шрифт 130 %']])
    for (const level of [11, 26]) {
      const { ctx, page } = await app(browser, level, o)
      if (level === 11) {
        await phase(page, 'ask'); await page.waitForTimeout(1500)
        const gap = await page.evaluate(() => innerHeight - parseFloat(document.querySelector('.rs-toss i').style.bottom) + 10 - document.querySelector('.rs-ask').getBoundingClientRect().bottom)
        ok(gap > 0, `${m}: приглашение не налезает на нос ракеты`, gap); await shot(page, `ask-${o.width || 390}`)
      }
      await page.locator('.rs-skip').click()
      ok(await phase(page, 'done', 3000) && await settled(page), `${m}, ${level}: итог`)
      const bad = await page.evaluate(() => [...document.querySelectorAll('.rs-col *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.rs-body') && (r.left < -1 || r.right > innerWidth + 1) }).map((e) => e.className))
      ok(!bad.length, `${m}, ${level}: за край не выходит`, bad)
      await page.locator('.rs-foot button').last().scrollIntoViewIfNeeded(); await shot(page, `end-${o.width || 390}-${level}`)
      await page.locator('.rs-foot button').last().click(); await page.waitForTimeout(400)
      ok(await now(page) === null, `${m}, ${level}: до кнопки доходит`)
      ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
    }
  await browser.close()
  console.log(fails ? `\n${fails} ПРОВАЛ(ОВ)` : '\nвсё OK')
  process.exit(fails ? 1 : 0)
})()
