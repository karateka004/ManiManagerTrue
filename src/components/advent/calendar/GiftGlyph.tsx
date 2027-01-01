import { getReward } from '../../../lib/rewards'
import type { DoorPrize } from '../../../lib/advent'
import { GiftArt } from './GiftArt'

/** Вещи окошек без награды-предмета — порядок кадров в gifts/things.webp (scripts/skins/gifts/things.mjs). */
const THINGS = ['chest', 'freeze', 'coins_s', 'coins_m', 'coins_l'] as const
export type ThingId = (typeof THINGS)[number]

/** Сундучок, льдинка-заморозка или монеты — пиксельным предметом. */
export const Thing = ({ id }: { id: ThingId }) => (
  <span className="adv-thing" style={{ backgroundPositionX: `${(THINGS.indexOf(id) / (THINGS.length - 1)) * 100}%` }} aria-hidden />
)

/** Сколько монет — таким и рисунком, и названием: горсть, мешочек, дождь. */
export const coinsSize = (n: number): ThingId => (n <= 15 ? 'coins_s' : n <= 25 ? 'coins_m' : 'coins_l')

/** Что лежит в открытом ящичке шкатулки: сама вещь (GiftArt), заморозка — льдинкой, монеты — монетой с числом. */
export function GiftGlyph({ prize }: { prize: DoorPrize }) {
  if (prize.type === 'item' || (prize.type === 'chest' && prize.id)) {
    const r = getReward(prize.id as string)
    if (r)
      return (
        <span className={`gg gg-item gg-${r.kind} gg-${r.rarity}`}>
          <GiftArt reward={r} />
        </span>
      )
  }
  if (prize.type === 'coins')
    return (
      <span className="gg gg-coins">
        <i className="adv-coin" />
        <b>{prize.coins}</b>
      </span>
    )
  return (
    <span className={`gg gg-${prize.type === 'freeze' ? 'freeze' : 'chest'}`}>
      <Thing id={prize.type === 'freeze' ? 'freeze' : 'chest'} />
    </span>
  )
}
