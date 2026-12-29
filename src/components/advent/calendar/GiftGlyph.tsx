import { PackageOpen, Snowflake } from 'lucide-react'
import { getReward } from '../../../lib/rewards'
import type { DoorPrize } from '../../../lib/advent'
import { RewardThumb } from '../../rewards/RewardPreview'

/**
 * Что лежит в открытом ящичке шкатулки: настоящая миниатюра вещи (рамка
 * кольцом, титул и акцент — жетоном, обложка — карточкой), заморозка —
 * снежинкой, монеты — монетой с числом.
 */
export function GiftGlyph({ prize }: { prize: DoorPrize }) {
  if (prize.type === 'item' || (prize.type === 'chest' && prize.id)) {
    const r = getReward(prize.id as string)
    if (r)
      return (
        <span className={`gg gg-item gg-${r.kind} gg-${r.rarity}`}>
          <RewardThumb reward={r} />
        </span>
      )
  }
  if (prize.type === 'chest') {
    return (
      <span className="gg gg-icon gg-chest">
        <PackageOpen size={20} strokeWidth={2.2} />
      </span>
    )
  }
  if (prize.type === 'freeze') {
    return (
      <span className="gg gg-icon gg-freeze">
        <Snowflake size={20} strokeWidth={2.4} />
      </span>
    )
  }
  return (
    <span className="gg gg-icon gg-coins">
      <svg width={30} height={30} viewBox="0 0 30 30" aria-hidden>
        <circle cx="15" cy="15" r="14" fill="#F0B24A" />
        <path d="M20 1.93A14 14 0 0 1 10 28.07A17.5 17.5 0 0 0 20 1.93z" fill="#C98528" />
        <circle cx="15" cy="15" r="10.3" fill="#FFD98A" />
      </svg>
      <b>{prize.type === 'coins' ? prize.coins : ''}</b>
    </span>
  )
}
