import { useLayoutEffect, useState, type CSSProperties } from 'react'
import { Check, Coins, Gift, Link2, RotateCcw } from 'lucide-react'
import { hideToast, useToast, type Toast } from '../../lib/toast'
import { hapticTap } from '../../lib/telegram'

const ICONS: Record<NonNullable<Toast['icon']>, typeof Check> = {
  check: Check,
  coins: Coins,
  link: Link2,
  undo: RotateCcw,
  gift: Gift,
}

/**
 * Место для тоста — над плавающей панелью вкладок. В светлой теме — тёмная
 * плашка, в тёмной — приподнятая серая (почти белая плашка ночью слепила):
 * она лежит поверх контента и не должна сливаться с карточками под ней.
 * Поверх открытой шторки — сверху экрана: внизу у неё клавиши и «Записать».
 *
 * Появление и уход — CSS (.toast-in / .toast-out): текст тоста — информация,
 * его нельзя оставить невидимым из-за незапустившейся анимации.
 */
export function Toaster() {
  const toast = useToast()
  const id = toast?.id
  const [top, setTop] = useState(false)
  // После записи в DOM: «удалить» закрывает шторку и показывает тост одним
  // обновлением, и при отрисовке она ещё числится открытой. Окна обучения — не шторка:
  // тост о выходе показывается, пока они ещё уходят, и сверху он закрывал шапку экрана.
  useLayoutEffect(() => {
    if (id !== undefined) setTop(!!document.querySelector('[aria-modal="true"]:not(.tour-card)'))
  }, [id])
  if (!toast) return null
  const Icon = toast.icon ? ICONS[toast.icon] : null

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-3"
      style={
        top
          ? ({ top: 'calc(var(--safe-top, 0px) + 10px)', '--mo-toast-d': '-14px', '--toast-out-d': '-12px' } as CSSProperties)
          : { bottom: 'calc(var(--safe-bottom, 0px) + 86px)' }
      }
      role="status"
      aria-live="polite"
    >
      <div
        key={toast.id}
        // Обучение новичка обходит тост карточкой — находит его по этой метке.
        data-toast
        // Уходящий тост нажатий уже не ловит: при «меньше движения» шторка
        // появляется мгновенно, и палец на клавише попал бы в «Отменить».
        className={`flex w-full max-w-md items-center gap-3 rounded-2xl bg-ink py-2.5 pl-3.5 pr-2 text-surface-raised shadow-fab dark:bg-[rgb(52_54_50)] dark:text-ink ${
          toast.leaving ? 'toast-out pointer-events-none' : 'toast-in pointer-events-auto'
        }`}
        onClick={() => hideToast(toast.id)}
      >
        {(Icon || toast.glyph) && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-raised/15 dark:bg-ink/10">
            {toast.glyph ?? (Icon && <Icon size={15} strokeWidth={2.6} />)}
          </span>
        )}
        <div className="min-w-0 flex-1 py-0.5">
          {/* Обе строки переносятся, а не режутся многоточием: на 320 px
              от «Серия началась» оставалось «Серия нач…», а на рубеже серии пропадало
              название подарка. */}
          <div className="line-clamp-2 text-[14px] font-semibold leading-snug">{toast.text}</div>
          {toast.sub && <div className="line-clamp-3 text-[12px] leading-snug opacity-70">{toast.sub}</div>}
        </div>
        {toast.action && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              hapticTap()
              toast.action!.run()
              hideToast(toast.id)
            }}
            className="press shrink-0 rounded-xl px-3 py-2 text-[14px] font-bold text-brand-300"
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  )
}
