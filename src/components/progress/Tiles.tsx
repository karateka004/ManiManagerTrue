/** Плитки хаба с собственной подпиской: монеты не перерисовывают страницу. */
import { memo } from 'react'
import { Coins } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import '../../lib/dict/progress'
import { fmtNum } from '../../lib/fmtNum'
import { Odometer } from '../ui/Odometer'
import { Tile, TileBadge } from '../ui/Tile'
import { useHubT } from './text'

export const ShopTile = memo(function ShopTile({ onOpen }: { onOpen: () => void }) {
  const t = useT()
  const coins = useStore((s) => s.coins)
  const lang = useStore((s) => s.lang)
  return (
    <Tile
      scene="coins"
      title={t('shop.title')}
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

export const PathTile = memo(function PathTile({ onOpen }: { onOpen: () => void }) {
  const h = useHubT()
  return <Tile scene="path" title={h('tile.path')} onClick={onOpen} />
})
