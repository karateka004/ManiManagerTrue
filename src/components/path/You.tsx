import { useEffect, useRef } from 'react'
import { Check } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { tg, hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { levelFor, recordsFor } from '../../lib/levels'
import { DEFAULT_EQUIPPED, getReward, REWARDS } from '../../lib/rewards'
import { rankOf } from '../../lib/ranks'
import type { PathState } from '../../lib/usePrizes'
import { canOpenTitleCard } from '../../lib/openTitleCard'
import { ClaimButton } from '../ui/ClaimButton'
import { Plaque } from '../shop/Plaque'
import { FrameThumb } from './PathThumb'
import { ShowButton, type Claim } from './Step'
import { Coin } from './Sky'
import { usePathT } from './text'

/** Титулы для выбора: сначала особые, потом за уровни сверху вниз, потом магазинные. */
const ORDER = { gift: 0, quest: 0, advent: 0, path: 1, level: 2 } as const
const TITLES = REWARDS.filter((r) => r.kind === 'title' && r.id !== DEFAULT_EQUIPPED.title)
  .map((r) => ({ r, o: r.source ? ORDER[r.source] : 3 }))
  .sort((a, b) => a.o - b.o || b.r.unlockLevel - a.r.unlockLevel)
  .map((x) => x.r)

/** Где может встать верх карточки: под шапкой экрана, с местом для монеты. */
export const underTop = (el: Element): number => (el.closest('[data-path]')?.querySelector<HTMLElement>('.pth-top > div')?.offsetHeight ?? 90) + 10

/**
 * «Ты здесь»: монета на дороге и твоя строка рейтинга крупно — ник, титул и рамка.
 * Тут же всё, что делают одним пальцем: забрать, сменить титул, показать другу.
 */
export function You({
  path,
  what,
  open,
  setOpen,
  onClaim,
}: {
  path: PathState
  /** Что ждёт, словами. */
  what: string
  /** Раскрыт выбор титула. */
  open: boolean
  setOpen: (v: boolean) => void
  onClaim: Claim
}) {
  const t = useT()
  const pt = usePathT()
  const frame = useStore((s) => s.equipped.frame)
  const titleId = useStore((s) => s.equipped.title)
  const owned = useStore((s) => s.owned)
  const equipReward = useStore((s) => s.equipReward)
  const root = useRef<HTMLDivElement>(null)
  const lvl = levelFor(path.xp)
  const title = titleId === DEFAULT_EQUIPPED.title ? undefined : getReward(titleId)
  const mine = TITLES.filter((r) => owned.includes(r.id))

  // Список раскрылся под нижнюю панель — подвинуть страницу, чтобы карточка встала под шапку.
  useEffect(() => {
    if (!open) return
    const el = root.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const over = Math.min(r.bottom - (window.innerHeight - 104), r.top - underTop(el))
    if (over > 0) window.scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [open])

  return (
    <div className="pth-you" ref={root} data-you>
      <Coin ratio={lvl.isMax ? 1 : lvl.ratio} />
      <div className="pth-you-head">
        <div className="text-[13px] font-bold leading-snug">{pt('level_rank', { rank: t('rank.' + rankOf(path.level).id), n: path.level })}</div>
        <div className="text-balance text-[13px] leading-snug text-ink-muted">
          {lvl.isMax ? pt('max', { n: path.level }) : `${pt('to_next', { n: lvl.toNext, level: pt.toLevel(lvl.level + 1) })}, ${pt('need_records', { n: recordsFor(lvl.toNext) })}`}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3.5">
        <FrameThumb id={frame} size={58} />
        <div className="min-w-0 flex-1">
          <bdi className="block truncate text-[18px] font-extrabold leading-tight" {...MASK}>
            {tg.user?.first_name?.trim() || pt('you')}
          </bdi>
          {title ? (
            <div className="mt-1.5" data-worn={title.id}>
              <Plaque key={title.id} reward={title} className="pth-title pth-swap" />
            </div>
          ) : (
            <div className="mt-0.5 text-[14px] leading-snug text-ink-muted">{t('level.t' + path.level)}</div>
          )}
        </div>
      </div>

      {path.ready.length > 1 && (
        <div className="pth-ready" data-claim-all>
          <div className="min-w-0 flex-[1_1_130px]">
            <div className="text-balance text-[15px] font-bold leading-snug">{pt('all.title', { n: path.ready.length })}</div>
            <div className="text-[13px] leading-snug text-ink-muted">{what}</div>
          </div>
          <ClaimButton onClick={(e) => onClaim(path.ready, e.currentTarget)}>{pt('all.cta')}</ClaimButton>
        </div>
      )}

      {(mine.length > 0 || canOpenTitleCard()) && (
        <div className="mt-3 flex flex-wrap gap-x-2">
          {mine.length > 0 && (
            <button
              type="button"
              className="press pth-tap flex-1"
              aria-expanded={open}
              onClick={() => {
                hapticTap()
                setOpen(!open)
              }}
            >
              <span className="pth-btn pth-quiet w-full">{pt(open ? 'close' : title ? 'change' : 'pick')}</span>
            </button>
          )}
          <ShowButton wide />
        </div>
      )}

      {open && (
        <div className="pth-mine" role="group" aria-label={pt('mine')} data-mine>
          {mine.map((r) => {
            const on = r.id === titleId
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                className={clsx('press-soft relative flex min-h-[46px] items-stretch rounded-[9px]', on && 'pth-on')}
                onClick={() => {
                  hapticTap()
                  equipReward('title', on ? DEFAULT_EQUIPPED.title : r.id)
                }}
              >
                <Plaque reward={r} />
                {on && (
                  <span className="pth-tick" aria-hidden>
                    <Check size={13} strokeWidth={3.2} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
