/**
 * Карточка «Твой год» на Главной: крыша того самого дома. Пока её видно в первый раз,
 * зажигаются вывеска и окна, потом рисунок стоит — в покое карточка ничего не считает.
 */
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { afterFrame } from '../../lib/afterFrame'
import { useT } from '../../lib/i18n'
import { lazyRetry } from '../../lib/lazyRetry'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'
import { hapticTap } from '../../lib/telegram'
import { endYear, markYear, yearLinked } from '../../lib/yearGate'
import type { YearOf, YearStory as Story } from '../../lib/yearStory'
import { yearStoryOf } from './facts'
import { Stage, type Scene } from './px/core'
import { FACE, SIDE, fitSize, warmLetters, write } from './px/type'
import { tower } from './px/tower'
import './yearcard.css'

const importStory = () => import('./YearStory')
const YearStory = lazyRetry(() => importStory().then((m) => ({ default: m.YearStory })))

const TEXT = {
  ru: { title: ['Твой', 'год'], label: 'Итоги {y} года', go: 'Смотреть' },
  en: { title: ['Your', 'year'], label: 'Your {y} in review', go: 'Watch' },
}
/** Высота сцены, полоса, которую видно, и отступ дома от левого края — в точках рисунка. */
const SCENE_H = 304
const CROP_Y = 2
const ROOM = 92
const HOUSE = 153
/** Столько длится оживление: окна горят, вывеска перестала моргать. */
const PLAY = 4.6

/** Сборка по кусочку в простое: Главная под карточкой остаётся живой. */
function paint(canvas: HTMLCanvasElement, story: Story, title: readonly string[]): () => void {
  let stop = false
  let raf = 0
  const wait = (fn: () => void) => {
    const idle = window.requestIdleCallback
    if (idle) idle(fn, { timeout: 400 })
    else setTimeout(fn, 12)
  }
  void warmLetters(title.join('')).then(() => {
    if (stop) return
    const dpr = Math.min(4, window.devicePixelRatio || 1)
    const n = Math.max(1, Math.round(1.5 * dpr))
    const W = Math.ceil((canvas.clientWidth * dpr) / n)
    const H = Math.ceil((canvas.clientHeight * dpr) / n)
    if (!W || !H) return
    const left = Math.max(ROOM, W - HOUSE - 12)
    const SW = Math.max(HOUSE + 2 * left, 2 * W - HOUSE - 2 * left, 246)
    const ox = Math.round((SW - HOUSE) / 2) - left
    canvas.width = W
    canvas.height = H
    const c = canvas.getContext('2d')!
    const g = new Stage(SW, SCENE_H)
    const img = c.createImageData(SW, SCENE_H)
    const out = new Uint32Array(img.data.buffer)
    g.over = { [FACE]: ['#ffab5e', '#ffc877', '#ffe3a3', '#fff6dc'], [SIDE]: ['#3b1238', '#7a2742'] }
    // Две строки (≈ 2 кегля) — над кнопкой: она 50 px экрана, а точка при плотности 1 крупнее (2 px вместо 1,5).
    const room = Math.floor((H - (50 * dpr) / n - 14) / 2)
    const size = Math.min(room, ...title.map((t) => fitSize(t, ROOM - 18, 28, 14)))
    let now = 0
    g.title = () => title.forEach((t, i) => write(g, t, ox + 10, CROP_Y + 8 + i * Math.round(size * 0.96), size, now - 0.1 - i * 0.12))
    const draw = (s: Scene, t: number) => {
      now = t
      s.frame(g, t)
      out.set(g.rgba)
      c.putImageData(img, -ox, -CROP_Y)
    }
    const b = tower(SW, SCENE_H, { year: story.year, lit: new Set((story.facts[0] as YearOf<'open'>).lit) })
    const live = (s: Scene) => {
      canvas.setAttribute('data-on', '')
      if (reducedMotion() || isLowEnd()) return draw(s, PLAY)
      let at = 0
      let seen = 0
      let last = -1
      const tick = (ms: number) => {
        if (stop) return
        at += seen ? Math.min(0.1, (ms - seen) / 1000) : 0
        seen = ms
        const f = Math.floor(Math.min(at, PLAY) * 24)
        if (f !== last) draw(s, (last = f) / 24)
        if (at < PLAY) raf = requestAnimationFrame(tick)
        // Крыша дорисована — в тишине подтягиваем саму историю: касание откроет её сразу.
        else void importStory().catch(() => {})
      }
      raf = requestAnimationFrame(tick)
    }
    const step = () => {
      if (stop) return
      const end = performance.now() + 5
      do {
        const r = b.next()
        if (r.done) return live(r.value)
      } while (performance.now() < end)
      wait(step)
    }
    wait(step)
  })
  return () => {
    stop = true
    cancelAnimationFrame(raf)
  }
}

export default function YearCard({ year }: { year: number }) {
  const lang = useStore((s) => s.lang) === 'en' ? 'en' : 'ru'
  const t = TEXT[lang]
  const tr = useT()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [story, setStory] = useState<Story | null>(null)
  const [open, setOpen] = useState<{ from?: { x: number; y: number } } | null>(null)

  // Год целиком считаем после кадра: Главная уже на экране.
  useEffect(
    () =>
      afterFrame(() => {
        const v = yearStoryOf(year)
        if (!v) return endYear()
        setStory(v)
        if (yearLinked()) setOpen({})
      }),
    [year],
  )
  useEffect(() => (story && canvas.current ? paint(canvas.current, story, t.title) : undefined), [story, t])

  const close = useCallback(() => setOpen(null), [])
  if (!story) return null
  return (
    <div className="relative mx-4 mb-3" onPointerDown={() => void importStory().catch(() => {})}>
      <button
        type="button"
        data-year-card
        aria-label={t.label.replace('{y}', String(year))}
        className="yc press-soft"
        onClick={(e) => {
          hapticTap()
          markYear(year)
          setOpen({ from: e.detail > 0 ? { x: e.clientX, y: e.clientY } : undefined })
        }}
      >
        <canvas ref={canvas} className="yc-art" aria-hidden />
        <span className="yc-go" aria-hidden>{t.go}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          hapticTap()
          markYear(year)
          endYear()
        }}
        aria-label={tr('common.close')}
        className="press-icon absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white after:absolute after:-inset-2"
      >
        <X size={16} strokeWidth={2.4} />
      </button>
      {open && (
        <Suspense fallback={null}>
          <YearStory year={year} from={open.from} onClose={close} />
        </Suspense>
      )}
    </div>
  )
}
