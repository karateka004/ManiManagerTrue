import { User } from 'lucide-react'
import type { RewardDef } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { RewardBadge } from './RewardBadge'
import { FrameRing } from './FrameRing'

/**
 * Маленькое превью вещи (подарок адвент-календаря): мини-карта для обложки, кольцо для
 * рамки, жетон для остального. По превью видно, ЧТО покупаешь, а не только
 * как это называется.
 */
export function RewardThumb({ reward, dim }: { reward: RewardDef; dim?: boolean }) {
  const filter = dim ? 'grayscale(0.6) opacity(0.7)' : undefined
  if (reward.kind === 'card') {
    return (
      // Сама обложка, крупно и без «текста»: яркие полоски-заглушки были
      // заметнее фона, и все тёмные карты выглядели одинаково.
      <span
        className={`hero-surface block [--cs:0.32px] [--cz:165%] h-[36px] w-[56px] rounded-[10px] ${heroSkinClass(reward.id)}`}
        style={{ filter }}
        aria-hidden
      >
        <span className="absolute bottom-[7px] left-[7px] h-[3px] w-[18px] rounded-full bg-white/35" />
      </span>
    )
  }
  if (reward.kind === 'frame') {
    return (
      <span style={{ filter }} aria-hidden>
        <FrameRing frameId={reward.id} size={40} animate={false}>
          <span className="flex h-full w-full items-center justify-center rounded-full bg-surface-sunken text-ink-subtle">
            <User size={17} strokeWidth={2.2} />
          </span>
        </FrameRing>
      </span>
    )
  }
  if (reward.kind === 'accent' && reward.palette) {
    return <RewardBadge rewardId={reward.id} palette={reward.palette} size={40} dim={dim} />
  }
  return <RewardBadge rewardId={reward.id} rarity={reward.rarity} size={40} dim={dim} />
}
