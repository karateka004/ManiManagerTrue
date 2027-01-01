import { useId } from 'react'
import { User } from 'lucide-react'
import clsx from 'clsx'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { getReward } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import type { RankId } from '../../lib/ranks'
import '../../styles/pg-plaque.css'
import { FrameRing } from '../rewards/FrameRing'

/** Металл пустой таблички — тот же, что у таблички с текстом (components/shop/Plaque). */
const METAL: Partial<Record<RankId, string>> = { moon: 'silver', sun: 'gold', stars: 'enamel', galaxy: 'lacquer' }
const BY_RARITY = { common: 'steel', rare: 'copper', epic: 'gold', legendary: 'lacquer' }

/** Награда ступени самой вещью: обложка — картой, титул — табличкой, рамка — кольцом, монеты — монетами.
 *  Имя титула в такой размер не влезает: табличка без слов, с гравировкой — материал и рамка свои. */
export function PathThumb({ reward, rank, big = false }: { reward: string | null; rank: RankId; /** Крупнее — для планшета и праздника. */ big?: boolean }) {
  const r = getReward(reward)
  if (!r) return <CoinPair size={big ? 44 : 32} />
  if (r.kind === 'card')
    return <span className={clsx('hero-surface block shrink-0 rounded-[10px] [--cs:0.3px] [--cz:165%]', big ? 'h-10 w-[62px]' : 'h-[33px] w-[52px]', heroSkinClass(r.id))} aria-hidden />
  if (r.kind === 'frame') return <FrameThumb id={r.id} size={42} />
  return (
    <span className={`plq plq-${METAL[rank] ?? BY_RARITY[r.rarity]} pth-plq`} aria-hidden>
      <svg width={30} height={14} viewBox="0 0 30 14" fill="currentColor" aria-hidden>
        {/* Звезда и две веточки: светлая копия ниже — дно гравировки. */}
        {[true, false].map((lit) => (
          <g key={String(lit)} transform={lit ? 'translate(0 .8)' : undefined} fill={lit ? '#fff' : undefined} opacity={lit ? 0.35 : 1}>
            <path d="M15 1.2l1.7 3.7 4 .5-3 2.7.8 4L15 10.1l-3.5 2 .8-4-3-2.7 4-.5z" />
            <path d="M8 6.4L1.6 6l-.9 1 .9 1L8 7.6zM22 6.4l6.4-.4.9 1-.9 1-6.4-.4z" opacity=".8" />
          </g>
        ))}
      </svg>
    </span>
  )
}

/** Две чеканные монеты. */
function CoinPair({ size }: { size: number }) {
  const id = useId()
  const url = (k: string) => `url(#${id}${k})`
  const coin = (
    <>
      <path d="M-11 0v3a11 11 0 0 0 22 0V0z" fill={url('e')} />
      <circle r="11" fill={url('r')} />
      <circle r="8.7" fill={url('g')} />
      <circle r="8.1" fill={url('f')} />
      <path d="M-2.3-4v8M2.7-4l-4.8 3.9 5 4.1" fill="none" stroke="#ffeeb4" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" transform="translate(.3 .55)" />
      <path d="M-2.3-4v8M2.7-4l-4.8 3.9 5 4.1" fill="none" stroke="#9a5a14" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M-9.3-3.6A10 10 0 0 1-3.6-9.3" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="1" strokeLinecap="round" />
    </>
  )
  return (
    <svg className="shrink-0" width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id={id + 'e'}>
          <stop stopColor="#7a450b" />
          <stop offset=".3" stopColor="#dd9a33" />
          <stop offset=".52" stopColor="#ffdd8a" />
          <stop offset="1" stopColor="#6a3a08" />
        </linearGradient>
        <linearGradient id={id + 'r'} x1=".2" y1="0" x2=".8" y2="1">
          <stop stopColor="#fff5cb" />
          <stop offset=".5" stopColor="#f2bf55" />
          <stop offset="1" stopColor="#c17c1e" />
        </linearGradient>
        <linearGradient id={id + 'g'} x1=".2" y1="0" x2=".8" y2="1">
          <stop stopColor="#a9661a" />
          <stop offset="1" stopColor="#ffe7a1" />
        </linearGradient>
        <radialGradient id={id + 'f'} cx=".35" cy=".3" r=".8">
          <stop stopColor="#ffe9a6" />
          <stop offset=".55" stopColor="#f3bb4c" />
          <stop offset="1" stopColor="#d48f2a" />
        </radialGradient>
      </defs>
      <ellipse cx="20" cy="36.6" rx="15" ry="2.2" fill="#000" opacity=".22" />
      <g transform="translate(27 13) rotate(14) scale(.88)">{coin}</g>
      <g transform="translate(14.5 22.2) rotate(-8)">{coin}</g>
    </svg>
  )
}

/** Рамка на своём инициале; без вращения — это образец, а не надетая вещь. */
export function FrameThumb({ id, size }: { id: string; size: number }) {
  const letter = tg.user?.first_name?.[0]?.toUpperCase()
  return (
    <FrameRing frameId={id} size={size} animate={false}>
      <span className="flex h-full w-full items-center justify-center rounded-full bg-surface-sunken font-bold text-ink" style={{ fontSize: Math.round(size * 0.36) }} aria-hidden {...MASK}>
        {letter ?? <User size={17} strokeWidth={2.2} />}
      </span>
    </FrameRing>
  )
}
