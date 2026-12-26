import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { hapticSelect } from '../../lib/telegram'

/** Что показать в точке графика. */
export interface ScrubPoint {
  /** Положение линии по горизонтали, 0…1. */
  x: number
  /** Положение точки по вертикали от верха, 0…1; null — без точки. */
  y: number | null
  title: string
  lines: { text: string; tone?: 'good' | 'bad' | 'muted' }[]
  /** Цвет точки (currentColor). */
  color?: string
}

const TONE: Record<string, string> = {
  good: 'text-income-deep dark:text-income-light',
  bad: 'text-expense-deep dark:text-expense-soft',
  muted: 'text-ink-subtle',
}

/** Строка пузыря №k: узел переиспользуется, пишем только изменившееся. */
function line(tip: HTMLElement, k: number, cls: string, text: string) {
  const el = (tip.children[k] as HTMLElement | undefined) ?? tip.appendChild(document.createElement('div'))
  if (el.className !== cls) el.className = cls
  if (el.textContent !== text) el.textContent = text
}

/**
 * Палец по графику — как в статистике Telegram: пунктирная линия, точка на
 * кривой и пузырь со значениями. Пишем прямо в DOM (transform и текст): ведение
 * пальцем не должно перерисовывать React-дерево графика на каждом движении.
 *
 * Вертикаль — прокрутке страницы (touch-action: pan-y у области графика):
 * повёл вниз — браузер забирает жест и присылает pointercancel, пузырь гаснет.
 * Горизонталь — графику; поэтому область помечена data-swipe-ignore, иначе
 * жест листал бы вкладки.
 *
 * `columns` — столбики (точка в середине колонки), иначе — точки кривой.
 */
export function useScrub(count: number, point: (i: number) => ScrubPoint | null, columns = false) {
  const boxRef = useRef<HTMLDivElement>(null)
  const guideRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLSpanElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const last = useRef(-1)
  // Место графика на экране — замер один раз, при касании: пока палец ведёт по
  // графику, страница стоит (прокрутка забирает жест целиком — pointercancel).
  const area = useRef({ left: 0, width: 0, height: 0 })
  const hideAt = useRef(0)
  const pointRef = useRef(point)
  pointRef.current = point

  useEffect(() => () => clearTimeout(hideAt.current), [])

  const hide = () => {
    last.current = -1
    boxRef.current?.removeAttribute('data-on')
  }

  // Только записи, ни одного замера: чтение размеров после правки текста
  // заставляло браузер раскладывать страницу посреди каждого движения пальца,
  // и потом ещё раз — перед кадром.
  const show = (i: number) => {
    if (i === last.current) return
    const p = pointRef.current(i)
    const box = boxRef.current
    const guide = guideRef.current
    const tip = tipRef.current
    if (!p || !box || !guide || !tip) return
    if (last.current >= 0) hapticSelect()
    last.current = i
    const { width, height } = area.current
    const x = (p.x * width).toFixed(1)
    guide.style.transform = `translate3d(${x}px, 0, 0)`
    const dot = dotRef.current
    if (dot) {
      const off = p.y === null ? 'none' : ''
      if (dot.style.display !== off) dot.style.display = off
      if (p.y !== null) dot.style.transform = `translate3d(0, ${(p.y * height).toFixed(1)}px, 0)`
      dot.style.color = p.color ?? 'currentColor'
    }
    // Текст пузыря: заголовок и строки — те же узлы, меняется только текст.
    line(tip, 0, 'font-bold', p.title)
    p.lines.forEach((l, k) => line(tip, k + 1, 'tabular font-semibold ' + (l.tone ? TONE[l.tone] : ''), l.text))
    while (tip.childElementCount > p.lines.length + 1) tip.lastElementChild!.remove()
    // Пузырь по центру линии, но не за края карточки: проценты в translate — от
    // его собственной ширины, поэтому мерить её не нужно.
    tip.style.transform = `translate3d(min(max(4px, ${x}px - 50%), ${width.toFixed(1)}px - 100% - 4px), -100%, 0)`
    if (!box.hasAttribute('data-on')) box.setAttribute('data-on', '')
  }

  const indexAt = (e: ReactPointerEvent<HTMLElement>) => {
    const { left, width } = area.current
    const k = Math.min(1, Math.max(0, (e.clientX - left) / Math.max(1, width)))
    return columns ? Math.min(count - 1, Math.floor(k * count)) : Math.round(k * (count - 1))
  }

  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (count < 1) return
      clearTimeout(hideAt.current)
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* старый движок без захвата — ведём как есть */
      }
      const r = e.currentTarget.getBoundingClientRect()
      area.current = { left: r.left, width: r.width, height: r.height }
      last.current = -1
      show(indexAt(e))
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (last.current < 0 || count < 1) return
      show(indexAt(e))
    },
    onPointerUp: () => {
      clearTimeout(hideAt.current)
      hideAt.current = window.setTimeout(hide, 1800)
    },
    onPointerCancel: hide,
  }

  return { boxRef, guideRef, dotRef, tipRef, handlers }
}
