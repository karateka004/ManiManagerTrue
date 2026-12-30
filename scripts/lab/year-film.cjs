// Ролик «Итогов года» из настоящего приложения, кадр в кадр: часы страницы стоят, шаг — 1/30 секунды.
//   node scripts/lab/year-film.cjs out.mp4 [--who big|mid|small] [--lang ru|en] [--sec 4.7]   (BASE= — сборка)
// Две половины снимают два браузера (Chrome: нужен H.264), склейка — упаковщиком из promo/post.html.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { launch } = require('./turn.cjs')

const BASE = process.env.BASE || 'http://localhost:4180/'
const arg = (k, d) => (process.argv.includes('--' + k) ? process.argv[process.argv.indexOf('--' + k) + 1] : d)
const out = process.argv[2]
const who = arg('who', 'big')
const lang = arg('lang', 'ru')
const SEC = +arg('sec', 4.7)
const FPS = 30
const [W, H, DPR] = [390, 760, 2]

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

async function shoot(tx, first, last, home, base) {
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
  const enc = await ctx.newPage()
  await enc.goto('about:blank')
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
        const src = (await p.screenshot({ type: 'jpeg', quality: 96 })).toString('base64')
        const k = rec.at++
        queue = queue.then(() => enc.evaluate(([s, i, key]) => window.add(s, i, key), [src, base + k, k % 60 === 0]))
      }
      n++
    }
  }
  const rec = { at: 0 }
  await run(home ? 1.9 : 0.1, home && rec)
  await p.locator('[data-year-card]').tap({ position: { x: 90, y: 135 } })
  while (!(await p.locator('[data-year-story][data-ready]').count())) await run(0.2)
  for (let i = 0; i <= last; i++) {
    const mine = i >= first
    if (i) await p.touchscreen.tap(W * 0.8, H * 0.6)
    await run(mine ? (i === 5 || i === 0 ? SEC + 0.6 : SEC) : i === first - 1 ? SEC : 0.9, mine && rec)
    if (!(await p.locator(`[data-year-story="${i}"]`).count())) throw new Error('экран не ' + i)
  }
  await queue
  const res = await enc.evaluate(async () => { await enc.flush(); if (bad) throw new Error(bad); return res })
  await b.close()
  return { res, frames: rec.at }
}

;(async () => {
  const { yearTx } = await import(pathToFileURL(path.join(__dirname, 'year-data.mjs')).href)
  const tx = yearTx(who, new Date(2026, 11, 30, 21), lang === 'en' ? 'USD' : 'RUB')
  const last = +arg('last', 5)
  const cut = Math.floor(last / 2)
  // Вторая половина начинается с кадра, на котором кончится первая.
  const size = Math.round(1.9 * FPS) + Array.from({ length: cut + 1 }, (_, i) => Math.round((i === 0 || i === 5 ? SEC + 0.6 : SEC) * FPS)).reduce((a, v) => a + v, 0)
  const [a, z] = await Promise.all([shoot(tx, 0, cut, true, 0), shoot(tx, cut + 1, last, false, size)])
  if (a.frames !== size) throw new Error(`кадров ${a.frames}, ждали ${size}`)
  const src = fs.readFileSync(path.join(__dirname, '../../promo/post.html'), 'utf8')
  const from = src.search(/^const u16\b|^const u32\b|^const str\b/m)
  const to = src.indexOf('/* ---------- Наружу')
  const mux = new Function('W', 'H', 'FPS', src.slice(from, to) + '\nreturn mp4')(W * DPR, H * DPR, FPS)
  const bytes = (s) => new Uint8Array(Buffer.from(s, 'base64'))
  const chunks = [...a.res.chunks, ...z.res.chunks].map((q) => ({ ...q, data: bytes(q.data) }))
  const color = a.res.conf.color?.matrix !== 'smpte170m' ? [1, 1, 1] : [6, 6, 6]
  fs.writeFileSync(out, mux(chunks, bytes(a.res.conf.avcC), color))
  console.log(out, chunks.length, 'кадров', (fs.statSync(out).size / 1e6).toFixed(1), 'МБ')
})()
