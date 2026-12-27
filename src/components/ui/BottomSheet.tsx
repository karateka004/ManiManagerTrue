import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionStyle,
} from 'framer-motion'
import { X } from 'lucide-react'
import clsx from 'clsx'
import { hapticSelect, lockVerticalSwipes } from '../../lib/telegram'
import { useT } from '../../lib/i18n'
import { useBackButton } from '../../lib/useBackButton'
import { hideToast } from '../../lib/toast'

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

/** Пружина выезда: быстро и почти без перелёта — лист «встаёт», а не болтается. */
const OPEN = { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 } as const
/** Уход — короче и с разгоном: закрытие не должно задерживать человека. */
const CLOSE = { duration: 0.24, ease: [0.4, 0, 1, 1] } as const
/** «Меньше движения» в системе: лист появляется и исчезает без выезда. */
const INSTANT = { duration: 0 } as const

/** Сдвиг, после которого отпущенный лист закрывается, px. */
const CLOSE_OFFSET = 110
/** …или скорость броска вниз, px/с. */
const CLOSE_VELOCITY = 650

const DragCtx = createContext<((e: ReactPointerEvent) => void) | null>(null)

/**
 * Начать перетаскивание листа с этого элемента — для собственных шапок
 * шторок (`onPointerDown={useSheetDrag()}`). Вне шторки — undefined.
 */
export function useSheetDrag(): ((e: ReactPointerEvent) => void) | undefined {
  return useContext(DragCtx) ?? undefined
}

/**
 * Общая нижняя шторка: затемнение + лист снизу с «ручкой».
 *
 * 2.1: одна на всё приложение (раньше у восьми шторок была своя копия
 * разметки и свои кривые), выезжает на пружине и закрывается свайпом вниз —
 * за ручку или за шапку. Затемнение светлеет вслед за пальцем, так что видно,
 * что шторка вот-вот закроется. Тянуть можно только за верх: за содержимым
 * остаётся обычная прокрутка.
 *
 * Только `m.*` (LazyMotion strict). Шторка открывается действием человека —
 * rAF в этот момент работает, и framer здесь уместен (в отличие от появления
 * вкладок и данных — там CSS).
 */
export function BottomSheet({
  open,
  onClose,
  children,
  className,
  layout = 'scroll',
  z = 40,
  maxHeight = '94vh',
  height,
  title,
  subtitle,
  padBottom = 16,
}: Props) {
  const reduceMotion = useReducedMotion()
  const slideRef = useRef<HTMLDivElement>(null)
  const dragY = useMotionValue(0)
  // Затемнение уходит вслед за листом: к 360 px сдвига — почти прозрачное.
  const shade = useTransform(dragY, [0, 360], [1, 0.1])

  // Системная «Назад» Telegram закрывает верхнюю шторку.
  useBackButton(open, onClose, true)

  // Новое открытие начинается с несдвинутого листа (после закрытия свайпом
  // сдвиг остался бы в motion value). До отрисовки — без прыжка в первом кадре.
  useLayoutEffect(() => {
    if (open) dragY.set(0)
  }, [open, dragY])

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

  // Перетаскивание — своё, не `drag` framer: тот при открытии мерит лист (стиль и
  // раскладка всей новой шторки посреди задачи React) и перемеряет его на каждую
  // перерисовку. Снимает слушателей — отпускание пальца или размонтирование.
  const stopDrag = useRef<(() => void) | null>(null)
  useEffect(() => () => stopDrag.current?.(), [])
  // За время жеста вызывающий мог перерисоваться — закрываем его свежим onClose.
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })

  const startDrag = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' ? e.button !== 0 : !e.isPrimary) return
    stopDrag.current?.()
    dragY.stop()
    const id = e.pointerId
    const x0 = e.clientX
    const y0 = e.clientY
    // Где стоял лист, когда палец прошёл 3 px; до того это ещё касание.
    let from: number | null = null
    let last = y0
    const path = [{ y: y0, t: e.timeStamp }]
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      last = ev.clientY
      if (from === null) {
        if (Math.hypot(ev.clientX - x0, last - y0) < 3) return
        from = dragY.get()
      }
      path.push({ y: last, t: ev.timeStamp })
      dragY.set(Math.max(0, from + last - y0))
    }
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      stopDrag.current?.()
      if (from === null) return
      // Скорость — по последним 100 мс пути. Жест короче — не бросок: дрогнувшее
      // касание вкладки «Доход» на шапке — это 5 px за 8 мс, те же 650 px/с.
      // Палец остановился и подождал — передумал: пауза тоже в пути.
      path.push({ y: last, t: ev.timeStamp })
      const b = path[path.length - 1]
      const a = path.filter((p) => b.t - p.t > 100).pop()
      if (last - y0 > CLOSE_OFFSET || (a && ((b.y - a.y) / (b.t - a.t)) * 1000 > CLOSE_VELOCITY)) {
        hapticSelect()
        close.current()
      } else {
        animate(dragY, 0, { type: 'spring', stiffness: 520, damping: 42 })
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    stopDrag.current = () => {
      stopDrag.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }

  const sheetStyle: MotionStyle = {
    y: dragY,
    maxHeight,
    height,
    paddingBottom: padBottom === null ? undefined : `calc(var(--safe-bottom, 0px) + ${padBottom}px)`,
  }

  return (
    <AnimatePresence>
      {open && (
        <m.div
          key="shade"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0"
          style={{ zIndex: z }}
        >
          {/* Без backdrop-blur: прозрачность затемнения идёт за пальцем, и
              размытие всего экрана пересчитывалось бы на каждом кадре —
              на Android это рывки. */}
          <m.div onClick={onClose} style={{ opacity: shade }} className="absolute inset-0 bg-black/40" />
        </m.div>
      )}
      {open && (
        <m.div
          key="sheet"
          // Выезд и уход — сырым transform, а не `y`: такую анимацию framer
          // отдаёт браузеру (WAAPI, пружину заранее раскладывает в кадры), и она
          // идёт на композиторе — не стоит, пока главный поток занят монтажом
          // содержимого или записью операции. `y` framer двигает сам, кадр за
          // кадром на главном потоке. «Меньше движения» MotionConfig у сырого
          // transform не гасит — гасим сами.
          initial={{ transform: 'translateY(100%)' }}
          animate={{ transform: 'translateY(0%)', transition: reduceMotion ? INSTANT : OPEN }}
          exit={{ transform: 'translateY(100%)', transition: reduceMotion ? INSTANT : CLOSE }}
          // framer снимает законченную WAAPI-анимацию раньше, чем пишет итог в
          // стиль (запись — кадром позже), и один кадр лист стоял внизу: через
          // полсекунды после открытия шторка «мигала». Итог — в стиль сразу,
          // в том же обработчике конца анимации, до отрисовки.
          ref={slideRef}
          onAnimationComplete={() => {
            if (open && slideRef.current) slideRef.current.style.transform = 'translateY(0%)'
          }}
          className="fixed inset-x-0 bottom-0"
          style={{ zIndex: z + 1 }}
        >
          <m.div
            role="dialog"
            aria-modal="true"
            style={sheetStyle}
            className={clsx(
              'mx-auto w-full max-w-xl rounded-t-5xl bg-surface-raised shadow-raised dark:shadow-raised-dark',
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
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  )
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
        <div className="truncate text-[17px] font-extrabold text-ink">{title}</div>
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
