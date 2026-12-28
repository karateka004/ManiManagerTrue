// «Карточка титула» (vite preview :4180; Telegram, воркер и часы подменены — вторник 5 января 2027).
//   Входы: «Друзья», своя строка рейтинга, событие openTitleCard; отправка — что уходит воркеру, отмена, устаревшее
//   сообщение, 7 секунд ожидания, inline_off, старый Telegram, свёрнутое приложение, двойное касание; история; ссылка;
//   без записей и вне Telegram; 320/390, светлая, en, «меньше движения»; кто зовёт — над предложением обучения.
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
const ME = 4242
const LINK = 'https://t.me/TrueManiManager_Bot/koshelapp?startapp=ref' + ME
const WORKER = 'https://koshel-worker.karateka004.workers.dev'

async function open(browser, o = {}) {
  const { width = 390, height = 844, theme = 'dark', lang = 'ru', title = 'title_lord', bonusXp = 11000, ops = 40, version = '8.0', telegram = true, name = 'Женя', start = null, fresh = false } = o
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', reducedMotion: o.calm ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] })
  const net = { card: [], story: [], ref: [], answer: o.answer ?? (() => ({ ok: true, id: 'prep' + net.card.length, exp: 1893456000 })), wait: o.wait ?? 0, from: o.from, refWait: o.refWait ?? 0 }
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  await ctx.route(WORKER + '/**', async (r) => {
    const url = r.request().url()
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {})
    if (url.endsWith('/card')) {
      net.card.push(r.request().postDataJSON())
      await new Promise((f) => setTimeout(f, net.wait))
      return json(net.answer())
    }
    if (url.endsWith('/story')) {
      net.story.push(r.request().postDataJSON())
      return json({ ok: true, url: WORKER + '/story/' + 'a'.repeat(32) + '.jpg' })
    }
    if (url.endsWith('/referral')) {
      net.ref.push(r.request().postDataJSON())
      await new Promise((f) => setTimeout(f, net.refWait))
      return json({ ok: true, counted: true, ...(net.from ? { from: net.from } : {}) })
    }
    if (/leaderboard/.test(url)) {
      const all = Array.from({ length: 14 }, (_, i) => ({ id: i === 5 ? ME : 100 + i, name: i === 5 ? name : ['Ирина', 'Марк', 'Оля', 'Лев', 'Юля', 'Катя'][i % 6], xp: 15000 - i * 600, level: 14, ops: 5, coins: 0, streakBest: 3, refs: 0, title: ['title_moon', 'title_lvl10', 'title_treasurer', 'title_lord', undefined][i % 5] })).map((e, i) => (e.id === ME ? { ...e, xp: 12000, level: 13, title } : { ...e, rank: i + 1 }))
      all.sort((a, b) => b.xp - a.xp).forEach((e, i) => { e.rank = i + 1 })
      return json({ ok: true, total: 263, xp: { top: all, me: all.find((e) => e.id === ME) }, refs: { top: [], me: null } })
    }
    return json({ ok: true, referrals: 0, friends: [] })
  })
  await ctx.addInitScript(() => {
    const D = Date
    const off = new D('2027-01-05T12:00:00').getTime() - D.now()
    globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])) } static now() { return D.now() + off } }
  })
  await ctx.addInitScript(({ theme, lang, title, bonusXp, ops, version, telegram, name, me, start, fresh }) => {
    localStorage.setItem('koshel:clarity', '0')
    if (!fresh && !sessionStorage.getItem('seed')) {
      sessionStorage.setItem('seed', '1')
      for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:tourDone', '1'], ['koshel:homeNudge', '1'], ['koshel:weekly', '1'], ['koshel:botWrite', '1'], ['koshel:remindAsked', '1']]) localStorage.setItem(k, v)
      const tx = Array.from({ length: ops }, (_, i) => { const ms = Date.now() - (i + 1) * 40e6; return { id: 'x' + (1000 + i).toString(36) + Math.floor(ms).toString(36), type: 'expense', amount: 77777, categoryId: 'food', date: new Date(ms).toISOString(), currency: 'RUB' } })
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ version: 23, state: { transactions: tx, currency: 'RUB', lastTxCurrency: 'RUB', lang, themeMode: theme, coins: 40, bonusXp, streak: { count: 1, best: 3, lastClaim: null }, equipped: { accent: 'accent_mint', title, frame: 'frame_none', card: 'card_default', effect: 'effect_none' }, owned: [title], advent: [] } }))
    }
    if (!telegram) return
    const f = () => {}
    const on = {}
    const T = (window.__tg = { links: [], shared: [], stories: [], fire: (e, d) => (on[e] || []).slice().forEach((cb) => cb(d)) })
    const least = (v) => parseFloat(version) >= parseFloat(v)
    window.Telegram = { WebApp: {
      initData: 'signed', initDataUnsafe: { user: { id: me, first_name: name, username: 'secret_nick', language_code: lang }, ...(start ? { start_param: start } : {}) }, platform: 'ios', version, colorScheme: theme, themeParams: {}, isVersionAtLeast: least,
      ready: f, expand: f, close: f, setHeaderColor: f, setBackgroundColor: f, setBottomBarColor: f, disableVerticalSwipes: f, enableVerticalSwipes: f, openLink: f,
      onEvent: (e, cb) => { (on[e] ||= []).push(cb) }, offEvent: (e, cb) => { on[e] = (on[e] || []).filter((x) => x !== cb) },
      openTelegramLink: (u) => T.links.push({ u, at: performance.now() }),
      HapticFeedback: { impactOccurred: f, notificationOccurred: f, selectionChanged: f }, MainButton: { show: f, hide: f, onClick: f, offClick: f, setParams: f }, BackButton: { show: f, hide: f, onClick: f, offClick: f },
      ...(least('7.8') ? { shareToStory: (url, p) => T.stories.push({ url, p }) } : {}),
      ...(least('8.0') ? { shareMessage: (id, cb) => { T.shared.push(id); T.cb = cb } } : {}),
    } }
  }, { theme, lang, title, bonusXp, ops, version, telegram, name, me: ME, start, fresh })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push(e.message))
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  return { ctx, page, net, tg: () => page.evaluate(() => ({ links: __tg.links, shared: __tg.shared, stories: __tg.stories })) }
}
const ask = async (page, id) => {
  await page.evaluate((d) => dispatchEvent(new CustomEvent('koshel:title-card', { detail: d })), id)
  await page.waitForSelector('.tcard-img')
  await page.waitForTimeout(500)
}
const send = (page) => page.locator('.tcard-main').click()
const events = (page) => page.evaluate(async () => { dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 900)); return JSON.parse(localStorage.getItem('finance-mini-app:v1')).state.events })
const card = (page) => page.locator('[data-title-card]')
const jpeg = (b64) => {
  const b = Buffer.from(b64, 'base64')
  for (let i = 2; i < b.length; ) { const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc2) return { size: b.length, h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), b }; i += 2 + b.readUInt16BE(i + 2) }
  return { size: b.length, b }
}

;(async () => {
  const browser = await chromium.launch()

  /* ---------- «Друзья», отправка, отмена, повтор ---------- */
  {
    const { ctx, page, net, tg } = await open(browser)
    await page.locator('[data-tour="tab-rewards"]').click()
    await page.waitForTimeout(1200)
    ok((await card(page).count()) === 0, 'сама шторка не всплывает')
    await page.locator('.tab-panel:not([data-off]) [data-friends] button').filter({ hasText: /Позвать|Отправить/ }).click()
    await page.waitForSelector('.tcard-img')
    await page.waitForTimeout(500)
    ok(net.card.length === 0 && (await tg()).links.length === 0, '«Друзья» открывают карточку; до касания ничего не уходит')
    ok((await page.locator('.tcard-frame').getAttribute('aria-label')) === 'Властелин кошелька. Женя. Из Магазина', 'титул, имя, откуда', await page.locator('.tcard-frame').getAttribute('aria-label'))
    ok(await page.locator('.tcard-frame').evaluate((e) => !!e.closest('[data-clarity-mask]')), 'превью — под маской')
    await page.screenshot({ path: path.join(OUT, 'card-sheet-dark.png') })
    await page.locator('.tcard-main').evaluate((b) => { b.click(); b.click() })
    await page.waitForFunction(() => __tg.shared.length > 0)
    ok(net.card.length === 1 && (await tg()).shared[0] === 'prep1', 'двойное касание — один запрос, окно выбора чата открыто')
    const body = net.card[0]
    ok(Object.keys(body).sort().join() === 'image,initData,lang,title' && body.initData === 'signed' && body.title === 'title_lord' && body.lang === 'ru', 'воркеру — подпись, картинка, id титула, язык', Object.keys(body))
    const j = jpeg(body.image)
    fs.writeFileSync(path.join(OUT, 'card-msg-lord.jpg'), j.b)
    ok(j.w === 1080 && j.h === 1350 && j.size < 500_000 && j.size > 40_000, 'JPEG 1080×1350, до 500 КБ', { w: j.w, h: j.h, size: j.size })
    await page.evaluate(() => __tg.cb(false))
    await page.evaluate(() => __tg.fire('shareMessageFailed', { error: 'USER_DECLINED' }))
    await page.waitForTimeout(300)
    ok((await card(page).count()) === 1 && (await page.locator('.tcard-main').innerText()).includes('Отправить другу') && !(await page.locator('body').innerText()).includes('не получилась'), 'передумал — молчим, шторка на месте')
    await send(page)
    await page.waitForFunction(() => __tg.shared.length === 2)
    ok(net.card.length === 1, 'повтор после отмены — картинку второй раз не грузим')
    await page.evaluate(() => { __tg.cb(false); __tg.fire('shareMessageFailed', { error: 'MESSAGE_EXPIRED' }) })
    await page.waitForTimeout(300)
    await send(page)
    await page.waitForFunction(() => __tg.shared.length === 3)
    ok(net.card.length === 2 && (await tg()).shared[2] === 'prep2', 'сообщение устарело — новое касание готовит новое')
    await page.evaluate(() => __tg.cb(true))
    await page.waitForTimeout(700)
    ok((await card(page).count()) === 0 && (await page.locator('body').innerText()).includes('Карточка отправлена'), 'отправлено — тост, шторка закрылась')
    const ev = await events(page)
    ok(ev.card_open === 1 && ev.card_send === 3 && ev.card_sent === 1, 'счётчики: открыли, нажали, отправили', ev)
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* ---------- Рейтинг: своя строка и подиум ---------- */
  {
    const { ctx, page } = await open(browser)
    await page.locator('[data-tour="tab-rewards"]').click()
    await page.waitForTimeout(1200)
    await page.locator('.tab-panel:not([data-off])').getByRole('button', { name: /Рейтинг/ }).first().click()
    await page.waitForSelector('.pgb-me')
    await page.waitForTimeout(900)
    await page.screenshot({ path: path.join(OUT, 'card-board-dark.png') })
    const rows = await page.locator('.pgb-list').last().locator('.pgb-row').evaluateAll((l) => l.map((r) => ({ me: r.hasAttribute('data-me'), plq: !!r.querySelector('.plq'), tap: !!r.querySelector('[data-title-tap]') })))
    ok(rows.filter((r) => r.me).every((r) => r.plq && r.tap) && rows.filter((r) => !r.me).every((r) => !r.plq && !r.tap), 'в списке табличка и касание — только у своей строки', rows)
    ok((await page.locator('.pgb-step .plq').count()) === 3, 'у первых трёх — таблички')
    const clipped = await page.locator('.pgb-sub, .pgb-plq').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0).map((x) => x.textContent))
    ok(clipped.length === 0, 'титулы не обрезаны', clipped)
    await page.locator('.pgb-list [data-me] [data-title-tap]').first().click()
    await page.waitForSelector('.tcard-img')
    ok(true, 'касание своей строки открывает карточку')
    await page.waitForTimeout(500)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)
    ok((await card(page).count()) === 0 && (await page.locator('[role="dialog"].pgb-sheet').count()) === 1, '«Назад» закрывает карточку, рейтинг остаётся')
    await ctx.close()
  }

  /* ---------- Титул по событию («Путь», праздник), имя уровня, история, ссылка ---------- */
  {
    const { ctx, page, net, tg } = await open(browser, { title: 'title_newbie', name: 'Анна-Мария Константинопольская-Задунайская' })
    await ask(page, 'title_moon')
    const label = () => page.locator('.tcard-frame').getAttribute('aria-label')
    ok(/^Лунный гость\. Анна-Мария Константиноп…\. 13-й уровень и 100 дней учёта$/.test(await label()), 'титул по id: за что получен; длинное имя — с «…»', await label())
    await page.locator('.tcard-quiet').click()
    await page.waitForFunction(() => __tg.stories.length > 0)
    const j = jpeg(net.story[0].image)
    fs.writeFileSync(path.join(OUT, 'card-story-moon.jpg'), j.b)
    const s = (await tg()).stories[0]
    ok(j.w === 1080 && j.h === 1920 && j.size < 700_000, 'история — JPEG 1080×1920', { w: j.w, h: j.h, size: j.size })
    ok(s.p.widget_link.url === LINK + '_s' && s.p.text === `Мой титул в Кошеле\u00A0— «Лунный гость». ${LINK}_s`, 'в истории — ссылка с меткой', s)
    await page.waitForTimeout(400)
    await page.locator('.tcard-link').click()
    await page.waitForTimeout(300)
    ok((await page.evaluate(() => navigator.clipboard.readText())) === LINK + '_c', 'ссылка скопирована')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)
    await ask(page)
    ok(/^Кадет\.|^[А-Я]/.test(await label()) && /13-й уровень$/.test(await label()), '«Новенький» — имя уровня', await label())
    await send(page)
    await page.waitForFunction(() => __tg.shared.length > 0)
    ok(!('title' in net.card[0]), 'без титула id не шлём', Object.keys(net.card[0]))
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* ---------- Когда окно Telegram не вышло ---------- */
  {
    const { ctx, page, net, tg } = await open(browser, { wait: 12_000 })
    await ask(page)
    const t0 = await page.evaluate(() => performance.now())
    await send(page)
    await page.waitForTimeout(300)
    ok((await page.locator('.tcard-main').innerText()).includes('Готовлю карточку'), 'ждём — кнопка говорит об этом')
    await page.waitForFunction(() => __tg.links.length > 0, null, { timeout: 9000 })
    const l = (await tg()).links[0]
    const took = l.at - t0
    ok(took > 6500 && took < 8000, 'воркер молчит — через 7 секунд ссылка', took)
    const q = new URL(l.u).searchParams
    ok(q.get('url') === LINK + '_c' && q.get('text') === 'Мой титул в Кошеле\u00A0— «Властелин кошелька». Начни с одной траты и получи свой.', 'в ссылке — метка и подпись', l.u)
    await page.waitForTimeout(5500)
    ok((await tg()).shared.length === 0, 'поздний ответ окно не открывает')
    net.wait = 1500
    await send(page)
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); setTimeout(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, 500) })
    await page.waitForTimeout(2600)
    ok((await tg()).shared.length === 0 && (await tg()).links.length === 1, 'свернули во время подготовки — после возврата ничего не всплывает')
    await ctx.close()
  }
  {
    const { ctx, page, net, tg } = await open(browser, { answer: () => ({ ok: false, error: 'inline_off' }) })
    await ask(page)
    await send(page)
    await page.waitForFunction(() => __tg.links.length === 1)
    await page.waitForTimeout(200)
    await send(page)
    await page.waitForFunction(() => __tg.links.length === 2)
    ok(net.card.length === 1 && (await tg()).shared.length === 0, 'inline_off — ссылка, дальше воркер не спрашиваем')
    await ctx.close()
  }
  {
    // Старый воркер маршрута не знает.
    const { ctx, page } = await open(browser, { answer: () => ({ ok: false, error: 'not_found' }) })
    await ask(page)
    await send(page)
    await page.waitForFunction(() => __tg.links.length === 1)
    ok(true, 'старый воркер — ссылка')
    await ctx.close()
  }
  {
    const { ctx, page, net } = await open(browser, { version: '7.7' })
    await ask(page)
    ok((await page.locator('.tcard-quiet').count()) === 0, 'Telegram 7.7 — «В историю» нет')
    await send(page)
    await page.waitForFunction(() => __tg.links.length === 1)
    ok(net.card.length === 0, 'Telegram 7.7 — сразу ссылка')
    await ctx.close()
  }

  /* ---------- Нет записей ---------- */
  {
    const { ctx, page, tg } = await open(browser, { ops: 0, bonusXp: 0, title: 'title_newbie' })
    await page.locator('[data-tour="tab-rewards"]').click()
    await page.waitForTimeout(1200)
    ok((await page.locator('.tab-panel:not([data-off]) [data-friends]').count()) === 0 && (await card(page).count()) === 0 && (await tg()).links.length === 0, 'без записей звать нечем: «Друзей» и карточки нет')
    await ctx.close()
  }

  /* ---------- 320 px, светлая, английский, «меньше движения» ---------- */
  for (const [w, h, theme, lang, title] of [[320, 568, 'light', 'en', 'title_lvl10'], [320, 568, 'dark', 'ru', 'title_lord'], [390, 844, 'light', 'ru', 'title_sun'], [640, 360, 'dark', 'ru', 'title_lord']]) {
    const { ctx, page } = await open(browser, { width: w, height: h, theme, lang, title, calm: true })
    await ask(page)
    const m = await page.evaluate(() => {
      const s = document.querySelector('[data-title-card]').closest('[role="dialog"]')
      const cut = [...s.querySelectorAll('button, p')].filter((e) => e.textContent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)
      const f = s.querySelector('.tcard-frame').getBoundingClientRect()
      const b = s.querySelector('.tcard-main').getBoundingClientRect()
      return { over: s.scrollWidth - s.clientWidth, cut, fw: Math.round(f.width), ratio: f.width / f.height, main: Math.round(b.bottom) - innerHeight }
    })
    ok(m.over <= 0 && m.cut.length === 0 && Math.abs(m.ratio - 0.8) < 0.01, `${w}×${h} ${theme} ${lang}: ничего не обрезано`, m)
    if (h > 400) ok(m.main <= 0, `${w}×${h}: «Отправить» видно без прокрутки`, m)
    await page.screenshot({ path: path.join(OUT, `card-sheet-${w}-${theme}-${lang}.png`) })
    ok(page.errs.length === 0, 'ошибок нет', page.errs)
    await ctx.close()
  }

  /* ---------- Кто зовёт: предложение обучения ---------- */
  for (const [w, h, lang, from, want] of [
    [390, 844, 'ru', { name: 'Святослав', title: 'title_moon', level: 13 }, 'Святослав зовёт тебя в Кошель «Лунный гость»'],
    [320, 568, 'en', { name: 'https://spam.example/ $& <b>Очень длинное имя</b>', title: 'title_lvl10', level: 10 }, null],
    [390, 844, 'ru', undefined, 'Тебя зовут в Кошель'],
  ]) {
    const { ctx, page, net } = await open(browser, { width: w, height: h, lang, fresh: true, start: 'ref100_c', from, refWait: 2500 })
    await page.waitForSelector('[data-invite]')
    await page.waitForTimeout(900)
    const top = () => page.locator('#tour-title').evaluate((e) => Math.round(e.getBoundingClientRect().top * 10) / 10)
    const before = await top()
    ok(/Тебя зовут в Кошель|You’re invited to Koshel/.test(await page.locator('[data-invite]').innerText()), `${w} ${lang}: пока ответа нет — «зовут»`)
    await page.waitForTimeout(2600)
    const text = (await page.locator('[data-invite] p').first().innerText()).replace(/\s+/g, ' ').trim()
    ok(want ? text === want : /^https.* invites you to Koshel/.test(text), `${w} ${lang}: кто зовёт`, text)
    ok((await top()) === before, `${w} ${lang}: ответ ничего не сдвинул`, [before, await top()])
    ok(net.ref[0]?.ref === '100' && (await page.locator('[data-invite] a, [data-invite] b b, [data-invite] bdi *').count()) === 0, 'воркеру — id пригласившего; имя — только текст', net.ref)
    await page.screenshot({ path: path.join(OUT, `card-invite-${w}-${lang}${from ? '' : '-none'}.png`) })
    await page.reload()
    await page.waitForSelector('[data-invite]')
    const again = (await page.locator('[data-invite] p').first().innerText()).replace(/\s+/g, ' ').trim()
    ok(again === text && net.ref.length === 1, 'открыл ещё раз — приветствие то же, запрос один', again)
    await ctx.close()
  }
  for (const start of ['ref' + ME, 'tiktok2']) {
    const { ctx, page, net } = await open(browser, { fresh: true, start })
    await page.waitForSelector('#tour-title')
    ok((await page.locator('[data-invite]').count()) === 0 && (start !== 'tiktok2' || net.ref.length === 0), `${start}: приветствия нет`)
    await ctx.close()
  }

  await browser.close()
  console.log(fails ? `упало ${fails} из ${fails + passes}` : `всё OK (${passes})`)
  process.exit(fails ? 1 : 0)
})()
