import { memo } from 'react'
import { Check } from 'lucide-react'
import { DEFAULT_OWNED, rewardPrice, type RewardDef } from '../../lib/rewards'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { Good } from './Goods'
import { Pips } from './Pips'
import { Price } from './Price'
import type { SectionId } from './catalog'
import { useShopT } from './text'

export type ItemState = 'on' | 'owned' | 'free' | 'sale' | 'advent'

export interface ShelfItem {
  reward: RewardDef
  state: ItemState
  price: number
  affordable: boolean
}

const COLUMNS: Record<SectionId, [wide: number, narrow: number]> = {
  card: [2, 2],
  frame: [3, 3],
  title: [2, 2],
  accent: [4, 3],
  effect: [3, 3],
  ny: [3, 2],
  mine: [3, 2],
}

/**
 * Полки раздела: вещи стоят на доске, под доской — подписи. Доска у ряда одна на
 * всю ширину экрана, поэтому ряды режем сами, а высота места под вещь задана
 * видом (`--ah`): иначе вещи разной высоты стояли бы на разных досках. Память (memo):
 * порция дорисовывает один раздел, остальные не перерисовываются.
 */
export const Shelves = memo(function Shelves({
  id,
  items,
  narrow,
  onOpen,
}: {
  id: SectionId
  items: ShelfItem[]
  narrow: boolean
  onOpen: (r: RewardDef) => void
}) {
  const cols = COLUMNS[id][narrow ? 1 : 0]
  const rows: ShelfItem[][] = []
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols))
  return (
    <>
      {rows.map((row) => (
        <div key={row[0].reward.id} className={`shop-row shop-row-${id}${row.every((it) => it.reward.kind === 'title') ? ' is-flat' : ''}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          <span className="shop-edge" aria-hidden />
          {row.map((it) => (
            <Cell key={it.reward.id} {...it} small={cols > 2} ring={narrow ? 72 : id === 'frame' ? 88 : 76} onOpen={onOpen} />
          ))}
        </div>
      ))}
    </>
  )
})

const Cell = memo(function Cell({
  reward,
  state,
  price,
  affordable,
  small,
  ring,
  onOpen,
}: ShelfItem & { small: boolean; ring: number; onOpen: (r: RewardDef) => void }) {
  const t = useT()
  const st = useShopT()
  const name = t('reward.' + reward.id + '.name')
  return (
    <button type="button" data-item={reward.id} data-state={state} className="shop-cell" onClick={() => onOpen(reward)}>
      <span className="shop-art" aria-hidden={reward.kind === 'title' || undefined}>
        <Good reward={reward} ring={ring} />
      </span>
      <span className="shop-label">
        {/* На табличке название уже выбито — под ней редкость. */}
        {reward.kind === 'title' ? (
          <>
            <Pips rarity={reward.rarity} />
            <span className="sr-only">{name}</span>
          </>
        ) : (
          <span className="shop-name">{name}</span>
        )}
        <span className="shop-line">
          {state === 'on' ? (
            <span className="shop-on">
              <Check size={14} strokeWidth={3} aria-hidden />
              {st('on')}
            </span>
          ) : state === 'owned' ? (
            DEFAULT_OWNED.includes(reward.id) ? st('free') : st(reward.source ? 'got' : 'owned')
          ) : state === 'advent' ? (
            st('ny.badge')
          ) : price === 0 ? (
            st('free')
          ) : (
            <>
              {reward.fresh && <b className="shop-new">{st('new')}</b>}
              <Price price={price} full={rewardPrice(reward)} size={small ? 13 : 14} className={affordable ? '' : 'is-far'} />
            </>
          )}
        </span>
      </span>
    </button>
  )
})
