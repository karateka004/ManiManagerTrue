// Магазин «Прогресса» (vite preview :4180), часы страницы — 20 января 2027:
//   витрина дня: цена одна — в витрине, на полке, в карточке и при списании;
//   «Собрано» без стартовых вещей; «Новое» — только у шести новинок;
//   чипы-якоря: прокрутка к разделу, прилипают к верху;
//   рамка: купить → «Снять рамку» и надеть обратно одним нажатием;
//   мало монет: где взять и дорога на хаб; надетый титул не из Магазина виден;
//   одна некупленная вещь — витрина из неё, всё куплено — витрины нет; 320 px.
const { chromium } = require('playwright')

const BASE = process.env.BASE || 'http://localhost:4180/'
let fails = 0
let passes = 0
const ok = (c, m, extra) => {
  if (c) passes++
  else fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

async function newShop(browser, { state = {}, width = 390, scheme = 'dark', lang = 'ru' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', colorScheme: scheme })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
  await ctx.addInitScript(() => {
    const D = Date
    const off = new D('2027-01-20T12:00:00').getTime() - D.now()
    globalThis.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [D.now() + off]))
      }
      static now() {
        return D.now() + off
      }
    }
  })
  await ctx.addInitScript(({ state, scheme, lang }) => {
    if (sessionStorage.getItem('__seeded')) return
    sessionStorage.setItem('__seeded', '1')
    localStorage.clear()
    for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0']]) localStorage.setItem(k, v)
    const transactions = []
    for (let i = 0; i < 40; i++) {
      const d = new Date()
      d.setDate(d.getDate() - 1 - Math.floor(i / 2))
      transactions.push({ id: 'e' + d.getTime().toString(36) + i, type: 'expense', amount: 100 + i, categoryId: 'food', date: d.toISOString(), currency: 'RUB' })
    }
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions, currency: 'RUB', lang, themeMode: scheme, coins: 400, bonusXp: 400, ...state } }))
  }, { state, scheme, lang })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.locator('[data-tour="tab-rewards"]').click()
  await page.waitForTimeout(1200)
  await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Магазин|Shop/ }).first().click()
  await page.waitForSelector('[data-shop-collected]')
  await page.waitForTimeout(600)
  return { ctx, page }
}
const store = async (page) => {
  await page.waitForTimeout(700)
  return page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'))
    return JSON.parse(localStorage.getItem('finance-mini-app:v1')).state
  })
}
/** Последнее число в подписи: зачёркнутая цена стоит раньше. */
const price = async (loc) => Number((await loc.locator('.shop-price > span').innerText()).replace(/\D/g, ''))
const openItem = async (page, id) => {
  await page.locator(`[data-item="${id}"]`).click()
  await page.waitForSelector(`[data-product="${id}"]`)
  await page.waitForTimeout(600)
}
const closeItem = async (page) => {
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
}

;(async () => {
  const browser = await chromium.launch()

  /* 1. Одна цена, покупка, «Собрано», «Новое». */
  let goods
  {
    const { ctx, page } = await newShop(browser, { state: { coins: 5000 } })
    const ids = await page.locator('[data-deal]').evaluateAll((els) => els.map((e) => e.dataset.deal))
    ok(ids.length === 3, 'витрина: три вещи', ids)
    for (const id of ids) {
      const a = await price(page.locator(`[data-deal="${id}"]`))
      const b = await price(page.locator(`[data-item="${id}"]`))
      ok(a === b, `${id}: цена в витрине и на полке одна`, [a, b])
    }
    const id = ids[0]
    const want = await price(page.locator(`[data-item="${id}"]`))
    await openItem(page, id)
    ok((await price(page.locator('[data-buy]'))) === want, 'с полки: в карточке та же цена со скидкой')
    ok(/Останется/.test(await page.locator('[data-left]').innerText()), 'карточка: «Останется …»')
    await page.locator('[data-buy]').click()
    const s = await store(page)
    ok(s.coins === 5000 - want && s.owned.includes(id), 'списалась та же сумма', [s.coins, want])
    await closeItem(page)
    ok((await page.locator('[data-shop-collected]').innerText()) === 'Собрано 4 из 46', '«Собрано» — со стартовыми', await page.locator('[data-shop-collected]').innerText())
    const fresh = await page.locator('.shop-cell:has(.shop-new)').evaluateAll((els) => els.map((e) => e.dataset.item).sort())
    ok(fresh.join() === 'card_guilloche,card_leather,card_velvet,effect_coins,frame_milled,frame_stitch', '«Новое» — только у шести новинок', fresh)
    goods = await page.locator('.shop-cell').evaluateAll((els) => els.map((e) => e.dataset.item))

    await page.locator('[data-chip="accent"]').click()
    await page.waitForTimeout(1300)
    const pos = await page.evaluate(() => ({ bar: document.querySelector('.shop-chips').getBoundingClientRect().top, sec: document.getElementById('shop-accent').getBoundingClientRect().top }))
    ok(Math.abs(pos.bar) < 2 && pos.sec > 30 && pos.sec < 120, 'чип «Палитры»: раздел под прилипшими чипами', pos)
    ok((await page.locator('[data-chip][aria-current="true"]').getAttribute('data-chip')) === 'accent', 'чип «Палитры» выбран')

    /* Рамка: купить, снять, надеть. */
    await openItem(page, 'frame_stitch')
    ok(await page.locator('[data-rating-row]').count() === 1, 'рамка: своя строка рейтинга')
    await page.locator('[data-buy]').click()
    await page.waitForTimeout(400)
    await closeItem(page)
    await openItem(page, 'frame_stitch')
    await page.locator('[data-take-off]').click()
    ok((await store(page)).equipped.frame === 'frame_none', '«Снять рамку» — одним нажатием')
    await page.getByRole('button', { name: 'Надеть', exact: true }).click()
    ok((await store(page)).equipped.frame === 'frame_stitch', '«Надеть» — одним нажатием')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 2. Монет нет, 320 px, светлая; титул уровня надет. */
  {
    const { ctx, page } = await newShop(browser, { width: 320, scheme: 'light', state: { coins: 0, owned: ['title_lvl3'], equipped: { title: 'title_lvl3' } } })
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '320: не шире экрана')
    ok((await page.locator('#shop-mine [data-item="title_lvl3"]').getAttribute('data-state')) === 'on', 'надетый титул уровня виден и отмечен')
    ok((await page.locator('[data-item="title_lvl4"]').count()) === 0, 'неполученные награды в Магазине не показаны')
    await openItem(page, 'card_guilloche')
    ok(await page.locator('[data-buy]').count() === 0 && (await page.locator('[data-src]').count()) >= 2, 'мало монет: вместо «Купить» — где взять')
    await page.locator('[data-earn]').click()
    await page.waitForTimeout(1200)
    ok(await page.locator('.shop-chips').count() === 0 && (await page.locator('.tab-panel:not([data-off]) [data-tour="level"]').count()) === 1, '«К заданиям» — на хаб')
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* 3. Осталась одна вещь; куплено всё. */
  for (const [left, deals] of [[1, 1], [0, 0]]) {
    const owned = goods.filter((id) => !(left && id === 'effect_coins'))
    const { ctx, page } = await newShop(browser, { lang: 'en', state: { owned } })
    ok((await page.locator('[data-deal]').count()) === deals, `не куплено ${left}: в витрине ${deals}`)
    ok((await page.locator('[data-shop-collected]').innerText()).includes(`${46 - left} of 46`), `не куплено ${left}: счёт`)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  await browser.close()
  console.log(`\n${passes} из ${passes + fails}`)
  process.exit(fails ? 1 : 0)
})()
