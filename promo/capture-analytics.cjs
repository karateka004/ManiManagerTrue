/**
 * Съёмка новой «Аналитики» 3.1 для поста в канале: шесть отрезков настоящего приложения.
 * Время страницы ведём сами (rAF, таймеры, performance.now, анимации) — 30 кадров в секунду
 * без рывков, сколько бы ни снимался кадр. Касания настоящие (CDP), палец дорисован.
 *
 *   npx vite preview --port 4180            (в корне, после npm run build)
 *   node promo/capture-analytics.cjs [url] [отрезок…]   → promo/out/analytics/<отрезок>/*.jpg и timeline.js
 *   node promo/capture-analytics.cjs --preview ru|en add race orbs story   → promo/out/preview<язык>/ — ролик предпросмотра бота
 *
 * Склейка — node promo/render-post.cjs 3.1. Данные выдуманы (scripts/lab/seed.js).
 */
const fs = require('node:fs')
const path = require('node:path')
const { launch } = require('../scripts/lab/turn.cjs')

const PRE = process.argv.includes('--preview') ? process.argv[process.argv.indexOf('--preview') + 1] : null
const args = process.argv.slice(2).filter((a) => a !== '--preview' && a !== PRE)
const URL = args.find((a) => /^http/.test(a)) || 'http://localhost:4180/'
const only = args.filter((a) => !/^http/.test(a))
const OUT = path.join(__dirname, 'out', PRE ? 'preview' + PRE : 'analytics')
const [W, H] = [390, 844]
const PANEL = '.tab-panel:not([data-off])'
const FPS = 30

/** Часы страницы: до freeze() — настоящие, после идут только от tick(ms). */
const clock = () => {
  const raf = window.requestAnimationFrame.bind(window)
  const caf = window.cancelAnimationFrame.bind(window)
  const st = window.setTimeout.bind(window)
  const ct = window.clearTimeout.bind(window)
  const now = performance.now.bind(performance)
  const play = Element.prototype.animate
  let on = false
  let at = 0
  let id = 1e6
  let queue = new Map()
  const timers = new Map()
  const seen = new Map()
  performance.now = () => (on ? at : now())
  window.requestAnimationFrame = (f) => (on ? (queue.set(++id, f), id) : raf(f))
  window.cancelAnimationFrame = (n) => { queue.delete(n); caf(n) }
  window.setTimeout = (f, ms = 0, ...a) => (on && ms > 4 ? (timers.set(++id, { t: at + ms, f: () => f(...a) }), id) : st(f, ms, ...a))
  window.clearTimeout = (n) => { timers.delete(n); ct(n) }
  Element.prototype.animate = function (...a) {
    const x = play.apply(this, a)
    if (on) { x.pause(); x.currentTime = 0; seen.set(x, at) }
    return x
  }
  window.__film = {
    freeze() {
      if (on) return
      at = now()
      on = true
      for (const a of document.getAnimations()) { seen.set(a, at - (a.currentTime ?? 0)); a.pause() }
    },
    async tick(ms) {
      at += ms
      for (const [n, q] of [...timers].sort((a, b) => a[1].t - b[1].t)) if (q.t <= at && timers.delete(n)) q.f()
      const run = queue
      queue = new Map()
      for (const f of run.values()) f(at)
      for (let i = 0; i < 2; i++) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0) })
      for (const a of document.getAnimations()) {
        if (a.playState === 'finished') continue
        if (!seen.has(a)) { seen.set(a, at); a.pause() }
        const t = at - seen.get(a)
        t >= a.effect.getComputedTiming().endTime ? a.finish() : (a.currentTime = t)
      }
      await new Promise((r) => raf(() => st(r, 0)))
    },
    finger(x, y, k) {
      let el = document.getElementById('film-finger')
      if (!el) {
        el = document.createElement('div')
        el.id = 'film-finger'
        el.style.cssText = 'position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;z-index:2147483647;pointer-events:none;background:rgb(255 255 255/.34);box-shadow:0 0 0 1.5px rgb(255 255 255/.75),0 6px 18px rgb(0 0 0/.4)'
        document.body.append(el)
      }
      el.style.opacity = k
      el.style.transform = `translate(${x}px,${y}px) scale(${1.35 - 0.35 * k})`
    },
  }
}

const clamp = (v) => Math.max(0, Math.min(1, v))
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

;(async () => {
  const { init } = await import('../scripts/lab/seed.js')
  const { localize } = await import('./preview-seed.js')
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] })
  const file = path.join(OUT, 'timeline.js')
  const all = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').slice(13)) : {}

  const open = async (now, tab) => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: PRE === 'en' ? 'en-US' : 'ru-RU' })
    await ctx.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }))
    await ctx.route('https://*.clarity.ms/**', (r) => r.abort())
    await ctx.route('https://koshel-worker.karateka004.workers.dev/**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }))
    await ctx.addInitScript(clock)
    await ctx.addInitScript(init, { now, theme: 'dark', lang: PRE || 'ru' })
    if (PRE) await ctx.addInitScript(localize, PRE)
    await ctx.addInitScript(() => localStorage.setItem('koshel:chNudge', '{"s":"in"}'))
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.error('[страница]', e.message.slice(0, 200)))
    await page.goto(URL)
    await page.waitForTimeout(2500)
    if (tab) {
      await page.locator(`[data-tour="tab-${tab}"]`).click()
      await page.waitForTimeout(4000)
    }
    const cdp = await ctx.newCDPSession(page)
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    return { page, touch }
  }
  /** Блок — верхом на y (px окна). */
  const place = async (page, sel, y) => {
    for (let i = 0; i < 3; i++) {
      await page.evaluate(([s, y]) => scrollBy(0, document.querySelector(s).getBoundingClientRect().top - y), [sel, y])
      await page.waitForTimeout(500)
    }
  }
  const spot = async (page, sel, fx = 0.5, fy = 0.5) => {
    const b = await page.locator(sel).first().boundingBox()
    return [b.x + b.width * fx, b.y + b.height * fy]
  }

  /**
   * act: [[секунда, что], …] — нажатия и движения пальца:
   *   ['down', x, y] · ['move', x, y, за секунд] · ['up'] · ['scroll', dy, за секунд]
   */
  const take = async (name, { page, touch }, seconds, act) => {
    const dir = path.join(OUT, name)
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir)
    const frames = []
    let pos = [W / 2, H / 2]
    let down = false
    let glow = 0
    let move = null
    let roll = null
    const queue = [...act]
    await page.evaluate(() => window.__film.freeze())
    for (let i = 0; i < seconds * FPS; i++) {
      const t = i / FPS
      while (queue.length && queue[0][0] <= t + 1e-6) {
        const [at, what, ...a] = queue.shift()
        if (what === 'down') { pos = a; down = true; await touch('touchStart', ...a) }
        if (what === 'move') move = { at, from: pos, to: a.slice(0, 2), d: a[2] }
        if (what === 'up') { down = false; await touch('touchEnd') }
        if (what === 'scroll') roll = { at, y0: await page.evaluate(() => scrollY), dy: a[0], d: a[1] }
      }
      if (move) {
        const k = ease(clamp((t - move.at) / move.d))
        pos = [move.from[0] + (move.to[0] - move.from[0]) * k, move.from[1] + (move.to[1] - move.from[1]) * k]
        if (down) await touch('touchMove', ...pos)
        if (k === 1) move = null
      }
      glow = clamp(glow + (down ? 0.34 : -0.2))
      await page.evaluate(([x, y, k, s]) => {
        if (s !== null) scrollTo(0, s)
        window.__film.finger(x, y, k)
        return window.__film.tick(1000 / 30)
      }, [...pos, glow, roll ? roll.y0 + roll.dy * ease(clamp((t - roll.at) / roll.d)) : null])
      const f = String(i).padStart(4, '0') + '.jpg'
      await page.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 92, animations: 'allow' })
      frames.push([+t.toFixed(4), f])
    }
    all[name] = frames
    console.log(name, frames.length, 'кадров')
    await page.context().close()
  }

  const NOW = PRE ? '2026-11-18T19:30:00' : '2026-12-22T19:30:00'
  const tap = (t, x, y) => [[t, 'down', x, y], [t + 0.13, 'up']]
  const jobs = {
    // Запись: «+», сумма, категория, галочка — места клавиш у шторки одни и те же на любом языке.
    add: async () => take('add', await open(NOW), 5, [...tap(0.9, 350, 805), ...tap(1.9, 55, 760), ...tap(2.25, 148, 664), ...tap(2.95, 101, 400), ...tap(3.75, 334, 783)]),
    race: async () => {
      const s = await open(NOW)
      // Вкладку открываем уже под своими часами: линия рисуется в кадре.
      await s.page.waitForTimeout(3000)
      await s.page.evaluate(() => window.__film.freeze())
      await s.page.evaluate(() => document.querySelector('[data-tour="tab-analytics"]').click())
      for (let i = 0; i < 6; i++) { await s.page.waitForTimeout(150); await s.page.evaluate(() => window.__film.tick(1)) }
      const plot = () => spot(s.page, `${PANEL} .race-plot, ${PANEL} [data-an="race"] [data-swipe-ignore]`, 0, 0.5)
      const [, y] = await plot().catch(() => [0, 420])
      await take('race', s, 5, [[2.5, 'down', 250, y], [2.8, 'move', 60, y, 1.1], [3.9, 'move', 300, y, 0.8], [4.8, 'up']])
    },
    finds: async () => {
      const s = await open(NOW, 'analytics')
      await place(s.page, `${PANEL} [data-an="finds"]`, 90)
      const y = 300
      await take('finds', s, 3.6, [
        [0.55, 'down', 320, y], [0.6, 'move', 60, y, 0.42], [1.05, 'up'],
        [1.75, 'down', 320, y], [1.8, 'move', 60, y, 0.42], [2.25, 'up'],
      ])
    },
    orbs: async () => {
      const s = await open(NOW, 'analytics')
      // Блок ещё не показан — шары упадут в кадре.
      await s.page.evaluate(() => window.__film.freeze())
      await s.page.evaluate(([q, y]) => { const e = document.querySelector(q); scrollBy(0, e.getBoundingClientRect().top - y) }, [`${PANEL} [data-an="orbs"]`, PRE ? 6 : 90])
      const up = PRE ? 84 : 0
      await take('orbs', s, 4, [[2.0, 'down', 100, 330 - up], [2.05, 'move', 300, 330 - up, 0.5], [2.6, 'move', 90, 230 - up, 0.6], [3.3, 'up']])
    },
    when: async () => {
      const s = await open(NOW, 'analytics')
      await place(s.page, `${PANEL} [data-an="when"]`, 90)
      const [x, y] = await spot(s.page, `${PANEL} [data-an="when"] button:text-is("Год")`)
      await take('when', s, 4, [[0.8, 'down', x, y], [0.93, 'up'], [2.0, 'down', 60, 250], [2.05, 'move', 330, 330, 1.4], [3.6, 'up']])
    },
    whatif: async () => {
      const s = await open(NOW, 'analytics')
      await place(s.page, `${PANEL} [data-an="whatif"]`, 90)
      const [, y] = await spot(s.page, `${PANEL} [data-w="slider"]`)
      const [x] = await spot(s.page, `${PANEL} .wi-knob`)
      await take('whatif', s, 3.8, [[0.6, 'down', x, y], [0.75, 'move', 345, y, 1.1], [2.2, 'move', 190, y, 0.7], [3.1, 'up']])
    },
    story: async () => {
      const s = await open(PRE ? '2026-11-03T12:00:00' : '2027-01-03T12:00:00')
      await place(s.page, `${PANEL} [data-an="story"]`, 330)
      const [x, y] = await spot(s.page, `${PANEL} [data-an="story"]`, 0.8, 0.45)
      const next = (t) => [[t, 'down', 340, 600], [t + 0.12, 'up']]
      await take('story', s, 11, [[0.9, 'down', x, y], [1.05, 'up'], ...next(3.6), ...next(5.6), ...next(7.6), ...next(9.4)])
    },
  }
  const names = only.length ? only : Object.keys(jobs).filter((n) => n !== 'add')
  await Promise.all(names.map((n) => jobs[n]()))
  fs.writeFileSync(file, 'window.TAKES=' + JSON.stringify(all))
  await browser.close()
})().catch((e) => { console.error(e.message.slice(0, 800)); process.exit(1) })
