/**
 * Эффекты-украшения поверх интерфейса: всплеск частиц, «+30 XP» над кнопкой,
 * монетки, летящие к счётчику.
 *
 * Императивно и без React-состояния: эффект живёт меньше секунды, и гонять
 * ради него перерисовку дерева незачем. Узлы кладутся в один фиксированный
 * слой поверх всего (pointer-events: none — тапы проходят насквозь). Частицы и
 * монетки двигает Element.animate с готовыми числами: с CSS keyframes через
 * var() браузер пересчитывал стиль каждой из сорока частиц на каждом кадре
 * главного потока. Удаление — по таймеру, а не по animationend: если анимация
 * не отыграет (свёрнутый webview), узел всё равно уберётся и не останется
 * висеть точкой поверх экрана.
 *
 * При «меньше движения» в системе частицы не рисуются вовсе; надпись «+N»
 * остаётся (это информация), но без полёта — просто появляется и тает.
 */

import { isLowEnd } from './perf'
import { replay } from './replay'

type Point = { x: number; y: number }

let layer: HTMLDivElement | null = null

function getLayer(): HTMLDivElement {
  if (layer && layer.isConnected) return layer
  layer = document.createElement('div')
  layer.className = 'fx-layer'
  layer.setAttribute('aria-hidden', 'true')
  document.body.appendChild(layer)
  return layer
}

let queued: { node: HTMLElement; play?: () => void }[] = []

/**
 * Узел — в слой, но после текущего обработчика. Всплеск, монетки и «+N» зовут
 * подряд, и каждый сначала меряет своё место: вставленный раньше времени узел
 * заставлял следующий замер разложить всю страницу посреди нажатия.
 */
function mount(node: HTMLElement, play?: () => void) {
  if (queued.push({ node, play }) > 1) return
  queueMicrotask(() => {
    const list = queued
    queued = []
    getLayer().append(...list.map((q) => q.node))
    for (const q of list) q.play?.()
  })
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    return false
  }
}

/** Центр элемента в координатах экрана; null — элемента нет или он не на экране. */
export function centerOf(el: Element | null | undefined): Point | null {
  if (!el || !el.isConnected) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return null
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function toPoint(at: Point | Element | null | undefined): Point | null {
  if (!at) return null
  if (typeof Element !== 'undefined' && at instanceof Element) return centerOf(at)
  return at as Point
}

const px = (v: number) => `${Math.round(v * 10) / 10}px`

/** Цвета акцента + золото монет: всплеск в цветах приложения, а не радугой. */
export const BRAND_FX = ['rgb(var(--brand-300))', 'rgb(var(--brand-500))', '#FFD45C', '#FFFFFF']

export interface BurstOptions {
  colors?: string[]
  count?: number
  /** Радиус разлёта, px. */
  spread?: number
  /** Конфетти: прямоугольники и падение вниз, а не ровный круг. */
  confetti?: boolean
  /** Форма частиц: точки (по умолчанию), звёзды, монетки, снежинки (падают медленно). */
  shape?: 'dot' | 'star' | 'coin' | 'snow'
}

/** Всплеск частиц из точки (или из центра элемента). */
export function burst(at: Point | Element | null | undefined, opts: BurstOptions = {}) {
  if (prefersReducedMotion() || isLowEnd()) return
  const p = toPoint(at)
  if (!p) return
  const count = opts.count ?? 14
  const spread = opts.spread ?? 64
  const colors = opts.colors ?? BRAND_FX

  const box = document.createElement('div')
  box.style.position = 'absolute'
  box.style.left = '0'
  box.style.top = '0'
  box.style.transform = `translate3d(${px(p.x)}, ${px(p.y)}, 0)`

  const plays: ((total: number) => void)[] = []
  let longest = 0
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span')
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.7
    const dist = spread * (0.5 + Math.random() * 0.7)
    // Конфетти разлетается вверх и оседает: смещение по y сдвигаем вниз.
    const snow = opts.shape === 'snow'
    const fall = opts.confetti || snow ? spread * (snow ? 0.9 + Math.random() * 0.9 : 0.5 + Math.random() * 0.8) : 0
    const dur = (snow ? 1500 : opts.confetti ? 1000 : 720) + Math.random() * (snow ? 700 : 360)
    longest = Math.max(longest, dur)
    s.className =
      opts.shape === 'star'
        ? 'fx-p fx-star'
        : snow
          ? i % 3 === 0
            ? 'fx-p fx-snow fx-flake'
            : 'fx-p fx-snow'
          : opts.shape === 'coin'
          ? 'fx-p fx-coin-p'
          : opts.confetti && i % 3 !== 0
            ? 'fx-p fx-rect'
            : 'fx-p'
    const dx = px(Math.cos(angle) * dist)
    const dy = px(
      Math.sin(angle) * dist * (opts.confetti ? 1.1 : snow ? 0.5 : 1) + fall - (opts.confetti ? spread * 0.35 : snow ? spread * 0.55 : 0),
    )
    const rot = Math.round((Math.random() - 0.5) * 540)
    const scale = 0.75 + Math.random() * 0.45
    const size =
      opts.shape === 'star'
        ? 9 + Math.round(Math.random() * 7)
        : snow
          ? (i % 3 === 0 ? 11 : 5) + Math.round(Math.random() * 4)
          : opts.shape === 'coin'
            ? 9 + Math.round(Math.random() * 4)
            : opts.confetti
              ? 8 + Math.round(Math.random() * 4)
              : 7 + Math.round(Math.random() * 4)
    s.style.width = s.style.height = `${size}px`
    s.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`
    s.style.background = colors[i % colors.length]
    if (opts.confetti && i % 3 !== 0) s.style.height = `${5 + Math.round(Math.random() * 3)}px`
    box.appendChild(s)
    const easing = 'cubic-bezier(0.12, 0.7, 0.3, 1)'
    const end = `translate3d(${dx}, ${dy}, 0) scale(${scale}) rotate(${rot}deg)`
    // Все частицы заканчиваются вместе: свою раньше других просто держит последний
    // кадр (она уже прозрачна). Конец каждой анимации будит главный поток, и сорок
    // концов вразнобой будили его больше секунды.
    plays.push((total) =>
      s.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(0.3) rotate(0deg)', opacity: 1, offset: 0, easing },
          { opacity: 1, offset: (0.65 * dur) / total, easing },
          { transform: end, opacity: 0, offset: dur / total },
          { transform: end, opacity: 0, offset: 1 },
        ],
        { duration: total, fill: 'forwards' },
      ),
    )
  }
  mount(box, () => plays.forEach((play) => play(longest + 1)))
  setTimeout(() => box.remove(), longest + 150)
}

/** Надпись «+30 XP» над точкой: всплывает и тает. */
export function floatText(at: Point | Element | null | undefined, text: string, opts: { color?: string; background?: string } = {}) {
  const p = toPoint(at)
  if (!p) return
  const s = document.createElement('span')
  s.className = 'fx-float'
  s.textContent = text
  s.style.setProperty('--x0', px(p.x))
  s.style.setProperty('--y0', px(p.y))
  if (opts.color) s.style.color = opts.color
  if (opts.background) s.style.background = opts.background
  mount(s)
  setTimeout(() => s.remove(), 1450)
}

/**
 * Монетки летят дугой от кнопки к счётчику монет. Цель — элемент с атрибутом
 * `data-coin-target` (строка «Магазин» на «Прогрессе», счётчик в Магазине).
 * Нет цели на экране — просто всплеск у кнопки. `onArrive` зовётся, когда
 * долетела первая монетка: счётчик в этот момент «подпрыгивает».
 */
export function flyCoins(from: Point | Element | null | undefined, n = 6, onArrive?: () => void) {
  const a = toPoint(from)
  // Счётчиков бывает два: хаб под вложенным экраном спрятан, но не размонтирован.
  const target = [...document.querySelectorAll('[data-coin-target]')].find((el) => !el.closest('[data-off]')) ?? null
  const b = centerOf(target)
  if (!a) return
  if (!b || prefersReducedMotion() || isLowEnd()) {
    burst(a, { colors: ['#FFD45C', '#F5B524', '#FFFFFF'], count: 12 })
    onArrive?.()
    return
  }
  // Не больше пяти: десяток монет — уже не награда, а рябь на экране.
  const count = Math.max(3, Math.min(5, n))
  const dur = 760
  const step = 55
  // Долетевшая монетка ещё 120 мс видна у счётчика. Конец у всех общий (см. burst).
  const total = dur + (count - 1) * step + 120
  const box = document.createElement('div')
  const plays: (() => void)[] = []
  for (let i = 0; i < count; i++) {
    const c = document.createElement('span')
    c.className = 'fx-coin'
    box.appendChild(c)
    const jitter = () => (Math.random() - 0.5) * 26
    const x0 = a.x + jitter()
    const y0 = a.y + jitter() * 0.6
    // Вершина дуги — над серединой пути: монетки «подбрасываются», а не ползут.
    const xm = (x0 + b.x) / 2 + jitter() * 1.4
    const ym = Math.min(y0, b.y) - 70 - Math.random() * 40
    const easing = 'cubic-bezier(0.5, 0, 0.3, 1)'
    const at = (x: number, y: number, scale: number) => `translate3d(${px(x)}, ${px(y)}, 0) scale(${scale})`
    const when = (part: number) => (i * step + dur * part) / total
    const start = at(x0, y0, 0.6)
    const end = at(b.x, b.y, 0.55)
    const gone = Math.min(1, (i * step + dur + 120) / total)
    plays.push(() =>
      c.animate(
        [
          { transform: start, opacity: 0, offset: 0 },
          { transform: start, opacity: 0, offset: when(0), easing },
          { transform: at(x0, y0, 1), opacity: 1, offset: when(0.12), easing },
          { transform: at(xm, ym, 1.05), opacity: 1, offset: when(0.55), easing },
          { transform: end, opacity: 0.2, offset: when(1) },
          { transform: end, opacity: 0.2, offset: gone },
          { transform: end, opacity: 0, offset: gone },
          { transform: end, opacity: 0, offset: 1 },
        ],
        { duration: total, fill: 'forwards' },
      ),
    )
  }
  mount(box, () => plays.forEach((play) => play()))
  setTimeout(() => box.remove(), total)
  if (onArrive) setTimeout(onArrive, dur - 80)
  if (target) setTimeout(() => replay(target, 'pop'), dur - 60)
}

/** Перезапуск CSS-анимации — в lib/replay (его берёт стартовая Главная). */
export { replay }

/** Цвета редкости для празднований (совпадают с RARITY в lib/rewards). */
export const RARITY_FX: Record<string, string[]> = {
  common: ['#94A3B8', '#CBD5E1', '#FFFFFF'],
  rare: ['#3B82F6', '#93C5FD', '#FFFFFF'],
  epic: ['#A855F7', '#D8B4FE', '#FFFFFF'],
  legendary: ['#F59E0B', '#FCD34D', '#FFFFFF', '#FB7185'],
}
