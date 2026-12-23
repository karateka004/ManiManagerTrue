// Нижняя панель «жидкое стекло» (vite preview :4180) — вкладки, «+», жест, стекло, контраст:
//   вкладки по порядку, иконки, индикатор ровно под активной, «+» с каждого экрана;
//   листание пальцем (касания CDP): индикатор едет вместе с экраном и встаёт без остатков;
//   быстрые нажатия, отмена нажатия, края экрана 320×568 / 390×844 / 640×360, safe-area;
//   стекло: backdrop-filter у слоёв, предки не становятся «backdrop root», линза работает,
//   запасной вид (html.perf-low и браузер без backdrop-filter), «меньше движения»;
//   контраст подписей и иконок — по пикселям снимка, обе темы, белое и пёстрое под панелью;
//   точка адвента (часы страницы — 5 декабря), ошибки страницы и консоли, в том числе CSP.
// Опирается на data-tour, aria-current, .tab-capsule и --tab-swipe. ONLY=glass,contrast — часть разделов.
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const OUT = path.join(__dirname, 'shots')
fs.mkdirSync(OUT, { recursive: true })
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
let fails = 0
let passes = 0
const ok = (c, m, extra) => {
  if (c) passes++
  else fails++
  console.log((c ? 'OK   ' : 'FAIL ') + m + (c || extra === undefined ? '' : '  ' + JSON.stringify(extra)))
}

const TABS = [
  { id: 'home', ru: 'Главная', en: 'Home', icon: 'lucide-house', mark: '[data-tour="balance"]' },
  { id: 'analytics', ru: 'Аналитика', en: 'Analytics', icon: 'lucide-chart-pie', mark: '[data-tour="analytics-head"]' },
  { id: 'rewards', ru: 'Прогресс', en: 'Progress', icon: 'lucide-rocket', mark: '[data-tour="level"]' },
  // У Профиля своей метки обучения нет — узнаём по строке меню.
  { id: 'profile', ru: 'Профиль', en: 'Profile', icon: 'lucide-user-round', mark: 'button:has-text("Долги")' },
]
const ACTIVE = '.tab-panel:not([data-off])'
const tabSel = (id) => `[data-tour="tab-${id}"]`
const UA_LOW =
  'Mozilla/5.0 (Linux; Android 11; SM-A022G) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.0.0 Mobile Safari/537.36 Telegram-Android/11.9.0 (Samsung SM-A022G; Android 11; SDK 30; LOW)'

/** 60 операций за месяц до «сегодня» страницы: лента длиннее экрана, категории разного цвета. */
async function open(browser, o = {}) {
  const { w = 390, h = 844, dpr = 2, theme = 'dark', date = '2026-10-15T12:00:00', reduced = false, ua, lang = 'ru', css } = o
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true, timezoneId: 'Europe/Berlin',
    colorScheme: theme, reducedMotion: reduced ? 'reduce' : 'no-preference', ...(ua ? { userAgent: ua } : {}),
  })
  await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://*.clarity.ms/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
  await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) =>
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }))
  // Правка CSS сборки на лету — так изображаем браузер без backdrop-filter.
  if (css)
    await ctx.route('**/*.css', async (r) => {
      const res = await r.fetch()
      await r.fulfill({ response: res, body: css(await res.text()) })
    })
  await ctx.addInitScript((iso) => {
    const D = Date
    const off = new Date(iso).getTime() - D.now()
    globalThis.Date = class extends D {
      constructor(...a) {
        super(...(a.length ? a : [D.now() + off]))
      }
      static now() {
        return D.now() + off
      }
    }
  }, date)
  await ctx.addInitScript(({ theme, lang }) => {
    window.__csp = []
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI))
    if (sessionStorage.getItem('__seeded')) return
    sessionStorage.setItem('__seeded', '1')
    localStorage.clear()
    for (const k of ['koshel:onboarded', 'koshel:curAsked', 'koshel:remindAsked', 'koshel:botWrite', 'koshel:tourDone', 'koshel:homeNudge', 'koshel:weekly']) localStorage.setItem(k, '1')
    localStorage.setItem('koshel:clarity', '0')
    localStorage.setItem('koshel:lastVersion', '99.0.0')
    localStorage.setItem('koshel:chNudge', JSON.stringify({ off: 1 }))
    const cats = ['food', 'cafe', 'transport', 'health', 'clothes', 'fun', 'gift', 'sport']
    const tx = []
    for (let i = 0; i < 60; i++) {
      const d = new Date()
      d.setDate(d.getDate() - Math.floor(i / 2) - 1)
      d.setHours(10, i, 0, 0)
      tx.push(i % 15 === 3
        ? { id: 'n' + i + d.getTime().toString(36), type: 'income', amount: 40000, categoryId: 'salary', date: d.toISOString(), currency: 'RUB' }
        : { id: 'n' + i + d.getTime().toString(36), type: 'expense', amount: 150 + i * 13, categoryId: cats[i % cats.length], date: d.toISOString(), currency: 'RUB' })
    }
    localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: 'RUB', lastTxCurrency: 'RUB', lang, themeMode: theme, coins: 100, advent: [] }, version: 23 }))
  }, { theme, lang })
  const page = await ctx.newPage()
  page.errs = []
  page.on('pageerror', (e) => page.errs.push('страница: ' + e.message))
  page.on('console', (m) => m.type() === 'error' && page.errs.push('консоль: ' + m.text()))
  await page.goto(BASE)
  await page.waitForSelector('[data-tour="plus"]')
  await page.waitForTimeout(1500)
  page.cdp = await ctx.newCDPSession(page)
  page.touch = (type, x, y) => page.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] })
  page.done = async (name) => {
    page.errs.push(...(await page.evaluate(() => window.__csp.map((s) => 'CSP: ' + s)).catch(() => [])))
    ok(page.errs.length === 0, `${name}: ошибок страницы, консоли и CSP нет`, page.errs.slice(0, 4))
    await ctx.close()
  }
  return page
}

/* ---------- Геометрия ---------- */

const box = (page, sel) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r ? { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } : null
  }, sel)

/** Индикатор: где стоит (в долях вкладки, 0 — под Главной) и что на нём осталось от жеста. */
const capsule = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('.tab-capsule')
    if (!c) return null
    const r = c.getBoundingClientRect()
    const a = document.querySelector('[data-tour="tab-home"]').getBoundingClientRect()
    const b = document.querySelector('[data-tour="tab-analytics"]').getBoundingClientRect()
    return {
      pos: (r.x + r.width / 2 - (a.x + a.width / 2)) / (b.x - a.x),
      ratio: r.width / a.width,
      swipe: c.style.getPropertyValue('--tab-swipe').trim(),
      transition: c.style.transition,
    }
  })
const current = (page) => page.evaluate(() => [...document.querySelectorAll('nav [aria-current="page"]')].map((e) => e.dataset.tour))

/** Под вкладкой i: индикатор по центру с точностью до пикселя, на нём нет следов жеста. */
async function settled(page, i, name) {
  const c = await capsule(page)
  const t = await box(page, tabSel(TABS[i].id))
  ok(!!c && Math.abs(c.pos - i) * t.w <= 1 && Math.abs(c.ratio - 1) < 0.06, `${name}: индикатор ровно под «${TABS[i].ru}»`, c)
  ok(!!c && !parseFloat(c.swipe || '0') && !c.transition, `${name}: --tab-swipe и inline transition сняты`, c)
}

/** Открыт экран i: одна видимая панель с его содержимым и aria-current только у его вкладки. */
async function opened(page, i, name) {
  const cur = await current(page)
  const panels = await page.locator(ACTIVE).count()
  const mark = await page.locator(`${ACTIVE} ${TABS[i].mark}`).count()
  ok(cur.length === 1 && cur[0] === 'tab-' + TABS[i].id && panels === 1 && mark > 0, `${name}: открыт экран «${TABS[i].ru}»`, { cur, panels, mark })
}

const addSheet = (page) => page.locator('[aria-modal=true]').filter({ has: page.locator('[data-tour="keypad"]') })
const pill = (page) => page.evaluate(() => {
  // Капсула — сам nav или его слои; край капсулы — край nav.
  const r = document.querySelector('nav:has([data-tour="tab-home"])').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }
})

/** Точка на экране, откуда жест листания разрешён (не лента вбок, не поле, не data-swipe-ignore). */
const freeY = (page, x) =>
  page.evaluate((x) => {
    const top = document.querySelector('nav:has([data-tour="tab-home"])').getBoundingClientRect().top
    for (let y = 90; y < top - 30; y += 12) {
      const el = document.elementFromPoint(x, y)
      if (!el?.closest('.tab-panel:not([data-off])')) continue
      let bad = el.closest('[data-swipe-ignore], input, textarea')
      for (let n = el; n && !bad && !n.matches('.tab-panel'); n = n.parentElement)
        if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) bad = n
      if (!bad) return y
    }
    return 200
  }, x)

/** Прокрутить до конца и найти нижний край последнего элемента экрана и верх панели (в странице). */
const lastVisible = async () => {
  // Лента догружается по мере прокрутки — мотаем, пока высота не перестанет расти.
  for (let prev = -1; prev !== document.documentElement.scrollHeight; ) {
    prev = document.documentElement.scrollHeight
    window.scrollTo(0, prev)
    await new Promise((r) => setTimeout(r, 350))
  }
  let b = -1e9
  let who = ''
  for (const e of document.querySelectorAll('.tab-panel:not([data-off]) *')) {
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
    if (!text && !e.matches('button, svg, img, canvas, input')) continue
    const r = e.getBoundingClientRect()
    const c = getComputedStyle(e)
    if (!r.width || !r.height || c.visibility === 'hidden' || r.width <= 1 || e.closest('[aria-hidden="true"]')?.matches('.an-aura, .festive-sky')) continue
    if (r.bottom > b) {
      b = r.bottom
      who = (e.innerText || e.getAttribute('class') || e.tagName).toString().slice(0, 40)
    }
  }
  const bar = Math.min(document.querySelector('nav:has([data-tour="tab-home"])').getBoundingClientRect().top, document.querySelector('[data-tour="plus"]').getBoundingClientRect().top)
  return { last: Math.round(b), bar: Math.round(bar), who }
}

/* ---------- Пиксели ---------- */

/** Снимок куска экрана → { w, h, d } (RGBA). Разбирает PNG пустая страница: у приложения CSP. */
let lab = null
async function pixels(page, clip, file) {
  const buf = await page.screenshot({ clip, ...(file ? { path: path.join(OUT, file) } : {}) })
  const r = await lab.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
    const c = new OffscreenCanvas(img.width, img.height)
    const g = c.getContext('2d')
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return { w: img.width, h: img.height, b: btoa(s) }
  }, buf.toString('base64'))
  return { w: r.w, h: r.h, d: Buffer.from(r.b, 'base64') }
}
const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** Подложка под панелью: что лежит на экране под ней (ниже панели по z, выше страницы). */
const under = (page, bg) =>
  page.evaluate((bg) => {
    let el = document.getElementById('__under')
    if (!bg) return el?.remove()
    if (!el) {
      el = document.createElement('div')
      el.id = '__under'
      el.style.cssText = 'position:fixed;inset:auto 0 0 0;height:240px;z-index:29;pointer-events:none'
      document.body.append(el)
    }
    el.style.background = bg
  }, bg)
const WHITE = '#fff'
// Пёстрое: полосы в 14 px — белое, жёлтое, голубое, красное, чёрное (крупнее размытия, мельче подписи).
const MOTLEY = 'repeating-linear-gradient(115deg,#fff 0 14px,#ffd60a 14px 28px,#64d2ff 28px 42px,#ff453a 42px 56px,#101010 56px 70px)'

/**
 * Контраст подписи или иконки с тем, что реально под ней: снимок со знаком и без него, фон берём
 * в точках, где они различаются (сами штрихи), цвет — вычисленный. Итог — у худших 10 % точек.
 */
async function contrast(page, sel) {
  const info = await page.evaluate((s) => {
    const el = document.querySelector(s)
    const r = el.getBoundingClientRect()
    let op = 1
    for (let n = el; n; n = n.parentElement) op *= Number(getComputedStyle(n).opacity)
    const cs = getComputedStyle(el)
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
    g.fillStyle = cs.color
    g.fillRect(0, 0, 1, 1)
    const d = g.getImageData(0, 0, 1, 1).data
    return { clip: { x: Math.floor(r.x), y: Math.floor(r.y), width: Math.ceil(r.width) + 1, height: Math.ceil(r.height) + 1 }, rgb: [d[0], d[1], d[2]], a: (d[3] / 255) * op }
  }, sel)
  const on = await pixels(page, info.clip)
  await page.evaluate((s) => { document.querySelector(s).style.visibility = 'hidden' }, sel)
  const off = await pixels(page, info.clip)
  await page.evaluate((s) => { document.querySelector(s).style.visibility = '' }, sel)
  const out = []
  for (let i = 0; i < off.d.length; i += 4) {
    const diff = Math.abs(on.d[i] - off.d[i]) + Math.abs(on.d[i + 1] - off.d[i + 1]) + Math.abs(on.d[i + 2] - off.d[i + 2])
    if (diff < 60) continue
    const bg = [off.d[i], off.d[i + 1], off.d[i + 2]]
    const fg = info.rgb.map((v, k) => v * info.a + bg[k] * (1 - info.a))
    out.push(ratio(lum(...fg), lum(...bg)))
  }
  out.sort((a, b) => a - b)
  // Штрихов не видно вовсе — это и есть нечитаемо.
  return out.length < 12 ? 1 : Math.round(out[Math.floor(out.length * 0.1)] * 100) / 100
}
const labelSel = (id) => `${tabSel(id)} span:not(:has(svg)):not([aria-hidden]):not([data-advent-dot])`
const iconSel = (id) => `${tabSel(id)} svg`

/** Наименьшая непрозрачность капсулы: белое и чёрное под ней — насколько меняется пиксель внутри. */
async function opacity(page) {
  const p = await pill(page)
  const clip = { x: Math.ceil(p.x + 16), y: Math.ceil(p.y + 5), width: Math.floor(p.w - 32), height: Math.floor(p.h - 10) }
  await under(page, '#fff')
  await page.waitForTimeout(80)
  const a = await pixels(page, clip)
  await under(page, '#000')
  await page.waitForTimeout(80)
  const b = await pixels(page, clip)
  await under(page, null)
  let min = 1
  for (let i = 0; i < a.d.length; i += 4) for (let k = 0; k < 3; k++) min = Math.min(min, 1 - Math.abs(a.d[i + k] - b.d[i + k]) / 255)
  return Math.round(min * 100) / 100
}

/* ---------- Стекло ---------- */

/** Слои панели с backdrop-filter и предки, из-за которых стекло видело бы не страницу, а только их. */
const glass = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('nav:has([data-tour="tab-home"])').parentElement
    const bf = (cs) => cs.backdropFilter || cs.webkitBackdropFilter || 'none'
    const name = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')
    const layers = []
    const roots = []
    const both = []
    for (const el of [bar, ...bar.querySelectorAll('*')]) {
      if (el.closest('defs, filter')) continue
      // Размытие может лежать и на псевдоэлементе — тогда предок и сам элемент.
      for (const p of [null, '::before', '::after']) {
        const cs = getComputedStyle(el, p)
        if ((p && cs.content === 'none') || bf(cs) === 'none') continue
        const id = name(el) + (p || '')
        layers.push({ el: id, value: bf(cs), indicator: !!el.closest('.tab-capsule'), plus: !!el.closest('[data-tour="plus"]') })
        // Свой filter рядом с backdrop-filter — на iOS стекло молча пропадает.
        if (cs.filter !== 'none') both.push(id)
        for (let n = p ? el : el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
          const c = getComputedStyle(n)
          const why = []
          if (Number(c.opacity) < 1) why.push('opacity ' + c.opacity)
          if (c.filter !== 'none') why.push('filter')
          if (bf(c) !== 'none') why.push('backdrop-filter')
          if (c.mixBlendMode !== 'normal') why.push('mix-blend-mode')
          if ((c.maskImage || c.webkitMaskImage || 'none') !== 'none') why.push('mask')
          if (c.clipPath !== 'none') why.push('clip-path')
          if (/opacity|filter|mask|clip-path|mix-blend/.test(c.willChange)) why.push('will-change ' + c.willChange)
          if (why.length) roots.push(`${name(n)} → ${why.join(', ')} (над ${id})`)
        }
      }
    }
    return { layers, roots, both }
  })

/** Убрать из CSS блоки с таким началом целиком (со вложенными правилами). */
function dropBlocks(css, head) {
  let out = css
  for (let m; (m = new RegExp(head.source).exec(out)); ) {
    let i = m.index + m[0].length
    for (let depth = 1; depth && i < out.length; i++) depth += out[i] === '{' ? 1 : out[i] === '}' ? -1 : 0
    out = out.slice(0, m.index) + out.slice(i)
  }
  return out
}

/** Вид панели одной строкой: сдвиги и прозрачность всех её слоёв — «нажато» это или покой. */
const look = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('nav:has([data-tour="tab-home"])').parentElement
    const out = []
    for (const el of [bar, ...bar.querySelectorAll('*')]) {
      if (el.closest('defs, filter')) continue
      for (const p of [null, '::before', '::after']) {
        const c = getComputedStyle(el, p)
        if (p && c.content === 'none') continue
        out.push([c.transform, c.opacity, c.backgroundColor, c.boxShadow].join('|'))
      }
    }
    return { key: out.join('\n'), pressed: bar.parentElement.querySelectorAll('.pressed').length }
  })

const sections = {
  /* 1. Вкладки, «+», Настройки. */
  async tabs(browser) {
    const page = await open(browser)
    const order = await page.evaluate(() =>
      [...document.querySelectorAll('nav [data-tour^="tab-"]')]
        .map((b) => ({ id: b.dataset.tour, x: b.getBoundingClientRect().x, text: b.innerText.trim(), svg: b.querySelector('svg')?.getAttribute('class') || '' }))
        .sort((a, b) => a.x - b.x))
    ok(order.map((o) => o.text).join() === TABS.map((t) => t.ru).join(), 'вкладки: Главная, Аналитика, Прогресс, Профиль', order.map((o) => o.text))
    TABS.forEach((t, i) => ok((order[i]?.svg || '').split(' ').includes(t.icon), `иконка «${t.ru}» — ${t.icon}`, order[i]?.svg))
    await settled(page, 0, 'запуск')
    for (const i of [1, 2, 3, 0, 3, 1, 0, 2]) {
      await page.locator(tabSel(TABS[i].id)).tap()
      await page.waitForTimeout(1100)
      await opened(page, i, 'нажатие')
      await settled(page, i, 'нажатие')
    }

    // «+» — отдельная круглая кнопка справа; с каждого экрана — та же шторка записи.
    const plus = page.locator('[data-tour="plus"]')
    const pb = await box(page, '[data-tour="plus"]')
    const nb = await pill(page)
    ok((await plus.locator('svg.lucide-plus').count()) === 1 && (await plus.getAttribute('aria-label')) === 'Добавить операцию', '«+»: иконка Plus и подпись для диктора')
    ok(pb.x >= nb.r + 4 && Math.abs(pb.w - pb.h) <= 1 && Math.abs(pb.cy - (nb.y + nb.h / 2)) <= 2, '«+» — круглая, отдельно справа от капсулы, по её середине', { pb, nb })
    ok((await page.locator('nav [data-tour="plus"]').count()) === 0, '«+» — не внутри <nav>')
    for (const t of TABS) {
      await page.locator(tabSel(t.id)).tap()
      await page.waitForTimeout(900)
      await plus.tap()
      await page.waitForTimeout(1100)
      const n = await addSheet(page).count()
      ok(n === 1, `«+» на экране «${t.ru}» открывает шторку записи`, n)
      if (t.id === 'home') {
        const covered = await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.closest('nav, [data-tour="plus"]'), { x: nb.x + nb.w / 2, y: nb.y + nb.h / 2 })
        ok(covered, 'шторка лежит поверх панели')
      }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(700)
    }

    // Настройки — вложенный экран Профиля: подсвечен Профиль, нажатие возвращает в него.
    await page.locator(tabSel('profile')).tap()
    await page.waitForTimeout(900)
    await page.locator(`${ACTIVE} button:has-text("Настройки")`).first().tap()
    await page.waitForTimeout(1000)
    ok((await current(page)).join() === 'tab-profile' && (await page.locator(`${ACTIVE} ${TABS[3].mark}`).count()) === 0, 'Настройки: подсвечен Профиль', await current(page))
    await settled(page, 3, 'Настройки')
    await plus.tap()
    await page.waitForTimeout(1100)
    ok((await addSheet(page).count()) === 1, '«+» в Настройках открывает шторку записи')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(700)
    await page.locator(tabSel('profile')).tap()
    await page.waitForTimeout(900)
    await opened(page, 3, 'из Настроек нажатием')
    await page.done('вкладки')
  },

  /* 2. Движение: путь индикатора по кадрам, быстрые нажатия, нажатие и его отмена. */
  async motion(browser) {
    const page = await open(browser)
    const nb = await pill(page)
    for (const [from, to] of [[0, 3], [3, 0], [1, 2]]) {
      await page.locator(tabSel(TABS[from].id)).tap()
      await page.waitForTimeout(1200)
      // Снимаем кадры: положение индикатора от нажатия до покоя.
      const path = await page.evaluate(async ({ to }) => {
        const c = document.querySelector('.tab-capsule')
        const out = []
        const t0 = performance.now()
        document.querySelector(`[data-tour="${to}"]`).click()
        while (performance.now() - t0 < 1300) {
          await new Promise((r) => requestAnimationFrame(r))
          const r = c.getBoundingClientRect()
          out.push([performance.now() - t0, r.x, r.right])
        }
        return out
      }, { to: 'tab-' + TABS[to].id })
      const target = path[path.length - 1][1]
      const start = path[0][1]
      const span = Math.abs(target - start)
      const between = new Set(path.filter((p) => Math.abs(p[1] - start) > 2 && Math.abs(p[1] - target) > 2).map((p) => Math.round(p[1]))).size
      const name = `«${TABS[from].ru}» → «${TABS[to].ru}»`
      ok(between >= 5, `${name}: индикатор едет, а не прыгает`, { between })
      // Назад к старту по дороге не дёргается, пружина перелетает не больше чем на пятую часть вкладки.
      const dir = Math.sign(target - start)
      const over = Math.max(...path.map((p) => (p[1] - target) * dir))
      const back = Math.max(...path.map((p) => (start - p[1]) * dir))
      ok(back <= 1 && over <= Math.max(16, span * 0.12), `${name}: без рывка назад, перелёт пружины небольшой`, { back, over, span })
      ok(Math.min(...path.map((p) => p[1])) >= nb.x - 0.5 && Math.max(...path.map((p) => p[2])) <= nb.r + 0.5, `${name}: индикатор не вылетает за капсулу`, { l: Math.min(...path.map((p) => p[1])), r: Math.max(...path.map((p) => p[2])), nb })
      const last = path.filter((p) => Math.abs(p[1] - target) > 1).pop()
      ok(!last || last[0] < 1000, `${name}: встал меньше чем за секунду`, last)
    }

    // Быстрые нажатия подряд: побеждает последнее, индикатор — под ним.
    for (const seq of [[1, 3, 0, 2, 3, 1], [0, 1, 2, 3], [2, 0]]) {
      for (const i of seq) {
        const b = await box(page, tabSel(TABS[i].id))
        await page.touch('touchStart', b.cx, b.cy)
        await page.waitForTimeout(18)
        await page.touch('touchEnd')
        await page.waitForTimeout(35)
      }
      await page.waitForTimeout(1300)
      const i = seq[seq.length - 1]
      await opened(page, i, `быстро ${seq.join('-')}`)
      await settled(page, i, `быстро ${seq.join('-')}`)
    }

    // Палец увели с вкладки: экран прежний, «нажато» снято. Мышью — то же (Telegram Desktop).
    for (const kind of ['касание', 'мышь']) {
      for (const [id, what] of [['home', 'активной'], ['rewards', 'соседней'], ['plus', '«+»']]) {
        const rest = await look(page)
        const b = await box(page, id === 'plus' ? '[data-tour="plus"]' : tabSel(id))
        if (kind === 'касание') await page.touch('touchStart', b.cx, b.cy)
        else {
          await page.mouse.move(b.cx, b.cy)
          await page.mouse.down()
        }
        await page.waitForTimeout(260)
        const down = await look(page)
        const g = await glass(page)
        if (kind === 'касание' && id !== 'plus') {
          ok(down.key !== rest.key, `${kind} на ${what}: панель откликается на нажатие`)
          ok(g.layers.length > 0 && g.roots.length === 0, `${kind} на ${what}: стекло видит страницу и пока палец на панели`, g.roots.slice(0, 4))
          if (id === 'home') await page.screenshot({ path: path.join(OUT, 'navbar-press.png'), clip: { x: 0, y: nb.y - 40, width: 390, height: 844 - nb.y + 40 } })
        }
        if (kind === 'касание') {
          for (let k = 1; k <= 8; k++) {
            await page.touch('touchMove', b.cx - k * 4, b.cy - k * 28)
            await page.waitForTimeout(16)
          }
          await page.touch('touchEnd')
        } else {
          await page.mouse.move(b.cx - 30, b.cy - 200, { steps: 6 })
          await page.mouse.up()
          await page.mouse.move(195, 300)
        }
        await page.waitForTimeout(1200)
        const after = await look(page)
        ok(after.key === rest.key && after.pressed === 0, `${kind} на ${what}, увёл: «нажато» снято`, { pressed: after.pressed, same: after.key === rest.key })
        ok((await current(page)).join() === 'tab-home' && (await addSheet(page).count()) === 0, `${kind} на ${what}, увёл: ничего не открылось`, await current(page))
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.waitForTimeout(150)
      }
    }
    // Система отобрала касание (звонок, жест «домой») — touchcancel.
    const b = await box(page, tabSel('home'))
    const rest = await look(page)
    await page.touch('touchStart', b.cx, b.cy)
    await page.waitForTimeout(200)
    await page.touch('touchCancel')
    await page.waitForTimeout(1000)
    const after = await look(page)
    ok(after.key === rest.key && after.pressed === 0, 'касание отобрала система: «нажато» снято', { pressed: after.pressed })
    await page.done('движение')
  },

  /* 3. Листание экранов пальцем: индикатор едет вместе с экраном. */
  async swipe(browser) {
    const page = await open(browser)
    const shift = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.tab-panel:not([data-off])')).transform).m41 / innerWidth)
    const drag = async (from, dx, hold) => {
      const y = await freeY(page, from)
      await page.touch('touchStart', from, y)
      const n = Math.ceil(Math.abs(dx) / 18)
      for (let i = 1; i <= n; i++) {
        await page.touch('touchMove', from + (dx * i) / n, y + i * 0.4)
        await page.waitForTimeout(16)
      }
      await page.waitForTimeout(hold)
      return y
    }
    const frames = (ms) => page.evaluate(async (ms) => {
      const c = document.querySelector('.tab-capsule')
      const a = document.querySelector('[data-tour="tab-home"]').getBoundingClientRect()
      const b = document.querySelector('[data-tour="tab-analytics"]').getBoundingClientRect()
      const out = []
      const t0 = performance.now()
      while (performance.now() - t0 < ms) {
        await new Promise((r) => requestAnimationFrame(r))
        const r = c.getBoundingClientRect()
        out.push((r.x + r.width / 2 - (a.x + a.width / 2)) / (b.x - a.x))
      }
      return out
    }, ms)

    // Вперёд и назад: Главная → Аналитика → Прогресс → Аналитика → Главная.
    for (const [i, dir] of [[0, 1], [1, 1], [2, -1], [1, -1]]) {
      const name = `листание «${TABS[i].ru}» → «${TABS[i + dir].ru}»`
      const from = dir > 0 ? 330 : 60
      const y = await drag(from, -dir * 110, 60)
      const a = await capsule(page)
      const sa = await shift()
      ok(Math.abs(a.pos - (i - sa)) < 0.03 && Math.abs(sa) > 0.15, `${name}: посреди жеста индикатор там же, где экран`, { pos: a.pos, экран: sa })
      ok(a.transition === 'none', `${name}: под пальцем без своей пружины`, a.transition)
      if (i === 0) {
        const g = await glass(page)
        ok(g.layers.length > 0 && g.roots.length === 0, `${name}: стекло видит страницу и во время жеста`, g.roots.slice(0, 4))
        await page.screenshot({ path: path.join(OUT, 'navbar-swipe.png') })
      }
      for (let k = 1; k <= 5; k++) {
        await page.touch('touchMove', from - dir * (110 + k * 18), y + 4)
        await page.waitForTimeout(16)
      }
      await page.waitForTimeout(60)
      const b = await capsule(page)
      const sb = await shift()
      ok(Math.abs(b.pos - (i - sb)) < 0.03 && (b.pos - a.pos) * dir > 0.1, `${name}: ведёт дальше — индикатор едет следом`, { a: a.pos, b: b.pos, экран: sb })
      const rec = frames(1200)
      await page.touch('touchEnd')
      const f = await rec
      // Переключение не отбрасывает индикатор назад и не перебрасывает через вкладку.
      const p = f.map((v) => (v - i) * dir)
      const start = (b.pos - i) * dir
      ok(Math.min(...p) > start - 0.06 && Math.max(...p) < 1.25, `${name}: доезжает без скачка`, { start, min: Math.min(...p), max: Math.max(...p) })
      await opened(page, i + dir, name)
      await settled(page, i + dir, name)
    }

    // Передумал: потянул и вернул; система отобрала палец; край — с Главной вправо некуда.
    let y = await drag(330, -70, 0)
    for (let k = 1; k <= 5; k++) {
      await page.touch('touchMove', 260 + k * 13, y)
      await page.waitForTimeout(16)
    }
    await page.waitForTimeout(120)
    await page.touch('touchEnd')
    await page.waitForTimeout(1000)
    await opened(page, 0, 'вернул палец')
    await settled(page, 0, 'вернул палец')
    await drag(330, -150, 0)
    await page.touch('touchCancel')
    await page.waitForTimeout(1000)
    await opened(page, 0, 'жест отобрала система')
    await settled(page, 0, 'жест отобрала система')
    await drag(60, 160, 60)
    const edge = await capsule(page)
    ok(Math.abs(edge.pos) < 0.02, 'с Главной вправо: листать некуда — индикатор на месте', edge)
    await page.touch('touchEnd')
    await page.waitForTimeout(900)
    await settled(page, 0, 'край')

    // Новая вкладка нажатием посреди доводки свайпа — без остатков жеста.
    y = await drag(330, -200, 0)
    await page.touch('touchEnd')
    await page.waitForTimeout(60)
    await page.locator(tabSel('profile')).tap()
    await page.waitForTimeout(1300)
    await opened(page, 3, 'нажатие посреди доводки')
    await settled(page, 3, 'нажатие посреди доводки')
    // Настройки → свайп «назад»: подсвечен Профиль, индикатор стоит.
    await page.locator(`${ACTIVE} button:has-text("Настройки")`).first().tap()
    await page.waitForTimeout(1000)
    await drag(60, 170, 60)
    const back = await capsule(page)
    ok(Math.abs(back.pos - 3) < 0.02, 'свайп «назад» из Настроек: индикатор не уходит с Профиля', back)
    await page.touch('touchEnd')
    await page.waitForTimeout(1000)
    await opened(page, 3, 'свайп из Настроек')
    await settled(page, 3, 'свайп из Настроек')
    await page.done('листание')
  },

  /* 4. Размеры: панель в экране, зоны нажатия, конец каждого экрана виден, safe-area. */
  async layout(browser) {
    for (const [w, h] of [[320, 568], [390, 844], [640, 360]]) {
      const page = await open(browser, { w, h })
      const S = `${w}×${h}`
      const nb = await pill(page)
      const pb = await box(page, '[data-tour="plus"]')
      ok(nb.x >= 8 && pb.r <= w - 8 && nb.b <= h - 6 && pb.b <= h - 6 && nb.r < pb.x, `${S}: панель целиком в экране, с отступами`, { nb, pb })
      ok(Math.abs(nb.x - (w - pb.r)) <= 1.5, `${S}: панель по центру`, { l: nb.x, r: w - pb.r })
      const zones = await page.evaluate(() =>
        [...document.querySelectorAll('[data-tour^="tab-"], [data-tour="plus"]')].map((b) => {
          const r = b.getBoundingClientRect()
          // Точки зоны 44×44 вокруг центра: нажатие в каждой достаётся этой кнопке, а не слою стекла.
          const d = b.dataset.tour === 'plus' ? 15 : 21
          const hits = [[0, 0], [-d, -d], [d, -d], [-d, d], [d, d]].filter(([x, y]) => document.elementFromPoint(r.x + r.width / 2 + x, r.y + r.height / 2 + y)?.closest('[data-tour]') === b).length
          return { id: b.dataset.tour, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, hits }
        }))
      ok(zones.length === 5 && zones.every((z) => z.w >= 44 && z.h >= 44), `${S}: зоны нажатия не меньше 44 px`, zones)
      ok(zones.every((z) => z.hits === 5), `${S}: нажатие достаётся кнопкам, а не слоям стекла`, zones)
      // Сбоку от панели — страница, а не невидимая полоса.
      const through = await page.evaluate(({ y }) => [2, innerWidth - 3].every((x) => !document.elementFromPoint(x, y)?.closest('nav, [data-tour="plus"]') && !document.elementFromPoint(x, y)?.querySelector?.(':scope > div > nav')), { y: nb.y + nb.h / 2 })
      ok(through, `${S}: сбоку от панели нажимается страница`)

      // Полоса «домой» на iPhone: --safe-bottom 34 px поднимает панель ровно на 34.
      await page.evaluate(() => document.documentElement.style.setProperty('--safe-bottom', '34px'))
      await page.waitForTimeout(700)
      const up = await pill(page)
      const upPlus = await box(page, '[data-tour="plus"]')
      ok(Math.abs(nb.y - up.y - 34) <= 1 && Math.abs(pb.y - upPlus.y - 34) <= 1, `${S}: safe-area 34 px поднимает панель и «+»`, { до: nb.y, после: up.y })
      await page.evaluate(() => document.documentElement.style.removeProperty('--safe-bottom'))

      // Конец каждого экрана — над панелью, без полосы «домой» и с ней.
      for (const t of [...TABS, { id: 'settings', ru: 'Настройки' }]) {
        if (t.id === 'settings') await page.locator(`${ACTIVE} button:has-text("Настройки")`).first().tap()
        else await page.locator(tabSel(t.id)).tap()
        await page.waitForTimeout(1300)
        for (const safe of [0, 34]) {
          await page.evaluate((v) => document.documentElement.style.setProperty('--safe-bottom', v + 'px'), safe)
          const end = await page.evaluate(lastVisible)
          ok(end.last > 0 && end.last <= end.bar, `${S} «${t.ru}»${safe ? ', safe-area 34' : ''}: конец экрана не закрыт панелью`, end)
        }
        await page.evaluate(() => document.documentElement.style.removeProperty('--safe-bottom'))
      }
      await page.done(S)
    }
    // Подписи не обрезаны на самом узком экране — на обоих языках.
    for (const lang of ['ru', 'en']) {
      const page = await open(browser, { w: 320, h: 568, lang })
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('nav [data-tour^="tab-"]')].map((b) => {
          const r = document.createRange()
          r.selectNodeContents([...b.querySelectorAll('span')].filter((s) => !s.querySelector('svg') && s.textContent.trim()).pop() || b)
          const t = r.getBoundingClientRect()
          const c = b.getBoundingClientRect()
          return { t: b.innerText.trim(), ok: t.left >= c.left - 0.5 && t.right <= c.right + 0.5 }
        }))
      ok(cut.every((c) => c.ok) && cut.map((c) => c.t).join() === TABS.map((t) => t[lang]).join(), `320 px, ${lang}: подписи целиком`, cut)
      await page.done(`320 px, ${lang}`)
    }
  },

  /* 5. Стекло: слои, предки, линза, собранный CSS, запасной вид, «меньше движения». */
  async glass(browser) {
    const page = await open(browser)
    const g = await glass(page)
    const effect = g.layers.find((l) => /glass-effect/.test(l.el) && !l.indicator && !l.plus)
    ok(!!effect && /blur\(/.test(effect.value) && /saturate\(/.test(effect.value), 'слой effect капсулы: размытие и насыщенность фона', g.layers)
    ok(g.layers.some((l) => l.indicator), 'в индикаторе — своё стекло', g.layers)
    ok(g.roots.length === 0, 'предки стекла не прячут страницу (opacity, filter, mask, blend, will-change)', g.roots.slice(0, 5))
    ok(g.both.length === 0, 'filter и backdrop-filter — не на одном элементе (iOS)', g.both)

    // Собранный CSS: у каждого правила панели с размытием есть и -webkit- (Safari до 18), кроме линзы.
    const css = await page.evaluate(async () => {
      const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.href)
      return (await Promise.all(links.map((u) => fetch(u).then((r) => r.text())))).join('\n')
    })
    // Блоки «браузер умеет url() в backdrop-filter» — только Chromium, префикс там не нужен.
    const rules = [...dropBlocks(css, /@supports[^{]*backdrop-filter:\s*url\([^{]*\{/g).matchAll(/([^{}]+)\{([^{}]*backdrop-filter:[^{}]*)\}/g)]
      .map((m) => ({ s: m[1].trim(), b: m[2] }))
      .filter((r) => /bottom-tab|tabbar|liquid/.test(r.s))
    const bad = rules.filter((r) => /(^|;)\s*backdrop-filter:/.test(r.b) && !/url\(/.test(r.b) && !/-webkit-backdrop-filter:/.test(r.b)).map((r) => r.s)
    ok(rules.length > 0 && bad.length === 0, 'собранный CSS: рядом с backdrop-filter есть -webkit-backdrop-filter', bad.length ? bad : rules.length)
    ok(rules.some((r) => /-webkit-backdrop-filter:(?!\s*none)/.test(r.b)) && rules.every((r) => !/url\(/.test(r.b)), 'собранный CSS: у Safari — обычное размытие, без url()', rules.map((r) => r.s))

    // Размытие правда размывает: чёрно-белая сетка под капсулой не читается. Смотрим просвет
    // между краем капсулы и подписями под «Профилем» — там ни знаков, ни индикатора.
    const nbar = await pill(page)
    const gap = { x: Math.round(nbar.x + nbar.w * 0.3), y: Math.round(nbar.y + nbar.h - 9), width: Math.round(nbar.w * 0.6), height: 4 }
    const spread = (p) => {
      let lo = 255
      let hi = 0
      for (let i = 0; i < p.d.length; i += 4) {
        lo = Math.min(lo, p.d[i + 1])
        hi = Math.max(hi, p.d[i + 1])
      }
      return hi - lo
    }
    await under(page, 'repeating-linear-gradient(90deg,#fff 0 6px,#000 6px 12px)')
    await page.waitForTimeout(150)
    const blurred = spread(await pixels(page, gap))
    await under(page, 'linear-gradient(90deg,#fff 50%,#000 50%)')
    await page.waitForTimeout(150)
    const halves = spread(await pixels(page, gap))
    await under(page, null)
    ok(halves > 12 && blurred < halves * 0.35, 'размытие работает: мелкая сетка под капсулой сливается, крупные пятна видны', { сетка: blurred, половины: halves })

    // Линза: SVG-фильтр внутри backdrop-filter индикатора найден и правда гнёт картинку под ним.
    const lens = await page.evaluate(() => {
      for (const e of document.querySelectorAll('.tab-capsule, .tab-capsule *')) {
        const m = /url\(["']?#([^"')]+)/.exec(getComputedStyle(e).backdropFilter || '')
        if (m) return { id: m[1], found: !!document.getElementById(m[1])?.querySelector('feDisplacementMap') }
      }
      return null
    })
    ok(!!lens?.found, 'линза индикатора: feDisplacementMap по ссылке из backdrop-filter', lens)
    if (lens?.found) {
      await under(page, 'repeating-linear-gradient(90deg,#fff 0 6px,#000 6px 12px)')
      await page.waitForTimeout(150)
      const c = await box(page, '.tab-capsule')
      const clip = { x: Math.ceil(c.x + 4), y: Math.ceil(c.y + 4), width: Math.floor(c.w - 8), height: Math.floor(c.h - 8) }
      const on = await pixels(page, clip, 'navbar-lens-on.png')
      await page.evaluate((id) => document.getElementById(id).querySelectorAll('feDisplacementMap').forEach((f) => f.setAttribute('scale', '0')), lens.id)
      await page.waitForTimeout(150)
      const off = await pixels(page, clip, 'navbar-lens-off.png')
      let n = 0
      for (let i = 0; i < on.d.length; i += 4) if (Math.abs(on.d[i] - off.d[i]) + Math.abs(on.d[i + 1] - off.d[i + 1]) + Math.abs(on.d[i + 2] - off.d[i + 2]) > 24) n++
      ok(n / (on.w * on.h) > 0.05, 'линза индикатора искажает то, что под ней', { доля: n / (on.w * on.h) })
      await under(page, null)
    }
    // Капсула тёмная в обеих темах и видна как стекло: на белом фоне просвечивает, но остаётся тёмной.
    await page.done('стекло')
    for (const theme of ['dark', 'light']) {
      const p = await open(browser, { theme })
      const nb = await pill(p)
      const clip = { x: Math.ceil(nb.x + 20), y: Math.ceil(nb.y + 4), width: Math.floor(nb.w - 40), height: Math.floor(nb.h - 8) }
      await under(p, WHITE)
      await p.waitForTimeout(100)
      const px = await pixels(p, clip)
      const ls = []
      for (let i = 0; i < px.d.length; i += 4) ls.push(lum(px.d[i], px.d[i + 1], px.d[i + 2]))
      ls.sort((a, b) => a - b)
      const mid = ls[Math.floor(ls.length / 2)]
      ok(mid < 0.18, `${theme}: капсула тёмная даже над белым`, { яркость: mid })
      const alpha = await opacity(p)
      ok(alpha > 0.3 && alpha < 0.95, `${theme}: капсула полупрозрачная`, { alpha })
      for (const [name, bg] of [['white', WHITE], ['motley', MOTLEY], ['real', null]]) {
        await under(p, bg)
        if (name === 'real') await p.evaluate(() => window.scrollTo(0, 420))
        await p.waitForTimeout(300)
        await p.screenshot({ path: path.join(OUT, `navbar-${theme}-${name}.png`), clip: { x: 0, y: nb.y - 60, width: 390, height: 844 - nb.y + 60 } })
      }
      await p.done(`стекло, ${theme}`)
    }

    // Слабый Android (класс LOW в User-Agent Telegram) и браузер совсем без backdrop-filter.
    for (const theme of ['dark', 'light']) {
      const low = await open(browser, { theme, ua: UA_LOW })
      ok(await low.evaluate(() => document.documentElement.classList.contains('perf-low')), `perf-low, ${theme}: класс стоит`)
      const gl = await glass(low)
      ok(gl.layers.length === 0, `perf-low, ${theme}: размытия нет ни на одном слое`, gl.layers)
      const a = await opacity(low)
      ok(a >= 0.9, `perf-low, ${theme}: капсула почти непрозрачная (≥ 0,9)`, { a })
      await low.screenshot({ path: path.join(OUT, `navbar-low-${theme}.png`), clip: { x: 0, y: 740, width: 390, height: 104 } })
      await low.done(`perf-low, ${theme}`)

      const no = await open(browser, { theme, css: (s) => s.replace(/(-webkit-)?backdrop-filter/g, '$1x-backdrop-filter') })
      const gn = await glass(no)
      const an = await opacity(no)
      ok(gn.layers.length === 0 && an >= 0.9, `без backdrop-filter, ${theme}: запасная капсула почти непрозрачная (≥ 0,9)`, { слоёв: gn.layers.length, an })
      await no.screenshot({ path: path.join(OUT, `navbar-nobf-${theme}.png`), clip: { x: 0, y: 740, width: 390, height: 104 } })
      await no.done(`без backdrop-filter, ${theme}`)
    }

    // «Меньше движения»: индикатор на месте следующим же кадром, нажатие не раздувает панель.
    const calm = await open(browser, { reduced: true })
    const jump = await calm.evaluate(async () => {
      const c = document.querySelector('.tab-capsule')
      document.querySelector('[data-tour="tab-profile"]').click()
      const frame = () => new Promise((r) => requestAnimationFrame(r))
      await frame()
      await frame()
      await frame()
      return Math.abs(c.getBoundingClientRect().x - document.querySelector('[data-tour="tab-profile"]').getBoundingClientRect().x)
    })
    const t = await box(calm, tabSel('profile'))
    const c = await box(calm, '.tab-capsule')
    ok(jump <= Math.abs(c.x - t.x) + 1, '«меньше движения»: индикатор встаёт сразу', { jump })
    await calm.waitForTimeout(900)
    const before = await pill(calm)
    const at = await box(calm, tabSel('profile'))
    await calm.touch('touchStart', at.cx, at.cy)
    await calm.waitForTimeout(300)
    const during = await pill(calm)
    await calm.touch('touchEnd')
    ok(Math.abs(during.w - before.w) < 0.6, '«меньше движения»: нажатие без масштаба панели', { до: before.w, во: during.w })
    await calm.waitForTimeout(500)
    await calm.done('меньше движения')
  },

  /* 6. Контраст по пикселям: подписи ≥ 4,5, иконки ≥ 3. */
  async contrast(browser) {
    for (const theme of ['dark', 'light']) {
      const page = await open(browser, { theme, dpr: 3 })
      const worst = {}
      const check = async (where) => {
        const cur = (await current(page))[0].slice(4)
        for (const t of TABS) {
          const kind = t.id === cur ? 'активная' : 'неактивная'
          for (const [what, sel] of [['подпись', labelSel(t.id)], ['иконка', iconSel(t.id)]]) {
            const r = await contrast(page, sel)
            const k = `${where}: ${kind} ${what}`
            if (!(worst[k]?.r <= r)) worst[k] = { r, tab: t.ru }
          }
        }
        const r = await contrast(page, '[data-tour="plus"] svg')
        const k = `${where}: иконка «+»`
        if (!(worst[k]?.r <= r)) worst[k] = { r }
      }
      for (const [where, bg] of [['белое', WHITE], ['пёстрое', MOTLEY]]) {
        for (const id of ['home', 'rewards']) {
          await page.locator(tabSel(id)).tap()
          await page.waitForTimeout(1100)
          await under(page, bg)
          await page.waitForTimeout(150)
          await check(where)
          await under(page, null)
        }
      }
      // Настоящие экраны в нескольких положениях прокрутки: зелёный герой, цветные значки, белый текст.
      for (const [id, ys] of [['home', [0, 260, 420, 700]], ['analytics', [0, 500, 1100]], ['rewards', [0, 300]], ['profile', [0, 200]]]) {
        await page.locator(tabSel(id)).tap()
        await page.waitForTimeout(1200)
        for (const y of ys) {
          await page.evaluate((y) => window.scrollTo(0, y), y)
          await page.waitForTimeout(450)
          await check('экраны')
        }
      }
      for (const [k, v] of Object.entries(worst)) {
        const need = /подпись/.test(k) ? 4.5 : 3
        console.log(`     ${theme} · ${k}: ${v.r}${v.tab ? ' (' + v.tab + ')' : ''}`)
        ok(v.r >= need, `${theme}, ${k} — контраст ≥ ${need}`, v)
      }
      await page.done(`контраст, ${theme}`)
    }
  },

  /* 7. Адвент: точка на «Прогрессе», пока окошко дня ждёт. */
  async advent(browser) {
    for (const theme of ['dark', 'light']) {
      const page = await open(browser, { date: '2026-12-05T12:00:00', theme })
      const dot = page.locator(`${tabSel('rewards')} [data-advent-dot]`)
      ok((await dot.count()) === 1, `5 декабря, ${theme}: точка на «Прогрессе»`)
      for (const id of ['home', 'rewards']) {
        await page.locator(tabSel(id)).tap()
        await page.waitForTimeout(1200)
        if (!(await dot.count())) break
        const b = await box(page, `${tabSel('rewards')} [data-advent-dot]`)
        const nb = await pill(page)
        ok(b.w >= 6 && b.x > nb.x && b.r < nb.r && b.y >= nb.y && b.b <= nb.b, `5 декабря, ${theme}: точка внутри капсулы, не обрезана`, b)
        // Видна глазом: снимок с точкой и без неё заметно разный.
        const clip = { x: Math.floor(b.x - 3), y: Math.floor(b.y - 3), width: Math.ceil(b.w + 6), height: Math.ceil(b.h + 6) }
        const on = await pixels(page, clip)
        await dot.evaluate((e) => { e.style.visibility = 'hidden' })
        const off = await pixels(page, clip)
        await dot.evaluate((e) => { e.style.visibility = '' })
        let n = 0
        for (let i = 0; i < on.d.length; i += 4) if (Math.abs(on.d[i] - off.d[i]) + Math.abs(on.d[i + 1] - off.d[i + 1]) + Math.abs(on.d[i + 2] - off.d[i + 2]) > 90) n++
        ok(n / 4 >= 25, `5 декабря, ${theme}: точка заметна ${id === 'home' ? 'на стекле' : 'на розовом индикаторе'}`, { px: n / 4 })
        await page.screenshot({ path: path.join(OUT, `navbar-dot-${theme}-${id}.png`), clip: { x: 0, y: nb.y - 20, width: 390, height: 844 - nb.y + 20 } })
      }
      await page.done(`адвент, ${theme}`)
    }
    const page = await open(browser)
    ok((await page.locator('[data-advent-dot]').count()) === 0, 'октябрь: точки нет')
    await page.done('октябрь')
  },
}

;(async () => {
  const browser = await chromium.launch()
  lab = await (await browser.newContext()).newPage()
  for (const [name, run] of Object.entries(sections)) {
    if (ONLY && !ONLY.includes(name)) continue
    console.log(`\n— ${name}`)
    try {
      await run(browser)
    } catch (e) {
      ok(false, `${name}: сценарий прервался`, e.message.split('\n').slice(0, 3).join(' '))
    }
  }
  await browser.close()
  console.log(`\nпроверок ${passes + fails}: ` + (fails ? `${fails} FAIL` : 'всё OK'))
  process.exit(fails ? 1 : 0)
})()
