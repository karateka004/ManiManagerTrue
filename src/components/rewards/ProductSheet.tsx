import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Coins, Gift } from 'lucide-react'
import { RECORD_COINS, useStore } from '../../store/transactions'
import { DEFAULT_EQUIPPED, rewardPrice, type RewardDef } from '../../lib/rewards'
import { coinsWord, useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { hapticNotify, hapticTap } from '../../lib/telegram'
import { burst, RARITY_FX } from '../../lib/fx'
import { QUESTS } from '../../lib/quests'
import { PATH } from '../../lib/prizes'
import { selectPath, selectWeek } from '../../lib/usePrizes'
import { effectiveStreak, streakReward } from '../../lib/streak'
import { dayjs } from '../../lib/format'
import { BottomSheet } from '../ui/BottomSheet'
import { Odometer } from '../ui/Odometer'
import { useAdventT } from '../advent/text'
import { Pips } from '../shop/Pips'
import { Price } from '../shop/Price'
import { priceOf } from '../shop/catalog'
import { useShopT } from '../shop/text'
import { RatingRow, RewardStage } from '../shop/Stage'

/**
 * Карточка вещи: примерка, цена и покупка в одном месте.
 *
 * Сначала видно, как вещь выглядит на тебе (на твоей карте, аватаре, в твоей
 * строке рейтинга) и сколько монет останется, и только потом — «Купить».
 * Монет не хватает — вместо погасшей кнопки список, где их взять.
 */
export function ProductSheet({
  reward,
  deal,
  onClose,
  onEarn,
}: {
  reward: RewardDef | null
  /** Витрина дня: цена считается той же функцией, что на полках. */
  deal: readonly string[]
  onClose: () => void
  /** «К заданиям» — назад на хаб «Прогресса». */
  onEarn: () => void
}) {
  // Последняя показанная вещь живёт, пока шторка уезжает (иначе при закрытии
  // содержимое исчезало бы до конца анимации).
  const [shown, setShown] = useState(reward)
  useEffect(() => {
    if (reward) setShown(reward)
  }, [reward])

  return (
    <BottomSheet open={reward !== null} onClose={onClose} padBottom={16}>
      {shown && <Body key={shown.id} reward={shown} price={priceOf(shown, deal)} onClose={onClose} onEarn={onEarn} />}
    </BottomSheet>
  )
}

const MAIN = 'press-soft flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3.5 text-[16px] font-bold text-white'
const QUIET = 'flex items-center justify-center gap-2 rounded-full bg-surface-sunken py-3.5 text-[15px] font-bold text-ink'
const SECOND = 'press mt-1 w-full rounded-full py-3 text-center text-[15px] font-semibold text-ink-muted'

function Body({ reward, price, onClose, onEarn }: { reward: RewardDef; price: number; onClose: () => void; onEarn: () => void }) {
  const t = useT()
  const st = useShopT()
  const at = useAdventT()
  const lang = useStore((s) => s.lang)
  const coins = useStore((s) => s.coins)
  const owned = useStore((s) => s.owned.includes(reward.id))
  const equippedId = useStore((s) => s.equipped[reward.kind])
  const buyReward = useStore((s) => s.buyReward)
  const equipReward = useStore((s) => s.equipReward)
  const stageRef = useRef<HTMLDivElement>(null)
  const [justBought, setJustBought] = useState(false)

  const affordable = coins >= price
  const equipped = equippedId === reward.id
  const base = DEFAULT_EQUIPPED[reward.kind]
  const level = reward.source === 'path' || reward.source === 'level' ? PATH.find((p) => p.reward === reward.id)?.level : undefined

  const buy = () => {
    if (owned || !affordable || !buyReward(reward.id, price)) return
    hapticNotify('success')
    equipReward(reward.kind, reward.id) // купленное сразу надето
    setJustBought(true)
    burst(stageRef.current, {
      colors: RARITY_FX[reward.rarity],
      count: reward.rarity === 'rare' ? 18 : 30,
      spread: 130,
      confetti: reward.rarity !== 'rare',
    })
  }

  const wear = (id: string) => {
    hapticTap()
    equipReward(reward.kind, id)
  }

  return (
    <div className="px-5" data-product={reward.id}>
      <div ref={stageRef} className="tab-enter">
        <RewardStage reward={reward} />
      </div>

      <h2 className="mt-4 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
        {st(`item.${reward.kind}`, { name: t('reward.' + reward.id + '.name') })}
      </h2>
      <p className="mt-1 text-[14px] font-medium leading-snug text-ink-muted">{t('reward.' + reward.id + '.hint')}</p>
      {/* Редкость — ромбиками и словом, цветом редкости (rarity-text-*: янтарь
          редкости на белом читался бы при контрасте 2,2:1). */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 text-[13px] font-semibold">
        <Pips rarity={reward.rarity} />
        <span className={`rarity-text-${reward.rarity}`}>{t('rarity.' + reward.rarity)}</span>
        {level && <span className="font-medium text-ink-subtle">{st('from.level', { n: level })}</span>}
      </div>

      {(reward.kind === 'frame' || reward.kind === 'title') && (
        <div className="mt-4 border-t border-hairline pt-3">
          <RatingRow reward={reward} />
        </div>
      )}

      <div className="mt-5">
        {owned ? (
          <>
            {equipped ? (
              <div key={justBought ? 'bought' : 'eq'} className={QUIET}>
                <Check size={18} strokeWidth={2.8} className="pop" />
                {st(justBought ? 'bought' : 'on')}
              </div>
            ) : (
              <button type="button" onClick={() => wear(reward.id)} className={MAIN}>
                {st(reward.id === 'frame_none' || reward.id === 'effect_none' ? 'pick' : 'wear')}
              </button>
            )}
            {/* Снять — тоже одним нажатием, не ища стартовую вещь на полке. */}
            {justBought ? (
              <button type="button" onClick={onClose} className={SECOND}>
                {st('close')}
              </button>
            ) : (
              equipped &&
              base !== reward.id && (
                <button type="button" data-take-off onClick={() => wear(base)} className={SECOND}>
                  {reward.kind === 'frame' || reward.kind === 'effect'
                    ? st(`off.${reward.kind}`)
                    : st('off.back', { name: t('reward.' + base + '.name') })}
                </button>
              )
            )}
          </>
        ) : reward.source === 'advent' ? (
          // Новогодняя коллекция: примерить можно, купить — нет, только из окошка.
          <div className={QUIET}>
            <Gift size={18} strokeWidth={2.4} />
            {at('shop.only')}
          </div>
        ) : affordable ? (
          <button type="button" onClick={buy} data-buy className={MAIN}>
            {st('buy')} <Price price={price} full={rewardPrice(reward)} size={17} />
          </button>
        ) : (
          <Earn price={price} coins={coins} full={rewardPrice(reward)} onEarn={() => { onClose(); onEarn() }} />
        )}
      </div>

      {/* Одна подпись о монетах: до покупки — сколько останется, после — сколько
          есть (барабаном: видно, как сумма уменьшилась). */}
      {!owned && !reward.source && affordable && (
        <div className="mt-3 text-center text-[13px] font-medium tabular-nums text-ink-subtle" data-left>
          {coins === price
            ? st('left.zero')
            : st('left', { n: (coins - price).toLocaleString('ru-RU'), word: coinsWord(lang, coins - price) })}
        </div>
      )}
      {justBought && (
        <div className="flex items-center justify-center gap-1 text-[13px] font-medium tabular-nums text-ink-subtle">
          {t('shop.balance')}
          <span className="inline-flex items-center gap-1 font-semibold text-ink-muted">
            <Odometer text={coins.toLocaleString('ru-RU')} /> {coinsWord(lang, coins)}
          </span>
        </div>
      )}
    </div>
  )
}

/** Монет не хватает: сколько уже есть и где взять остальное. Обещаем только то, что сейчас доступно. */
function Earn({ price, full, coins, onEarn }: { price: number; full: number; coins: number; onEarn: () => void }) {
  const st = useShopT()
  const lang = useStore((s) => s.lang)
  const path = useStore(selectPath)
  const week = useStore(selectWeek)
  const claimed = useStore((s) => s.claimedQuests)
  const streak = useStore((s) => s.streak)
  const coinDay = useStore((s) => s.coinDay)

  const { sources, ready } = useMemo(() => {
    const prizes = week ? [...week.marks, week.challenge] : []
    const sum = (list: { coins: number }[]) => list.reduce((n, x) => n + x.coins, 0)
    const readyCoins = path.readyCoins + sum(prizes.filter((p) => p.ready)) + (week?.past.coins ?? 0)
    const weekLeft = sum(prizes.filter((p) => !p.taken && !p.ready))
    const today = dayjs().format('YYYY-MM-DD')
    const day =
      (coinDay === today ? 0 : RECORD_COINS) +
      (streak.lastClaim === today ? 0 : streakReward(effectiveStreak(streak) + 1).coins)
    const quests = sum(QUESTS.filter((q) => q.group !== 'limited' && !claimed.includes(q.id)))
    const n = (x: number) => x.toLocaleString('ru-RU')
    return {
      ready: readyCoins > 0,
      sources: [
        { id: 'ready', on: readyCoins, label: st('src.ready'), value: '+' + n(readyCoins) },
        { id: 'day', on: day, label: st('src.day'), value: '+' + n(day) },
        { id: 'quests', on: quests, label: st('src.quests'), value: st('src.upto', { n: n(quests) }) },
        { id: 'week', on: weekLeft, label: st('src.week'), value: st('src.upto', { n: n(weekLeft) }) },
        { id: 'level', on: path.next?.coins ?? 0, label: st('src.level', { n: path.next?.level ?? 0 }), value: '+' + n(path.next?.coins ?? 0) },
      ].filter((x) => x.on > 0),
    }
  }, [claimed, coinDay, path, st, streak, week])

  return (
    <div data-short>
      <div className="flex items-baseline justify-between gap-3 text-[15px] font-bold text-ink">
        <span>{st('short', { n: (price - coins).toLocaleString('ru-RU'), word: coinsWord(lang, price - coins) })}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold tabular-nums text-ink-subtle">
          <Coins size={14} strokeWidth={2.4} className="shop-gold" aria-hidden />
          {price < full && <s className="font-medium opacity-70">{full.toLocaleString('ru-RU')}</s>}
          {st('short.of', { have: coins.toLocaleString('ru-RU'), price: price.toLocaleString('ru-RU') })}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, (coins / price) * 100)}%` }} />
      </div>
      <div className="mt-4 text-[13px] font-medium text-ink-subtle">{st('where')}</div>
      <ul className="mt-1">
        {sources.slice(0, 4).map((x) => (
          <li key={x.id} data-src={x.id} className="flex items-center justify-between gap-3 border-t border-hairline py-2.5 text-[15px] font-medium text-ink first:border-t-0">
            <span>{x.label}</span>
            <span className="inline-flex shrink-0 items-center gap-1 font-bold tabular-nums">
              {x.value}
              <Coins size={14} strokeWidth={2.4} className="shop-gold" aria-hidden />
            </span>
          </li>
        ))}
      </ul>
      <button type="button" data-earn onClick={onEarn} className={`${MAIN} mt-3`}>
        {st(ready ? 'go.claim' : 'go')}
      </button>
    </div>
  )
}
