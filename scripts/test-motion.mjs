/**
 * Движение: таблица lib/motion, собранный из неё CSS и пружины.
 *   node --import ./worker/scripts/ts-resolve.mjs scripts/test-motion.mjs
 */
import { readFileSync } from 'node:fs'
import { MOTION, glide, speed, spring } from '../src/lib/motion.ts'
import { canBounce, fitEase, motionCss } from '../src/lib/motionCss.ts'

let n = 0
let bad = 0
const ok = (cond, name, got) => {
  n++
  if (cond) return
  bad++
  console.error('FAIL', name, got ?? '')
}
const near = (a, b, e) => Math.abs(a - b) <= e

const file = readFileSync('src/styles/motion-tokens.css', 'utf8').replace(/\r/g, '')
ok(file.endsWith('\n' + motionCss(MOTION)), 'motion-tokens.css собран из таблицы (node --import ./worker/scripts/ts-resolve.mjs scripts/motion-css.mjs)')
const used = ['src/styles/motion.css', 'src/components/navigation/liquid-bottom-bar.css'].map((f) => readFileSync(f, 'utf8')).join('')
for (const v of new Set(used.match(/--mo-[\w-]+/g))) ok(file.includes(`${v}:`), `переменная ${v} есть в таблице`)

for (const [id, m] of Object.entries(MOTION)) {
  const at = spring(m)
  ok(near(at(0), 0, 1e-9) && at(1) === 1, `${id}: от 0 до 1`)
  const xs = Array.from({ length: 201 }, (_, i) => at(i / 200))
  const top = Math.max(...xs)
  ok((m.b ?? 0) > 0 ? top > 1 && top < 1.35 : top <= 1 + 1e-9, `${id}: перелёт только там, где задан`, top)
  if (!m.b) ok(xs.every((x, i) => !i || x >= xs[i - 1] - 1e-9), `${id}: без перелёта назад не едет`)
  if (m.b) ok(canBounce(id), `${id}: перелёт там, где его показывают`)
  // Кривые CSS — в пределах 0…1: иначе WebKit ведёт их главным потоком.
  const e = fitEase(m)
  ok(e.every((v) => v >= 0 && v <= 1), `${id}: cubic-bezier в пределах 0…1`, e)
  ok(m.ms >= 60 && m.ms <= 600, `${id}: длительность разумная`, m.ms)
}

// Подобранная кривая идёт рядом с пружиной.
const bez = ([x1, y1, x2, y2], u) => {
  let a = 0, b = 1
  for (let i = 0; i < 40; i++) {
    const t = (a + b) / 2
    if (3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t * t * x2 + t ** 3 < u) a = t
    else b = t
  }
  return 3 * (1 - a) ** 2 * a * y1 + 3 * (1 - a) * a * a * y2 + a ** 3
}
for (const k of [4, 7, 10, 14]) for (const s of [0, 0.5, 1]) {
  const m = { ms: 300, k, s }
  const e = fitEase(m)
  const worst = Math.max(...Array.from({ length: 39 }, (_, i) => Math.abs(bez(e, (i + 1) / 40) - spring(m)((i + 1) / 40))))
  ok(worst < 0.07, `подбор кривой k=${k} s=${s}`, worst)
}

// Перелёт в CSS — ключевыми кадрами с прямыми отрезками.
const bouncy = motionCss({ ...MOTION, tab: { ...MOTION.tab, b: 0.4 } })
ok(/--mo-tab-e: linear;/.test(bouncy) && /@keyframes tab-in-r\{0%/.test(bouncy) && /@keyframes tab-in-l\{/.test(bouncy), 'перелёт вкладки — @keyframes')
ok(!/linear\(/.test(bouncy), 'кривых linear() с точками нет')
ok(/--mo-tab: 2000ms;/.test(motionCss(MOTION, 0.1)), 'замедление вдесятеро')

// Скорость пальца — начальная скорость пружины, перехват на лету знает место и скорость.
const el = { animate(frames, o) { this.frames = frames; this.o = o; return (this.a = { currentTime: 0, playbackRate: 1, cancel() {} }) } }
{
  const g = glide([[el, (x) => ({ x })]], 0, 1, MOTION.sheetOut, 5, true)
  const step = g.ms / (el.frames.length - 1)
  ok(near((el.frames[1].x / step) * 1000, 5, 2), 'бросок продолжает скорость пальца', (el.frames[1].x / step) * 1000)
  ok(near(g.now().v, 5, 0.6), 'скорость в начале — пальца', g.now().v)
  ok(el.frames.at(-1).x === 1 && el.frames.every((f) => f.x <= 1), 'уходящий лист за край не проскакивает и не возвращается')
  ok(g.ms < MOTION.sheetOut.ms, 'быстрый бросок — короче', g.ms)
  const i = 4
  el.a.currentTime = i * step
  ok(near(g.now().x, el.frames[i].x, 1e-6), 'перехват: место на лету', [g.now().x, el.frames[i].x])
  g.stop()
}
{
  const g = glide([[el, (x) => ({ x })]], 0.2, 0, MOTION.sheetBack, 1.5)
  ok(el.frames[1].x > 0.2 && el.frames.at(-1).x === 0, 'возврат: сперва по ходу пальца, потом на место', el.frames[1].x)
  g.stop()
}
speed.rate = 1
console.log(bad ? `test-motion: ${bad} из ${n} — провал` : `test-motion: ${n} проверок — ок`)
process.exit(bad ? 1 : 0)
