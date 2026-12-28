/**
 * Время катсцены. Один элемент — одна анимация на всю сцену: ключевые кадры в
 * миллисекундах, только transform и opacity, поэтому едет на композиторе целиком.
 * Кривые — с y в 0…1 (WebKit не ускоряет перелёт), перелёт — ключевыми кадрами.
 * Конечный вид — в самих стилях: сцену сняли в любой миг — экран уже собран.
 */
export const EASE = {
  lin: 'linear',
  out: 'cubic-bezier(.16,1,.3,1)',
  in: 'cubic-bezier(.55,0,.85,.45)',
  io: 'cubic-bezier(.5,0,.2,1)',
  soft: 'cubic-bezier(.35,.3,.45,1)',
} as const
export type Ease = keyof typeof EASE

export interface Pose {
  x?: number
  y?: number
  s?: number
  r?: number
  o?: number
  /** Своя запись transform (вращение монеты, наклон галактики). */
  tf?: string
}
/** Момент, поза, кривая от предыдущего кадра до этого. Не указанное держится. */
export type Key = [t: number, pose: Pose, ease?: Ease]

const reads = (k: Key[], p: keyof Pose) => k.some(([, v]) => v[p] !== undefined)

export class Timeline {
  private anims: Animation[] = []
  private cues: [number, () => void][] = []
  private timer = 0
  private held = false
  constructor(readonly total: number) {}

  go(el: Element | null | undefined, keys: Key[]) {
    if (!el) return
    const moves = reads(keys, 'x') || reads(keys, 'y') || reads(keys, 's') || reads(keys, 'r')
    const now: Required<Omit<Pose, 'tf'>> = { x: 0, y: 0, s: 1, r: 0, o: 1 }
    const frames: Keyframe[] = keys.map(([t, pose], i) => {
      Object.assign(now, pose)
      const f: Keyframe = { offset: Math.min(1, t / this.total), easing: EASE[keys[i + 1]?.[2] ?? 'lin'] }
      if (pose.tf) f.transform = pose.tf
      else if (moves) f.transform = `translate3d(${now.x.toFixed(1)}px,${now.y.toFixed(1)}px,0) rotate(${now.r}deg) scale(${now.s})`
      if (reads(keys, 'o')) f.opacity = now.o
      return f
    })
    // Крайние кадры — явно: иначе браузер подставит туда стиль элемента.
    if (keys[0][0] > 0) frames.unshift({ ...frames[0], offset: 0, easing: 'linear' })
    if (keys[keys.length - 1][0] < this.total) frames.push({ ...frames[frames.length - 1], offset: 1 })
    this.anims.push(el.animate(frames, { duration: this.total, fill: 'both' }))
  }

  /** Вибрация и смена состояния — по времени самой анимации. */
  at(t: number, fn: () => void) {
    this.cues.push([t, fn])
  }

  get time(): number {
    return Number(this.anims[0]?.currentTime ?? 0)
  }

  play() {
    this.cues.sort((a, b) => a[0] - b[0])
    this.tick()
  }
  private tick = () => {
    clearTimeout(this.timer)
    if (this.held) return
    const t = this.time
    while (this.cues.length && this.cues[0][0] <= t + 8) this.cues.shift()![1]()
    if (this.cues.length && !this.held) this.timer = window.setTimeout(this.tick, Math.max(8, this.cues[0][0] - t))
  }

  /** Перемотка вперёд: пропущенные вибрации не догоняем. */
  seek(t: number) {
    if (t <= this.time) return
    this.cues = this.cues.filter((c) => c[0] >= t)
    for (const a of this.anims) a.currentTime = t
    this.tick()
  }
  hold(on: boolean) {
    if (on === this.held) return
    this.held = on
    for (const a of this.anims) {
      if (a.playState === 'finished') continue
      if (on) a.pause()
      else a.play()
    }
    this.tick()
  }
  stop() {
    this.held = true
    clearTimeout(this.timer)
    this.cues = []
    for (const a of this.anims) a.cancel()
    this.anims = []
  }
}
