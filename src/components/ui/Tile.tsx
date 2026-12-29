import { type ReactNode } from 'react'
import { hapticTap } from '../../lib/telegram'
import { TileScene, type Scene } from '../rewards/TileScene'

interface Props {
  /** Фотография — «обложка» плитки. */
  scene: Scene
  title: string
  /** Подпись под заголовком. Только ДАННЫЕ («14-е из 88»), не описание. */
  subtitle?: ReactNode
  /** Бейдж поверх обложки (монеты, «+2»). */
  badge?: ReactNode
  onClick?: () => void
}

/**
 * Плитка хаба «Прогресс»: сверху снимок, снизу заголовок и данные. Высота поля
 * (106px) и кадр снимка (600×324) подобраны вместе. Бейдж — слева: предмет в
 * кадре стоит справа.
 */
export function Tile({ scene, title, subtitle, badge, onClick }: Props) {
  return (
    <button
      type="button"
      onClick={() => {
        hapticTap()
        onClick?.()
      }}
      className="press-soft relative flex min-h-[154px] w-full flex-col overflow-hidden rounded-4xl bg-surface-raised text-left shadow-soft"
    >
      <div className="relative h-[106px] w-full overflow-hidden">
        <TileScene scene={scene} />
        {badge && <div className="absolute left-2.5 top-2.5">{badge}</div>}
      </div>
      <div className="px-4 pb-4 pt-3">
        <div className="text-[16px] font-bold leading-tight text-ink">{title}</div>
        {subtitle && <div className="mt-1 text-[12px] leading-snug text-ink-muted">{subtitle}</div>}
      </div>
    </button>
  )
}

/**
 * Бейдж поверх обложки. Фон плотный, а не полупрозрачный: под ним может
 * оказаться любой кусок сцены, и просвечивающая плашка сразу нечитаема.
 */
export function TileBadge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`flex items-center gap-1 rounded-full bg-surface-raised px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-ink shadow-soft ${className ?? ''}`}
    >
      {children}
    </span>
  )
}
