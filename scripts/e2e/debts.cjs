// Долги (vite preview :4180): добавить, вернуть часть, закрыть, открыть снова, удалить с отменой;
// баланс не меняется; стор 20 → 21.
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
const ok = (c, m, d) => { if (!c) fails++; console.log((c ? 'OK   ' : 'FAIL ') + m + (c || d === undefined ? '' : '  ' + JSON.stringify(d))) }

;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
    await ctx.route('**/telegram-web-app.js', (r) => r.fulfill({ body: '', contentType: 'text/javascript' }))
    await ctx.addInitScript(() => {
      if (localStorage.getItem('koshel:onboarded')) return
      const tx = [{ id: 'a', type: 'income', amount: 9000, categoryId: 'salary', date: new Date().toISOString() }]
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB' }, version: 20 }))
      for (const k of ['koshel:onboarded', 'koshel:tourDone', 'koshel:curAsked']) localStorage.setItem(k, '1')
      localStorage.setItem('koshel:seenVersion', '99.0.0')
    })
    const page = await ctx.newPage()
    const errs = []
    page.on('pageerror', (e) => errs.push(e.message))
    await page.goto(BASE); await page.waitForTimeout(1300)
    const balance = await page.locator('[data-tour="balance"]').innerText()
    await page.locator('[data-tour="tab-profile"]').click(); await page.waitForTimeout(800)
    const panel = page.locator('.tab-panel:not([data-off])')
    await panel.getByRole('button', { name: /Долги/ }).click(); await page.waitForTimeout(900)
    const sheet = page.locator('[data-debts]')
    ok(/Запиши, кому дал в долг/.test(await sheet.innerText()), `${w}: пустой экран с пояснением`)

    await sheet.getByRole('button', { name: 'Добавить долг' }).click(); await page.waitForTimeout(300)
    const form = page.locator('[data-debt-form]')
    await form.getByPlaceholder('Имя').fill('Иван')
    await form.getByPlaceholder('0').fill('5000')
    const save = form.getByRole('button', { name: 'Сохранить' })
    const box = await save.boundingBox()
    await save.scrollIntoViewIfNeeded()
    ok(!!box, `${w}: кнопка «Сохранить» есть`)
    await save.click(); await page.waitForTimeout(400)
    const state = () => page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); return new Promise((r) => setTimeout(() => r(JSON.parse(localStorage.getItem('finance-mini-app:v1'))), 700)) })
    let st = await state()
    ok(st.version >= 21 && st.state.debts.length === 1 && st.state.debts[0].person === 'Иван' && st.state.debts[0].dir === 'lent' && st.state.debts[0].amount === 5000, `${w}: долг сохранён, стор v21+`, st.state.debts)
    ok(/Мне должны/.test(await sheet.innerText()) && /5[\s .]?000/.test(await sheet.innerText()), `${w}: сводка «Мне должны 5 000»`)

    // Второй — «я взял».
    await sheet.getByRole('button', { name: 'Добавить долг' }).click(); await page.waitForTimeout(300)
    await form.getByRole('button', { name: 'Я взял в долг' }).click()
    await form.getByPlaceholder('Имя').fill('Оля')
    await form.getByPlaceholder('0').fill('1200,50')
    await form.locator('input[type="date"]').fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10))
    await form.getByRole('button', { name: 'Сохранить' }).click(); await page.waitForTimeout(400)
    ok(await sheet.locator('[data-debt="borrowed"]').count() === 1 && /до \d/.test(await sheet.locator('[data-debt="borrowed"]').innerText()), `${w}: «я должен» со сроком`)

    // Частичный возврат.
    const card = sheet.locator('[data-debt="lent"]')
    await card.getByRole('button').first().click(); await page.waitForTimeout(200)
    await card.getByPlaceholder('Сколько').fill('2000')
    await card.getByRole('button', { name: 'Вернули часть' }).click(); await page.waitForTimeout(400)
    ok(/3[\s .]?000/.test(await card.innerText()) && /из 5[\s .]?000/.test(await card.innerText()), `${w}: частичный возврат — остаток 3 000 из 5 000`, await card.innerText())
    if (w === 390) await page.screenshot({ path: path.join(__dirname, 'shots', 'debts.png') })

    // Вернули всё → закрытые → открыть снова.
    await card.getByRole('button').first().click(); await page.waitForTimeout(200)
    await card.getByRole('button', { name: 'Вернули всё' }).click(); await page.waitForTimeout(500)
    st = await state()
    ok(st.state.debts.find((d) => d.person === 'Иван').closedAt > 0 && /Закрытые/.test(await sheet.innerText()), `${w}: «Вернули всё» — долг в закрытых`)
    const closed = sheet.locator('[data-debt="lent"]')
    await closed.getByRole('button').first().click(); await page.waitForTimeout(200)
    await closed.getByRole('button', { name: 'Открыть снова' }).click(); await page.waitForTimeout(400)
    st = await state()
    ok(!st.state.debts.find((d) => d.person === 'Иван').closedAt, `${w}: «Открыть снова» возвращает в открытые`)

    // Удаление и отмена тостом.
    const mine = sheet.locator('[data-debt="borrowed"]')
    await mine.getByRole('button').first().click(); await page.waitForTimeout(200)
    await mine.getByRole('button', { name: 'Удалить' }).click(); await page.waitForTimeout(300)
    ok(await sheet.locator('[data-debt="borrowed"]').count() === 0, `${w}: удалён`)
    await page.getByRole('button', { name: 'Отменить' }).click(); await page.waitForTimeout(400)
    ok(await sheet.locator('[data-debt="borrowed"]').count() === 1, `${w}: «Отменить» вернул`)

    // Баланс прежний, перезапуск сохраняет.
    await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    await page.locator('[data-tour="tab-home"]').click(); await page.waitForTimeout(600)
    ok((await page.locator('[data-tour="balance"]').innerText()) === balance, `${w}: баланс от долгов не изменился`)
    await page.reload(); await page.waitForTimeout(1200)
    st = await page.evaluate(() => JSON.parse(localStorage.getItem('finance-mini-app:v1')))
    ok(st.state.debts.length === 2, `${w}: после перезапуска долги на месте`, st.state.debts.length)
    ok(errs.length === 0, `${w}: ошибок нет`, errs)
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `упало ${fails}` : 'всё OK'); process.exit(fails ? 1 : 0)
})()
