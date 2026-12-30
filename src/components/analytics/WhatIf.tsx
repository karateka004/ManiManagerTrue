import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Check } from 'lucide-react'
import { useStore, goalSavedAmount, selectAnalyticsCurrency, selectRecurring } from '../../store/transactions'
import { selectCutBases, selectSavingPace } from '../../store/analytics'
import type { CutBase } from '../../lib/insight-lab'
import { dayjs, formatMoney } from '../../lib/format'
import { useCatName } from '../../lib/i18n'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'
import { showToast } from '../../lib/toast'
import { MASK } from '../../lib/clarity'
import { useArrive } from './arrive'
import type { BlockProps } from './block'
import { roundish, says } from './say'
import { monthShort } from './text'
import './whatif.css'

const useSay = says({
  ru: {
    title: 'А если на {n}\u00A0% меньше',
    year: 'сэкономишь за год',
    slider: 'На сколько меньше, в процентах',
    reach: 'На «{goal}» хватит через {n}',
    sooner: 'На «{goal}» хватит на {n} раньше',
    alone: 'Эти деньги закроют «{goal}» за {n}',
    limit: 'Поставить лимит {v}',
    lower: 'Лимит {was}\u00A0→\u00A0{v}',
    has: 'Лимит {was}',
    done: 'Лимит на «{name}»',
    per: '{v} в\u00A0месяц',
    undo: 'Отменить',
  },
  en: {
    title: 'What if you spent {n}% less',
    year: 'saved in a year',
    slider: 'How much less, percent',
    reach: 'Enough for “{goal}” in {n}',
    sooner: 'Enough for “{goal}” {n} sooner',
    alone: 'This alone covers “{goal}” in {n}',
    limit: 'Set a limit of {v}',
    lower: 'Limit {was}\u00A0→\u00A0{v}',
    has: 'Limit {was}',
    done: 'Limit for “{name}”',
    per: '{v} a\u00A0month',
    undo: 'Undo',
  },
})

const STEP = 5
/** Ноль — не «а если»: меньше шага не бывает. */
const MIN = 5
const MAX = 50
const START = 20
/** Самая высокая стопка (двенадцатый месяц при 50 %), px. */
const H = 126
/** Толщина монеты. */
const COIN = 7
/** Рёбра монет: одна кривая на стопку. */
const EDGES = Array.from({ length: Math.ceil(H / COIN) }, (_, i) => `M0 ${(i + 1) * COIN}A12 4 0 0 0 24 ${(i + 1) * COIN}`).join('')
/** С чего начать: на чём проще сэкономить. */
const FIRST = ['cafe', 'fun', 'clothes']
/** Ради меньшей разницы менять действующий лимит незачем. */
const WORTH = 0.05
/** Дальше десяти лет «хватит на цель» — уже не ответ. */
const FAR = 120

const plural = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many

/** «4 месяца», «3 года»: дальше двух лет — годами. bare — «месяц» без единицы. */
function span(lang: string, n: number, bare = false): string {
  const years = n > 24
  const k = years ? Math.round(n / 12) : n
  if (lang === 'en') return `${k}\u00A0${years ? 'year' : 'month'}${k === 1 ? '' : 's'}`
  const word = years ? plural(k, 'год', 'года', 'лет') : plural(k, 'месяц', 'месяца', 'месяцев')
  return bare && k === 1 ? word : `${k}\u00A0${word}`
}

/**
 * «А если»: сколько сэкономишь за год, если в одной категории тратить меньше. Двенадцать
 * стопок — накопленное к каждому из следующих месяцев; палец ведёт ползунок, стопки и
 * число растут вместе с ним. Экономия приближает цель — флажок стоит на месяце, когда на неё хватит.
 */
export const WhatIfBlock = memo(function WhatIfBlock({ data }: BlockProps) {
  const bases = selectCutBases(data)
  if (bases.length === 0) return null
  return <Cut bases={bases} data={data} />
})

function Cut({ bases, data }: { bases: CutBase[] } & Pick<BlockProps, 'data'>) {
  const t = useSay()
  const lang = useStore((s) => s.lang)
  const catName = useCatName()
  const currency = selectAnalyticsCurrency(data)
  const [picked, setPicked] = useState<string | null>(null)
  const base = bases.find((b) => b.categoryId === picked) ?? bases.find((b) => FIRST.includes(b.categoryId)) ?? bases[0]
  const name = catName(base.categoryId, base.name)

  // Лимит считает всю категорию, а «обычный месяц» — без регулярных платежей: их возвращаем.
  const fixed = selectRecurring(data).reduce((a, r) => (r.categoryId === base.categoryId ? a + r.amount : a), 0)
  const limitOf = (p: number) => roundish(fixed + base.typical * (1 - p / 100))
  // Лимит меняют и отсюда, и в Планировании: `data` на него не откликается.
  const limit = useStore((s) => s.budgets[base.categoryId]) ?? 0
  const canLimit = !data.demoMode && currency === data.currency

  // Ближайшая незакрытая цель в этой валюте из тех, которые экономия и правда приближает —
  // хотя бы на месяц при начальных 20 %. Таких нет — про цели молчим.
  const pace = selectSavingPace(data)
  const goal = data.goals
    .filter((g) => (g.currency ?? data.currency) === currency)
    .map((g) => ({ title: g.title, rest: g.target - goalSavedAmount(data, g) }))
    .filter((g) => g.rest > 0)
    .sort((a, b) => a.rest - b.rest)
    .find((g) => reach(g, START).at > 0)

  /** Когда хватит на цель: месяц (0 — рычаг ничего не меняет или ждать дольше десяти лет) и фраза. */
  function reach(g: { title: string; rest: number } | undefined, p: number): { at: number; text: string } {
    const none = { at: 0, text: '' }
    const per = (pace ?? 0) + (base.typical * p) / 100
    if (!g || per <= 0) return none
    const n = Math.max(1, Math.ceil(g.rest / per))
    if (n > FAR) return none
    const vars = { goal: g.title, n: span(lang, n, true) }
    if (pace === null) return { at: n, text: t('alone', vars) }
    // Сейчас накоплений нет вовсе — с экономией цель впервые достижима.
    if (pace <= 0) return { at: n, text: t('reach', vars) }
    const won = Math.ceil(g.rest / pace) - n
    if (won < 1) return none
    return { at: n, text: won > FAR ? t('reach', vars) : t('sooner', { goal: g.title, n: span(lang, won, true) }) }
  }

  const root = useRef<HTMLElement>(null)
  const pct = useRef(START)
  const shown = useRef(0)
  const raf = useRef(0)
  const at = (k: string) => root.current?.querySelector<HTMLElement>(`[data-w="${k}"]`)
  const text = (k: string, v: string) => {
    const el = at(k)
    if (el && el.textContent !== v) el.textContent = v
  }
  const money = (v: number) => formatMoney(Math.round(v), currency)
  /** Число и знак валюты — порознь: знак мельче и тише. */
  const write = (v: number) => {
    shown.current = v
    const s = money(v)
    const cut = s.lastIndexOf('\u00A0')
    text('sum', s.slice(0, cut))
  }
  const run = (to: number) => {
    cancelAnimationFrame(raf.current)
    const from = shown.current
    if (from === to || reducedMotion() || isLowEnd()) return write(to)
    const t0 = performance.now()
    const step = (now: number) => {
      const u = Math.min(1, Math.max(0, now - t0) / 380)
      write(from + (to - from) * (1 - (1 - u) ** 3))
      if (u < 1) raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  /** Всё, что зависит от процента, — напрямую в DOM: React под пальцем не работает. */
  const paint = (p: number, jump = false) => {
    const box = root.current
    if (!box) return
    text('pct', t('title', { n: p }))
    box.querySelectorAll<HTMLElement>('.wi-ticks i').forEach((x, i) => (x.style.opacity = MIN + i * STEP <= p + STEP ? '0' : ''))
    const sum = roundish((base.typical * p * 12) / 100)
    if (jump) {
      cancelAnimationFrame(raf.current)
      write(sum)
    } else run(sum)
    const high = (k: number) => (H * k * p) / 12 / MAX
    box.querySelectorAll<HTMLElement>('.wi-stack').forEach((s, i) => (s.style.transform = `translateY(${(H - high(i + 1)).toFixed(1)}px)`))
    const r = reach(goal, p)
    text('goal', r.text)
    const flag = at('flag')
    if (flag) {
      const on = r.at > 0 && r.at <= 12
      flag.toggleAttribute('data-on', on)
      if (on) {
        flag.style.transform = `translate(${(r.at - 1) * 100}%, ${-high(r.at).toFixed(1)}px)`
        // Высокий столбик в первой половине года: подпись вправо от ножки, иначе заденет «сэкономишь за год».
        flag.dataset.side = r.at > 9 ? 'end' : r.at < 3 || (r.at < 8 && high(r.at) > 40) ? 'start' : ''
      }
    }
    const next = limitOf(p)
    // Действующий лимит не мягче или почти такой же — вместо кнопки он сам, место то же.
    const kept = limit > 0 && next > limit * (1 - WORTH)
    text('limit', t(kept ? 'has' : limit > 0 ? 'lower' : 'limit', { v: money(next), was: money(limit) }))
    const set = at('set') as HTMLButtonElement | null
    if (set) set.disabled = kept
    const s = at('slider')
    s?.setAttribute('aria-valuenow', String(p))
    s?.setAttribute('aria-valuetext', p + '%')
  }
  const first = useRef(true)
  const live = useRef(paint)
  live.current = paint
  useLayoutEffect(() => {
    live.current(pct.current, first.current)
    first.current = false
    slide(along(pct.current))
  }, [base, data, lang, limit])

  /** Процент → доля хода ручки. */
  const along = (p: number) => (p - MIN) / (MAX - MIN)
  const slide = (f: number) => {
    const m = at('move')
    if (m) m.style.transform = `translateX(${(f * 100).toFixed(2)}%)`
  }
  const set = (p: number) => {
    const v = Math.min(MAX, Math.max(MIN, p))
    if (v === pct.current) return
    pct.current = v
    hapticSelect()
    paint(v)
  }

  // Ползунок: ручка идёт за пальцем, значение — шагами по пять; отпустил — доехала до шага.
  const drag = useRef({ on: false, held: false, x: 0, y: 0, left: 0, way: 1, off: 0 })
  const to = (x: number) => {
    const d = drag.current
    const f = Math.min(1, Math.max(0, (x - d.off - d.left) / d.way))
    slide(f)
    set(MIN + Math.round((f * (MAX - MIN)) / STEP) * STEP)
  }
  const handlers = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current
      const r = e.currentTarget.getBoundingClientRect()
      const knob = 48
      d.left = r.left + 4 + knob / 2
      d.way = r.width - knob - 8
      const centre = d.left + along(pct.current) * d.way
      // Взяли за саму ручку — не дёргаем её под центр пальца.
      d.off = Math.abs(e.clientX - centre) <= knob / 2 ? e.clientX - centre : 0
      d.x = e.clientX
      d.y = e.clientY
      d.held = true
      d.on = false
      if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d.held) return
      if (!d.on) {
        // Листают страницу — не ползунок.
        const dx = Math.abs(e.clientX - d.x)
        if (dx < 4 || dx < Math.abs(e.clientY - d.y)) return
        d.on = true
        e.currentTarget.setAttribute('data-drag', '')
      }
      to(e.clientX)
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d.held) return
      d.held = false
      e.currentTarget.removeAttribute('data-drag')
      if (!d.on) to(e.clientX)
      slide(along(pct.current))
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      drag.current.held = false
      e.currentTarget.removeAttribute('data-drag')
      slide(along(pct.current))
    },
    onKeyDown: (e: KeyboardEvent) => {
      const by = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, Home: -MAX, End: MAX }[e.key]
      if (!by) return
      e.preventDefault()
      set(pct.current + by)
      slide(along(pct.current))
    },
  }

  const makeLimit = () => {
    const s = useStore.getState()
    const was = s.budgets[base.categoryId] ?? 0
    const v = limitOf(pct.current)
    if (was === v) return
    hapticTap()
    s.setBudget(base.categoryId, v)
    showToast({
      icon: 'check',
      text: t('done', { name }),
      sub: t('per', { v: money(v) }),
      action: { label: t('undo'), run: () => useStore.getState().setBudget(base.categoryId, was) },
    })
  }

  const scene = useRef<HTMLDivElement>(null)
  useArrive(scene, (box) => {
    box.querySelectorAll('.wi-stack').forEach((s, i) =>
      s.animate({ transform: [`translateY(${H + 8}px)`, getComputedStyle(s).transform] }, { duration: 620, delay: 60 + i * 30, easing: 'cubic-bezier(0.22, 0.9, 0.3, 1)', fill: 'backwards' }),
    )
  })

  // Кегль — по самому длинному числу (50 %), чтобы под пальцем строка не меняла размер.
  const long = money(roundish((base.typical * MAX * 12) / 100)).length
  const size = long <= 10 ? 52 : long <= 12 ? 44 : long <= 14 ? 36 : 28
  const symbol = money(0).slice(money(0).lastIndexOf('\u00A0') + 1)
  const month = dayjs().startOf('month')

  return (
    <section ref={root} className="an-block wi" data-an="whatif" style={{ '--wi-c': base.color } as CSSProperties}>
      <h2 className="an-h tabular" data-w="pct">{t('title', { n: START })}</h2>
      <div className="wi-cats" data-swipe-ignore>
        {bases.map((b) => (
          <button
            key={b.categoryId}
            type="button"
            aria-pressed={b === base}
            onClick={() => {
              if (b === base) return
              hapticSelect()
              setPicked(b.categoryId)
            }}
            className="wi-cat"
            style={{ '--wi-c': b.color } as CSSProperties}
            {...MASK}
          >
            <i aria-hidden />
            {catName(b.categoryId, b.name)}
          </button>
        ))}
      </div>

      <div ref={scene} className="wi-scene" style={{ '--wi-h': `${H}px` } as CSSProperties}>
        <div className="wi-sum" {...MASK}>
          <div className="wi-num money" style={{ fontSize: `min(${size}px, ${(size / 3.75).toFixed(1)}vw)` }}>
            <span className="wi-about">≈</span>
            <span data-w="sum" />
            <span className="money-sym">{symbol}</span>
          </div>
          <div className="text-[17px] font-bold tracking-tight text-ink">{t('year')}</div>
        </div>
        <div className="wi-row" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="wi-col">
              <i className="wi-stack">
                <svg viewBox={`0 0 24 ${H}`} preserveAspectRatio="none">
                  <path d={EDGES} />
                </svg>
              </i>
            </span>
          ))}
          <span className="wi-flag" data-w="flag" {...MASK}>
            <b>{goal?.title}</b>
          </span>
        </div>
        <div className="wi-months" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => {
            const s = monthShort(lang, month.add(i + 1, 'month').month())
            return (
              <span key={i}>
                <b>{s}</b>
                <b>{s[0].toUpperCase()}</b>
              </span>
            )
          })}
        </div>
      </div>

      <div className="wi-slider" data-w="slider" data-swipe-ignore role="slider" tabIndex={0} aria-label={t('slider')} aria-valuemin={MIN} aria-valuemax={MAX} {...handlers}>
        <span className="wi-ticks" aria-hidden>
          {Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => (
            <i key={i} />
          ))}
        </span>
        <span className="wi-move" data-w="move">
          <i className="wi-fill" />
          <i className="wi-knob" />
        </span>
      </div>

      {goal && <p className="wi-goal" data-w="goal" {...MASK} />}
      {canLimit && (
        <button type="button" data-w="set" onClick={makeLimit} className="wi-set press-soft" {...MASK}>
          <Check size={18} strokeWidth={3} aria-hidden />
          <span data-w="limit" />
        </button>
      )}
    </section>
  )
}
