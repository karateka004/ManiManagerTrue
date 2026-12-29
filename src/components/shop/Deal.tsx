import { memo } from 'react'
import { Check, Clock3 } from 'lucide-react'
import { DAILY_DISCOUNT_PCT, rewardPrice, type RewardDef } from '../../lib/rewards'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { UNMASK } from '../../lib/clarity'
import { Good, GoodMini } from './Goods'
import { Price } from './Price'
import type { ShelfItem } from './Shelf'
import { useShopT } from './text'

/** Витрина дня: одна вещь крупно под светом, остальные — ячейками под ней. */
export const Deal = memo(function Deal({ items, until, onOpen }: { items: ShelfItem[]; until: string; onOpen: (r: RewardDef) => void }) {
  const t = useT()
  const st = useShopT()
  const [main, ...rest] = items
  const status = (it: ShelfItem) => (
    <span className="shop-deal-on">
      <Check size={14} strokeWidth={3} aria-hidden />
      {st(it.state === 'on' ? 'on' : 'owned')}
    </span>
  )
  const bought = (it: ShelfItem) => it.state === 'on' || it.state === 'owned'
  return (
    <section className="shop-velvet mx-4 mt-4" aria-label={st('deal')}>
      <span className="shop-spot" aria-hidden />
      <span className="shop-awning" aria-hidden />
      <div className="relative flex items-center justify-between gap-3 px-4 pt-[26px]">
        <h2 className="text-[15px] font-semibold" {...UNMASK}>
          {st('deal')} <span className="font-medium text-white/70">−{DAILY_DISCOUNT_PCT}%</span>
        </h2>
        <span className="flex items-center gap-1 text-[13px] font-medium tabular-nums text-white/70" aria-label={st('deal.until', { time: until })}>
          <Clock3 size={13} strokeWidth={2.4} aria-hidden />
          {until}
        </span>
      </div>
      <button type="button" data-deal={main.reward.id} className="shop-deal-main" onClick={() => onOpen(main.reward)}>
        <span className="shop-obj" aria-hidden>
          <Good reward={main.reward} big ring={124} />
        </span>
        <span className="shop-deal-info relative flex w-full items-end justify-between gap-3 px-4 pb-4 pt-3 text-left">
          <span className="min-w-0">
            <span className="block text-[18px] font-extrabold leading-tight">{t('reward.' + main.reward.id + '.name')}</span>
            <span className="mt-1 block text-balance text-[13px] font-medium leading-snug text-white/75">{t('reward.' + main.reward.id + '.hint')}</span>
          </span>
          {bought(main) ? status(main) : (
            <span className="shop-deal-buy">
              <Price price={main.price} full={rewardPrice(main.reward)} />
            </span>
          )}
        </span>
      </button>
      {rest.length > 0 && (
        <div className="shop-deal-rest">
          {rest.map((it) => (
            <button type="button" key={it.reward.id} data-deal={it.reward.id} onClick={() => onOpen(it.reward)}>
              <span className="flex w-[50px] shrink-0 justify-center" aria-hidden>
                <GoodMini reward={it.reward} />
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-[14px] font-semibold leading-tight">{t('reward.' + it.reward.id + '.name')}</span>
                <span className="mt-1 block text-[14px] font-bold">
                  {bought(it) ? status(it) : <Price price={it.price} full={rewardPrice(it.reward)} size={13} />}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
})
