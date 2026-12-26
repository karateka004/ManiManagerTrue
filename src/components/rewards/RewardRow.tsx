import { memo } from 'react'
import { Check, Gift } from 'lucide-react'
import { CoinAmount } from './CoinAmount'
import { useStore } from '../../store/transactions'
import { translate, type Lang } from '../../lib/i18n'
import '../../lib/dict/items'
import '../../lib/dict/progress'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { rewardPrice, type RewardDef } from '../../lib/rewards'
import { RewardThumb } from './RewardPreview'

interface Props {
  reward: RewardDef
  lang: Lang
  owned: boolean
  equipped: boolean
  /** Хватает ли монет (по цене строки — со скидкой, если она есть). */
  affordable: boolean
  /** Подпись вещи новогодней коллекции вместо цены («Из окошка»). */
  adventBadge: string
  /** Скидочная цена (витрина дня). Если задана и меньше обычной — показываем скидку. */
  priceOverride?: number
  /** Открыть шторку товара: примерка и покупка там. */
  onOpen: (reward: RewardDef, priceOverride?: number) => void
}

/**
 * Строка магазина: превью + название + одно состояние справа.
 *
 * 2.1: покупка больше не происходит нажатием на цену в строке — строка
 * открывает шторку с примеркой, ценой и «Купить». Купленное можно надеть
 * прямо отсюда (это не тратит монет). Точка редкости убрана: редкость и так
 * видна по цене, а в шторке названа словом.
 *
 * Стор читает сам Магазин и отдаёт готовое: строк тут под тридцать, и подписки
 * каждой (семь на строку) заметно удлиняли открытие экрана.
 */
export const RewardRow = memo(function RewardRow({ reward, lang, owned, equipped, affordable, adventBadge, priceOverride, onOpen }: Props) {
  const t = (key: string) => translate(lang, key)

  const fullPrice = rewardPrice(reward)
  const price = priceOverride ?? fullPrice
  const discounted = priceOverride != null && priceOverride < fullPrice

  const open = () => {
    hapticSelect()
    onOpen(reward, priceOverride)
  }

  const onEquip = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (!owned || equipped) return
    hapticTap()
    useStore.getState().equipReward(reward.kind, reward.id)
  }

  // Строка — не <button>: внутри неё настоящая кнопка «Надеть», а кнопка в
  // кнопке — невалидная вложенность (скринридер читает их одной). Поэтому
  // строка — div с ролью кнопки и клавиатурой.
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      className="row cursor-pointer"
    >
      <span className="mr-3 shrink-0">
        <RewardThumb reward={reward} dim={!owned && !affordable} />
      </span>

      <span className="row-main">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-ink">{t('reward.' + reward.id + '.name')}</span>
          {/* «Новое» — первым словом подписи, а не плашкой у названия: на
              320 px плашка съедала название до «Гологра…». */}
          <span className="caption mt-0.5 block truncate text-ink-subtle">
            {reward.fresh && !owned && (
              <span className="font-semibold text-brand-600 dark:text-brand-300">{t('shop.new')} · </span>
            )}
            {t('reward.' + reward.id + '.hint')}
          </span>
        </span>

        {owned ? (
          equipped ? (
            <span className="caption flex shrink-0 items-center gap-1 font-semibold text-ink-muted">
              <Check size={15} strokeWidth={2.8} className="pop" /> {t('roadpass.equipped')}
            </span>
          ) : (
            <button
              type="button"
              onClick={onEquip}
              className="press shrink-0 rounded-full bg-surface-sunken px-3.5 py-1.5 text-[13px] font-bold text-ink"
            >
              {t('roadpass.equip')}
            </button>
          )
        ) : reward.source === 'advent' ? (
          // Вещь новогодней коллекции не продаётся — она в окошке адвента.
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-surface-sunken px-3 py-1.5 text-[12px] font-bold text-ink-muted">
            <Gift size={13} strokeWidth={2.4} />
            {adventBadge}
          </span>
        ) : (
          <span
            className={`flex shrink-0 items-center gap-1 rounded-full bg-surface-sunken px-3 py-1.5 text-[13px] font-bold tabular-nums ${
              affordable ? 'text-ink' : 'text-ink-subtle'
            }`}
          >
            {discounted && (
              <span className="text-[11px] font-semibold text-ink-subtle line-through">{fullPrice.toLocaleString('ru-RU')}</span>
            )}
            <CoinAmount value={price} />
          </span>
        )}
      </span>
    </div>
  )
})
