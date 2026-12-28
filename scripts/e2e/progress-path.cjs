/**
 * «Путь» и праздник уровня (часы страницы — 20.01.2027): уровни 1, 10, 11, 12 и 30,
 * прежние титулы, «Забрать» по одной и всё сразу, надеть и снять, прокрутка к своей
 * ступени, вход в ранг во весь экран, обычный уровень листом, 320 px со шрифтом 130 %.
 * Запуск: vite preview --port 4180 → node scripts/e2e/progress-path.cjs  (SHOTS=1 — снимки в shots/).
 */
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }

async function app(browser, { xp, best = 34, owned = [], theme = 'dark', width = 390, height = 844, lang = 'ru', seen = 30, prizes = [] }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin' })
  await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
  await ctx.route('**/koshel-worker**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(({ xp, best, owned, theme, lang, seen, prizes }) => {
    const D = Date, off = new D('2027-01-20T12:00:00').getTime() - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:tourDone', '1'], ['koshel:lastVersion', '99.0.0'], ['koshel:curAsked', '1'], ['koshel:celebratedLevel', String(seen)]]) localStorage.setItem(k, v)
    const n = Math.min(120, Math.floor(xp / 12))
    const tx = Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (Math.floor(i / 3) + 1) * 864e5); return { id: 'e' + d.getTime().toString(36) + i, type: 'expense', amount: 200 + i, categoryId: 'food', date: d.toISOString(), currency: 'RUB' } })
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 24, state: { transactions: tx, currency: 'RUB', lang, themeMode: theme, coins: 400, bonusXp: xp - n * 12, streak: { count: best ? 1 : 0, best, lastClaim: best ? '2027-01-19' : null }, owned, prizes, advent: [], questStatus: {} } }))
  }, { xp, best, owned, theme, lang, seen, prizes })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE); await page.waitForSelector('[data-tour="plus"]'); await page.waitForTimeout(600)
  return { ctx, page }
}
const P = '.tab-panel:not([data-off]) [data-path]'
const openPath = async (page) => {
  await page.locator('[data-tour="tab-rewards"]').click(); await page.waitForTimeout(900)
  await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Титулы уровня|Путь|Level titles|Path/ }).first().click()
  await page.waitForSelector(P); await page.waitForTimeout(700)
}
const store = (page) => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('finance-mini-app:v1')).state })
// Вход в ранг начинается катсценой (её проверяет rank-scene.cjs) — здесь сразу к итогу.
const skipScene = async (page) => {
  const skip = page.locator('.rs-skip')
  await page.waitForSelector('.rs[data-phase="ask"], .rs[data-phase="play"], .rs[data-phase="done"]')
  if (await skip.count()) await skip.click()
  await page.waitForSelector('.rs[data-phase="done"]')
}
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(__dirname, 'shots', `path-${name}.png`) }) }

;(async () => {
  const browser = await chromium.launch()
  {
    const { ctx, page } = await app(browser, { xp: 30, best: 0 })
    await openPath(page)
    const txt = await page.locator(P).innerText()
    ok(/Тропа/.test(txt) && !/Забрать/.test(txt), 'уровень 1: свой ранг раскрыт, забирать нечего')
    ok(await page.locator(`${P} [data-rank]`).count() === 6 && await page.locator(`${P} [data-level]`).count() === 5, 'шесть рангов, дорогой — только свой')
    ok(/Ещё 5 дней с\sзаписью/.test(txt) && !/сери/i.test(txt), 'не хватает дней — «Ещё 5 дней с записью», без «серии»')
    await page.locator(`${P} [data-rank="moon"] button`).click(); await page.waitForTimeout(400)
    ok(await page.locator(`${P} [data-rank="moon"] [data-level]`).count() === 5, 'касание планшета раскрывает дорогу ранга')
    await page.locator(`${P} [data-rank="moon"] > button`).click(); await page.waitForTimeout(300)
    ok(await page.locator(`${P} [data-rank="moon"] [data-level]`).count() === 0, 'касание шапки сворачивает')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    // Дней учёта 0, но прежние титулы уже есть: их выдавали за уровень.
    const { ctx, page } = await app(browser, { xp: 8890, best: 90, owned: ['title_lvl1', 'title_lvl2', 'title_lvl3', 'title_fan'] })
    await openPath(page)
    ok(/11 наград ждут/.test(await page.locator(`${P} [data-claim-all]`).innerText()), 'уровень 11: одиннадцать наград ждут', await page.locator(P).innerText())
    await shot(page, 'l11')
    await page.locator(`${P} [data-level="11"]`).getByRole('button', { name: 'Забрать' }).click(); await page.waitForTimeout(1500)
    let s = await store(page)
    ok(s.owned.includes('card_moon') && s.coins === 430 && s.equipped.card !== 'card_moon', '«Забрать» одну: обложка и 30 монет, сама не надевается', [s.coins, s.owned, s.equipped])
    const wear = page.locator(`${P} [data-level="11"]`).getByRole('button', { name: /Надеть/ })
    await wear.click(); await page.waitForTimeout(500)
    ok((await store(page)).equipped.card === 'card_moon', '«Надеть» надевает')
    await page.locator(`${P} [data-level="11"]`).getByRole('button', { name: /Снять/ }).click(); await page.waitForTimeout(500)
    ok((await store(page)).equipped.card === 'card_classic', 'второе касание снимает')
    await page.locator(`${P} [data-claim-all] button`).click(); await page.waitForTimeout(1500)
    s = await store(page)
    ok(s.prizes.filter((k) => k.startsWith('l:')).length === 11 && s.coins === 630 && s.owned.includes('title_lvl10'), '«Забрать всё»: 11 ключей, монеты один раз, прежние титулы — монетами', [s.prizes, s.coins])
    ok(await page.locator(`${P} [data-claim-all]`).count() === 0, 'полоса «ждут» ушла')
    ok(await page.getByText(/Забрано: 7\sтитулов и\s200/).count() === 1, 'тост говорит, что пришло', await page.locator('body').innerText().then((t) => t.match(/Забрано.*/)?.[0]))
    ok(await page.locator(P).getByText('Особые титулы').count() === 1, 'особые титулы на месте')
    await shot(page, 'l11-done')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { xp: 41000, best: 400 })
    await openPath(page)
    ok(await page.evaluate(() => scrollY) > 0 && await page.evaluate(() => { const r = document.querySelector('.is-now').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight }), 'уровень 30: экран открылся на своей ступени')
    ok(await page.locator(`${P} [data-path-end]`).count() === 1, 'уровень 30: спокойный финал')
    await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Назад/ }).first().click(); await page.waitForTimeout(700)
    ok(await page.locator(P).count() === 0, '«Назад» возвращает к «Прогрессу»')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  for (const [width, theme, lang] of [[320, 'light', 'ru'], [320, 'dark', 'en']]) {
    const { ctx, page } = await app(browser, { xp: 10460, width, theme, lang })
    await page.addStyleTag({ content: 'html{-webkit-text-size-adjust:130%;text-size-adjust:130%}' })
    await openPath(page)
    const bad = await page.evaluate(() => {
      const root = document.querySelector('.tab-panel:not([data-off]) [data-path]'), out = []
      if (document.documentElement.scrollWidth > innerWidth) out.push('страница шире экрана')
      const rows = [...root.querySelectorAll('.pth-row')].map((r) => [r.getBoundingClientRect(), r.querySelector('.pth-body').getBoundingClientRect(), r.querySelector('.pth-text')])
      for (const [r, b, t] of rows) { if (b.bottom > r.bottom + 1 || b.right > innerWidth) out.push('вылез текст строки'); if (t.scrollWidth > t.clientWidth + 1) out.push('обрезан: ' + t.textContent) }
      return out
    })
    ok(!bad.length, `${width} px, шрифт 130 %, ${theme}, ${lang}: ничего не налезает`, bad)
    await shot(page, `${width}-${lang}`); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { xp: 8890, seen: 10 })
    const d = page.locator('[role="dialog"][data-levelup="11"]')
    await d.waitFor({ timeout: 6000 }); await skipScene(page)
    const txt = await d.innerText()
    ok(/Луна/.test(txt) && /Звездочёт/.test(txt) && /Обложка «Луна»/.test(txt) && !/сери/i.test(txt), 'вход в ранг — во весь экран, вещь вручена', txt)
    await shot(page, 'entry')
    ok((await store(page)).owned.includes('card_moon'), 'обложка уже своя')
    await d.getByRole('button', { name: 'Надеть обложку' }).click(); await page.waitForTimeout(500)
    ok(await d.count() === 0 && (await store(page)).equipped.card === 'card_moon', '«Надеть обложку» надевает и закрывает')
    ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    // Прыжок 9 → 12: ранг новый, вручено то, на что хватает дней; монеты 12-го ждут дней.
    const { ctx, page } = await app(browser, { xp: 10460, best: 80, seen: 9 })
    const d = page.locator('[role="dialog"][data-levelup="12"]')
    await d.waitFor({ timeout: 6000 }); await skipScene(page)
    ok(/Штурман/.test(await d.innerText()) && await d.getByRole('button', { name: 'Надеть всё' }).count() === 1, 'прыжок через уровни: «Надеть всё»', await d.innerText())
    await shot(page, 'jump')
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    ok(await d.count() === 0 && (await store(page)).equipped.card !== 'card_moon', 'Escape закрывает, ничего не надевая'); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { xp: 10460, seen: 11, best: 95 })
    const d = page.locator('[data-levelup="12"]')
    await d.waitFor({ timeout: 6000 }); await page.waitForTimeout(1200)
    const box = await d.boundingBox()
    ok(box.y > 200 && /Штурман/.test(await d.innerText()) && /80\sмонет/.test(await d.innerText()), 'обычный уровень — нижним листом, монеты в кошельке', box)
    await shot(page, 'sheet')
    await d.getByRole('button', { name: 'Продолжить' }).click(); await page.waitForTimeout(700)
    ok(await d.count() === 0 && (await store(page)).coins === 480, '«Продолжить» закрывает, монеты пришли'); ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { xp: 25000, seen: 20, width: 320, height: 568, theme: 'light' })
    const d = page.locator('[role="dialog"][data-levelup="21"]')
    await d.waitFor({ timeout: 6000 }); await skipScene(page)
    await d.getByRole('button', { name: 'Позже' }).scrollIntoViewIfNeeded(); await shot(page, 'entry-320')
    await d.getByRole('button', { name: 'Позже' }).click(); await page.waitForTimeout(400)
    ok(await d.count() === 0, '320×568: до кнопок вход в ранг прокручивается'); await ctx.close()
  }
  {
    // Запись подняла до 10-го. Отменили сразу — праздновать нечего; потом настоящий — ждёт открытую шторку.
    const { ctx, page } = await app(browser, { xp: 7490, seen: 9 })
    const add = async () => {
      await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(700)
      await page.locator('[data-tour="keypad"] button', { hasText: /^5$/ }).first().click()
      await page.locator('[data-tour="categories"] button').first().click()
      await page.locator('[data-tour="save"]').first().click()
    }
    const d = page.locator('[data-levelup="10"]')
    await add(); await page.getByRole('button', { name: /Отменить/ }).click({ timeout: 4000 }); await page.waitForTimeout(2500)
    ok(await d.count() === 0, 'запись отменили до праздника — его нет')
    await add(); await page.waitForTimeout(350); await page.locator('[data-tour="plus"]').click(); await page.waitForTimeout(2500)
    ok(await d.count() === 0 && await page.locator('[data-amount]').count() > 0, 'открыл следующую запись — праздник не поверх шторки')
    await page.keyboard.press('Escape'); await d.waitFor({ timeout: 4000 }).catch(() => {})
    ok(await d.count() === 1, 'закрыл шторку — праздник пришёл')
    await page.reload(); await page.waitForTimeout(3000)
    ok(await d.count() === 0, 'перезапуск — второй раз не празднуем'); ok(!page.errs.length, 'ошибок нет', page.errs); await ctx.close()
  }
  {
    const { ctx, page } = await app(browser, { xp: 10460 })
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(900)
    ok(/Луна · 12-й уровень/.test(await page.locator('.tab-panel:not([data-off])').innerText()), 'Профиль: ранг и уровень'); await shot(page, 'profile'); await ctx.close()
  }
  await browser.close()
  console.log(fails ? `ПРОВАЛОВ: ${fails}` : 'всё OK')
  process.exit(fails ? 1 : 0)
})()
