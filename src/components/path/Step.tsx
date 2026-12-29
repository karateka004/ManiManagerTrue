import type { ReactNode } from 'react'
import { Check, Send } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { tg, hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { recordsFor } from '../../lib/levels'
import { DEFAULT_EQUIPPED, getReward, RARITY, type RewardDef } from '../../lib/rewards'
import { canOpenTitleCard, openTitleCard } from '../../lib/openTitleCard'
import type { PathStep } from '../../lib/usePrizes'
import { ClaimButton } from '../ui/ClaimButton'
import { RankSign } from '../rewards/RankSign'
import { Plaque } from '../shop/Plaque'
import { FrameThumb, PathThumb } from './PathThumb'
import { usePathT, type PathT } from './text'

/** Дорога слева: `done` — уже пролетел (сплошная), иначе впереди (пунктир). */
export function Lane({ done, children }: { done: boolean; children?: ReactNode }) {
  return <span className={clsx('pth-lane', done && 'is-done')}>{children && <span className="pth-node">{children}</span>}</span>
}

/** «Звездочёт · 8 700 XP»: перенеслось — точка у края прячется, а не висит. */
export function Dots({ text }: { text: string }) {
  return (
    <span className="pgh-dots block">
      <span>{text.split(' · ').map((part) => <i key={part}>{part}</i>)}</span>
    </span>
  )
}

export type Claim = (keys: string[], from: Element) => void

/**
 * Ступень: слева номер на дороге, справа награда. Титул — табличкой, она в строке
 * главная; имя уровня и опыт — подписью. `next` — ближайший титул: крупнее, со
 * всеми условиями и с образцом строки рейтинга.
 */
export function Step({ step, level, next = false, onClaim }: { step: PathStep; level: number; next?: boolean; onClaim: Claim }) {
  const t = useT()
  const pt = usePathT()
  const reward = getReward(step.reward)
  const title = reward?.kind === 'title' ? reward : undefined
  const done = level >= step.level
  const owned = useStore((s) => step.reward !== null && s.owned.includes(step.reward))
  const name = t('level.t' + step.level)
  const sub =
    step.state === 'days'
      ? pt('days_left', { n: step.daysLeft })
      : step.state === 'locked'
        ? <Dots text={`${name} · ${pt('xp', { n: step.minXp })}`} />
        : // Вещь уже своя (титулы до «Пути») — ждут только монеты; у строки «80 монет» число уже в заголовке.
          step.state === 'ready' && reward
          ? <Dots text={`${name} · ${pt('coins', { n: step.coins })}`} />
          : name
  const action =
    step.state === 'ready' ? (
      <ClaimButton aria-label={pt('claim_level', { level: pt('level', { n: step.level }) })} onClick={(e) => onClaim([step.key], e.currentTarget)}>
        {pt('claim')}
      </ClaimButton>
    ) : step.state === 'taken' && reward ? (
      <WearButton id={reward.id} />
    ) : null

  return (
    <li className={clsx('pth-step', next && 'is-next')} data-level={step.level} data-state={step.state} data-title={title ? '' : undefined}>
      <Lane done={done}>{done ? <RankSign level={step.level} size={34} /> : <b className="pth-num">{step.level}</b>}</Lane>
      <div className="pth-body">
        <span className="sr-only">{pt('level', { n: step.level })}. </span>
        {title ? (
          <>
            {next && <div className="pth-kicker">{pt('next_title')}</div>}
            <span className="sr-only">{pt('title_word')} </span>
            <Plaque reward={title} className="pth-title" />
            <div className="pth-line">
              <div className="pth-sub min-w-0 flex-1">{next ? <Need step={step} pt={pt} /> : sub}</div>
              {step.state === 'taken' && owned && <ShowButton id={title.id} />}
              {action}
            </div>
            {next && <Sample reward={title} />}
          </>
        ) : (
          <div className="pth-line">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-bold leading-snug">{reward ? pt.item(reward.id) : pt('coins', { n: step.coins })}</div>
              <div className="pth-sub">{sub}</div>
            </div>
            {action ?? (step.state === 'taken' ? <Check size={20} strokeWidth={2.6} className="pth-good mr-1 shrink-0" aria-hidden /> : reward && <PathThumb reward={reward.id} rank={step.rank} />)}
          </div>
        )}
      </div>
    </li>
  )
}

/** Чего не хватает до титула: опыт словами записей и дни учёта. */
function Need({ step, pt }: { step: PathStep; pt: PathT }) {
  return (
    <>
      {step.xpLeft > 0 && (
        <div>
          {pt('need_xp', { n: step.xpLeft })}, {pt('need_records', { n: recordsFor(step.xpLeft) })}
        </div>
      )}
      {step.daysLeft > 0 && <div>{pt('days_left', { n: step.daysLeft })}</div>}
    </>
  )
}

/** Ник с титулом той же строкой, что в рейтинге. */
function Nick({ reward }: { reward: RewardDef }) {
  const t = useT()
  const pt = usePathT()
  const en = useStore((s) => s.lang) === 'en'
  return (
    <span className="min-w-0 flex-1">
      <bdi className="block truncate text-[14px] font-semibold leading-snug" {...MASK}>
        {tg.user?.first_name?.trim() || pt('you')}
      </bdi>
      <b className="block text-[12.5px] font-semibold leading-snug" style={{ color: `color-mix(in srgb, ${RARITY[reward.rarity].color} 72%, rgb(var(--c-ink)))` }}>
        {en ? '“' : '«'}{t('reward.' + reward.id + '.name')}{en ? '”' : '»'}
      </b>
    </span>
  )
}

/** Образец: так титул увидят другие. Один на экран — под ближайшим титулом. */
function Sample({ reward }: { reward: RewardDef }) {
  const pt = usePathT()
  const frame = useStore((s) => s.equipped.frame)
  return (
    <div className="pth-sample" data-sample>
      <FrameThumb id={frame} size={30} />
      <Nick reward={reward} />
      <span className="pth-sample-note">{pt('sample')}</span>
    </div>
  )
}

/** «Показать другу» — карточка титула; вне Telegram и без записей её нет. */
export function ShowButton({ id, wide }: { id?: string; wide?: boolean }) {
  const pt = usePathT()
  if (!canOpenTitleCard()) return null
  return (
    <button
      type="button"
      className={clsx('press pth-tap', wide ? 'flex-1' : 'is-icon')}
      aria-label={wide || !id ? undefined : pt('show_item', { name: pt.item(id) })}
      onClick={() => {
        hapticTap()
        openTitleCard(id)
      }}
    >
      <span className={clsx('pth-btn', wide ? 'w-full pth-quiet' : 'pth-icon')}>{wide ? pt('show') : <Send size={18} strokeWidth={2.2} aria-hidden />}</span>
    </button>
  )
}

/** «Надеть» — «Надето»: второе касание снимает (титул, рамка и обложка возвращаются к обычным). */
export function WearButton({ id }: { id: string }) {
  const pt = usePathT()
  const kind = getReward(id)?.kind ?? 'title'
  const on = useStore((s) => s.equipped[kind] === id)
  const equipReward = useStore((s) => s.equipReward)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={pt(on ? 'take_off' : 'put_on', { name: pt.item(id) })}
      className="press pth-tap"
      onClick={(e) => {
        // «Забрать» только что стояла на этом месте: второе касание подряд — ещё про неё.
        if (e.detail > 1) return
        hapticTap()
        equipReward(kind, on ? DEFAULT_EQUIPPED[kind] : id)
      }}
    >
      <span className={clsx('pth-btn', on ? 'pth-good px-0' : 'pth-quiet')}>
        {on && <Check size={16} strokeWidth={2.8} className="pop" aria-hidden />}
        {pt(on ? 'equipped' : 'equip')}
      </span>
    </button>
  )
}
