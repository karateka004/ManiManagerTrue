/** Плитки хаба с собственной подпиской: монеты и опыт не перерисовывают страницу. */
import { memo } from 'react'
import { Coins } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import '../../lib/dict/progress'
import { DAILY_DISCOUNT_PCT, SHOP_REWARDS, rewardPrice } from '../../lib/rewards'
import { MAX_LEVEL } from '../../lib/levels'
import { usePath } from '../../lib/usePrizes'
import { fmtNum } from '../../lib/fmtNum'
import { Odometer } from '../ui/Odometer'
import { Tile, TileBadge } from '../ui/Tile'
import { levelsWord, useHubT } from './text'

/** То, что продаётся за монеты: стартовое бесплатное в коллекцию не считаем. */
const GOODS = SHOP_REWARDS.filter((r) => rewardPrice(r) > 0)

export const ShopTile = memo(function ShopTile({ festive, onOpen }: { festive: boolean; onOpen: () => void }) {
  const t = useT()
  const h = useHubT()
  const coins = useStore((s) => s.coins)
  const lang = useStore((s) => s.lang)
  const got = useStore((s) => GOODS.filter((r) => s.owned.includes(r.id)).length)
  return (
    <Tile
      scene="coins"
      festive={festive}
      accent="amber"
      title={t('shop.title')}
      // Всё куплено — витрины дня в Магазине уже нет, обещать скидку нельзя.
      subtitle={got === GOODS.length ? h('tile.shop_all') : h('tile.deal', { pct: DAILY_DISCOUNT_PCT })}
      badge={
        <TileBadge>
          {/* Сюда прилетают монетки после «Забрать» (data-coin-target). */}
          <span data-coin-target className="inline-flex items-center gap-1">
            <Coins size={12} strokeWidth={2.6} className="gold-ink" aria-hidden />
            <Odometer text={fmtNum(lang, coins)} />
          </span>
        </TileBadge>
      }
      onClick={onOpen}
    />
  )
})

export const PathTile = memo(function PathTile({ festive, onOpen }: { festive: boolean; onOpen: () => void }) {
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const { level } = usePath()
  const left = MAX_LEVEL - level
  return (
    <Tile
      scene="path"
      festive={festive}
      accent="violet"
      title={h('tile.path')}
      subtitle={
        // Сколько наград ждёт, говорит карточка уровня — здесь того же числа не повторяем.
        left > 0 ? h('tile.path_left', { n: left, word: levelsWord(lang, left) }) : h('tile.path_top')
      }
      onClick={onOpen}
    />
  )
})
