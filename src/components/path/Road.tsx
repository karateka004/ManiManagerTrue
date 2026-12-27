import { useId } from 'react'
import { Check } from 'lucide-react'
import clsx from 'clsx'
import { useStore } from '../../store/transactions'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { hapticTap } from '../../lib/telegram'
import { DEFAULT_EQUIPPED, getReward } from '../../lib/rewards'
import type { PathStep } from '../../lib/usePrizes'
import { ClaimButton } from '../ui/ClaimButton'
import { RankSign } from '../rewards/RankSign'
import { PathThumb } from './PathThumb'
import { usePathT } from './text'

/** Где стоит узел ступени, в долях колонки 130 (на 320 px колонка у́же — сжимается вместе с рисунком). */
const X = [44, 64, 78, 64, 44] as const
const W = 130

/**
 * Отрезок ремня одной строки: от середины пути до прошлого узла — через свой узел —
 * до середины пути к следующему. Рисунок свой у каждой строки и тянется за её
 * высотой (`preserveAspectRatio="none"`, толщина линий не тянется), поэтому
 * крупный шрифт раздвигает строки, а дорога остаётся целой.
 */
function halves(i: number): { up: string; down: string } {
  const x = X[i]
  const prev = X[i - 1] ?? x
  const next = X[i + 1] ?? x
  // Кривая между узлами с вертикальными касательными, разрезанная пополам.
  const half = (to: number, y: (v: number) => number) =>
    `M${(x + to) / 2} ${y(-1)}L${(x + to) / 2} ${y(0)}C${(3 * x + to) / 4} ${y(12.5)} ${x} ${y(25)} ${x} ${y(50)}`
  return { up: half(prev, (v) => v), down: half(next, (v) => 100 - v) }
}
const LINE = X.map((_, i) => halves(i))

/** Дорога одного ранга: пять строк, прошитых ремнём. `ratio` — доля пути от своего уровня к следующему. */
export function Road({
  steps,
  level,
  ratio,
  onClaim,
}: {
  steps: PathStep[]
  level: number
  ratio: number
  onClaim: (keys: string[], from: Element) => void
}) {
  return (
    <ol>
      {steps.map((s, i) => (
        <RoadRow
          key={s.key}
          step={s}
          i={i}
          now={s.level === level}
          // Сколько прошито: верхняя половина строки — вторая половина пути сюда.
          up={level >= s.level ? 1 : level === s.level - 1 ? Math.max(0, ratio * 2 - 1) : 0}
          down={level > s.level ? 1 : level === s.level ? Math.min(1, ratio * 2) : 0}
          onClaim={onClaim}
        />
      ))}
    </ol>
  )
}

function RoadRow({
  step,
  i,
  now,
  up,
  down,
  onClaim,
}: {
  step: PathStep
  i: number
  now: boolean
  up: number
  down: number
  onClaim: (keys: string[], from: Element) => void
}) {
  const t = useT()
  const pt = usePathT()
  const clip = useId()
  const { up: a, down: b } = LINE[i]
  const reached = step.xpLeft === 0
  const owned = useStore((s) => step.reward !== null && s.owned.includes(step.reward))
  const what = step.reward && !(step.state === 'ready' && owned) ? pt.item(step.reward) : pt('coins', { n: step.coins })
  const desc = step.state === 'ready' && step.reward && !owned ? pt('and', { a: what, b: pt('coins', { n: step.coins }) }) : what

  return (
    <li className="pth-row" data-level={step.level} data-state={step.state}>
      <div className="pth-lane">
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" fill="none" aria-hidden>
          <path className="pth-strap" d={a} />
          <path className="pth-strap" d={b} />
          <path className="pth-hole" d={a} />
          <path className="pth-hole" d={b} />
          {(up > 0 || down > 0) && (
            <>
              <clipPath id={clip}>
                {up > 0 && <rect x="-20" y={50 - up * 50} width={W + 40} height={up * 50} />}
                {/* Пройденное вниз — от узла: полоса снизу открывается сверху вниз. */}
                {down > 0 && <rect x="-20" y="50" width={W + 40} height={down * 50} />}
              </clipPath>
              <g clipPath={`url(#${clip})`}>
                <path className="pth-thread" d={a} />
                <path className="pth-thread" d={b} />
              </g>
            </>
          )}
        </svg>
        <span className={clsx('pth-node', now && 'is-now')} style={{ left: `${(X[i] / W) * 100}%` }}>
          <RankSign level={step.level} size={now ? 72 : 54} slot={!reached} />
        </span>
      </div>
      <div className="pth-body">
        <div className="pth-text">
          <span className="sr-only">{pt('level', { n: step.level })}. </span>
          <div className={clsx('leading-snug text-ink', now ? 'text-[17px] font-extrabold' : 'text-[15px] font-bold')}>{t('level.t' + step.level)}</div>
          <div className="mt-px text-[13px] leading-snug text-ink-muted">{desc}</div>
          {step.state === 'days' && <div className="mt-px text-[13px] font-semibold leading-snug text-ink">{pt('days_left', { n: step.daysLeft })}</div>}
          {step.state === 'locked' && <div className="mt-px text-[13px] leading-snug text-ink-muted">{pt('xp', { n: step.minXp })}</div>}
        </div>
        {step.state === 'ready' ? (
          <ClaimButton aria-label={pt('claim_level', { level: pt('level', { n: step.level }) })} onClick={(e) => onClaim([step.key], e.currentTarget)}>
            {pt('claim')}
          </ClaimButton>
        ) : step.state === 'taken' ? (
          step.reward ? (
            <WearButton id={step.reward} />
          ) : (
            <Check size={20} strokeWidth={2.6} className="pth-thread-ink mr-1 shrink-0" aria-hidden />
          )
        ) : (
          <span className="flex w-[52px] shrink-0 justify-center">
            <PathThumb reward={step.reward} rank={step.rank} />
          </span>
        )}
      </div>
    </li>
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
      className="press -my-1 flex min-h-[44px] shrink-0 items-center"
      onClick={(e) => {
        // «Забрать» только что стояла на этом месте: второе касание подряд — ещё про неё.
        if (e.detail > 1) return
        hapticTap()
        equipReward(kind, on ? DEFAULT_EQUIPPED[kind] : id)
      }}
    >
      <span className={clsx('pth-btn', on ? 'pth-thread-ink pr-1' : 'bg-surface-sunken text-ink')}>
        {on && <Check size={16} strokeWidth={2.8} className="pop" aria-hidden />}
        {pt(on ? 'equipped' : 'equip')}
      </span>
    </button>
  )
}
