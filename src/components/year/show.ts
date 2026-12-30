/**
 * Показ сцен на одном холсте: часы, сборка следующей сцены в свободное время,
 * частота кадров по силам телефону и переход. React знает только номер экрана.
 *
 * Точка рисунка — целое число точек экрана, поэтому пиксели ровные на любом телефоне.
 */
import { Stage, clamp, hash, smooth, type Build, type Scene } from './px/core'
import { FACE, SIDE, fitSize, lineOf, warmGlyph, warmLetters, widthOf, write } from './px/type'
import type { Shot } from './script'

/** Рисунок собирается вместе с числом: столько же длится и набег цифр. */
const ROLL: [number, number] = [0.45, 3.5]
const WIPE = 0.72
/** Столько точек даёт «мелкий, но живой» рисунок и держит кадр в несколько миллисекунд. */
const AREA = 165_000

export interface Layout {
  /** Окно истории в CSS-точках. */
  w: number
  h: number
  /** Верх заголовка и поля. */
  top: number
  pad: number
}
type Point = { x: number; y: number }
interface Wipe {
  from: Uint32Array | null
  at: number
  order: Uint8Array
  /** Куда едет камера: −1 вниз, 0 вбок, 1 вверх; side — в какую сторону. */
  up: number
  side: number
  out?: () => void
}

/** Порядок, в котором точки сменяются: волна по направлению, рваная — сеткой и квадратами. */
function orderOf(W: number, H: number, up: number, side: number, from?: Point): Uint8Array {
  const o = new Uint8Array(W * H)
  const far = from ? Math.hypot(Math.max(from.x, W - from.x), Math.max(from.y, H - from.y)) : 1
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bx = x >> 2
    const by = y >> 2
    const k = from ? Math.hypot(bx * 4 - from.x, by * 4 - from.y) / far : up ? (up > 0 ? y / H : 1 - y / H) : side > 0 ? 1 - x / W : x / W
    const grain = hash(bx, by) * 0.62 + (((x & 3) * 5 + (y & 3) * 7 + (x & y & 1) * 6) % 16) * 0.018 + hash(bx >> 2, by >> 2) * 0.1
    o[y * W + x] = clamp(k * 0.66 + grain * 0.34) * 254
  }
  return o
}

export class Show {
  readonly g: Stage
  readonly W: number
  readonly H: number
  /** Точек CSS в точке рисунка. */
  readonly dot: number
  i = 0
  private readonly ctx: CanvasRenderingContext2D
  private readonly img: ImageData
  private readonly out: Uint32Array
  private scenes: (Scene | undefined)[] = []
  private builds: (Build | undefined)[] = []
  private raf = 0
  private clock = 0
  private seen = 0
  private drawn = -1
  private wipe: Wipe | null = null
  private paused = false
  private cost = 0
  private lines: { text: string; size: number }[][] = []

  constructor(
    canvas: HTMLCanvasElement,
    private readonly shots: Shot[],
    private readonly lay: Layout,
    private readonly still: boolean,
  ) {
    const dpr = Math.min(4, window.devicePixelRatio || 1)
    const n = Math.max(1, Math.round(Math.sqrt((lay.w * lay.h * dpr * dpr) / AREA)))
    this.dot = n / dpr
    this.W = Math.ceil((lay.w * dpr) / n)
    this.H = Math.ceil((lay.h * dpr) / n)
    canvas.width = this.W
    canvas.height = this.H
    canvas.style.width = `${this.W * this.dot}px`
    canvas.style.height = `${this.H * this.dot}px`
    this.g = new Stage(this.W, this.H)
    this.ctx = canvas.getContext('2d')!
    this.img = this.ctx.createImageData(this.W, this.H)
    this.out = new Uint32Array(this.img.data.buffer)
    this.g.title = () => this.title()
  }

  /** Первый экран: приложение рассыпается на точки от места касания. */
  async start(i: number, from: Point | null) {
    this.i = i
    await warmLetters(this.shots.map((s) => s.title(1).join('')).join('') + '0123456789')
    this.look(i)
    if (this.still) return this.poster()
    // Сборка первой сцены — кусками: страница под ней остаётся живой.
    while (!this.scenes[i]) {
      if (this.dead) return
      this.step(i, 9)
      await new Promise((r) => setTimeout(r))
    }
    const at = from ? { x: from.x / this.dot, y: from.y / this.dot } : { x: this.W / 2, y: this.H * 0.6 }
    this.wipe = { from: null, at: 0, order: orderOf(this.W, this.H, 0, 0, at), up: 0, side: 0 }
    this.clock = 0
    this.play()
  }

  go(i: number) {
    if (i === this.i || !this.shots[i]) return
    const up = Math.sign(this.shots[i].floor - this.shots[this.i].floor)
    const side = i > this.i ? 1 : -1
    this.i = i
    this.look(i)
    if (this.still) return this.poster()
    this.finish(i)
    this.wipe = { from: this.out.slice(), at: 0, order: this.order(up, side), up, side }
    this.clock = 0
    this.play()
  }

  /** Закрываем: рисунок рассыпается обратно, под ним — приложение. */
  leave(done: () => void) {
    if (this.still || !this.scenes[this.i]) return done()
    this.wipe = { from: this.out.slice(), at: 0, order: this.order(-1, 0), up: 0, side: 0, out: done }
    this.paused = false
    this.play()
  }

  pause(on: boolean) {
    this.paused = on
    if (!on) this.play()
  }

  private dead = false
  stop() {
    this.dead = true
    cancelAnimationFrame(this.raf)
    this.scenes = []
    this.builds = []
  }

  /* ---------- Сборка ---------- */

  private step(i: number, ms: number): boolean {
    if (this.scenes[i]) return true
    const b = (this.builds[i] ??= this.shots[i].build(this.W, this.H, this.free(i)))
    const end = performance.now() + ms
    do {
      const r = b.next()
      if (r.done) {
        this.scenes[i] = r.value
        this.builds[i] = undefined
        return true
      }
    } while (performance.now() < end)
    return false
  }
  private finish(i: number) {
    while (!this.step(i, 1e9));
  }

  private readonly orders = new Map<string, Uint8Array>()
  private order(up: number, side: number): Uint8Array {
    const key = up ? `${up}` : `0${side}`
    let v = this.orders.get(key)
    if (!v) this.orders.set(key, (v = orderOf(this.W, this.H, up, side)))
    return v
  }
  /** Простой между кадрами: сцена, буквы и волна следующего экрана — касание застаёт всё готовым. */
  private prepare(i: number) {
    if (!this.step(i, 3)) return
    for (const l of this.layout(i)) for (const ch of l.text + (/\d/.test(l.text) ? '0123456789' : '')) if (!warmGlyph(ch, l.size)) return
    this.order(Math.sign(this.shots[i].floor - this.shots[i - 1].floor), 1)
  }

  /* ---------- Заголовок ---------- */

  private look(i: number) {
    const s = this.shots[i]
    this.g.over = { [FACE]: s.face, [SIDE]: s.side }
    this.g.paintOver()
  }
  /** Строки заголовка с размерами: длинное имя — в две строки, число — всегда целиком. */
  private layout(i: number) {
    let v = this.lines[i]
    if (v) return v
    const room = this.W - (this.lay.pad / this.dot) * 2
    const css = (v: number) => Math.round(v / this.dot)
    const max = css(Math.min(this.lay.w * 0.165, this.lay.h * 0.098, 66))
    const all: string[] = []
    this.shots[i].title(1).forEach((t) => {
      const words = t.split(' ')
      if (words.length > 1 && fitSize(t, room, max, 8) < max * 0.72) {
        // Делим там, где длинная половина короче всего.
        let best = [t]
        let len = 1e9
        for (let q = 1; q < words.length; q++) {
          const two = [words.slice(0, q).join(' '), words.slice(q).join(' ')]
          const w = Math.max(...two.map((x) => widthOf(x, 20)))
          if (w < len) [best, len] = [two, w]
        }
        all.push(...best)
      } else all.push(t)
    })
    const size = Math.min(...all.map((t) => fitSize(t, room, max, css(15))))
    v = all.map((text) => ({ text, size: all.length > 2 ? size : Math.max(size, fitSize(text, room, Math.min(max, Math.round(size * 1.35)), size)) }))
    return (this.lines[i] = v)
  }
  /** Где кончается заголовок, в CSS-точках от верха окна. */
  below(i: number): number {
    return this.lay.top + this.layout(i).reduce((a, l) => a + lineOf(l.size), 0) * this.dot + 8
  }
  /** Высота, занятая заголовком и подписью, — в точках рисунка. */
  private free(i: number): number {
    const lines = Math.ceil((this.shots[i].body.length * 9.7) / (this.lay.w - this.lay.pad * 2))
    return Math.round((this.below(i) + lines * 24) / this.dot)
  }
  private title() {
    const s = this.shots[this.i]
    const t = this.now
    const k = this.still ? 1 : smooth(ROLL[0], ROLL[1], t)
    const now = s.title(k)
    const lay = this.layout(this.i)
    const split = lay.length !== now.length
    let y = Math.round(this.lay.top / this.dot)
    const x = Math.round(this.lay.pad / this.dot)
    lay.forEach((l, q) => {
      // Разбитое имя — как есть; число в последней строке набегает.
      const text = split ? (q === lay.length - 1 ? now[now.length - 1] : l.text) : now[q]
      write(this.g, now.length === 1 && split ? l.text : text, x, y, l.size, this.still ? 9 : t - 0.22 - q * 0.16)
      y += lineOf(l.size)
    })
  }

  /* ---------- Кадр ---------- */

  private now = 0
  private poster() {
    this.finish(this.i)
    const s = this.scenes[this.i]!
    this.now = s.full
    s.frame(this.g, s.full)
    this.out.set(this.g.rgba)
    this.ctx.putImageData(this.img, 0, 0)
  }

  private play() {
    if (this.raf || this.dead || this.still) return
    this.seen = 0
    const tick = (at: number) => {
      this.raf = 0
      if (this.dead) return
      const dt = this.seen ? Math.min(0.12, (at - this.seen) / 1000) : 0
      this.seen = at
      if (this.paused) return
      this.clock += dt
      if (this.wipe) this.wipe.at += dt
      this.raf = requestAnimationFrame(tick)
      // 30 кадров, слабее телефон — 20 или 15: рисунку хватает, а жесты остаются свободны.
      const rate = this.cost > 24 ? 15 : this.cost > 13 ? 20 : 30
      const due = Math.floor(this.clock * rate + (this.wipe?.out ? this.wipe.at * rate : 0))
      if (due !== this.drawn) {
        this.drawn = due
        const a = performance.now()
        this.render()
        this.cost = this.cost * 0.85 + (performance.now() - a) * 0.15
      } else if (!this.wipe && this.clock > 0.9 && this.i + 1 < this.shots.length) this.prepare(this.i + 1)
    }
    this.raf = requestAnimationFrame(tick)
  }

  private render() {
    const w = this.wipe
    const { W, H, out } = this
    if (!w?.out) {
      this.now = this.clock
      this.scenes[this.i]!.frame(this.g, this.clock)
    }
    const src = this.g.rgba
    if (!w) {
      out.set(src)
      this.ctx.putImageData(this.img, 0, 0)
      return
    }
    const p = Math.min(1, w.at / (w.out ? 0.5 : WIPE))
    const edge = p * 275
    const ease = 1 - (1 - p) ** 3
    // Камера: прежний мир уходит, новый догоняет.
    const push = Math.round((1 - ease) * 26)
    const gone = Math.round(ease * 20)
    const by = w.up * push
    const bx = w.up || !w.from ? 0 : w.side * push
    const ay = w.up * gone
    const ax = w.up || !w.from ? 0 : w.side * gone
    for (let y = 0; y < H; y++) {
      const row = y * W
      const yb = clamp(y + by, 0, H - 1) * W
      const ya = clamp(y - ay, 0, H - 1) * W
      for (let x = 0; x < W; x++) {
        const o = w.order[row + x]
        if (o < edge) {
          // Кромка волны искрит светлыми точками.
          out[row + x] = w.out ? 0 : o > edge - 7 && ((x ^ y) & 3) === 0 ? 0xfff0f8ff : src[yb + (bx ? clamp(x - bx, 0, W - 1) : x)]
        } else out[row + x] = w.from ? w.from[ya + (ax ? clamp(x + ax, 0, W - 1) : x)] : 0
      }
    }
    this.ctx.putImageData(this.img, 0, 0)
    if (p >= 1) {
      this.wipe = null
      w.out?.()
    }
  }
}
