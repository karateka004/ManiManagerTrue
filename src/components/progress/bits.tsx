/** Мелочи хаба «Прогресса»: кольцо прогресса, награда числом, выдача с полётом монет. */
import type { ReactNode } from 'react'
import { Coins } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { hapticNotify } from '../../lib/telegram'
import { centerOf, floatText, flyCoins } from '../../lib/fx'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'
import { getReward } from '../../lib/rewards'
import { coinsWord, translate } from '../../lib/i18n'
import '../../lib/dict/items'
import { afterFrame } from '../../lib/afterFrame'
import { claimPrizes, type PrizeGain } from '../../lib/usePrizes'
import { requestPath } from '../../lib/rewardsNav'
import { ClaimButton } from '../ui/ClaimButton'
import { useHubT, type HubT } from './text'

const R = 20
const LEN = 2 * Math.PI * R

/** Кольцо 44 px вокруг иконки; `ratio` 0…1. Переход — обычный CSS, число — сразу итоговое. */
export function Ring({ ratio, children }: { ratio: number; children: ReactNode }) {
  return (
    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center text-ink-muted">
      <svg className="absolute inset-0" width={44} height={44} viewBox="0 0 44 44" fill="none" aria-hidden>
        <circle cx="22" cy="22" r={R} stroke="rgb(var(--c-surface-sunken))" strokeWidth="2.5" />
        {ratio > 0 && (
          <circle
            className="pgh-ring"
            cx="22"
            cy="22"
            r={R}
            stroke="var(--thread)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={LEN}
            strokeDashoffset={LEN * (1 - Math.min(1, ratio))}
            transform="rotate(-90 22 22)"
          />
        )}
      </svg>
      {children}
    </span>
  )
}

/** «◎ 25» приглушённо. */
export function CoinsLine({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-ink-muted">
      <Coins size={12} strokeWidth={2.4} className="gold-ink" aria-hidden />
      {n}
    </span>
  )
}

/** Всё готовое карточки — одной строкой с одной «Забрать»: кнопка у каждой отметки была стеной кнопок. */
export function ReadyLine({ n, title, xp, coins, onClaim, className = '', ...rest }: { n: number; title?: string; xp: number; coins: number; onClaim: (from: Element) => void; className?: string }) {
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`} {...rest}>
      <span className="min-w-[8em] flex-1">
        <span className="block text-[15px] font-semibold leading-snug text-ink">{title ?? (n === 1 ? h('hero.ready1') : h('hero.ready', { n }))}</span>
        <span className="caption block tabular-nums leading-snug text-ink-muted">{h('q.reward', { xp, coins, word: coinsWord(lang, coins) })}</span>
      </span>
      <ClaimButton data-ready-claim onClick={(e) => onClaim(e.currentTarget)}>
        {h('claim')}
      </ClaimButton>
    </div>
  )
}

/** «+30 XP» над кнопкой и монеты к счётчику. Замер кнопки — до изменения стора: после него её может не быть. */
export function celebrate(from: Element | { x: number; y: number } | null, xp: number, coins: number) {
  const at = from instanceof Element ? centerOf(from) : from
  if (!at) return
  floatText(at, xp > 0 ? `+${xp} XP` : `+${coins}`)
  if (coins > 0) flyCoins(at, Math.min(9, 3 + Math.round(coins / 5)))
}

/**
 * Забрать награды «Пути» или «Недели». Вещь не надеваем: снять надетое без
 * спроса — отнять; «Надеть» — в тосте (несколько вещей — «Посмотреть» на «Пути»).
 */
export function claim(keys: readonly string[], from: Element, t: HubT) {
  const at = centerOf(from)
  const gain = claimPrizes(keys)
  if (!gain) return
  hapticNotify('success')
  clarityEvent(gain.levels.length ? 'path_claim' : 'week_claim')
  // Кадр с новым состоянием — первым, частицы и тост — следом, не одной задачей с перерисовкой.
  afterFrame(() => {
    celebrate(at, gain.xp, gain.coins)
    afterFrame(() => tell(gain, t))
  })
}

/** Что получено — тостом; вещь можно сразу надеть. */
function tell(gain: PrizeGain, t: HubT) {
  const one = gain.rewards.length === 1 ? getReward(gain.rewards[0]) : undefined
  const { lang, equipReward } = useStore.getState()
  if (one) {
    showToast({
      icon: 'gift',
      text: t('got.one', { name: translate(lang, 'reward.' + one.id + '.name') }),
      action: { label: translate(lang, 'roadpass.equip'), run: () => equipReward(one.kind, one.id) },
    })
  } else if (gain.rewards.length > 1) {
    showToast({
      icon: 'gift',
      text: t('got.many', { n: gain.rewards.length }),
      action: { label: t('got.look'), run: requestPath },
    })
  }
}
