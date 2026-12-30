/**
 * «Итоги года»: история на весь экран из трёх–шести пиксельных сцен. Что показать —
 * lib/yearStory, слова и сцены — script.ts, холст и переходы — show.ts, сами рисунки — px/.
 *
 * Касание справа — дальше, слева — назад, удержание — пауза, вниз, «×» или «Назад» — закрыть.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import './year.css'
import '../../lib/dict/items'
import { selectAllCategories, useStore } from '../../store/transactions'
import { useCatName, useT } from '../../lib/i18n'
import { rankOf } from '../../lib/ranks'
import { MASK, clarityEvent } from '../../lib/clarity'
import { isLowEnd } from '../../lib/perf'
import { canShareToStory, hapticSelect, syncTelegramChrome, tg } from '../../lib/telegram'
import { hideToast, showToast } from '../../lib/toast'
import { useBackButton } from '../../lib/useBackButton'
import type { YearOf, YearStory as Story } from '../../lib/yearStory'
import { yearStoryOf } from './facts'
import { script, type Shot } from './script'
import { Show, type Layout } from './show'

const TEXT = {
  ru: { label: 'Итоги {y} года', close: 'Закрыть', next: 'Дальше', back: 'Назад', share: 'Поделиться', wait: 'Рисую картинку…', fail: 'Не получилось открыть историю', done: 'Готово' },
  en: { label: 'Your {y} in review', close: 'Close', next: 'Next', back: 'Back', share: 'Share', wait: 'Drawing…', fail: 'Couldn’t open the story editor', done: 'Done' },
}

/** Экран держится столько, сколько собирается рисунок, и ещё три секунды. */
const SPAN = 7000

interface Point {
  x: number
  y: number
}

export function YearStory({ year, onClose, from }: { year: number; onClose: () => void; from?: Point }) {
  const [story] = useState(() => yearStoryOf(year))
  useEffect(() => {
    if (!story) onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story])
  return story ? <Player story={story} onClose={onClose} from={from} /> : null
}

export function Player({ story, onClose, from, start = 0 }: { story: Story; onClose: () => void; from?: Point; start?: number }) {
  const lang = useStore((s) => s.lang) === 'en' ? 'en' : 'ru'
  const t = TEXT[lang]
  const tr = useT()
  const catName = useCatName()
  const cats = useStore(selectAllCategories)
  const shots = useMemo<Shot[]>(
    () => script(story, lang, { cats, catName, rank: tr('rank.' + rankOf((story.facts[story.facts.length - 1] as YearOf<'end'>).level).id) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [story, lang],
  )
  const last = shots.length - 1

  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const bars = useRef<HTMLDivElement>(null)
  const show = useRef<Show | null>(null)
  const [still] = useState(() => isLowEnd() || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate)
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const [cut, setCut] = useState({ i: Math.min(start, last), out: -1 })
  const [ready, setReady] = useState(false)
  const [below, setBelow] = useState<number[]>([])
  const leaving = useRef(false)

  // Телефон — во весь экран; широкое окно — карточка посередине.
  const dpr = window.devicePixelRatio || 1
  const card = size.w > size.h * 0.72 && size.w > 440
  const tall = card ? Math.min(size.h - 24, 860) : size.h
  // Низкое окно (альбомная ориентация): сцена обычной высоты, уменьшенная целиком.
  const k = tall < 460 ? tall / 540 : 1
  const h = tall / k
  const w = card ? Math.round(Math.max(300, h * 0.56)) : size.w / k
  const left = Math.round(((size.w - w * k) / 2) * dpr) / dpr
  const top = Math.round(((size.h - tall) / 2) * dpr) / dpr
  const pad = w < 350 ? 18 : 24

  /* ---------- Холст ---------- */
  const at = useRef(cut.i)
  at.current = cut.i
  useLayoutEffect(() => {
    const lay: Layout = { w, h, pad, top: head.current!.offsetTop }
    const s = new Show(canvas.current!, shots, lay, still)
    show.current = s
    let dead = false
    void s.start(at.current, from && !ready && !card ? { x: from.x - left, y: from.y - top } : null).then(() => {
      if (dead) return
      setBelow(shots.map((_, i) => s.below(i)))
      setReady(true)
    })
    return () => {
      dead = true
      s.stop()
    }
    // Размер окна сменился (повернули телефон) — рисуем заново под него.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shots, w, h, still])

  const go = useCallback((step: 1 | -1) => setCut((c) => (c.i + step < 0 || c.i + step > last ? c : { i: c.i + step, out: c.i })), [last])
  useLayoutEffect(() => {
    if (ready) show.current?.go(cut.i)
    if (cut.out < 0) return
    const id = setTimeout(() => setCut((c) => (c.i === cut.i ? { ...c, out: -1 } : c)), 260)
    return () => clearTimeout(id)
  }, [cut.i, cut.out, ready])

  const close = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    root.current?.setAttribute('data-shut', '')
    if (!show.current) return onClose()
    show.current.leave(onClose)
  }, [onClose])
  useBackButton(true, close, true)

  /* ---------- Пауза: удержание, свёрнутое приложение ---------- */
  const bar = useRef<Animation | null>(null)
  const held = useRef(false)
  const away = useRef(false)
  const settle = useCallback(() => {
    const stop = held.current || away.current
    show.current?.pause(stop)
    const a = bar.current
    if (!a || a.playState === 'finished') return
    if (stop) a.pause()
    else a.play()
  }, [])
  useEffect(() => {
    const set = (v: boolean) => () => {
      away.current = v || document.hidden
      settle()
    }
    const seen = set(false)
    const gone = set(true)
    const wa = tg.webApp
    document.addEventListener('visibilitychange', seen)
    wa?.onEvent('deactivated', gone)
    wa?.onEvent('activated', seen)
    return () => {
      document.removeEventListener('visibilitychange', seen)
      wa?.offEvent('deactivated', gone)
      wa?.offEvent('activated', seen)
    }
  }, [settle])

  /* ---------- Полоски ---------- */
  useEffect(() => {
    const el = bars.current?.children[cut.i]?.firstElementChild
    if (!ready || !el?.animate) return
    const end = cut.i === last
    const a = el.animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], { duration: end ? 600 : SPAN, fill: 'both' })
    if (!end) a.onfinish = () => go(1)
    bar.current = a
    if (held.current || away.current) a.pause()
    return () => {
      a.onfinish = null
      a.cancel()
    }
  }, [cut.i, ready, last, go])

  /* ---------- Окно ---------- */
  useLayoutEffect(() => {
    const el = root.current!
    const back = document.activeElement as HTMLElement | null
    hideToast()
    el.focus({ preventScroll: true })
    const fit = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const stop = (e: Event) => e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('wheel', stop, { passive: false })
    clarityEvent('year_story')
    return () => {
      ro.disconnect()
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('wheel', stop)
      syncTelegramChrome(document.documentElement.classList.contains('dark'))
      if (back?.isConnected) back.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    if (cut.i === last) clarityEvent('year_story_end')
  }, [cut.i, last])

  // Шапка и нижняя полоса Telegram — в цвет сцены.
  const [skyC, groundC] = shots[cut.i].edge
  useEffect(() => {
    const wa = tg.webApp
    try {
      wa?.setBackgroundColor(skyC as `#${string}`)
      if (wa?.setBottomBarColor && wa.isVersionAtLeast?.('7.10')) wa.setBottomBarColor(groundC as `#${string}`)
      wa?.setHeaderColor(skyC as `#${string}`)
    } catch {
      /* старый клиент */
    }
  }, [skyC, groundC])

  /* ---------- Палец ---------- */
  const touch = useRef<{ x: number; y: number; at: number; id: number; drag: Animation | null; dy: number; v: number; t: number } | null>(null)
  const timer = useRef(0)
  const down = (e: PointerEvent) => {
    if (touch.current || leaving.current || (e.target as Element).closest('.ys-end, .ys-x')) return
    root.current?.setPointerCapture?.(e.pointerId)
    touch.current = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId, drag: null, dy: 0, v: 0, t: performance.now() }
    held.current = true
    settle()
    // Полоски прячем не сразу: у короткого касания они бы мигали.
    timer.current = window.setTimeout(() => root.current?.setAttribute('data-hold', ''), 220)
  }
  const move = (e: PointerEvent) => {
    const p = touch.current
    if (!p || p.id !== e.pointerId) return
    const dy = e.clientY - p.y
    const el = root.current!
    if (!p.drag && dy > 12 && dy > Math.abs(e.clientX - p.x) * 1.2 && !still) {
      el.setAttribute('data-drag', '')
      p.drag = el.animate([{ transform: 'none' }, { transform: `translate3d(0, ${size.h}px, 0) scale(.8)` }], { duration: 1000, fill: 'both' })
      p.drag.pause()
    }
    const now = performance.now()
    if (now > p.t) p.v = (dy - p.dy) / (now - p.t)
    p.t = now
    p.dy = dy
    if (p.drag) p.drag.currentTime = Math.max(0, Math.min(999, ((dy - 12) / size.h) * 1000))
  }
  const up = (e: PointerEvent) => {
    const p = touch.current
    if (!p || p.id !== e.pointerId) return
    touch.current = null
    clearTimeout(timer.current)
    const el = root.current!
    el.removeAttribute('data-hold')
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    held.current = false
    const drop = e.type === 'pointerup' && (dy > 120 || (dy > 40 && p.v > 0.5))
    if (p.drag) {
      const a = p.drag
      if (drop) {
        leaving.current = true
        a.playbackRate = 4
        a.onfinish = onClose
        a.play()
        return
      }
      a.playbackRate = -3
      a.onfinish = () => {
        a.cancel()
        el.removeAttribute('data-drag')
      }
      a.play()
    } else if (still && drop) return close()
    settle()
    if (e.type !== 'pointerup' || p.drag) return
    const quick = performance.now() - p.at < 260
    let step: 1 | -1 | 0 = 0
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) step = dx < 0 ? 1 : -1
    else if (quick && Math.hypot(dx, dy) < 14) step = (e.clientX - left) / (w * k) < 0.32 ? -1 : 1
    if (step) turn(step)
  }
  const turn = (step: 1 | -1) => {
    if (!ready || leaving.current || cut.i + step < 0 || cut.i + step > last) return
    hapticSelect()
    go(step)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') turn(1)
    else if (e.key === 'ArrowLeft') turn(-1)
    else if (e.key === ' ' && e.target === root.current) {
      held.current = !held.current
      settle()
      e.preventDefault()
    } else if (e.key === 'Tab') {
      // Фокус не уходит под историю.
      const all = [...root.current!.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled)
      const i = all.indexOf(document.activeElement as HTMLButtonElement)
      all[e.shiftKey ? (i <= 0 ? all.length - 1 : i - 1) : i === all.length - 1 ? 0 : i + 1]?.focus()
      e.preventDefault()
    }
  }

  /* ---------- Поделиться ---------- */
  const [busy, setBusy] = useState(false)
  const share = async () => {
    if (busy) return
    hapticSelect()
    setBusy(true)
    try {
      const { shareYear } = await import('./share')
      clarityEvent('story_year')
      if (!(await shareYear(story, lang, shots[last]))) showToast({ text: t.fail })
    } catch {
      showToast({ text: t.fail })
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      ref={root}
      className="ys dark"
      role="dialog"
      aria-modal="true"
      aria-label={t.label.replace('{y}', String(story.year))}
      tabIndex={-1}
      data-year-story={cut.i}
      data-ready={ready ? '' : undefined}
      data-still={still ? '' : undefined}
      data-card={card ? '' : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="ys-back" />
      <div className="ys-stage" style={{ width: w, height: h, left, top, transform: k < 1 ? `scale(${k})` : undefined }}>
        <canvas ref={canvas} className="ys-art" aria-hidden {...MASK} />
        <div ref={head} className="absolute" style={{ top: card ? 62 : 'calc(var(--safe-top, 0px) + 60px)' }} />
        <div {...MASK}>
          <p className="sr-only" aria-live="polite">
            {shots[cut.i].spoken}
          </p>
          {ready &&
            [cut.out, cut.i].map(
              (i) =>
                i >= 0 && (
                  <p key={i} className={`ys-copy ${i === cut.out ? 'is-out' : ''}`} style={{ top: below[i], paddingInline: pad }} aria-hidden>
                    {shots[i].body}
                  </p>
                ),
            )}
        </div>
        <div className="ys-top" aria-hidden ref={bars}>
          {shots.map((_, i) => (
            <span key={i} className={`ys-bar ${i < cut.i ? 'is-done' : ''}`}>
              <i />
            </span>
          ))}
        </div>
        {cut.i > 0 && <button type="button" className="ys-zone is-prev" aria-label={t.back} onClick={(e) => e.detail === 0 && turn(-1)} />}
        {cut.i < last && <button type="button" className="ys-zone is-next" aria-label={t.next} onClick={(e) => e.detail === 0 && turn(1)} />}
        {cut.i === last && ready && (
          <div className="ys-end" style={{ paddingInline: pad }}>
            {canShareToStory() && (
              <button type="button" className="ys-btn is-main press-soft" onClick={share} aria-busy={busy || undefined}>
                {busy ? t.wait : t.share}
              </button>
            )}
            <button type="button" className={`ys-btn press-soft ${canShareToStory() ? 'is-quiet' : 'is-main'}`} onClick={close}>
              {t.done}
            </button>
          </div>
        )}
        <button type="button" className="ys-x" aria-label={t.close} onClick={close}>
          <X size={24} strokeWidth={2.6} />
        </button>
      </div>
    </div>,
    document.body,
  )
}
