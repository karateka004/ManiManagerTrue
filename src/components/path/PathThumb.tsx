import { Coins, Tag, User } from 'lucide-react'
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

/** Награда ступени самой вещью: обложка — картой, титул — табличкой, рамка — кольцом, монеты — монетами. */
export function PathThumb({ reward, rank, big = false }: { reward: string | null; rank: RankId; /** Крупнее — для планшета и праздника. */ big?: boolean }) {
  const r = getReward(reward)
  if (!r) return <Coins className="pth-gold shrink-0" size={big ? 26 : 22} strokeWidth={2} aria-hidden />
  if (r.kind === 'card')
    return <span className={clsx('hero-surface block shrink-0 rounded-[10px] [--cs:0.3px] [--cz:165%]', big ? 'h-10 w-[62px]' : 'h-[33px] w-[52px]', heroSkinClass(r.id))} aria-hidden />
  if (r.kind === 'frame') return <FrameThumb id={r.id} size={42} />
  return (
    <span className={`plq plq-${METAL[rank] ?? BY_RARITY[r.rarity]} pth-plq`} aria-hidden>
      <Tag size={14} strokeWidth={2.2} />
    </span>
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
