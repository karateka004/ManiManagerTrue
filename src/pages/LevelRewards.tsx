import { startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import '../styles/pg-path.css'
import { useStore } from '../store/transactions'
import { useT } from '../lib/i18n'
import '../lib/dict/items'
import { hapticNotify, hapticTap } from '../lib/telegram'
import { afterFrame } from '../lib/afterFrame'
import { useTabActive } from '../lib/tabActive'
import { levelFor, MAX_LEVEL, recordsFor } from '../lib/levels'
import { getReward, REWARDS } from '../lib/rewards'
import { RANKS, rankOf, type Rank } from '../lib/ranks'
import { claimPrizes, usePath, type PathState, type PathStep, type PrizeGain } from '../lib/usePrizes'
import { burst, centerOf, flyCoins, RARITY_FX } from '../lib/fx'
import { showToast } from '../lib/toast'
import { Group } from '../components/ui/Group'
import { ClaimButton } from '../components/ui/ClaimButton'
import { CoinChip } from '../components/ui/CoinChip'
import { ScreenHeader } from '../components/ui/ScreenHeader'
import { RankSign } from '../components/rewards/RankSign'
import { RewardBadge } from '../components/rewards/RewardBadge'
import { Road, WearButton } from '../components/path/Road'
import { FrameThumb, PathThumb } from '../components/path/PathThumb'
import { Plaque } from '../components/shop/Plaque'
import { usePathT, type PathT } from '../components/path/text'

type Claim = (keys: string[], from: Element) => void

/** Что получили, словами: «10 титулов, обложка и 380 монет». */
function gainText(pt: PathT, g: PrizeGain): string {
  const n = (kind: string) => g.rewards.filter((id) => getReward(id)?.kind === kind).length
  const things = [
    g.rewards.length === 1
      ? pt.item(g.rewards[0])
      : ([['title', 'titles'], ['card', 'covers'], ['frame', 'frames']] as const)
          .filter(([k]) => n(k) > 0)
          .map(([k, w]) => pt.count(n(k), w))
          .join(', '),
  ].filter(Boolean)
  return things.length ? pt('and', { a: things[0], b: pt.count(g.coins, 'coins') }) : pt.count(g.coins, 'coins')
}

/**
 * «Путь» — награды за уровни (под-экран «Прогресса», id экрана прежний — 'titles').
 * Свой ранг — дорогой с пятью ступенями, пройденные — строкой, будущие —
 * планшетом с тремя вещами. Любой ранг раскрывается в такую же дорогу касанием.
 * Правила и выдача — lib/prizes.
 */
export function LevelRewardsScreen({ onBack }: { onBack: () => void }) {
  const t = useT()
  const pt = usePathT()
  const path = usePath()
  const owned = useStore((s) => s.owned)
  const special = REWARDS.filter((r) => r.kind === 'title' && (r.source === 'quest' || r.source === 'gift' || r.source === 'advent') && owned.includes(r.id))
  const cur = rankOf(path.level)
  const [open, setOpen] = useState<readonly string[]>([])
  const toggle = (id: string) => {
    hapticTap()
    setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  }

  // Тремя кадрами, а не одной задачей: отклик кнопки → новые строки → частицы и
  // тост. Повторное касание между ними безвредно: выдача награду дважды не даёт.
  const claim: Claim = (keys, from) => {
    const at = centerOf(from)
    hapticTap()
    afterFrame(() => {
      const gain = claimPrizes(keys)
      if (!gain) return
      hapticNotify('success')
      const last = getReward(gain.rewards[gain.rewards.length - 1])
      afterFrame(() => {
        if (at) flyCoins(at, 3 + Math.round(gain.coins / 40))
        if (at && last) burst(at, { colors: RARITY_FX[last.rarity], count: 18, spread: 80 })
        // Одну награду видно на её же строке; несколько — в свёрнутых рангах, поэтому словами.
        if (keys.length > 1)
          showToast({
            icon: 'gift',
            text: pt('claimed', { what: gainText(pt, gain) }),
            // «Надеть» — про старшую из полученных вещей: она названа второй строкой.
            sub: last && gain.rewards.length > 1 ? pt.item(last.id) : undefined,
            action: last && { label: pt('equip'), run: () => useStore.getState().equipReward(last.kind, last.id) },
          })
      })
    })
  }

  // Ниже своего ранга — следом, по одному планшету за кадр: они под краем экрана.
  const below = RANKS.length - 1 - cur.index
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (shown <= below) return afterFrame(() => startTransition(() => setShown((n) => n + 1)))
  }, [shown, below])

  // Своя ступень не видна (внизу ранга, над ней — пройденные) — экран открывается на ней.
  // Микрозадача: прокрутку в начало ставят эффекты родителей того же показа, мы — после них.
  const root = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  useLayoutEffect(() => {
    if (!active) return
    queueMicrotask(() => {
      if (window.scrollY > 0) return
      const row = root.current?.querySelector('.is-now')?.getBoundingClientRect()
      const h = window.innerHeight
      if (row && row.bottom > h * 0.72) window.scrollTo(0, row.bottom - h * 0.55)
    })
    // Один раз на показ экрана.
  }, [active])

  const section = (r: Rank) => {
    const steps = path.steps.slice(r.from - 1, r.to)
    const now = r.index === cur.index
    if (!now && !open.includes(r.id))
      return r.index < cur.index ? (
        <PastRank key={r.id} rank={r} steps={steps} single={path.ready.length === 1} onOpen={() => toggle(r.id)} onClaim={claim} />
      ) : (
        <Tray key={r.id} rank={r} steps={steps} onOpen={() => toggle(r.id)} />
      )
    return (
      <section key={r.id} data-rank={r.id}>
        <RankHead rank={r} path={path} now={now} onClose={now ? undefined : () => toggle(r.id)} />
        <Road steps={steps} level={path.level} ratio={levelFor(path.xp).ratio} onClaim={claim} />
      </section>
    )
  }

  return (
    <div ref={root} className="pb-28" data-path>
      <ScreenHeader
        kicker={pt('kicker', { n: path.days })}
        title={pt('title')}
        onBack={onBack}
        trailing={
          <CoinChip />
        }
      />
      <div className="mx-4 mt-3 flex flex-col gap-2">
        {path.ready.length > 1 && (
          <div className="card flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pl-4 pr-3" data-claim-all>
            <div className="min-w-0 flex-[1_1_120px]">
              <div className="text-[15px] font-bold leading-snug text-ink">{pt('all.title', { n: path.ready.length })}</div>
              <div className="text-[13px] leading-snug text-ink-muted">{pt.count(path.readyCoins, 'coins')}</div>
            </div>
            <ClaimButton onClick={(e) => claim(path.ready, e.currentTarget)}>{pt('all.cta')}</ClaimButton>
          </div>
        )}

        {RANKS.slice(0, cur.index + 1).map(section)}
        {path.level === MAX_LEVEL && (
          <div className="px-2 pb-2 pt-1 text-center" data-path-end>
            <div className="text-[15px] font-bold text-ink">{pt('end_title')}</div>
            <p className="mx-auto mt-1 max-w-[320px] text-[13px] leading-relaxed text-ink-muted">{pt('end_text')}</p>
          </div>
        )}
        {RANKS.slice(cur.index + 1, cur.index + 1 + shown).map(section)}
      </div>

      {special.length > 0 && shown > below && (
        <Group className="mx-4 mt-6" title={pt('special')} footer={pt('special_hint')}>
          {special.map((r) => (
            <div key={r.id} className="row">
              <span className="mr-3 shrink-0">
                <RewardBadge rewardId={r.id} rarity={r.rarity} size={40} />
              </span>
              <div className="row-main">
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold leading-snug text-ink">{t('reward.' + r.id + '.name')}</div>
                  <div className="mt-0.5 text-[13px] leading-snug text-ink-muted">{t('reward.' + r.id + '.hint')}</div>
                </div>
                <WearButton id={r.id} />
              </div>
            </div>
          ))}
        </Group>
      )}
    </div>
  )
}

/** Шапка раскрытого ранга: знак материала, имя и сколько до следующего уровня. */
function RankHead({ rank, path, now, onClose }: { rank: Rank; path: PathState; now: boolean; onClose?: () => void }) {
  const t = useT()
  const pt = usePathT()
  const lvl = levelFor(path.xp)
  const first = path.steps[rank.from - 1]
  const lines = !now
    ? [pt('levels', { from: rank.from, to: rank.to }), first.xpLeft ? pt('from_xp', { n: first.minXp }) : null]
    : lvl.isMax
      ? [pt('max', { n: MAX_LEVEL })]
      : [pt('to_next', { n: lvl.toNext, level: pt.toLevel(lvl.level + 1) }), pt('records', { n: recordsFor(lvl.toNext) })]
  const body = (
    <>
      {/* У первых двух рангов общего знака нет — жетон своей ступени. */}
      <RankSign level={rank.index < 2 ? (now ? path.level : rank.to) : rank.from} size={64} bare />
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[20px] font-extrabold leading-tight">{t('rank.' + rank.id)}</span>
        {lines.map((l) => l && <span key={l} className="mt-0.5 block text-[13px] leading-snug text-white/75">{l}</span>)}
      </span>
    </>
  )
  const cls = 'pth-velvet relative z-[1] flex w-full items-center gap-3.5 rounded-3xl p-4'
  if (!onClose)
    return (
      <div className={cls} data-v={rank.id}>
        {body}
      </div>
    )
  return (
    <button type="button" className={`press-soft ${cls}`} data-v={rank.id} aria-expanded aria-label={`${t('rank.' + rank.id)}. ${pt('hide', { from: rank.from, to: rank.to })}`} onClick={onClose}>
      {body}
      <ChevronUp size={18} strokeWidth={2.4} className="shrink-0 text-white/70" aria-hidden />
    </button>
  )
}

/** Кнопка во всю карточку под содержимым: карточка раскрывается, а «Забрать» в ней — своя кнопка. */
function OpenArea({ rank, onOpen }: { rank: Rank; onOpen: () => void }) {
  const t = useT()
  const pt = usePathT()
  return (
    <button
      type="button"
      className="absolute inset-0 rounded-[inherit]"
      aria-expanded={false}
      aria-label={`${t('rank.' + rank.id)}. ${pt('back_to', { from: rank.from, to: rank.to })}`}
      onClick={onOpen}
    />
  )
}

/** Пройденный ранг — одной строкой: знаки стопкой и галочка либо «Забрать». */
function PastRank({ rank, steps, single, onOpen, onClaim }: { rank: Rank; steps: PathStep[]; /** Ждёт одна награда на весь «Путь». */ single: boolean; onOpen: () => void; onClaim: Claim }) {
  const t = useT()
  const pt = usePathT()
  const ready = steps.filter((s) => s.state === 'ready').map((s) => s.key)
  const wait = steps.find((s) => s.state === 'days')
  return (
    <section className="pth-velvet press-soft relative flex min-h-[60px] items-center gap-3 rounded-[20px] py-2.5 pl-4 pr-3" data-v={rank.id} data-rank={rank.id}>
      <OpenArea rank={rank} onOpen={onOpen} />
      <div className="pointer-events-none relative min-w-0 flex-1">
        <div className="text-[16px] font-bold leading-snug">{t('rank.' + rank.id)}</div>
        <div className="text-[13px] leading-snug text-white/75">
          {ready.length ? pt('waiting', { n: ready.length }) : wait ? pt('days_left', { n: wait.daysLeft }) : pt('levels', { from: rank.from, to: rank.to })}
        </div>
      </div>
      {/* Над списком уже есть «Забрать всё» — вторая такая же кнопка здесь лишняя. */}
      {ready.length && single ? (
        <ClaimButton tone="white" className="relative" onClick={(e) => onClaim(ready, e.currentTarget)}>
          {pt('claim')}
        </ClaimButton>
      ) : (
        <>
          <span className="pth-stack pointer-events-none relative flex">
            {steps.map((s) => (
              <RankSign key={s.key} level={s.level} size={30} />
            ))}
          </span>
          {wait || ready.length ? (
            <ChevronDown size={18} strokeWidth={2.4} className="pointer-events-none relative shrink-0 text-white/70" aria-hidden />
          ) : (
            <Check size={18} strokeWidth={2.6} className="pointer-events-none relative shrink-0" aria-hidden />
          )}
        </>
      )}
    </section>
  )
}

/** Будущий ранг — планшет: пять пустых гнёзд и вещи, ради которых идёшь. */
function Tray({ rank, steps, onOpen }: { rank: Rank; steps: PathStep[]; onOpen: () => void }) {
  const t = useT()
  const pt = usePathT()
  const of = (kind: string) => [...steps].reverse().find((s) => getReward(s.reward)?.kind === kind)?.reward
  const card = of('card')
  const title = getReward(of('title'))
  const frame = of('frame')
  return (
    <section className="pth-velvet press-soft relative rounded-3xl px-4 pb-4 pt-3.5" data-v={rank.id} data-rank={rank.id}>
      <OpenArea rank={rank} onOpen={onOpen} />
      <div className="pointer-events-none relative">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[16px] font-bold">{t('rank.' + rank.id)}</span>
          <span className="text-[13px] text-white/70">
            {rank.from}–{rank.to}
          </span>
          <span className="ml-auto text-[13px] font-semibold text-white/80">{pt('from_xp', { n: steps[0].minXp })}</span>
        </div>
        <div className="pth-wells mt-3" aria-hidden>
          {steps.map((s) => (
            <RankSign key={s.key} level={s.level} size={56} slot />
          ))}
        </div>
        <div className="mt-3.5 flex items-center gap-3">
          {card && <PathThumb reward={card} rank={rank.id} big />}
          {title && <Plaque reward={title} className="min-w-0 flex-1" />}
          {frame && <FrameThumb id={frame} size={42} />}
        </div>
      </div>
    </section>
  )
}
