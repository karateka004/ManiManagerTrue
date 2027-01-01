import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import clsx from 'clsx'
import { hapticSelect, lockVerticalSwipes } from '../../lib/telegram'
import { useT } from '../../lib/i18n'
import { useBackButton } from '../../lib/useBackButton'
import { hideToast } from '../../lib/toast'
import { MOTION, glide, reducedMotion, type Glide, type Move } from '../../lib/motion'

interface Props {
  open: boolean
  onClose: () => void
  children: ReactNode
  /** Доп. классы листа (фон, высота). */
  className?: string
  /**
   * 'scroll' — прокручивается весь лист (по умолчанию);
   * 'flex' — лист колонкой, прокрутку держит сам контент (шапка и вкладки стоят).
   */
  layout?: 'scroll' | 'flex'
  /** Слой: затемнение на z, лист на z+1. Шторка операции — 50, редактор категорий — 60. */
  z?: number
  /** Потолок высоты листа. */
  maxHeight?: string
  /** Фиксированная высота (чат ассистента). */
  height?: string
  /** Заголовок: если задан, шапка со «×» рисуется сама. */
  title?: ReactNode
  subtitle?: ReactNode
  /** Нижний отступ под контентом, px (поверх safe-area); null — без отступа
      (у шторки своя нижняя панель, которая сама учитывает safe-area). */
  padBottom?: number | null
}

/**
 * Отпустили лист: закрываем, если он ушёл бы вниз дальше CLOSE_OFFSET, проехав ещё
 * COAST секунд с той же скоростью. Медленно утянул на 110 px — закрылся; коротко бросил
 * со 650 px/с — тоже; утянул далеко, но бросил обратно вверх — передумал.
 */
const CLOSE_OFFSET = 110
const COAST = 0.15
/** Насколько лист поддаётся вверх (резина), px: к этому пределу он только стремится. */
const RUBBER = 90

/**
 * Лист под пальцем ведём приостановленной анимацией: инлайновый `transform` Chromium
 * встречает пересборкой слоёв на каждом кадре (1,5–5 мс под CPU ×4), а у анимации
 * меняется одно число. WebKit анимацию на паузе пересоздаёт при каждой перемотке —
 * ему остаётся стиль (так же устроено листание вкладок, lib/swipeEngine).
 */
const SCRUB = /Chrome\/\d/.test(navigator.userAgent)
/** Ход этой анимации: положения от −0,25 до 1. */
const LO = -0.25
const HALF = 1000

type Drag = (e: ReactPointerEvent) => void
const DragCtx = createContext<Drag | null>(null)

/**
 * Начать перетаскивание листа с этого элемента — для собственных шапок
 * шторок (`onPointerDown={useSheetDrag()}`). Вне шторки — undefined.
 */
export function useSheetDrag(): Drag | undefined {
  return useContext(DragCtx) ?? undefined
}

/**
 * Общая нижняя шторка: затемнение + лист снизу с «ручкой».
 *
 * Одна на всё приложение. Положение листа — одно число: 0 — открыт, 1 — ушёл за
 * нижний край. Затемнение всегда считается из него же, поэтому оно вместе с листом
 * едет при открытии, под пальцем и при уходе.
 *
 * Лист можно схватить в любой момент, в том числе на лету: он останавливается под
 * пальцем там, где был. Отпустил — дальше едет с той скоростью, с какой вёл палец
 * (lib/motion, пружина с начальной скоростью), без остановки на полпути. Вверх лист
 * тянется резиной. Тянуть можно за ручку, шапку и за само содержимое, когда оно
 * прокручено доверху (касанием); где жест вниз — свой, стоит `data-sheet-nodrag`.
 *
 * Движение — WAAPI готовыми кадрами, transform и opacity: идёт на композиторе и не
 * стоит, пока главный поток занят монтажом содержимого или записью операции. Стиль
 * элемента при этом сразу конечный: анимация снялась или не запустилась (свёрнутый
 * webview) — лист всё равно на месте.
 */
export function BottomSheet(props: Props) {
  const { open } = props
  // Закрытая шторка живёт, пока не уедет, — с тем содержимым, с каким закрывалась:
  // вызывающий к этому времени уже мог убрать свои данные.
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)
  const last = useRef(props)
  if (open) last.current = props
  if (!open && !present) return null
  return <Sheet {...(open ? props : last.current)} open={open} onClose={props.onClose} onGone={() => setPresent(false)} />
}

/** Положение → стили листа и затемнения. */
const place = (x: number) => `translateY(${+(x * 100).toFixed(3)}%)`
const dim = (x: number) => +Math.min(1, Math.max(0, 1 - x)).toFixed(4)

function Sheet({
  open,
  onClose,
  onGone,
  children,
  className,
  layout = 'scroll',
  z = 40,
  maxHeight = '94vh',
  height,
  title,
  subtitle,
  padBottom = 16,
}: Props & { onGone: () => void }) {
  const slide = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const openedAt = useRef(0)
  const panel = useRef<HTMLDivElement>(null)
  // За время жеста вызывающий мог перерисоваться — закрываем его свежим onClose.
  const live = useRef({ onClose, onGone, open })
  useLayoutEffect(() => { live.current = { onClose, onGone, open } })
  // До показа, не после: касание успевало попасть на фон раньше обычного эффекта и закрывало шторку.
  useLayoutEffect(() => { if (open) openedAt.current = performance.now() }, [open])

  // Движение листа — вне состояния React: ни кадр, ни касание его не перерисовывают.
  const [ctl] = useState(() => {
    /** Где лист стоит (когда не едет) и что его ведёт. */
    let x = 1
    let run: Glide | null = null
    let held: Animation[] = []
    let drop: (() => void) | null = null

    const rest = (at: number) => {
      x = at
      if (slide.current) slide.current.style.transform = place(at)
      if (shade.current) shade.current.style.opacity = String(dim(at))
    }
    const free = () => {
      for (const a of held) a.cancel()
      held = []
    }
    /** Остановить на месте. Возвращает скорость, с какой ехал. */
    const halt = () => {
      if (!run) return 0
      const { x: at, v } = run.now()
      run.stop()
      run = null
      rest(at)
      return v
    }
    const go = (to: 0 | 1, m: Move, v: number, done?: () => void) => {
      const el = slide.current
      if (!el) return
      const from = x
      rest(to)
      free()
      if (reducedMotion() || !el.animate) {
        // «Меньше движения»: лист встаёт сразу, проявляется и гаснет только затемнение.
        const a = shade.current?.animate?.({ opacity: [dim(from), dim(to)] }, { duration: 200 })
        if (a && done) a.onfinish = done
        else done?.()
        return
      }
      const finish = () => {
        run = null
        done?.()
      }
      run = glide(
        [
          [el, (p) => ({ transform: place(p) })],
          [shade.current!, (p) => ({ opacity: dim(p) })],
        ],
        from,
        to,
        m,
        v,
        to === 1,
        finish,
      )
    }
    /** Под палец. */
    const lead = (at: number) => {
      const el = slide.current
      if (!el || !shade.current) return
      if (!SCRUB || !el.animate) {
        rest(at)
        return
      }
      x = at
      if (!held.length) {
        const zero = -LO / (1 - LO)
        held = [
          el.animate({ transform: [place(LO), place(1)] }, { duration: HALF * 2, fill: 'both' }),
          shade.current.animate({ opacity: [1, 1, 0], offset: [0, zero, 1] }, { duration: HALF * 2, fill: 'both' }),
        ]
        for (const a of held) a.pause()
      }
      for (const a of held) a.currentTime = (HALF * 2 * (at - LO)) / (1 - LO)
    }

    /**
     * Палец взялся за лист в точке y (экранные px). `move`/`end` — его путь.
     * `slop` — сколько пройти, прежде чем лист тронется.
     */
    const grab = (y0: number, t0: number, slop: number) => {
      drop?.()
      const flying = run !== null
      halt()
      const size = slide.current?.offsetHeight || 1
      let from: number | null = flying ? x * size : null
      let base = y0
      let last = y0
      const path = [{ y: x * size, t: t0 }]
      const self = {
        move: (y: number, t: number, moved: number) => {
          if (from === null) {
            if (moved < slop) return
            from = x * size
            base = y
          }
          last = y
          const d = from + y - base
          lead(d >= 0 ? Math.min(1, d / size) : (-RUBBER * (1 - 1 / ((-d * 0.4) / RUBBER + 1))) / size)
          path.push({ y: x * size, t })
        },
        end: (t: number) => {
          drop = null
          if (from === null) return
          // Скорость листа — по последним 100 мс пути. Жест короче — не бросок: дрогнувшее
          // касание вкладки «Доход» на шапке — это 5 px за 8 мс, те же 650 px/с.
          // Палец остановился и подождал — передумал: пауза тоже в пути.
          path.push({ y: x * size, t })
          const b = path[path.length - 1]
          const a = path.filter((p) => b.t - p.t > 100).pop()
          const v = a ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0
          // Поймали на лету и не потянули вниз (касание шапки, пока лист выезжает) — не закрытие.
          if ((last > base || v > 0) && x * size + v * COAST > CLOSE_OFFSET) {
            hapticSelect()
            thrown = v / size
            live.current.onClose()
            // Вызывающий оставил шторку открытой — лист возвращается сам.
            requestAnimationFrame(() => {
              if (live.current.open && !run && x > 0) go(0, MOTION.sheetBack, 0)
            })
          } else go(0, MOTION.sheetBack, v / size)
        },
      }
      return self
    }
    /** Скорость броска, которым закрыли, — её продолжит уход. */
    let thrown = 0

    return {
      go,
      halt,
      grab,
      takeThrow: () => {
        const v = thrown
        thrown = 0
        return v
      },
      setDrop: (fn: (() => void) | null) => { drop = fn },
      /** Закрыли, пока палец на листе («Назад»): дальше он листа не ведёт. */
      letGo: () => {
        drop?.()
        drop = null
      },
      stop: () => {
        drop?.()
        halt()
        free()
      },
    }
  })

  useLayoutEffect(() => {
    if (open) ctl.go(0, MOTION.sheetIn, ctl.halt())
    else {
      ctl.letGo()
      const flying = ctl.halt()
      const v = ctl.takeThrow() || Math.max(0, flying)
      ctl.go(1, MOTION.sheetOut, v, () => live.current.onGone())
    }
  }, [open, ctl])
  useEffect(() => () => ctl.stop(), [ctl])

  // Системная «Назад» Telegram закрывает верхнюю шторку.
  useBackButton(open, onClose, true)

  // Пока шторка открыта, вертикальный свайп Telegram (сворачивание мини-аппа)
  // выключен: иначе жест «закрыть шторку» сворачивал бы всё приложение.
  // Зависимость — только open: onClose у вызывающих часто новая функция на
  // каждый рендер, и эффект снимал бы и ставил блокировку на каждый ввод.
  // Escape закрывает верхнюю шторку через стопку «Назад» (useBackButton).
  useEffect(() => {
    if (!open) return
    // Тост лежит над шторками (z-90) ровно там, где у шторки операции
    // клавиатура: «Отменить» прошлой записи ловил бы нажатие по клавишам.
    hideToast()
    return lockVerticalSwipes()
  }, [open])

  // Клавиатура (компьютер, диктор): Tab ходит по кругу внутри верхней шторки, а не по
  // странице под ней. Открыли с клавиатуры — фокус переходит в лист и потом обратно;
  // касания фокус не трогают.
  useEffect(() => {
    const el = panel.current
    if (!open || !el) return
    const from = document.activeElement as HTMLElement | null
    const keys = from !== document.body && !!from?.matches(':focus-visible') && !el.contains(from)
    // tabindex — только на этот случай: с ним лист забирал бы фокус у каждого касания мимо поля,
    // и страница рисовалась заново на каждом кадре (набор суммы — в полтора раза дороже).
    if (keys) {
      el.tabIndex = -1
      el.focus({ preventScroll: true })
    }
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const layer = (n: Element) => +(n.parentElement?.style.zIndex ?? 0)
      if ([...document.querySelectorAll('[aria-modal="true"]')].some((n) => layer(n) > z + 1)) return
      const all = [...el.querySelectorAll<HTMLElement>('button,input,textarea,select,a[href]')].filter((n) => !n.matches(':disabled,[tabindex="-1"]') && n.getClientRects().length)
      const at = all.indexOf(document.activeElement as HTMLElement)
      if (!all.length || (e.shiftKey ? at > 0 : at >= 0 && at < all.length - 1)) return
      e.preventDefault()
      all[e.shiftKey ? all.length - 1 : 0].focus()
    }
    document.addEventListener('keydown', onTab)
    return () => {
      document.removeEventListener('keydown', onTab)
      if (keys) el.removeAttribute('tabindex')
      if (keys && from?.isConnected) from.focus({ preventScroll: true })
    }
  }, [open, z])

  // За ручку и шапку: указателем, мышью тоже.
  const startDrag: Drag = (e) => {
    if (!open || (e.pointerType === 'mouse' ? e.button !== 0 : !e.isPrimary)) return
    const id = e.pointerId
    const x0 = e.clientX
    const y0 = e.clientY
    const g = ctl.grab(y0, e.timeStamp, 3)
    const move = (ev: PointerEvent) => {
      if (ev.pointerId === id) g.move(ev.clientY, ev.timeStamp, Math.hypot(ev.clientX - x0, ev.clientY - y0))
    }
    const off = () => {
      ctl.setDrop(null)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      off()
      g.end(ev.timeStamp)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    ctl.setDrop(off)
  }

  // За содержимое: палец ведёт вниз, а прокручивать уже нечего — это про лист.
  useEffect(() => {
    const el = panel.current
    if (!el || !open) return
    return dragByContent(el, ctl.grab, ctl.setDrop)
  }, [open, ctl])

  return (
    <>
      {/* Без backdrop-blur: прозрачность затемнения идёт за пальцем, и размытие всего
          экрана пересчитывалось бы на каждом кадре — на Android это рывки. */}
      {/* Двойное касание кнопки, открывшей шторку: второе пришлось бы на фон и сразу закрыло её. */}
      <div ref={shade} onClick={() => performance.now() - openedAt.current > 320 && onClose()} className="fixed inset-0 bg-black/40" style={{ zIndex: z }} />
      {/* Лист — слоем и в покое: правка внутри (набор суммы) не перерисовывает страницу под ним. */}
      <div ref={slide} className="fixed inset-x-0 bottom-0" style={{ zIndex: z + 1, willChange: 'transform' }}>
        <div
          ref={panel}
          role="dialog"
          // Уходящая шторка уже не держит ни диктора, ни листание вкладок под ней.
          aria-modal={open || undefined}
          style={{
            maxHeight,
            height,
            paddingBottom: padBottom === null ? undefined : `calc(var(--safe-bottom, 0px) + ${padBottom}px)`,
          }}
          className={clsx(
            'mx-auto w-full max-w-xl rounded-t-5xl bg-surface-raised shadow-raised [outline:none] dark:shadow-raised-dark',
            layout === 'flex' ? 'flex flex-col' : 'overflow-y-auto overscroll-contain',
            className,
          )}
        >
          {/* Ручка — зона захвата во всю ширину и повыше самой полоски. */}
          <div onPointerDown={startDrag} className="flex shrink-0 cursor-grab touch-none justify-center pb-2 pt-3">
            <div className="h-[5px] w-10 rounded-full bg-ink/15" />
          </div>
          <DragCtx.Provider value={startDrag}>
            {title !== undefined && <SheetHeader title={title} subtitle={subtitle} onClose={onClose} />}
            {children}
          </DragCtx.Provider>
        </div>
        {/* Продолжение листа под краем экрана: потянул вверх — снизу лист, а не дыра.
            Классы вызывающего — ради его фона. */}
        <div aria-hidden className={clsx('absolute inset-x-0 top-full mx-auto h-40 max-w-xl bg-surface-raised', className)} />
      </div>
    </>
  )
}

/** Где у касания своё дело: набор текста, ленты вбок, свои жесты вниз. */
const OWN_GESTURE = 'input:focus,textarea:focus,select,[data-sheet-nodrag],[data-swipe-ignore],.touch-none'

/**
 * Тянуть лист за содержимое. Решаем по первому же движению пальца: стоит пропустить
 * одно, и iOS начнёт свою прокрутку, которую уже не отменить. Палец пошёл вниз, а
 * прокрутка вверху — жест наш; вверх, вбок или есть что прокручивать — не трогаем.
 */
function dragByContent(
  el: HTMLElement,
  grab: (y: number, t: number, slop: number) => { move: (y: number, t: number, moved: number) => void; end: (t: number) => void },
  setDrop: (fn: (() => void) | null) => void,
): () => void {
  let id = -1
  let x0 = 0
  let y0 = 0
  let ours: ReturnType<typeof grab> | null = null

  const start = (e: TouchEvent) => {
    if (e.touches.length !== 1) return cancel(e)
    const t = e.touches[0]
    id = (e.target as Element).closest?.(OWN_GESTURE) ? -1 : t.identifier
    x0 = t.clientX
    y0 = t.clientY
  }
  const find = (e: TouchEvent) => [...e.changedTouches].find((t) => t.identifier === id)
  const move = (e: TouchEvent) => {
    const t = id < 0 ? null : find(e)
    if (!t) return
    const dy = t.clientY - y0
    if (!ours) {
      // Палец дрогнул — решать рано.
      if (Math.abs(dy) < 4 && Math.abs(t.clientX - x0) < 4) return
      if (!e.cancelable || e.defaultPrevented || document.body.hasAttribute('data-touring') || dy <= Math.abs(t.clientX - x0) || !atTop(e.target as Element, el)) {
        id = -1
        return
      }
      ours = grab(y0, e.timeStamp, 8)
      setDrop(() => { ours = null; id = -1 })
    }
    e.preventDefault()
    ours.move(t.clientY, e.timeStamp, Math.abs(dy))
  }
  const cancel = (e: TouchEvent) => {
    if (e.type !== 'touchstart' && !find(e)) return
    const g = ours
    ours = null
    id = -1
    if (!g) return
    setDrop(null)
    g.end(e.timeStamp)
  }
  el.addEventListener('touchstart', start, { passive: true })
  el.addEventListener('touchmove', move, { passive: false })
  el.addEventListener('touchend', cancel)
  el.addEventListener('touchcancel', cancel)
  return () => {
    el.removeEventListener('touchstart', start)
    el.removeEventListener('touchmove', move)
    el.removeEventListener('touchend', cancel)
    el.removeEventListener('touchcancel', cancel)
  }
}

/** От пальца до листа ничего не прокручено вниз. */
function atTop(from: Element, sheet: Element): boolean {
  for (let n: Element | null = from; n; n = n === sheet ? null : n.parentElement) if (n.scrollTop > 0) return false
  return true
}

/** Своя шапка шторки, за которую можно тянуть лист (шторка операции). */
export function SheetDragZone({ className, children }: { className?: string; children: ReactNode }) {
  const startDrag = useSheetDrag()
  return (
    <div onPointerDown={startDrag} className={clsx('touch-none', className)}>
      {children}
    </div>
  )
}

/**
 * Шапка шторки: заголовок 17 px + круглая серая «×». За шапку тоже можно
 * тянуть лист вниз. `trailing` — своё действие вместо «×» (например, «Отмена»).
 */
export function SheetHeader({
  title,
  subtitle,
  onClose,
  trailing,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  onClose?: () => void
  trailing?: ReactNode
  className?: string
}) {
  const t = useT()
  const startDrag = useSheetDrag()
  return (
    <div
      onPointerDown={startDrag}
      className={clsx('flex shrink-0 touch-none items-center justify-between gap-3 px-5 pb-3 pt-0.5', className)}
    >
      <div className="min-w-0 leading-tight">
        <div className="line-clamp-2 break-words text-[17px] font-extrabold text-ink">{title}</div>
        {subtitle && <div className="caption mt-0.5 truncate text-ink-subtle">{subtitle}</div>}
      </div>
      {trailing ??
        (onClose && (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label={t('common.close')}
            className="press relative flex h-9 w-9 after:absolute after:-inset-1 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        ))}
    </div>
  )
}
