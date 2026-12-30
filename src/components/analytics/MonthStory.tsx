/**
 * Итоги месяца: полноэкранная история из 3–6 экранов. Открывает её «Аналитика»
 * у завершённого месяца. Рисунки экранов — storyArt.tsx, движение — monthstory.css.
 *
 * Сквозной приём — «зерно»: один предмет экрана (монета, шар категории, штамп на
 * чеке) вырастает и становится цветом следующего; назад — сжимается обратно.
 * Касание справа — дальше, слева — назад, удержание — пауза, вниз или «×» — закрыть.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import './monthstory.css'
import { activeTransactions, selectAllCategories, selectAnalyticsCurrency, useStore } from '../../store/transactions'
import { selectMonthStory } from '../../store/analytics'
import { DEFAULT_CATEGORIES, getCategory } from '../../store/categories'
import { same as alike, type MonthFact } from '../../lib/insight-lab'
import { useCatName } from '../../lib/i18n'
import { dayjs, formatDay, formatMoney, type Currency } from '../../lib/format'
import { currencySymbol } from '../../lib/currencies'
import { parseDay } from '../../lib/day'
import { afterFrame } from '../../lib/afterFrame'
import { MASK } from '../../lib/clarity'
import { isLowEnd } from '../../lib/perf'
import { canShareToStory, hapticSelect, syncTelegramChrome, tg } from '../../lib/telegram'
import { hideToast } from '../../lib/toast'
import { useBackButton } from '../../lib/useBackButton'
import { StoryShare } from '../StoryShare'
import { BiggestArt, BudgetArt, ChangeArt, FinalArt, FreeArt, HabitArt, Line, Roll, ThingDefs, TopArt, TotalArt, Word, fit, fitSum, glue, thingOf, type Box, type Of, type Tone } from './storyArt'
import { says } from './say'

const useSay = says({
  ru: {
    label: 'Итоги: {m}',
    close: 'Закрыть',
    next: 'Дальше',
    back: 'Назад',
    done: 'Готово',
    total_a: 'обошёлся в',
    total_b: 'и\u00A0уместился\u00A0в\u00A0{n}',
    and: '{a} и\u00A0{b}',
    more: 'больше, чем {m}',
    less: 'меньше, чем {m}',
    on: 'На {v}',
    same: 'Почти как\u00A0{m}',
    top: 'Куда ушёл {m}',
    biggest: 'Самая крупная покупка',
    peak: 'Дороже всего покупки вышли {d}: {v}',
    peak_same: 'В\u00A0тот день покупки вышли дороже всего: {v}',
    habit: '{n} за\u00A0{m}, всего\u00A0{v}',
    free: 'без единой траты',
    budget_left: 'От бюджета осталось {v}',
    budget_over: 'На\u00A0{v} больше бюджета',
    budget_even: 'Бюджет ушёл ровно',
    budget_line: 'бюджет {v}',
    left: 'Из\u00A0{v} осталось',
    left_even: 'Сколько пришло, столько и\u00A0ушло',
    left_over: 'больше, чем\u00A0пришло',
    left_none: 'Вот таким был {m}',
  },
  en: {
    label: 'Recap: {m}',
    close: 'Close',
    next: 'Next',
    back: 'Back',
    done: 'Done',
    total_a: 'came to',
    total_b: 'across\u00A0{n}',
    and: '{a} and\u00A0{b}',
    more: 'more than {m}',
    less: 'less than {m}',
    on: '{v}',
    same: 'Much like {m}',
    top: 'Where {m} went',
    biggest: 'Your biggest purchase',
    peak: 'Purchases peaked on {d}: {v}',
    peak_same: 'Purchases peaked that very day: {v}',
    habit: '{n} in {m}, {v} in all',
    free: 'without spending a thing',
    budget_left: '{v} of your budget left',
    budget_over: '{v} over budget',
    budget_even: 'Right on budget',
    budget_line: 'budget {v}',
    left: 'Left over from {v}',
    left_even: 'What came in went out',
    left_over: 'more went out than came in',
    left_none: 'That was {m}',
  },
})

const FORMS = {
  ru: { buy: ['покупку', 'покупки', 'покупок'], bill: ['платёж', 'платежа', 'платежей'], time: ['раз', 'раза', 'раз'], day: ['день', 'дня', 'дней'] },
  en: { buy: ['purchase', 'purchases', 'purchases'], bill: ['bill', 'bills', 'bills'], time: ['time', 'times', 'times'], day: ['day', 'days', 'days'] },
}
type Lang = keyof typeof FORMS
const RULES = { ru: new Intl.PluralRules('ru'), en: new Intl.PluralRules('en') }
const word = (lang: Lang, what: keyof typeof FORMS.ru, n: number) => {
  const f = RULES[lang].select(n)
  return FORMS[lang][what][f === 'one' ? 0 : f === 'few' ? 1 : 2]
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** «ноябрь», «November». */
const month = (at: number) => dayjs(at).format('MMMM')
/** «в октябре», «in October» — где. */
const inMonth = (lang: Lang, at: number) => (lang === 'en' ? 'in ' + month(at) : 'в\u00A0' + month(at).replace(/[ьй]$/, '') + 'е')

const TONES: Record<MonthFact['kind'], Tone> = {
  total: ['#2A1072', '#4A20AE', '#7427B8'],
  change: ['#0B2C8C', '#114BC8', '#1C74E4'],
  top: ['#36093C', '#6A1457', '#A0235F'],
  biggest: ['#053A30', '#0A664B', '#0C7A58'],
  habit: ['#76200A', '#AD400F', '#D2601D'],
  free: ['#06364F', '#0A5C74', '#0E7C86'],
  budget: ['#22104F', '#3D1868', '#5A1E74'],
  left: ['#16104A', '#532A88', '#1A1048'],
}
/** Свет сцены поверх градиента: где тёплое пятно. */
const GLOW: Record<MonthFact['kind'], string> = {
  total: 'radial-gradient(90% 46% at 82% 100%, rgb(236 72 153 / .55), transparent 72%)',
  change: 'radial-gradient(80% 44% at 8% 100%, rgb(80 220 255 / .3), transparent 72%)',
  top: 'radial-gradient(70% 34% at 78% 30%, rgb(255 140 110 / .55), transparent 74%)',
  biggest: 'radial-gradient(110% 50% at 50% 34%, rgb(90 226 160 / .34), transparent 70%)',
  habit: 'radial-gradient(100% 40% at 50% 100%, rgb(255 170 80 / .4), transparent 74%)',
  free: 'radial-gradient(90% 50% at 90% 30%, rgb(70 220 200 / .32), transparent 72%)',
  budget: 'radial-gradient(90% 40% at 10% 30%, rgb(255 110 150 / .22), transparent 72%)',
  left: 'linear-gradient(transparent 22%, rgb(224 98 104 / .62) 62%, rgb(255 178 112 / .8) 78%)',
}

const SPAN = 5000
const MAX = 6

/** Порядок экранов: до шести, последний есть всегда. Фактов мало — null. */
function direct(facts: MonthFact[] | null): Shot[] | null {
  if (!facts) return null
  const f = <K extends MonthFact['kind']>(k: K) => facts.find((x) => x.kind === k) as Of<K> | undefined
  const total = f('total')
  if (!total) return null
  const free = f('free')
  const budget = f('budget')
  const change = f('change')
  const big = f('biggest')
  // Чем интереснее факт, тем крепче держится, когда экранов больше шести.
  const pick: [MonthFact | undefined, number][] = [
    [change, 60 + Math.min(35, (Math.abs(change?.diff ?? 0) / Math.max(1, change?.prev ?? 1)) * 100)],
    [f('top'), 100],
    [big, 45 + Math.min(40, ((big?.tx.amount ?? 0) / Math.max(1, total.spent)) * 200)],
    [f('habit'), 85],
    [budget && (budget.spent > budget.budget || !free || free.days < 6) ? budget : free ?? budget, 55],
  ]
  const kept = pick.filter((p): p is [MonthFact, number] => !!p[0])
  while (kept.length > MAX - 2) kept.splice(kept.reduce((lo, p, i) => (p[1] < kept[lo][1] ? i : lo), 0), 1)
  if (!kept.length) return null
  return [total, ...kept.map((p) => p[0]), f('left') ?? { kind: 'end' }]
}
type Shot = MonthFact | { kind: 'end' }
const toneOf = (s: Shot) => (s.kind === 'end' ? 'left' : s.kind)

/** from — точка касания (clientX/clientY): история вырастет из неё. Без неё берём событие, в котором открыли. */
export function MonthStory({ monthStart, onClose, from }: { monthStart: number; onClose: () => void; from?: Point }) {
  const [facts] = useState(() => selectMonthStory(useStore.getState(), monthStart))
  const shots = useMemo(() => direct(facts), [facts])
  useEffect(() => {
    if (!shots) onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shots])
  return shots ? <Player shots={shots} facts={facts!} monthStart={monthStart} onClose={onClose} from={from} /> : null
}

/* ---------- Проигрыватель ---------- */

interface Cut {
  i: number
  /** Уходящий экран; −1 — перехода нет. */
  out: number
  back: boolean
  n: number
}

interface Point {
  x: number
  y: number
}
/** Касание, которым открыли. С клавиатуры координаты нулевые — точки нет. */
function tapped(): Point | null {
  const e = window.event as Partial<MouseEvent> | undefined
  return e?.clientX || e?.clientY ? { x: e.clientX ?? 0, y: e.clientY ?? 0 } : null
}

function Player({ shots, facts, monthStart, onClose, start = 0, from }: { shots: Shot[]; facts: MonthFact[]; monthStart: number; onClose: () => void; start?: number; from?: Point }) {
  const say = useSay()
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const wipe = useRef<HTMLDivElement>(null)
  const bars = useRef<HTMLDivElement>(null)
  const [still] = useState(() => isLowEnd() || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate)
  const [cut, setCut] = useState<Cut>({ i: Math.min(start, shots.length - 1), out: -1, back: false, n: 0 })
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const leaving = useRef(false)
  const last = shots.length - 1

  // Экран телефона — как есть; широкое окно — карточка посередине, низкое (альбомная) — уменьшенная сцена.
  const k = Math.min(1, size.h / 540)
  const box: Box = useMemo(() => {
    const h = size.h / k
    const w = Math.min(size.w / k, Math.max(340, h * 0.66))
    return { w: Math.round(w), h: Math.round(h), pad: w < 350 ? 20 : 26 }
  }, [size, k])

  const close = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    const el = root.current
    if (still || !el) return onClose()
    const a = el.animate([{}, { transform: 'translate3d(0, 9%, 0) scale(.95)', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' })
    a.onfinish = onClose
    a.oncancel = onClose
  }, [onClose, still])
  useBackButton(true, close, true)

  // Открыли касанием — экран вырастает из этой точки (в широком окне история — карточка, там просто появляется).
  const wide = size.w / k > box.w + 1
  const [grow, setGrow] = useState(() => (still || wide ? null : (from ?? tapped())))
  const seed = useRef<HTMLElement>(null)
  // Сцену собираем следом за кадром: круг из-под пальца растёт сразу, а её первая раскладка
  // (крупные кегли шрифта) на медленном телефоне — четверть секунды.
  const [open, setOpen] = useState(!grow)
  useEffect(() => (open ? undefined : afterFrame(() => setOpen(true))), [open])
  useEffect(() => {
    if (!open || !grow) return
    // Фон экрана проявляется поверх круга до 730 мс — тогда круг и страница под ним больше не нужны.
    const t = setTimeout(() => setGrow(null), 800)
    return () => clearTimeout(t)
  }, [open, grow])

  const go = useCallback(
    (step: 1 | -1) =>
      setCut((c) => {
        const i = c.i + step
        return i < 0 || i > last ? c : { i, out: c.i, back: step < 0, n: c.n + 1 }
      }),
    [last],
  )

  /* ---------- Пауза: удержание, свёрнутое приложение ---------- */
  const frozen = useRef<Animation[] | null>(null)
  const freeze = useCallback((on: boolean) => {
    const el = root.current
    if (!el || on === !!frozen.current) return
    if (on) {
      frozen.current = el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
      frozen.current.forEach((a) => a.pause())
    } else {
      frozen.current?.forEach((a) => a.playState === 'paused' && a.play())
      frozen.current = null
    }
  }, [])
  const held = useRef(false)
  const away = useRef(false)
  const settle = useCallback(() => freeze(held.current || away.current), [freeze])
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

  /* ---------- Окно ---------- */
  useLayoutEffect(() => {
    const el = root.current!
    const back = document.activeElement as HTMLElement | null
    hideToast()
    el.focus({ preventScroll: true })
    const dot = seed.current
    if (grow && dot) {
      const R = Math.hypot(Math.max(grow.x, el.clientWidth - grow.x), Math.max(grow.y, el.clientHeight - grow.y)) * 1.04
      Object.assign(dot.style, { left: `${grow.x - R}px`, top: `${grow.y - R}px`, width: `${R * 2}px`, height: `${R * 2}px` })
      dot.animate([{ transform: 'scale(.04)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' })
    } else if (!still) el.animate([{ opacity: 0, transform: 'translate3d(0, 5%, 0) scale(.96)' }, {}], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' })
    const fitIn = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    fitIn()
    const ro = new ResizeObserver(fitIn)
    ro.observe(el)
    const stop = (e: Event) => e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('wheel', stop, { passive: false })
    return () => {
      ro.disconnect()
      el.removeEventListener('touchmove', stop)
      el.removeEventListener('wheel', stop)
      syncTelegramChrome(document.documentElement.classList.contains('dark'))
      if (back?.isConnected) back.focus({ preventScroll: true })
    }
  }, [still])

  // Шапка и нижняя полоса Telegram — в цвет экрана.
  const tone = TONES[toneOf(shots[cut.i])]
  useEffect(() => {
    const wa = tg.webApp
    try {
      wa?.setBackgroundColor(tone[0])
      if (wa?.setBottomBarColor && wa.isVersionAtLeast?.('7.10')) wa.setBottomBarColor(tone[2])
      wa?.setHeaderColor(tone[0])
    } catch {
      /* старый клиент */
    }
  }, [tone])

  /* ---------- Переход: предмет вырастает в экран ---------- */
  useLayoutEffect(() => {
    if (cut.out < 0) return
    const end = () => setCut((c) => (c.n === cut.n ? { ...c, out: -1 } : c))
    const el = wipe.current
    const st = stage.current
    if (still || !el || !st) return end()
    const from = st.querySelector(`[data-shot="${cut.back ? cut.i : cut.out}"] [data-seed]`)
    const area = st.getBoundingClientRect()
    const r = from?.getBoundingClientRect()
    const x = r ? (r.left + r.width / 2 - area.left) / k : box.w / 2
    const y = r ? Math.min(box.h, Math.max(0, (r.top + r.height / 2 - area.top) / k)) : box.h * 0.6
    const R = Math.hypot(Math.max(x, box.w - x), Math.max(y, box.h - y)) * 1.04
    const small = { transform: `scale(${Math.max(0.02, (r ? r.width / 2 / k : 20) / R).toFixed(4)})` }
    const none = { transform: 'none' }
    // Два круга: сперва растёт сам предмет, внутри него догоняет цвет следующего экрана.
    const [skin, ink] = el.children as unknown as HTMLElement[]
    const seed = from?.getAttribute('data-seed')
    for (const c of [skin, ink]) Object.assign(c.style, { left: `${x - R}px`, top: `${y - R}px`, width: `${R * 2}px`, height: `${R * 2}px` })
    skin.style.background = seed ? `radial-gradient(circle at 34% 26%, #fff, ${seed} 46%)` : 'transparent'
    const ms = cut.back ? 440 : 520
    const ease = cut.back ? 'cubic-bezier(.3,0,.2,1)' : 'cubic-bezier(.5,0,.2,1)'
    const zero = { transform: 'scale(0)' }
    ink.animate(cut.back ? [none, { ...zero, offset: 0.8 }, zero] : [zero, { ...zero, offset: 0.2 }, none], { duration: ms, easing: ease, fill: 'both' })
    const move = skin.animate(cut.back ? [{ ...none, opacity: 1 }, { ...small, opacity: 1, offset: 0.84 }, { ...small, opacity: 0 }] : [{ ...small, opacity: 0 }, { opacity: 1, offset: 0.02 }, { ...none, opacity: 1, offset: 0.86 }, { ...none, opacity: 1 }], { duration: ms, easing: ease, fill: 'both' })
    move.onfinish = () => (cut.back ? end() : setTimeout(end, 340))
    return () => {
      move.onfinish = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut.n])

  /* ---------- Полоски ---------- */
  useEffect(() => {
    const bar = bars.current?.children[cut.i]?.firstElementChild
    if (!bar?.animate) return
    const end = cut.i === last
    const a = bar.animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], { duration: end ? 500 : SPAN, fill: 'both' })
    if (!end) a.onfinish = () => go(1)
    if (frozen.current) {
      a.pause()
      frozen.current.push(a)
    }
    return () => {
      a.onfinish = null
      a.cancel()
    }
  }, [cut.i, cut.n, last, go])

  /* ---------- Палец ---------- */
  const touch = useRef<{ x: number; y: number; at: number; id: number; drag: Animation | null; dy: number; v: number; t: number } | null>(null)
  const down = (e: PointerEvent) => {
    if (touch.current || leaving.current || (e.target as Element).closest('.ms-ui, .ms-x')) return
    root.current?.setPointerCapture?.(e.pointerId)
    touch.current = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId, drag: null, dy: 0, v: 0, t: performance.now() }
    held.current = true
    settle()
    // Полоски прячем не сразу: у короткого касания они бы мигали.
    timer.current = window.setTimeout(() => root.current?.setAttribute('data-hold', ''), 220)
  }
  const timer = useRef(0)
  const move = (e: PointerEvent) => {
    const t = touch.current
    if (!t || t.id !== e.pointerId) return
    const dy = e.clientY - t.y
    const el = root.current!
    if (!t.drag && dy > 12 && dy > Math.abs(e.clientX - t.x) * 1.2 && !still) {
      el.setAttribute('data-drag', '')
      t.drag = el.animate([{ transform: 'none' }, { transform: `translate3d(0, ${size.h}px, 0) scale(.8)` }], { duration: 1000, fill: 'both' })
      t.drag.pause()
    }
    const now = performance.now()
    if (now > t.t) t.v = (dy - t.dy) / (now - t.t)
    t.t = now
    t.dy = dy
    if (t.drag) t.drag.currentTime = Math.max(0, Math.min(999, ((dy - 12) / size.h) * 1000))
  }
  const up = (e: PointerEvent) => {
    const t = touch.current
    if (!t || t.id !== e.pointerId) return
    touch.current = null
    clearTimeout(timer.current)
    const el = root.current!
    el.removeAttribute('data-hold')
    const dx = e.clientX - t.x
    const dy = e.clientY - t.y
    held.current = false
    const drop = e.type === 'pointerup' && (dy > 120 || (dy > 40 && t.v > 0.5))
    if (t.drag) {
      const a = t.drag
      if (drop) {
        leaving.current = true
        a.effect?.updateTiming({ duration: 1000 })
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
    if (e.type !== 'pointerup' || t.drag) return
    const quick = performance.now() - t.at < 260
    let step: 1 | -1 | 0 = 0
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) step = dx < 0 ? 1 : -1
    else if (quick && Math.hypot(dx, dy) < 14) step = (e.clientX - el.getBoundingClientRect().left) / size.w < 0.32 ? -1 : 1
    if (step) turn(step)
  }
  const turn = (step: 1 | -1) => {
    if (cut.i + step < 0 || cut.i + step > last) return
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
      const all = [...root.current!.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.disabled && b.getClientRects().length > 0)
      const at = all.indexOf(document.activeElement as HTMLButtonElement)
      const to = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at === all.length - 1 ? 0 : at + 1
      all[to]?.focus()
      e.preventDefault()
    }
  }

  // Следующий экран собран заранее, в покое: касание сразу ведёт в движение, а не в отрисовку.
  const [ready, setReady] = useState(-1)
  useEffect(() => {
    if (cut.out >= 0 || cut.i === last) return
    const t = window.setTimeout(() => setReady(cut.i + 1), 1900)
    return () => clearTimeout(t)
  }, [cut.i, cut.out, last])
  const wait = ready === cut.i + 1 && cut.out < 0 ? ready : -1

  const live = [...new Set([cut.i, cut.out, wait])].filter((i) => i >= 0).sort((a, b) => a - b)
  const done = say('done')
  const share = useMemo(() => ({ done: close, label: done }), [close, done])
  return createPortal(
    <div
      ref={root}
      className="ms dark"
      role="dialog"
      aria-modal="true"
      aria-label={say('label', { m: dayjs(monthStart).format('MMMM YYYY') })}
      tabIndex={-1}
      data-still={still ? '' : undefined}
      data-card={wide ? '' : undefined}
      data-grow={grow ? '' : undefined}
      style={{ background: tone[0] }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      onContextMenu={(e) => e.preventDefault()}
    >
      {grow && <i ref={seed} className="ms-seed" style={{ background: tone[1] }} aria-hidden />}
      <div ref={stage} className="ms-stage" style={{ width: box.w, height: box.h, marginLeft: (-box.w * k) / 2, transform: k < 1 ? `scale(${k})` : undefined }}>
        <ThingDefs />
        <div {...MASK}>
          {(open ? live : []).map((i) => {
            const t = TONES[toneOf(shots[i])]
            const out = i === cut.out
            const top = out === cut.back
            const arrived = i === cut.i && cut.back
            return (
              <section
                key={i}
                data-shot={i}
                className={`ms-scr ${i === wait ? 'is-wait' : top ? 'is-top' : ''} ${arrived ? 'is-still' : ''} ${out ? (cut.back ? 'is-gone' : 'is-out') : ''}`}
                aria-hidden={out || undefined}
              >
                <div
                  className={`ms-bg ${i === cut.i && !cut.back && (cut.n > 0 || grow) && !still ? 'ms-late' : ''}`}
                  style={{ background: `${GLOW[toneOf(shots[i])]}, linear-gradient(${t[0]}, ${t[1]} 52%, ${t[2]})` }}
                />
                <Scene shot={shots[i]} facts={facts} box={box} monthStart={monthStart} share={share} />
              </section>
            )
          })}
          {cut.out >= 0 && !still && (
            <div ref={wipe} className="ms-wipe" key={cut.n} aria-hidden>
              <i />
              <i style={{ background: TONES[toneOf(shots[Math.max(cut.i, cut.out)])][1] }} />
            </div>
          )}
        </div>
        <div className="ms-top" aria-hidden ref={bars}>
          {shots.map((_, i) => (
            <span key={i} className={`ms-bar ${i < cut.i ? 'is-done' : ''}`}>
              <i />
            </span>
          ))}
        </div>
        {cut.i > 0 && <button type="button" className="ms-zone is-prev" aria-label={say('back')} onClick={(e) => e.detail === 0 && turn(-1)} />}
        {cut.i < last && <button type="button" className="ms-zone is-next" aria-label={say('next')} onClick={(e) => e.detail === 0 && turn(1)} />}
        <button type="button" className="ms-x" aria-label={say('close')} onClick={close}>
          <X size={24} strokeWidth={2.4} />
        </button>
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Экраны ---------- */

/** memo: на каждом переходе прежний экран рисовался заново — вместе с укладкой монет. */
const Scene = memo(function Scene({ shot, facts, box, monthStart, share }: { shot: Shot; facts: MonthFact[]; box: Box; monthStart: number; share: { done: () => void; label: string } }) {
  const say = useSay()
  const lang: Lang = useStore((s) => s.lang) === 'en' ? 'en' : 'ru'
  const catName = useCatName()
  const cats = useStore(selectAllCategories)
  const currency = useStore(selectAnalyticsCurrency) as Currency
  const sign = currencySymbol(currency)
  const money = (v: number) => formatMoney(Math.abs(v), currency)
  const nameOf = (id: string) => catName(id, getCategory(id, cats).name)
  /** Встроенные названия посреди фразы — со строчной, свои — как написал человек. */
  const nameIn = (id: string) => (lang === 'ru' && DEFAULT_CATEGORIES.some((c) => c.id === id) ? nameOf(id).toLowerCase() : nameOf(id))
  const { w, h, pad } = box
  const room = w - pad * 2
  const low = h < 640
  const m = month(monthStart)
  const side: CSSProperties = { paddingInline: pad }
  /** Голос экрана — фраза целиком: россыпь лент и подписей диктору не нужна. */
  const frame = (spoken: string, copy: ReactNode, art: ReactNode) => (
    <>
      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>
      <div className="ms-art" aria-hidden>
        {art}
      </div>
      {copy}
    </>
  )

  switch (shot.kind) {
    case 'total': {
      const sum = money(shot.spent)
      // Покупки — как в «Покупках» на вкладке: регулярные платежи отдельно.
      const part = (what: 'buy' | 'bill', n: number) => `${n}\u00A0${word(lang, what, n)}`
      const got = shot.count - shot.bills
      const buys = !shot.bills ? part('buy', got) : !got ? part('bill', shot.bills) : say('and', { a: part('buy', got), b: part('bill', shot.bills) })
      const s = low ? 24 : 28
      return frame(
        `${cap(m)} ${say('total_a')} ${sum} ${say('total_b', { n: buys })}`,
        <div className="ms-copy is-head" style={{ ...side, gap: low ? 0 : 4 }} aria-hidden>
          <Word text={cap(m)} size={fit(cap(m), room, low ? 78 : 104)} at={0.16} />
          <Line size={s} at={0.3}>
            {say('total_a')}
          </Line>
          <Roll text={sum} size={fitSum(sum, room, low ? 60 : 78)} at={0.3} />
          <Line size={fit(say('total_b', { n: got ? part('buy', got) : buys }), room, s)} at={0.5}>
            {say('total_b', { n: buys })}
          </Line>
        </div>,
        <TotalArt box={box} count={shot.count} sign={sign} />,
      )
    }

    case 'change': {
      const now = shot.prev + shot.diff
      const was = inMonth(lang, shot.prevStart)
      const same = alike(now, shot.prev)
      const tail = say(shot.diff > 0 ? 'more' : 'less', { m: was })
      const head = say('on', { v: money(shot.diff) })
      const d = shot.driver && !same ? shot.driver : null
      const cat = d ? getCategory(d.categoryId, cats) : null
      return frame(
        same ? say('same', { m: was }) : `${head} ${tail}${d ? `. ${nameOf(d.categoryId)}: ${d.delta > 0 ? '+' : '−'}${money(d.delta)}` : ''}`,
        <div className="ms-copy is-head" style={{ ...side, gap: 2 }} aria-hidden>
          {same ? (
            <Line size={low ? 40 : 50} at={0.24}>
              {say('same', { m: was })}
            </Line>
          ) : (
            <>
              <Line size={fit(head, room - 30, low ? 46 : 58)} at={0.24}>
                {head}
              </Line>
              <Line size={low ? 27 : 33} at={0.34}>
                {tail}
              </Line>
            </>
          )}
        </div>,
        <ChangeArt
          box={box}
          now={now}
          prev={shot.prev}
          driver={d ? { color: d.color, icon: cat!.icon, delta: d.delta } : null}
          labels={{ prev: month(shot.prevStart), prevSum: money(shot.prev), now: m, nowSum: money(now), who: d ? nameOf(d.categoryId) : '', whoSum: d ? `${d.delta > 0 ? '+' : '−'}${money(d.delta)}` : '' }}
        />,
      )
    }

    case 'top': {
      const list = shot.list.slice(0, 4)
      const size = low ? 38 : 48
      return frame(
        `${say('top', { m })}: ${list.map((c) => `${nameIn(c.categoryId)} ${money(c.amount)}`).join(', ')}`,
        <div className="ms-copy is-head" style={side} aria-hidden>
          <Line size={size} at={0.24} style={{ maxWidth: w * 0.72 }}>
            {say('top', { m })}
          </Line>
        </div>,
        <TopArt box={box} from={Math.round(low ? h * 0.33 : h * 0.3)} list={list.map((c) => ({ name: nameOf(c.categoryId), sum: money(c.amount), color: c.color, icon: c.icon, amount: c.amount }))} />,
      )
    }

    case 'biggest': {
      const at = parseDay(shot.tx.date)
      const cat = getCategory(shot.tx.categoryId, cats)
      const name = shot.tx.note?.trim() || nameOf(shot.tx.categoryId)
      const sum = money(shot.tx.amount)
      const peak = at === shot.peakDay ? say('peak_same', { v: money(shot.peakAmount) }) : say('peak', { d: formatDay(shot.peakDay).replace(' ', '\u00A0'), v: money(shot.peakAmount) })
      const [a, b] = formatDay(at).split(' ')
      return frame(
        `${say('biggest')}: ${name}, ${sum}, ${formatDay(at)}. ${peak}`,
        <div className="ms-copy is-foot" style={{ ...side, gap: low ? 8 : 12 }} aria-hidden>
          <Line size={fit(say('biggest').split(' ', 2).join(' '), room, low ? 36 : 48)} at={0.24}>
            {say('biggest')}
          </Line>
          <Line size={low ? 18 : 21} at={0.36} style={{ letterSpacing: '-0.02em', lineHeight: 1.25 }}>
            {peak}
          </Line>
        </div>,
        <BiggestArt box={box} color={shot.color} icon={cat.icon} name={glue(name)} sum={sum} day={lang === 'en' ? { n: b, month: a } : { n: a, month: b }} />,
      )
    }

    case 'habit': {
      const { habit } = shot
      const line = say('habit', { n: `${habit.count}\u00A0${word(lang, 'time', habit.count)}`, m, v: money(habit.total).replace(/ /g, '\u00A0') })
      const long = habit.title.length > 14
      const size = long ? (low ? 34 : 42) : fit(habit.title, room - 30, low ? 64 : 86)
      return frame(
        `${habit.title}: ${line}`,
        <div className="ms-copy is-head" style={{ ...side, gap: 6 }} aria-hidden>
          <Line size={size} at={0.22} className="ms-clip" style={{ maxWidth: room - 24 }}>
            {glue(habit.title)}
          </Line>
          <Line size={low ? 22 : 26} at={0.34} style={{ letterSpacing: '-0.025em', lineHeight: 1.18 }}>
            {line}
          </Line>
        </div>,
        <HabitArt
          box={box}
          from={low ? h * 0.36 : h * 0.33}
          count={habit.count}
          kind={thingOf(habit.title, habit.categoryId)}
          color={shot.color}
          icon={getCategory(habit.categoryId, cats).icon}
        />,
      )
    }

    case 'free':
      return <Free shot={shot} box={box} monthStart={monthStart} frame={frame} lang={lang} side={side} text={say('free')} />

    case 'budget': {
      const rest = shot.budget - shot.spent
      const head = say(rest > 0 ? 'budget_left' : rest < 0 ? 'budget_over' : 'budget_even', { v: money(rest) })
      return frame(
        head,
        <div className="ms-copy is-head" style={side} aria-hidden>
          <Line size={low ? 38 : 48} at={0.24} style={{ maxWidth: room - 20 }}>
            {head}
          </Line>
        </div>,
        <BudgetArt box={box} budget={shot.budget} spent={shot.spent} line={say('budget_line', { v: money(shot.budget) })} sum={money(shot.spent)} />,
      )
    }

    default: {
      const left = shot.kind === 'left' ? shot : null
      const top = facts.find((f) => f.kind === 'top') as Of<'top'> | undefined
      const habit = facts.find((f) => f.kind === 'habit') as Of<'habit'> | undefined
      const big = left ? money(left.left) : ''
      const s = low ? 24 : 29
      const words = !left ? say('left_none', { m }) : left.left > 0 ? say('left', { v: money(left.income) }) : left.left < 0 ? say('left_over') : say('left_even')
      return frame(
        !left || left.left === 0 ? words : left.left > 0 ? `${words} ${big}` : `${say('on', { v: big })} ${words}`,
        <>
          <div className="ms-copy is-head is-mid" style={{ ...side, gap: low ? 0 : 4 }} aria-hidden>
            {!left || left.left === 0 ? (
              <Line size={low ? 40 : 50} at={0.24}>
                {words}
              </Line>
            ) : left.left > 0 ? (
              <>
                <Line size={s} at={0.24}>
                  {words}
                </Line>
                <Roll text={big} size={fitSum(big, room, low ? 58 : 74)} at={0.3} />
              </>
            ) : (
              <>
                <Line size={fit(say('on', { v: big }), room, low ? 48 : 62)} at={0.24}>
                  {say('on', { v: big })}
                </Line>
                <Line size={s} at={0.34}>
                  {words}
                </Line>
              </>
            )}
          </div>
          <div className="ms-ui ms-end" style={{ paddingInline: pad }}>
            <StoryShare monthStart={monthStart} dark className="!bg-white !py-[13px] !text-[16px] !text-[#1A1048]" />
            <button type="button" className={`press-soft ms-done ${canShareToStory() ? '' : 'is-main'}`} onClick={share.done}>
              {share.label}
            </button>
          </div>
        </>,
        <FinalArt
          box={box}
          coin={left ? left.left / Math.max(1, left.income) : 0.4}
          sign={sign}
          hills={(top?.list ?? []).slice(0, 3).map((c) => c.color)}
          habit={habit ? { kind: thingOf(habit.habit.title, habit.habit.categoryId), color: habit.color, icon: getCategory(habit.habit.categoryId, cats).icon } : null}
          hasReceipt={facts.some((f) => f.kind === 'biggest')}
        />,
      )
    }
  }
})

function Free({ shot, box, monthStart, frame, lang, side, text }: { shot: Of<'free'>; box: Box; monthStart: number; frame: (s: string, c: ReactNode, a: ReactNode) => ReactNode; lang: Lang; side: CSSProperties; text: string }) {
  const transactions = useStore(activeTransactions)
  const low = box.h < 640
  // Сами дни: рисуем числами, только если сошлось с фактом.
  const keys = useMemo(() => {
    const busy = new Set<number>()
    for (const t of transactions) if (t.type === 'expense' && !t.adjust) busy.add(Math.round((parseDay(t.date) - monthStart) / 864e5))
    const out = new Set<number>()
    for (let i = 0; i < shot.of; i++) if (!busy.has(i)) out.add(i)
    return out.size === shot.days ? out : null
  }, [transactions, monthStart, shot])
  const n = String(shot.days)
  const days = word(lang, 'day', shot.days)
  return frame(
    `${n} ${days} ${text}`,
    <div className="ms-copy is-foot" style={side} aria-hidden>
      <div className="flex items-end" style={{ gap: low ? 10 : 14 }}>
        <Roll text={n} size={low ? 116 : 168} at={0.2} className="ms-huge" />
        <Line size={low ? 34 : 46} at={0.34} style={{ paddingBottom: low ? 14 : 22 }}>
          {days}
        </Line>
      </div>
      <Line size={low ? 27 : 34} at={0.32}>
        {text}
      </Line>
    </div>,
    <FreeArt box={box} from={low ? 66 : box.h * 0.115} of={shot.of} first={(new Date(monthStart).getDay() + 6) % 7} keys={keys} count={shot.days} />,
  )
}

/* ---------- Стенд ---------- */

/** История ноября 2026. Адрес: scr — с какого экрана, fx — выдуманный случай (over, less, noincome, minus, million, long, few, budget, token). */
export function StoryBlock() {
  const [q] = useState(() => new URLSearchParams(location.search))
  const monthStart = new Date(2026, 10, 1).getTime()
  const [open, setOpen] = useState(true)
  const facts = useMemo(() => fixture(q.get('fx') ?? '', monthStart) ?? selectMonthStory(useStore.getState(), monthStart) ?? fixture('base', monthStart)!, []) // eslint-disable-line react-hooks/exhaustive-deps
  const shots = direct(facts)
  // Стенд — не Telegram: показать кнопку «Поделиться» (без share=0).
  if (tg.webApp && q.get('share') !== '0') tg.webApp.shareToStory ??= () => {}
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Итоги ноября
      </button>
      {open && shots && <Player shots={shots} facts={facts} monthStart={monthStart} start={+(q.get('scr') ?? 0)} from={q.get('tap') ? { x: +q.get('tap')!.split(',')[0], y: +q.get('tap')!.split(',')[1] } : undefined} onClose={() => setOpen(false)} />}
    </div>
  )
}

/** Дни без трат по самим записям стенда. */
const quiet = (m: number) => {
  const busy = new Set(useStore.getState().transactions.filter((t) => t.type === 'expense').map((t) => Math.round((parseDay(t.date) - m) / 864e5)))
  return Array.from({ length: 30 }, (_, i) => i).filter((i) => !busy.has(i)).length
}

function fixture(fx: string, monthStart: number): MonthFact[] | null {
  if (!fx) return null
  const k = fx === 'million' ? 137.4137 : 1
  const v = (n: number) => Math.round(n * k)
  const day = (n: number) => monthStart + (n - 1) * 864e5
  const c = (id: string, amount: number, spent: number) => {
    const cat = getCategory(id)
    return { categoryId: id, color: cat.color, icon: cat.icon, amount: v(amount), share: (amount / spent) * 100 }
  }
  const spent = 74248
  const note = fx === 'long' ? 'Зимние ботинки на меху и пропитка от воды для всей семьи, магазин у дома' : 'Куртка'
  const tx = { id: 'x', type: 'expense' as const, amount: v(fx === 'long' ? 5890.45 : 5890), categoryId: 'clothes', date: new Date(day(14) + 5e7).toISOString(), note, currency: 'RUB' as const }
  const over = fx === 'over' || fx === 'budget'
  const all: MonthFact[] = [
    { kind: 'total', spent: v(spent), count: fx === 'few' ? 5 : 62, bills: fx === 'few' ? 0 : fx === 'long' ? 11 : 3, days: 30 },
    fx === 'less'
      ? { kind: 'change', diff: v(-13600), prev: v(87848), prevStart: day(-30), driver: { categoryId: 'cafe', color: '#F4A261', delta: v(-9200) } }
      : { kind: 'change', diff: v(11948), prev: v(62300), prevStart: day(-30), driver: fx === 'nodriver' ? null : { categoryId: 'clothes', color: '#B48EAD', delta: v(8720) } },
    { kind: 'top', list: [c('home', 32000, spent), c('food', 17760, spent), c('cafe', 9208, spent), c('fun', 6549, spent)] },
    { kind: 'biggest', tx, color: '#B48EAD', peakDay: day(fx === 'long' ? 14 : 21), peakAmount: v(8412) },
    { kind: 'habit', habit: { key: 'h', title: fx === 'long' ? 'Обед в столовой на первом этаже' : fx === 'token' ? 'Зал' : 'Кофе', count: fx === 'million' ? 31 : 14, days: 12, total: v(4312), categoryId: fx === 'token' ? 'sport' : 'cafe' }, color: fx === 'token' ? '#7BC47F' : '#F4A261' },
    over ? { kind: 'budget', budget: 70000, spent: fx === 'over' ? 78940 : 61240 } : { kind: 'free', days: quiet(monthStart), of: 30 },
    { kind: 'left', income: v(130000), spent: v(spent), left: v(fx === 'minus' ? -8300 : 130000 - spent) },
  ]
  if (fx === 'noincome') return all.filter((f) => f.kind !== 'left')
  if (fx === 'few') return [all[0], all[2]]
  if (fx === 'over' || fx === 'budget') return all.filter((f) => f.kind !== 'biggest')
  return fx === 'free' ? all.filter((f) => f.kind !== 'biggest') : all
}
