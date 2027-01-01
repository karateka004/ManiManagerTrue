import { User } from 'lucide-react'
import type { AccentPalette, RewardDef, SaveEffect } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { FrameRing } from '../rewards/FrameRing'
import { Plaque, metal } from './Plaque'

/** Катушка ниток цвета палитры: три грани света, хвостик нити лежит на доске. */
export function Spool({ palette, size = 66 }: { palette: AccentPalette; size?: number }) {
  const c = (k: keyof AccentPalette) => `rgb(${palette[k]})`
  return (
    <svg width={(size * 62) / 66} height={size} viewBox="0 0 62 66" aria-hidden>
      <path d="M46 50c9 0 12 4 11 8-1 5 3 6 5 5" fill="none" stroke={c(500)} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11 10h36q5 23 0 46H11q-5-23 0-46z" fill={c(500)} />
      <path d="M11 10h9q-4 23 0 46h-9q-5-23 0-46z" fill={c(300)} />
      <path d="M37 10h10q5 23 0 46H37q4-23 0-46z" fill={c(700)} />
      <path d="M9.4 23 49 17M8.7 33l40.8-6M8.7 43l40.8-6M9.6 53 49 47" stroke={c(800)} strokeOpacity=".45" strokeWidth="1.8" />
      <path d="M5 56h48v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM5 2a2 2 0 0 1 2-2h44a2 2 0 0 1 2 2v8H5z" fill="#C8955C" />
      <path d="M37 56h16v8a2 2 0 0 1-2 2H37zM37 0h14a2 2 0 0 1 2 2v8H37z" fill="#94643A" />
      <path d="M5 56h15v10H7a2 2 0 0 1-2-2zM7 0h13v10H5V2a2 2 0 0 1 2-2z" fill="#E6BD88" />
    </svg>
  )
}

const pt = (x: number, y: number, r: number, deg: number) =>
  `${(x + r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(y - r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`

/** Звёздочка-оригами: светлые и тёмные половинки лучей. */
function Star({ x, y, r, turn = 0 }: { x: number; y: number; r: number; turn?: number }) {
  const half = (side: 1 | -1) =>
    [0, 1, 2, 3, 4].map((i) => `M${x} ${y}L${pt(x, y, r, turn + i * 72)}L${pt(x, y, r * 0.5, turn + i * 72 + side * 36)}z`).join('')
  return (
    <>
      <path d={half(-1)} fill="#FFDF8F" />
      <path d={half(1)} fill="#D9922E" />
    </>
  )
}

const Coin = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#FFD27A" />
    <path d={`M${pt(x, y, r, 25)}A${r} ${r} 0 0 1 ${pt(x, y, r, 205)}z`} fill="#C98528" />
    <circle cx={x} cy={y} r={r * 0.62} fill="#F0B24A" />
  </>
)

/** Стопка монет сбоку: `n` штук от доски `y` вверх. */
const Pile = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const dx = x + (i % 2 ? 0.9 : 0)
      const top = y - (i + 1) * 4
      return (
        <g key={i}>
          <path d={`M${dx} ${top}h13v3.4h-13z`} fill="#F0B24A" />
          <path d={`M${dx} ${top}h4v3.4h-4z`} fill="#FFDF9B" />
          <path d={`M${dx + 9} ${top}h4v3.4h-4z`} fill="#C98528" />
        </g>
      )
    })}
  </>
)

/** Что лежит в баночке: `still` — на дне, `air` — летает (на примерке этот слой движется). */
const FILL: Record<SaveEffect, { still?: JSX.Element; air?: JSX.Element }> = {
  none: {},
  sparks: {
    still: (
      <>
        <path d="M9 60l5-10 9 2 5 10H13a5 5 0 0 1-4-2zM25 62l4-13 10-2 8 8-3 7z" fill="#3A2A26" />
        <path d="M14 50l9 2-6 5zM29 49l10-2-5 8z" fill="rgb(var(--brand-600))" />
        <path d="M39 47l8 8-8 2zM23 52l5 10-9-1z" fill="#241815" />
      </>
    ),
    air: (
      <>
        <path d="M24 28l4 7-4 7-4-7zM38 22l3 5.5-3 5.5-3-5.5zM36 37l2.5 4.5-2.5 4.5-2.5-4.5zM16 40l2 3.5-2 3.5-2-3.5z" fill="rgb(var(--brand-300))" />
        <path d="M24 28l4 7-4 7zM38 22l3 5.5-3 5.5zM36 37l2.5 4.5-2.5 4.5zM16 40l2 3.5-2 3.5z" fill="rgb(var(--brand-500))" />
      </>
    ),
  },
  confetti: {
    still: (
      <>
        <path d="M9 57l7-5 5 6-5 4h-4z" fill="#5CC8E8" />
        <path d="M20 53h9v7h-9z" fill="#F0B24A" />
        <path d="M30 62l5-9 6 9z" fill="#E4576B" />
        <path d="M40 53l7 1-1 8h-5z" fill="#8A6BE0" />
        <path d="M15 62l4-5 6 5zM26 62l3-4 4 4z" fill="#3DBE7B" />
      </>
    ),
    air: (
      <>
        <path d="M15 34l6 3-2 4-6-3z" fill="#3DBE7B" />
        <path d="M33 25l6-3 2 4-6 3z" fill="#F0B24A" />
        <path d="M27 36l5-2 1 7z" fill="#8A6BE0" />
        <path d="M39 38l6 2-1 4-6-2z" fill="#E4576B" />
        <path d="M22 24l4 1-2 5z" fill="#5CC8E8" />
        <path d="M20 45l5-1 1 4-5 1z" fill="#E4576B" />
      </>
    ),
  },
  stars: {
    still: (
      <>
        <Star x={17} y={54} r={8.5} turn={-8} />
        <Star x={41} y={54} r={8.5} turn={12} />
        <Star x={29} y={50} r={10} turn={4} />
      </>
    ),
    air: (
      <>
        <Star x={34} y={28} r={6.5} turn={10} />
        <Star x={19} y={35} r={4.5} turn={-14} />
        <Star x={43} y={38} r={3.5} turn={24} />
      </>
    ),
  },
  snow: {
    still: (
      <>
        <path d="M26 50h5v6h-5z" fill="#6E4326" />
        <path d="M28.5 26l9 15h-4l7 11h-24l7-11h-4z" fill="#3CA36C" />
        <path d="M28.5 26l9 15h-4l7 11h-9z" fill="#1F6644" />
        <path d="M7 53c7-4 14-2 21 0s15 1 23-2v8a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7z" fill="#EAF3F9" />
        <path d="M36 54.2c5 0 10-1 15-3.2v8a7 7 0 0 1-7 7H29z" fill="#A9C2D6" />
      </>
    ),
    air: (
      <g fill="#EAF3F9">
        <circle cx="16" cy="31" r="2" />
        <circle cx="41" cy="28" r="2.3" />
        <circle cx="44" cy="42" r="1.7" />
        <circle cx="13" cy="44" r="1.7" />
        <circle cx="21" cy="22" r="1.5" />
        <circle cx="34" cy="20" r="1.7" />
      </g>
    ),
  },
  coins: {
    still: (
      <>
        <Pile x={9} y={63} n={2} />
        <Pile x={22} y={63} n={5} />
        <Pile x={35.5} y={63} n={3} />
      </>
    ),
    air: (
      <>
        <Coin x={21} y={32} r={5.5} />
        <Coin x={38} y={40} r={5} />
        <Coin x={35} y={25} r={3.6} />
      </>
    ),
  },
}

/**
 * Баночка с эффектом записи; «Без эффекта» — пустая. На полке — один рисунок, в примерке
 * (`live`) то, что летает, — отдельным svg: движется слой, а не фигуры внутри рисунка.
 */
export function Jar({ effect, size = 68, live = false }: { effect: SaveEffect; size?: number; live?: boolean }) {
  const box = { width: (size * 58) / 68, height: size, viewBox: '0 0 58 68', 'aria-hidden': true }
  const { still, air } = FILL[effect]
  const glass = (
    <>
      <path className="shop-glass" d="M17 14h24v3c0 4 10 4 10 13v29a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7V30c0-9 10-9 10-13z" />
      {still}
      {!live && air}
      <path className="shop-glass-hi" d="M11 31c0-4 3-6 7-8v36h-7z" />
      <path className="shop-glass-lo" d="M41 14v3c0 4 10 4 10 13v29a7 7 0 0 1-7 7h-2V24c0-3-1-4-5-6v-4z" />
      <path d="M17 2h24v9H17z" fill="#C8955C" />
      <path d="M17 2h8v9h-8z" fill="#E6BD88" />
      <path d="M34 2h7v9h-7z" fill="#94643A" />
      <path className="shop-glass-rim" d="M14 11h30v4.5H14z" />
    </>
  )
  if (!live) return <svg {...box}>{glass}</svg>
  return (
    <span className="shop-jar" style={{ width: box.width, height: size }}>
      <svg {...box}>{glass}</svg>
      {air && (
        <svg {...box} className={`shop-air shop-air-${effect}`}>
          {air}
        </svg>
      )}
    </span>
  )
}

/** Обложка-карточка: сама поверхность. Крупная (`live`) — с движением. */
export function Cover({ id, live = false }: { id: string; live?: boolean }) {
  return <span className={`shop-cover hero-surface ${heroSkinClass(id)}${live ? ' shop-cover-deal cover-live' : ''}`} aria-hidden />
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

/** Вещь целиком — на полке или крупно, в витрине дня (`big`). */
export function Good({ reward, big = false, ring }: { reward: RewardDef; big?: boolean; ring: number }) {
  switch (reward.kind) {
    case 'card':
      return <Cover id={reward.id} live={big} />
    case 'frame':
      return <Ring id={reward.id} size={ring} />
    case 'title':
      return big ? <BigPlaque reward={reward} /> : <Plaque reward={reward} />
    case 'accent':
      return reward.palette ? <Spool palette={reward.palette} size={big ? 124 : 66} /> : null
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={big ? 132 : 68} live={big} />
  }
}

/** Табличка крупно; по золоту, лаку и эмали изредка проходит отблеск. */
export function BigPlaque({ reward }: { reward: RewardDef }) {
  return (
    <span className="shop-plate">
      <Plaque reward={reward} className="shop-plq-big" />
      {!/steel|copper/.test(metal(reward)) && <span className="shop-sheen" aria-hidden />}
    </span>
  )
}

/** Мелкая вещь второй строки витрины. */
export function GoodMini({ reward }: { reward: RewardDef }) {
  switch (reward.kind) {
    case 'card':
      return <span className={`shop-cover-mini hero-surface ${heroSkinClass(reward.id)}`} aria-hidden />
    case 'frame':
      return <Ring id={reward.id} size={44} />
    case 'title':
      return <span className="block w-[44px]" aria-hidden><Plaque reward={reward} className="shop-plq-mini" /></span>
    case 'accent':
      return reward.palette ? <Spool palette={reward.palette} size={44} /> : null
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={46} />
  }
}
