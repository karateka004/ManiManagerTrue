// Ролик «Итогов года» из настоящего приложения, кадр в кадр: часы страницы стоят, шаг — 1/30 секунды.
//   node scripts/lab/year-film.cjs out.mp4 [--who big|mid|small] [--lang ru|en] [--sec 4.4] [--last 5]   (BASE= — сборка)
// Один браузер (Chrome: нужен H.264) — на двух кончалась память; упаковщик mp4 — из promo/post.html.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { launch } = require('./turn.cjs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const arg = (k, d) => (process.argv.includes('--' + k) ? process.argv[process.argv.indexOf('--' + k) + 1] : d)
const out = process.argv[2]
const who = arg('who', 'big')
const lang = arg('lang', 'ru')
const SEC = +arg('sec', 4.4)
const FPS = 30
const [W, H, DPR] = [390, 760, 2]
const begun = Date.now()

/** Анимации браузера часов страницы не слушают — ведём их сами. */
const hold = () => {
  const born = new WeakMap()
  window.__tick = (now) => {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) {
        if (a.playState !== 'running') continue
        born.set(a, now)
        a.pause()
      }
      const t = now - born.get(a)
      const end = a.effect.getComputedTiming().endTime
      if (t >= end) a.finish()
      else a.currentTime = t
    }
  }
}

async function shoot(tx, last) {
  const b = await launch({ channel: 'chrome' })
  const cur = lang === 'en' ? 'USD' : 'RUB'
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, hasTouch: true, isMobile: true, colorScheme: 'dark' })
  await ctx.route(/telegram\.org|clarity\.ms|workers\.dev/, (r) => r.fulfill({ contentType: 'application/javascript', body: '{}' }))
  await ctx.addInitScript(
    ({ tx, lang, cur }) => {
      for (const [k, v] of [['koshel:onboarded', '1'], ['koshel:lastVersion', '9.9.9'], ['koshel:curAsked', '1'], ['koshel:remindAsked', '1'], ['koshel:tourDone', '1'], ['koshel:clarity', '0']]) localStorage.setItem(k, v)
      localStorage.setItem('finance-mini-app:v1', JSON.stringify({ state: { transactions: tx, currency: cur, lastTxCurrency: cur, lang, themeMode: 'dark', coins: 100, bonusXp: 2200, streak: { count: 0, best: 0, lastClaim: null } }, version: 24 }))
      const noop = () => {}
      window.Telegram = { WebApp: { initData: 'x', initDataUnsafe: { user: { id: 1, first_name: 'А' } }, platform: 'ios', version: '8.0', colorScheme: 'dark', themeParams: {}, isVersionAtLeast: () => true, ready: noop, expand: noop, close: noop, shareToStory: noop, setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop, disableVerticalSwipes: noop, enableVerticalSwipes: noop, onEvent: noop, offEvent: noop, HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop }, BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop } } }
    },
    { tx, lang, cur },
  )
  // Кодер есть только на защищённой странице: localhost — такая.
  await ctx.route('**/__film', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' }))
  const enc = await ctx.newPage()
  await enc.goto(BASE + '__film')
  await enc.evaluate(
    ({ w, h, fps }) => {
      const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s) }
      window.res = { chunks: [], conf: null }
      window.bad = null
      const e = (window.enc = new VideoEncoder({
        output: (q, m) => {
          if (m?.decoderConfig) res.conf = { avcC: b64(new Uint8Array(m.decoderConfig.description)), color: m.decoderConfig.colorSpace }
          const d = new Uint8Array(q.byteLength)
          q.copyTo(d)
          res.chunks.push({ key: q.type === 'key', ts: q.timestamp, data: b64(d) })
        },
        error: (x) => (window.bad = String(x)),
      }))
      e.configure({ codec: 'avc1.640028', width: w, height: h, bitrate: 9e6, framerate: fps, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } })
      window.add = async (src, i, key) => {
        if (window.bad) throw new Error(window.bad)
        const im = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + src)).blob())
        const f = new VideoFrame(im, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) })
        e.encode(f, { keyFrame: key })
        f.close()
      }
    },
    { w: W * DPR, h: H * DPR, fps: FPS },
  )
  const p = await ctx.newPage()
  await p.clock.install({ time: new Date('2026-12-30T21:00:00') })
  await p.goto(BASE)
  await p.locator('[data-year-card] canvas[data-on]').waitFor({ timeout: 15000 })
  await p.bringToFront()
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 60))
  await p.evaluate(hold)
  let n = 0
  let now = 0
  let queue = Promise.resolve()
  const run = async (sec, rec) => {
    for (let i = 0, all = Math.round(sec * FPS); i < all; i++) {
      const next = Math.round(((n + 1) * 1000) / FPS)
      await p.clock.runFor(next - now)
      now = next
      await p.evaluate((t) => window.__tick(t), now)
      if (rec) {
        if (rec.at % 60 === 0) console.log(`${rec.at / FPS} с ролика, прошло ${((Date.now() - begun) / 1000).toFixed(0)} с`)
        const src = (await p.screenshot({ type: 'jpeg', quality: 96 })).toString('base64')
        const k = rec.at++
        queue = queue.then(() => enc.evaluate(([s, i, key]) => window.add(s, i, key), [src, k, k % 60 === 0]))
      }
      n++
    }
  }
  const rec = { at: 0 }
  await run(1.9, rec)
  await p.locator('[data-year-card]').tap({ position: { x: 90, y: 135 } })
  while (!(await p.locator('[data-year-story][data-ready]').count())) await run(0.2)
  for (let i = 0; i <= last; i++) {
    if (i) await p.touchscreen.tap(W * 0.8, H * 0.6)
    await run(i === 0 || i === last ? SEC + 0.6 : SEC, rec)
    if (!(await p.locator(`[data-year-story="${i}"]`).count())) throw new Error('экран не ' + i)
  }
  await queue
  const res = await enc.evaluate(async () => { await enc.flush(); if (bad) throw new Error(bad); return res })
  await b.close()
  return res
}

;(async () => {
  const { yearTx } = await import(pathToFileURL(path.join(__dirname, 'year-data.mjs')).href)
  const tx = yearTx(who, new Date(2026, 11, 30, 21), lang === 'en' ? 'USD' : 'RUB')
  const res = await shoot(tx, +arg('last', 5))
  const src = fs.readFileSync(path.join(__dirname, '../../promo/post.html'), 'utf8')
  const from = src.search(/^const u16\b|^const u32\b|^const str\b/m)
  const to = src.indexOf('/* ---------- Наружу')
  const mux = new Function('W', 'H', 'FPS', src.slice(from, to) + '\nreturn mp4')(W * DPR, H * DPR, FPS)
  const bytes = (s) => new Uint8Array(Buffer.from(s, 'base64'))
  const chunks = res.chunks.map((q) => ({ ...q, data: bytes(q.data) }))
  const color = res.conf.color?.matrix !== 'smpte170m' ? [1, 1, 1] : [6, 6, 6]
  fs.writeFileSync(out, mux(chunks, bytes(res.conf.avcC), color))
  console.log(out, chunks.length, 'кадров', (fs.statSync(out).size / 1e6).toFixed(1), 'МБ')
})()
