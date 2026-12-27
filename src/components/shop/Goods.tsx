import { User } from 'lucide-react'
import type { RewardDef, SaveEffect } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { FrameRing } from '../rewards/FrameRing'
import { Plaque } from './Plaque'

/** Катушка ниток цвета палитры. */
export function Spool({ color, size = 66 }: { color: string; size?: number }) {
  return (
    <svg width={(size * 58) / 66} height={size} viewBox="0 0 58 66" aria-hidden>
      <ellipse cx="29" cy="60" rx="21" ry="5.5" fill="#8a6a45" />
      <path d="M8 54h42v6H8z" fill="#a98458" />
      <ellipse cx="29" cy="54" rx="21" ry="5.5" fill="#d2ae7e" />
      <path d="M13 12h32v42c0 2.4-7 4.4-16 4.4S13 56.4 13 54z" fill={`rgb(${color})`} />
      <path d="M13 12h9v45c-5.5-.7-9-1.9-9-3.2z" fill="#fff" opacity=".2" />
      <path d="M38 12h7v42c0 1.2-2.8 2.5-7 3.3z" fill="#000" opacity=".2" />
      <path
        d="M13 18c0 2.4 7 4.4 16 4.4s16-2 16-4.4M13 24c0 2.4 7 4.4 16 4.4s16-2 16-4.4M13 30c0 2.4 7 4.4 16 4.4s16-2 16-4.4M13 36c0 2.4 7 4.4 16 4.4s16-2 16-4.4M13 42c0 2.4 7 4.4 16 4.4s16-2 16-4.4M13 48c0 2.4 7 4.4 16 4.4s16-2 16-4.4"
        fill="none"
        stroke="#000"
        strokeOpacity=".16"
      />
      <path d="M8 7v5c0 3 9.4 5.5 21 5.5S50 15 50 12V7z" fill="#a98458" />
      <ellipse cx="29" cy="7" rx="21" ry="5.5" fill="#dcbb8d" />
      <ellipse cx="29" cy="7" rx="5" ry="1.6" fill="#5d4326" />
    </svg>
  )
}

/** Что лежит в баночке эффекта. */
const FILL: Record<SaveEffect, JSX.Element | null> = {
  none: null,
  sparks: (
    <g fill="#ffd166">
      <path d="M22 34l1.8 4.2 4.2 1.8-4.2 1.8L22 46l-1.8-4.2L16 40l4.2-1.8z" />
      <path d="M38 24l1.4 3.2 3.2 1.4-3.2 1.4L38 33.2l-1.4-3.2-3.2-1.4 3.2-1.4z" />
      <circle cx="36" cy="46" r="2" />
      <circle cx="25" cy="25" r="1.5" />
      <circle cx="28" cy="53" r="1.4" />
    </g>
  ),
  confetti: (
    <>
      <path fill="#5db996" d="M18 29l5.5 2.5-1.5 3.2-5.5-2.5zM31 51h6v3.5h-6z" />
      <path fill="#f59e0b" d="M33 26l5.2-3 1.8 3-5.2 3z" />
      <path fill="#7c9cf0" d="M27 39l3.2-1.5 2.6 5.3-3.2 1.5z" />
      <path fill="#ec6a87" d="M37 41l5.8 1.5-.9 3.4-5.8-1.5z" />
      <path fill="#f0c667" d="M17 50l5.6-2.1 1.2 3.3-5.6 2.1z" />
    </>
  ),
  stars: (
    <g fill="#f0c667">
      <path d="M29 26l2.7 5.5 6 .9-4.3 4.2 1 6L29 39.7l-5.4 2.9 1-6-4.3-4.2 6-.9z" />
      <path d="M40 45l1.2 2.4 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4zM18 45l1.2 2.4 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" />
    </g>
  ),
  snow: (
    <>
      <path d="M7.7 52c6-4 13-3 21-1s15 1 21.6-1v9a6.3 6.3 0 0 1-6.3 6.3H14A6.3 6.3 0 0 1 7.7 59z" fill="#eaf6ff" fillOpacity=".9" />
      <g fill="#cfeaff">
        <circle cx="20" cy="33" r="2.2" />
        <circle cx="34" cy="27" r="1.7" />
        <circle cx="38" cy="39" r="2.4" />
        <circle cx="26" cy="42" r="1.5" />
      </g>
    </>
  ),
  coins: (
    <g fill="#f0c667" stroke="#a86f14" strokeWidth=".9">
      <ellipse cx="22" cy="58" rx="9" ry="3.4" />
      <ellipse cx="37" cy="57" rx="9" ry="3.4" />
      <ellipse cx="29" cy="52" rx="9" ry="3.4" />
      <ellipse cx="30" cy="47" rx="9" ry="3.4" />
      <circle cx="22" cy="33" r="4.5" />
      <circle cx="36" cy="26" r="3.8" />
    </g>
  ),
}

/** Баночка с эффектом записи; «Без эффекта» — пустая. */
export function Jar({ effect, size = 68 }: { effect: SaveEffect; size?: number }) {
  return (
    <svg width={(size * 58) / 68} height={size} viewBox="0 0 58 68" aria-hidden>
      <path d="M19 3h20a2 2 0 0 1 2 2v7H17V5a2 2 0 0 1 2-2z" fill="#b08a5b" />
      <path d="M19 3h20a2 2 0 0 1 2 2v1H17V5a2 2 0 0 1 2-2z" fill="#d2ae7e" />
      <path
        className="shop-glass"
        d="M18 12h22v3c0 3 11 4 11 13v31a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7V28c0-9 11-10 11-13z"
        strokeWidth="1.3"
      />
      {FILL[effect]}
      <path d="M12 30v26" stroke="#fff" strokeOpacity=".55" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

/** Обложка-карточка: сама поверхность и две полоски вместо текста. */
export function Cover({ id, className = '' }: { id: string; className?: string }) {
  return (
    <span className={`shop-cover hero-surface ${heroSkinClass(id)} ${className}`} aria-hidden>
      <u />
      <i />
    </span>
  )
}

/** Рамка на кружке с твоей буквой. Без движения: на полках ничего не крутится. */
export function Ring({ id, size }: { id: string; size: number }) {
  const letter = tg.user?.first_name?.[0]?.toUpperCase()
  return (
    <FrameRing frameId={id} size={size} animate={false}>
      <span className="shop-face" style={{ fontSize: Math.round(size * 0.36) }} {...MASK}>
        {letter ?? <User size={Math.round(size * 0.44)} strokeWidth={2} />}
      </span>
    </FrameRing>
  )
}

/** Вещь целиком — на полке (`shelf`) или крупно: в витрине и карточке (`deal`). */
export function Good({ reward, at, ring }: { reward: RewardDef; at: 'shelf' | 'deal'; ring: number }) {
  switch (reward.kind) {
    case 'card':
      return <Cover id={reward.id} className={at === 'deal' ? 'shop-cover-deal' : ''} />
    case 'frame':
      return <Ring id={reward.id} size={ring} />
    case 'title':
      return at === 'deal' ? (
        <span className="block w-[240px] max-w-full">
          <Plaque reward={reward} className="shop-plq-big" />
        </span>
      ) : (
        <Plaque reward={reward} />
      )
    case 'accent':
      return <Spool color={reward.palette?.[500] ?? '60 163 123'} size={at === 'deal' ? 132 : 66} />
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={at === 'deal' ? 136 : 68} />
  }
}

/** Мелкая вещь второй строки витрины. */
export function GoodMini({ reward }: { reward: RewardDef }) {
  switch (reward.kind) {
    case 'card':
      return <span className={`hero-surface block h-[33px] w-[50px] rounded-[9px] ${heroSkinClass(reward.id)}`} aria-hidden />
    case 'frame':
      return <Ring id={reward.id} size={44} />
    case 'title':
      return <span className="block w-[44px]" aria-hidden><Plaque reward={reward} className="shop-plq-mini" /></span>
    case 'accent':
      return <Spool color={reward.palette?.[500] ?? '60 163 123'} size={44} />
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={46} />
  }
}
