// Хаб «Прогресса» 3.0 (vite preview :4180) — часы страницы подменены:
//   20 января 2027 (среда) — уровень и «Путь», «Неделя» (запись, касание, сегодня), отметка 3 дня, испытание,
//                    прошлая неделя, готовые задания одной строкой, друзья, нажатие на героя → «Путь» и назад;
//   новичок без записей — уровень, одно задание с «Записать», плитки; ни «Недели», ни друзей;
//   «С возвращением» — после паузы, один раз; всё куплено; всё выполнено; неделя закрыта;
//   10 января — «Недели» ещё нет; 320 px, крупный шрифт, светлая, английский — без вылета за край.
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

async function newApp(browser, { date, state = {}, tx = [], width = 390, scheme = 'dark', inbox = null, telegram = false, base = 12, font = 0, lang = 'ru', friends = null }) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin', colorScheme: scheme })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
  const calls = []
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => {
    const url = r.request().url()
    calls.push(url)
    if (url.endsWith('/inbox/get') && inbox) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, items: inbox }) })
    if (url.endsWith('/data/get')) return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"data":null}' })
    if (friends && url.endsWith('/stats')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, referrals: friends, friends: Array.from({ length: friends }, (_, i) => ({ id: i + 1, name: 'Друг' + i, at: Date.now() })) }) })
    if (url.endsWith('/leaderboard')) return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"total":214,"xp":{"top":[],"me":{"rank":18}},"streak":{"top":[],"me":null}}' })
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
  await ctx.addInitScript(({ state, tx, scheme, telegram, base: many, font, lang }) => {
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1')
      localStorage.clear()
      for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:botWrite', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0'], ['koshel:homeNudge', '1'], ['koshel:chNudge', JSON.stringify({ off: 1 })]]) localStorage.setItem(k, v)
      // Обжитое приложение: операции месяц назад, id не нашего формата — серии по истории нет.
      const base = []
      const now = new Date()
      for (let i = 0; i < many; i++) {
        const d = new Date(now)
        d.setDate(d.getDate() - 30 - (i % 200))
        d.setHours(10, 0, 0, 0)
        base.push({ id: 'old-' + i, type: 'expense', amount: 7 + i, categoryId: ['food', 'cafe', 'transport'][i % 3], date: d.toISOString(), currency: 'EUR' })
      }
      const st = Object.assign({ transactions: [...tx, ...base], currency: 'EUR', lastTxCurrency: 'EUR', lang, themeMode: scheme, coins: 100, bonusXp: 0, streak: { count: 0, best: 0, lastClaim: null } }, state)
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: st, version: 24 }))
    }
    if (font) document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = `html{-webkit-text-size-adjust:${font}% !important;text-size-adjust:${font}% !important}`; document.head.append(st) })
    const noop = () => {}
    window.__links = []
    window.Telegram = {
      WebApp: {
        initData: telegram ? 'query_id=e2e' : '', initDataUnsafe: { user: { id: 4242, first_name: 'Тест' } },
        platform: 'ios', version: '8.0', colorScheme: scheme, themeParams: {},
        isVersionAtLeast: () => true, ready: noop, expand: noop, close: noop,
        setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop,
        disableVerticalSwipes: noop, enableVerticalSwipes: noop, onEvent: noop, offEvent: noop,
        openLink: noop, openTelegramLink: (u) => window.__links.push(u), enableClosingConfirmation: noop, disableClosingConfirmation: noop,
        HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: { show: noop, hide: noop, enable: noop, disable: noop, onClick: noop, offClick: noop, setParams: noop },
      },
    }
  }, { state, tx, scheme, telegram, base, font, lang })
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
const hub = (page, sel) => page.locator(`${ACTIVE} ${sel}`)

/** Всё куплено и всё выполнено — списки прямо из каталога. */
const cat = (f, re) => [...fs.readFileSync(path.join(__dirname, '../../src/lib', f), 'utf8').matchAll(re)].map((m) => m[1])
const ALL = { goods: cat('rewards.ts', /\bid: '([a-z_0-9]+)'/g), quests: cat('quests.ts', /\bid: '([a-z_0-9]+)'/g) }
const shot = async (page, name) => {
  const h = await page.evaluate(() => document.documentElement.scrollHeight)
  const vp = page.viewportSize()
  await page.setViewportSize({ width: vp.width, height: Math.min(3000, h) })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(OUT, `hub-${name}.png`) })
  await page.setViewportSize(vp)
}
/** Ничего не шире экрана и ни один текст не обрезан своей рамкой. */
const overflow = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('.tab-panel:not([data-off])')
    const bad = []
    for (const el of root.querySelectorAll('[data-level-hero] *, [data-week] *, [data-quests] *, [data-friends] *, [data-welcome-back] *, .stagger *')) {
      if (el.closest('svg, .ts, .pgh-bar, .hero-surface > span[aria-hidden]') || el.closest('.sr-only')) continue
      const r = el.getBoundingClientRect()
      if (r.width && (r.right > innerWidth + 1 || r.left < -1)) bad.push(el.className + ' ' + Math.round(r.right))
      if (el.children.length === 0 && !el.matches('.sheen') && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push('cut: ' + el.textContent)
    }
    return bad.slice(0, 5)
  })

const at = (day, h = 10) => new Date(`2027-01-${day}T${String(h).padStart(2, '0')}:00:00`).getTime()
const T = (day, i, extra = {}) => ({ id: sid(at(day), i), type: 'expense', amount: 20 + i, categoryId: ['food', 'transport', 'cafe', 'health', 'home'][i % 5], date: new Date(at(day)).toISOString(), currency: 'EUR', ...extra })
const NOW = '2027-01-20T12:00:00'
const RICH = {
  state: { bonusXp: 4000, coins: 1240, streak: { count: 5, best: 21, lastClaim: '2027-01-19' }, claimedQuests: ['first_tx', 'see_analytics', 'try_period', 'invite_1'], events: { set_budget: 1, use_search: 1 } },
  base: 240,
}
/* 25 января — вторая неделя: пн 18, вт 19 записи прошлой не забраны. */

;(async () => {
  const browser = await chromium.launch({ env: { ...process.env, TZ: 'Europe/Berlin' } })
  const run = async (name, opts, fn) => {
    const { ctx, page } = await newApp(browser, opts)
    try {
      await progress(page)
      await fn(page)
      const o = await overflow(page)
      ok(o.length === 0, `${name}: ничего не вылезает и не обрезано`, o)
      await shot(page, name)
    } catch (e) {
      ok(false, `${name}: ${e.message.split('\n')[0]}`)
    }
    ok(page.errs.length === 0, `${name}: без ошибок`, page.errs)
    await ctx.close()
  }
  const only = process.env.ONLY
  const want = (n) => !only || n.startsWith(only)

  const mid = [T('18', 0), T('18', 1, { note: 'обед' }), T('20', 2)]
  for (const [name, opts] of [
    ['390-dark', {}],
    ['390-light', { scheme: 'light' }],
    ['320-dark', { width: 320 }],
    ['320-130', { width: 320, font: 130 }],
    ['320-130-light', { width: 320, font: 130, scheme: 'light' }],
    ['390-en', { lang: 'en' }],
  ].filter(([n]) => want(n)))
    await run(name, { date: NOW, tx: mid, telegram: true, friends: 1, ...RICH, ...opts }, async (page) => {
      const days = await hub(page, '[data-day-state]').evaluateAll((l) => l.map((e) => e.dataset.dayState).join(' '))
      ok(days === 'record tap record future future future future', `${name}: дни недели честно`, days)
      ok((await hub(page, '[data-streak-tile] .bg-surface-sunken').count()) === 0, `${name}: семи полосок на плитке нет`)
    })

  if (want('claim')) await run('claim', { date: NOW, tx: [T('18', 0), T('19', 1), T('20', 2)], telegram: true, friends: 3, ...RICH }, async (page) => {
    const before = await store(page)
    ok((await hub(page, '[data-week] [data-ready-claim]').count()) === 1, 'три дня записаны — одна «Забрать» в «Неделе»')
    await hub(page, '[data-week] [data-ready-claim]').click()
    ok(await page.locator('.fx-coin').first().waitFor({ state: 'attached', timeout: 600 }).then(() => true, () => false), 'монеты полетели')
    await page.waitForTimeout(1500)
    let s = await store(page)
    ok(s.coins === before.coins + 10 && s.bonusXp === before.bonusXp + 20 && s.prizes.includes('w:2027-01-18:3'), '+20 XP и 10 монет, ключ записан', [s.coins, s.bonusXp, s.prizes])
    const ready = Number(await hub(page, '[data-quests-ready]').getAttribute('data-quests-ready'))
    ok(ready >= 2 && (await hub(page, '[data-quests] button').filter({ hasText: 'Забрать' }).count()) === 1, 'готовые задания — одной кнопкой', ready)
    await hub(page, '[data-quests-claim]').click()
    await page.waitForTimeout(900)
    const s2 = await store(page)
    ok(s2.claimedQuests.length === s.claimedQuests.length + ready, 'забраны все готовые сразу')
    ok((await hub(page, '[data-quests-ready]').count()) === 0, 'строка готовых ушла')
    const marks = await hub(page, '[data-friend-mark]').evaluateAll((l) => l.map((e) => e.dataset.friendMark).join(' '))
    ok(marks === 'taken ready ahead', 'друзья: 1 получено, 3 — забрать, 5 — впереди', marks)
    await hub(page, '[data-friends] [data-ready-claim]').click()
    await page.waitForTimeout(500)
    ok((await store(page)).claimedQuests.includes('invite_3'), 'отметка друзей забрана')
    const had = (await store(page)).equipped.title
    const n = await hub(page, '[data-path-claim]').count()
    ok(n === 1, '«Путь»: на карточке уровня видно «Забрать»')
    await hub(page, '[data-path-claim]').click()
    await page.waitForTimeout(700)
    s = await store(page)
    ok(s.prizes.some((k) => k.startsWith('l:')) && s.equipped.title === had, 'награды «Пути» взяты, надетое не тронуто', s.prizes)
    ok((await hub(page, '[data-path-claim]').count()) === 0, 'кнопка ушла — видна ближайшая награда')
    await page.locator('[data-toast] button').first().click()
    await page.waitForTimeout(700)
    ok((await hub(page, '[data-level-hero]').count()) === 1 && (await page.evaluate(() => !!document.querySelector('.tab-panel .tab-panel[data-off] [data-level-hero]'))), 'тост «Посмотреть» открывает «Путь»')
  })

  if (want('path')) await run('path', { date: NOW, tx: mid, ...RICH }, async (page) => {
    await hub(page, '.pgh-hero-tap').click({ position: { x: 60, y: 40 } })
    await page.waitForTimeout(700)
    ok(await page.evaluate(() => !!document.querySelector('.tab-panel .tab-panel[data-off] [data-level-hero]')), 'нажатие на карточку уровня — «Путь»')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(700)
    ok(await hub(page, '[data-level-hero]').isVisible(), 'назад — хаб')
  })

  if (want('new')) for (const [name, width, scheme] of [['new', 390, 'dark'], ['new-320', 320, 'light']])
    await run(name, { date: NOW, base: 0, width, scheme, state: { coins: 0 } }, async (page) => {
      ok((await hub(page, '[data-quest]').count()) === 1 && (await hub(page, '[data-quest=first_tx]').count()) === 1, `${name}: одно задание — первая запись`)
      ok((await hub(page, '[data-week], [data-friends], [data-welcome-back]').count()) === 0, `${name}: без «Недели», друзей и «С возвращением»`)
      await hub(page, '[data-quest=first_tx] button').click()
      await page.waitForTimeout(700)
      ok((await page.locator('[aria-modal=true] [data-amount]').count()) === 1, `${name}: «Записать» открывает шторку`)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(600)
    })

  if (want('back')) for (const [name, o] of [['back', {}], ['back-320', { width: 320, font: 130, scheme: 'light' }]])
    await run(name, { date: NOW, tx: [T('05', 0)], ...RICH, ...o, state: { ...RICH.state, streak: { count: 1, best: 21, lastClaim: '2027-01-05' } } }, async (page) => {
      ok(await hub(page, '[data-welcome-back]').isVisible(), `${name}: пауза 15 дней — «С возвращением»`)
      ok(!/потеря|пропуст/i.test(await hub(page, '[data-welcome-back]').innerText()), `${name}: без упрёка`)
      await shot(page, name + '-card')
      await page.reload()
      await page.waitForTimeout(1400)
      await progress(page)
      ok((await hub(page, '[data-welcome-back]').count()) === 0, `${name}: второй раз не показываем`)
    })

  if (want('closed')) await run('closed', { date: '2027-01-24T12:00:00', tx: ['18', '19', '20', '21', '22', '23', '24'].map((d, i) => T(d, i)), ...RICH, state: { ...RICH.state, prizes: ['3', '5', '7', 'c'].map((k) => 'w:2027-01-18:' + k) } }, async (page) => {
    ok(await hub(page, '[data-week-closed]').isVisible(), 'всё собрано — «Неделя закрыта»')
  })
  if (want('past')) await run('past', { date: '2027-01-27T12:00:00', tx: ['18', '19', '20', '26'].map((d, i) => T(d, i)), ...RICH }, async (page) => {
    ok(await hub(page, '[data-week-ready=past]').isVisible(), 'несобранное прошлой недели не сгорело')
    await hub(page, '[data-week-ready=past] button').click()
    await page.waitForTimeout(500)
    ok((await hub(page, '[data-week-ready=past]').count()) === 0, 'забрал — строка ушла')
  })
  if (want('all')) await run('all', { date: NOW, tx: mid, ...RICH, state: { ...RICH.state, bonusXp: 200000, streak: { count: 40, best: 60, lastClaim: '2027-01-20' }, owned: ALL.goods, claimedQuests: ALL.quests } }, async (page) => {
    ok(!/−\d+\s?%/.test(await hub(page, '.stagger').innerText()), 'всё куплено — скидку не обещаем')
    ok((await hub(page, '[data-quests]').count()) === 0, 'всё выполнено — блока заданий нет')
    ok(/Все 30 уровней/.test(await hub(page, '[data-level-hero]').innerText()), 'последний уровень')
  })
  if (want('moon')) for (const [name, o] of [['moon', {}], ['moon-light-320', { width: 320, scheme: 'light' }], ['moon-320-130', { width: 320, font: 130 }]])
    await run(name, { date: NOW, tx: [T('18', 0), T('20', 2)], ...RICH, ...o, state: { ...RICH.state, bonusXp: 9500, events: {}, equipped: { card: 'card_moon' }, owned: ['card_moon'], claimedQuests: ['first_tx', 'tx_10', 'diversify_5', 'streak_3', 'log_7'], questClaims: { log_7: at('20', 9), streak_3: at('20', 9) }, prizes: Array.from({ length: 12 }, (_, i) => 'l:' + (i + 1)) } }, async (page) => {
      ok((await hub(page, '[data-path-claim]').count()) === 0 && (await hub(page, '[data-quest-cooling]').count()) === 1, `${name}: забирать нечего — ближайшая вещь; перезарядка — подписью`)
    })
  if (want('before')) await run('before', { date: '2027-01-02T12:00:00', tx: [T('01', 0)], ...RICH }, async (page) => {
    ok((await hub(page, '[data-week]').count()) === 0, 'до 4 января «Недели» нет')
  })
  if (want('season')) for (const [name, date] of [['season-1226', '2026-12-26T12:00:00'], ['season-0105', '2027-01-05T12:00:00']])
    // В январе календарь — только у начавших его (calendarDue).
    await run(name, { date, ...RICH, state: { ...RICH.state, advent: ['2026-12-05'] } }, async (page) => {
      ok((await hub(page, '.hub-bullfinch').count()) === 1 && (await hub(page, '[data-advent-calendar]').count()) === 1, `${name}: снегирь и календарь на месте`)
    })

  await browser.close()
  console.log(`\n${passes} из ${passes + fails}`)
  process.exit(fails ? 1 : 0)
})()
