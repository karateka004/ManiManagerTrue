/**
 * Движение приложения — одна таблица. Отсюда берут числа и код (шторка, нажатие,
 * листание, капля), и CSS: styles/motion-tokens.css собирается из неё
 * (`node scripts/motion-css.mjs`, сверяет lint). Крутит её «Мастерская движения»
 * (components/motion/Lab, у владельца и в сборке-предпросмотре).
 *
 * Любое движение — ход пружины, уложенный в `ms`:
 *   k — упругость: 5 идёт ровно, 14 почти сразу у цели и мягко садится;
 *   b — перелёт: 0 — без него, 0,4 — заметно проскакивает и возвращается;
 *   s — резкость старта: 0 — трогается плавно, 1 — сразу на полной скорости;
 *   d — ход: пиксели сдвига, у нажатия — глубина, у капли — вытягивание (1 = как задумано);
 *   ease — та же кривая для CSS, где перелёта нет.
 *
 * На экран пружина уходит готовыми ключевыми кадрами (`springFrames`): их ведёт
 * композитор и в Chromium, и в WebKit. Кривую `linear()` с точками и перелёт в
 * cubic-bezier WebKit считает главным потоком — такое движение встаёт, пока
 * отрисовывается экран.
 */
export interface Move {
  ms: number
  k: number
  b?: number
  s?: number
  d?: number
  ease?: readonly [number, number, number, number]
}

const OUT = [0.16, 1, 0.3, 1] as const

export const MOTION = {
  /** Шторка: выезд, уход, возврат после перетаскивания. */
  sheetIn: { ms: 400, k: 8.6 } as Move,
  sheetOut: { ms: 340, k: 8, s: 0.35 } as Move,
  sheetBack: { ms: 400, k: 9.1, b: 0.08 } as Move,
  /** Вкладка нажатием на панель; под-экран вглубь и назад. */
  tab: { ms: 200, k: 8.75, s: 0.75, d: 12, ease: OUT } as Move,
  deep: { ms: 260, k: 8.75, s: 0.75, d: 20, ease: OUT } as Move,
  back: { ms: 240, k: 8.75, s: 0.75, d: 16, ease: OUT } as Move,
  /** Доводка экранов после листания пальцем. */
  swipe: { ms: 360, k: 9 } as Move,
  /** Капля нижней панели. */
  capsule: { ms: 360, k: 5, d: 1, ease: [0.25, 0.1, 0.35, 1] } as Move,
  /** Нажатие: d — глубина обычной кнопки (0,03 = до 97 %). */
  press: { ms: 300, k: 6, b: 0.32, s: 0.7, d: 0.03 } as Move,
  /** Каскад строк, тост, барабаны цифр, складки, плашка переключателя. */
  rise: { ms: 360, k: 8.75, s: 0.75, d: 8, ease: OUT } as Move,
  toast: { ms: 240, k: 8.75, s: 0.75, d: 16, ease: OUT } as Move,
  odo: { ms: 450, k: 8.75, s: 0.75, ease: OUT } as Move,
  fold: { ms: 360, k: 8.75, s: 0.75, ease: OUT } as Move,
  pill: { ms: 240, k: 8.75, s: 0.75, ease: OUT } as Move,
}
export type MoveId = keyof typeof MOTION

/** Замедление для разглядывания (Мастерская): 1 — как есть, 0,1 — вдесятеро медленнее. */
export const speed = { rate: 1 }

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Ход пружины: доля времени 0…1 → доля пути (0 → 1, с перелётом — больше единицы).
 * `v` — начальная скорость, путей за всё время: её передаёт палец.
 */
export function spring(m: Move, v = (m.s ?? 0) * m.k): (u: number) => number {
  const z = 1 - (m.b ?? 0)
  const w = m.k * Math.sqrt(Math.max(0, 1 - z * z))
  const x = (u: number) => {
    const wave = w ? Math.cos(w * u) + ((z * m.k - v) / w) * Math.sin(w * u) : 1 + (m.k - v) * u
    return 1 - Math.exp(-z * m.k * u) * wave
  }
  // К концу времени пружина не доходит долю процента — добираем ровным хвостиком.
  const rest = 1 - x(1)
  return (u) => (u >= 1 ? 1 : x(u) + rest * u)
}

/** Шаг ключевых кадров, мс: между ними композитор идёт по прямой, глаз углов не видит. */
const STEP = 12

export interface Glide {
  anims: Animation[]
  ms: number
  /** Где элемент сейчас и с какой скоростью (в тех же единицах, что from и to; скорость — в секунду). */
  now: () => { x: number; v: number }
  stop: () => void
}

/**
 * Проехать от `from` до `to` пружиной `m` с начальной скоростью `v` (единиц в секунду).
 * `parts` — что двигать и как превратить положение в стиль. Стиль конца ставь
 * элементу сам до вызова: анимация снимется — он уже на месте, без мигания.
 * `clip` — за цель не заезжать: движение кончается, как только она достигнута.
 */
export function glide(
  parts: [Element, (x: number) => Keyframe][],
  from: number,
  to: number,
  m: Move,
  v = 0,
  clip = false,
  done?: () => void,
): Glide {
  const way = to - from || 1e-6
  const at = spring(m, v ? (v * m.ms) / 1000 / way : undefined)
  const n = Math.ceil(m.ms / STEP)
  const xs = [from]
  for (let i = 1; i <= n; i++) {
    const p = at(i / n)
    const end = clip && p > 0.998
    xs.push(end ? to : from + way * p)
    if (end) break
  }
  const last = xs.length - 1
  const ms = (m.ms * last) / n
  const anims = parts.map(([el, style]) => {
    const a = el.animate(xs.map(style), { duration: ms })
    a.playbackRate = speed.rate
    return a
  })
  let over = false
  const finish = () => {
    if (over) return
    over = true
    clearTimeout(timer)
    done?.()
  }
  anims[0].onfinish = finish
  // Свёрнутый мини-апп кадров не рисует, и конец анимации не придёт — заканчиваем сами.
  const timer = setTimeout(finish, ms / speed.rate + 120)
  return {
    anims,
    ms,
    now: () => {
      const t = Math.min(ms, Number(anims[0].currentTime ?? 0)) / m.ms
      const x = (u: number) => from + way * at(Math.min(1, u))
      return { x: x(t), v: ((x(t + 0.01) - x(t)) / (0.01 * m.ms)) * 1000 }
    },
    stop: () => {
      over = true
      clearTimeout(timer)
      for (const a of anims) a.cancel()
    },
  }
}

/* ---------- Нажатие ----------
   Одно на всё приложение: .press, .press-soft (широкое), .press-icon (круглое).
   Не `:active` в CSS: короткое касание длится 40–60 мс, и кнопка не успевала
   просесть — нажатие было не видно. Здесь она всегда доходит до дна и только
   потом отпускается с пружиной; палец поехал (прокрутка) — возвращается сразу.
   `scale`, а не `transform`: свой transform кнопки не сбивается. */
const DOWN = 90
/**
 * На прокручиваемом листе ждём: палец мог коснуться ради прокрутки, и кнопки под ним
 * дёргались бы на каждом её начале (iOS делает так же). Клавиатура и шапки — сразу.
 */
const WAIT = 50
const SCROLLS = '.tab-panel,.overflow-y-auto'
const DEPTH = { 'press-soft': 0.5, 'press-icon': 2.3, press: 1 }
/** Кнопки, которые сейчас ведёт анимация: где они в эту минуту. */
const pressed = new WeakMap<Element, { a: Animation; now: () => number }>()

/**
 * Продавить кнопку. Возвращает «отпустить» (true — без пружины: жест оказался прокруткой).
 *
 * Дно и пружина — одна анимация: короткое касание проигрывает её целиком, без единой
 * правки по дороге (каждый её запуск — новая сборка слоёв). Держат дольше — ставим на
 * паузу на дне. Второй анимации рядом быть не должно: две на одном свойстве Chromium
 * ведёт главным потоком.
 */
export function pressIn(el: Element): (cancelled?: boolean) => void {
  const m = MOTION.press
  let k = 1
  for (const [cls, v] of Object.entries(DEPTH)) if (el.classList.contains(cls)) k = v
  const low = 1 - (m.d ?? 0) * k
  const back = spring(m)
  /** Ход `at(мс)` длиной `ms`; прежний ход этой кнопки снимается. */
  const ride = (at: (ms: number) => number, ms: number) => {
    const n = Math.ceil(ms / STEP)
    const a = el.animate({ scale: Array.from({ length: n + 1 }, (_, i) => at((ms * i) / n)) }, { duration: ms })
    a.playbackRate = speed.rate
    pressed.get(el)?.a.cancel()
    pressed.set(el, { a, now: () => at(Number(a.currentTime ?? 0)) })
    a.onfinish = () => pressed.get(el)?.a === a && pressed.delete(el)
    return a
  }
  // Нажали снова, пока отпружинивала, — от того места, где она сейчас.
  const from = pressed.get(el)?.now() ?? 1
  const a = ride(
    (ms) => (ms < DOWN ? from + (low - from) * (1 - (1 - ms / DOWN) ** 3) : low + (1 - low) * back((ms - DOWN) / m.ms)),
    DOWN + m.ms,
  )
  const hold = setTimeout(() => {
    a.pause()
    a.currentTime = DOWN
  }, (DOWN - 5) / speed.rate)
  return (cancelled) => {
    clearTimeout(hold)
    if (cancelled) {
      const x = pressed.get(el)?.now() ?? 1
      ride((ms) => x + ((1 - x) * ms) / DOWN, DOWN)
    } else if (a.playState === 'paused') a.play()
  }
}

const ENDS = ['pointerup', 'pointercancel', 'pointermove'] as const

/** Слушать нажатия во всём документе (main.tsx, один раз). */
export function startPress() {
  // Старый webview не знает отдельного `scale` — там остаётся `:active` (styles/motion.css).
  if (!CSS.supports('scale', '1') || !Element.prototype.animate) return
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as Element | null)?.closest?.('.press,.press-soft,.press-icon')
      if (!el || !e.isPrimary || el.matches(':disabled') || reducedMotion()) return
      let up: ReturnType<typeof pressIn> | null = null
      const go = () => { up = pressIn(el) }
      const timer = e.pointerType !== 'mouse' && el.closest(SCROLLS) ? setTimeout(go, WAIT) : void go()
      const end = (q: PointerEvent) => {
        if (q.type === 'pointermove' && Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) < 10) return
        for (const t of ENDS) removeEventListener(t, end, true)
        clearTimeout(timer)
        const tap = q.type === 'pointerup'
        if (!up && tap) go()
        up?.(!tap)
      }
      for (const t of ENDS) addEventListener(t, end, true)
    },
    { capture: true, passive: true },
  )
}
