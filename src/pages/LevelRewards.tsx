import { startTransition, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import clsx from 'clsx'
import '../styles/pg-path.css'
import { useStore } from '../store/transactions'
import { useT } from '../lib/i18n'
import '../lib/dict/items'
import { hapticNotify, hapticTap } from '../lib/telegram'
import { afterFrame } from '../lib/afterFrame'
import { useTabActive } from '../lib/tabActive'
import { MAX_LEVEL } from '../lib/levels'
import { getReward } from '../lib/rewards'
import { RANKS, isRankEntry, rankOf, type Rank } from '../lib/ranks'
import { claimPrizes, usePath, type PathState, type PathStep, type PrizeGain } from '../lib/usePrizes'
import { burst, centerOf, flyCoins, RARITY_FX } from '../lib/fx'
import { showToast } from '../lib/toast'
import { ClaimButton } from '../components/ui/ClaimButton'
import { CoinChip } from '../components/ui/CoinChip'
import { ScreenHeader } from '../components/ui/ScreenHeader'
import { RankSign } from '../components/rewards/RankSign'
import { ReplayRank } from '../components/rankscene/replay'
import { Dots, Lane, Step, type Claim } from '../components/path/Step'
import { Roofs, Sky } from '../components/path/Sky'
import { underTop, You } from '../components/path/You'
import { usePathT, type PathT } from '../components/path/text'

const isTitle = (s: PathStep) => getReward(s.reward)?.kind === 'title'
const SKY = [...RANKS].reverse()
const KINDS = [['title', 'titles'], ['card', 'covers'], ['frame', 'frames']] as const

/** Что получили, словами: «10 титулов, обложка и 380 монет». */
function gainText(pt: PathT, g: Pick<PrizeGain, 'rewards' | 'coins'>): string {
  const n = (kind: string) => g.rewards.filter((id) => getReward(id)?.kind === kind).length
  if (!g.rewards.length) return pt.count(g.coins, 'coins')
  const things =
    g.rewards.length === 1
      ? pt.item(g.rewards[0])
      : KINDS.filter(([k]) => n(k) > 0)
          .map(([k, w]) => (n(k) === 1 ? pt.one(w) : pt.count(n(k), w)))
          .join(', ')
  return pt('and', { a: things, b: pt.count(g.coins, 'coins') })
}

/**
 * «Путь» — награды за уровни (под-экран «Прогресса», id экрана — 'titles').
 *
 * Подброшенная монета летит вверх: внизу крыши, наверху галактика. Монета с
 * карточкой «ты» стоит на своём уровне, выше — что впереди, ниже — пройденное;
 * экран открывается на ней. Титулы — таблички, они в строке главные. Свой ранг
 * раскрыт, остальные — коротко, касанием раскрываются. Правила — lib/prizes.
 */
export function LevelRewardsScreen({ onBack }: { onBack: () => void }) {
  const pt = usePathT()
  const path = usePath()
  const owned = useStore((s) => s.owned)
  const cur = rankOf(path.level)
  const [open, setOpen] = useState<readonly string[]>([])
  const [choosing, setChoosing] = useState(false)
  const toggle = (id: string) => {
    hapticTap()
    setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  }
  // Дни учёта растут вместе с уровнем, поэтому ближайший титул — первый по порядку.
  const next = path.steps.find((s) => isTitle(s) && (s.state === 'days' || s.state === 'locked'))?.level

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
          showToast(
            gain.rewards.length > 1
              ? {
                  icon: 'gift',
                  text: pt('claimed_n', { n: gain.keys.length }),
                  sub: gainText(pt, gain),
                  // Вещей несколько — «Надеть» было бы непонятно про что; титулы — выбирают.
                  action: gain.rewards.some((id) => getReward(id)?.kind === 'title') ? { label: pt('pick'), run: () => setChoosing(true) } : undefined,
                }
              : {
                  icon: 'gift',
                  text: pt('claimed', { what: gainText(pt, gain) }),
                  action: last && { label: pt('equip'), run: () => useStore.getState().equipReward(last.kind, last.id) },
                },
          )
      })
    })
  }

  // Экран открывается на себе: карточка «ты» и своя ступень под ней — над нижней
  // панелью. Микрозадача: прокрутку в начало ставят эффекты родителей того же показа,
  // мы — после них.
  const root = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  useLayoutEffect(() => {
    if (!active) return
    queueMicrotask(() => {
      const el = root.current?.querySelector('[data-you]')
      if (!el || window.scrollY > 0) return
      const own = el.nextElementSibling?.firstElementChild ?? el
      window.scrollTo(0, Math.min(own.getBoundingClientRect().bottom + 12 - (window.innerHeight - 92), el.getBoundingClientRect().top - underTop(el)))
    })
    // Один раз на показ экрана.
  }, [active])

  // Свой ранг — сразу (пройденные ступени за краем экрана — вторым кадром), остальные — по одному за кадр: сначала тот, где ближайший титул, дальше от
  // ближних к дальним. Пустой отрезок неба той же высоты, что и полный; при крупном шрифте она
  // другая — тогда страница подвигается на разницу, и «ты» остаётся на месте.
  const [order] = useState(() => {
    const far = (r: Rank) => Math.abs(r.index - cur.index) - (next && next >= r.from && next <= r.to && r !== cur ? 0.5 : 0)
    return [...RANKS].sort((a, b) => far(a) - far(b)).map((r) => r.index)
  })
  const [reach, setReach] = useState(0)
  const whole = reach > RANKS.length
  useEffect(() => {
    if (!whole) return afterFrame(() => startTransition(() => setReach((n) => n + 1)))
  }, [reach, whole])
  const youAt = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = root.current?.querySelector('[data-you]')
    if (!el || !active) return
    const at = el.getBoundingClientRect().top + window.scrollY
    if (youAt.current !== null && Math.abs(at - youAt.current) >= 1 && window.scrollY > 0) window.scrollBy(0, at - youAt.current)
    youAt.current = at
    // Только пока ранги достраиваются: раскрытый касанием ранг страницу не двигает.
  }, [reach]) // eslint-disable-line react-hooks/exhaustive-deps

  const step = (s: PathStep) => <Step key={s.key} step={s} level={path.level} next={s.level === next} onClaim={claim} />
  const waiting = path.steps.filter((s) => s.state === 'ready' && s.reward && !owned.includes(s.reward)).map((s) => s.reward!)
  const you = <You path={path} what={gainText(pt, { rewards: waiting, coins: path.readyCoins })} open={choosing} setOpen={setChoosing} onClaim={claim} />

  return (
    <div ref={root} className="pth" data-path>
      <div className="pth-top">
        <ScreenHeader kicker={pt('kicker', { n: path.days })} title={pt('title')} onBack={onBack} trailing={<CoinChip />} />
      </div>
      {SKY.map((r) => {
        const steps = path.steps.slice(r.from - 1, r.to).reverse()
        const now = r.index === cur.index
        const past = r.index < cur.index
        const full = now || open.includes(r.id)
        if (!now && order.indexOf(r.index) >= reach) return <section key={r.id} className={clsx('pth-rank', !past && 'is-far')} data-v={r.id} />
        return (
          <section key={r.id} className={clsx('pth-rank', !now && !past && 'is-far', past && (full ? 'is-past' : 'is-short'))} data-v={r.id} data-rank={r.id}>
            <Sky rank={r.id} />
            <RankHead rank={r} path={path} past={past} open={full} onToggle={now ? undefined : () => toggle(r.id)} onClaim={claim} />
            {full ? (
              now ? (
                <>
                  {path.level === MAX_LEVEL && (
                    <div className="pth-end" data-path-end>
                      <div className="text-[15px] font-bold">{pt('end_title')}</div>
                      <p className="pth-sub mt-1">{pt('end_text')}</p>
                    </div>
                  )}
                  <ol>{steps.filter((s) => s.level > path.level).map(step)}</ol>
                  {you}
                  <ol>{steps.filter((s) => s.level <= path.level).slice(0, reach ? undefined : 1).map(step)}</ol>
                </>
              ) : (
                <ol>{steps.map(step)}</ol>
              )
            ) : (
              // Свёрнутый ранг показывает одно: титул. У пройденного — только если он ближайший.
              <ol>{steps.filter((s) => (past ? s.level === next : s.level === farTitle(steps, next))).map(step)}</ol>
            )}
            {!full && !past && <Rest steps={steps} pt={pt} shown={farTitle(steps, next)} />}
          </section>
        )
      })}
      {/* Городок за краем экрана — последним; на Тропе он виден сразу. */}
      {whole || !cur.index ? <Roofs /> : <div className="pth-back pth-town" />}
    </div>
  )
}

/** Какой титул показывает свёрнутый будущий ранг: ближайший, если он тут, иначе самый высокий. */
const farTitle = (desc: PathStep[], next?: number) => (desc.some((s) => s.level === next) ? next : desc.find(isTitle)?.level)

/** «И ещё обложка, рамка и 270 монет» — остальное в свёрнутом ранге. */
function Rest({ steps, pt, shown }: { steps: PathStep[]; pt: PathT; shown?: number }) {
  const of = (kind: string) => steps.filter((s) => s.level !== shown && getReward(s.reward)?.kind === kind).length
  const things = KINDS.map(([k, w]) => [of(k), w] as const).filter(([n]) => n > 0)
  const list = things.map(([n, w]) => (n === 1 ? pt.one(w) : pt.count(n, w))).join(', ')
  return (
    <div className="pth-rest">
      <Lane done={false} />
      <div className="pth-sub">{pt('more', { what: pt('and', { a: list, b: pt.count(steps.reduce((a, s) => a + s.coins, 0), 'coins') }) })}</div>
    </div>
  )
}

/**
 * Имя ранга на дороге. Свой — просто подпись; чужой — кнопка, раскрывает уровни.
 * У пройденного — три знака и галочка либо «Забрать», у входа в ранг с 11-го —
 * «посмотреть переход ещё раз».
 */
function RankHead({
  rank,
  path,
  past,
  open,
  onToggle,
  onClaim,
}: {
  rank: Rank
  path: PathState
  past: boolean
  open: boolean
  onToggle?: () => void
  onClaim: Claim
}) {
  const t = useT()
  const pt = usePathT()
  const steps = path.steps.slice(rank.from - 1, rank.to)
  const ready = steps.filter((s) => s.state === 'ready').map((s) => s.key)
  const wait = steps.find((s) => s.state === 'days')
  const single = past && !open && ready.length === 1 && path.ready.length === 1
  const range = { from: rank.from, to: rank.to }
  const sub = !past
    ? steps[0].xpLeft
      ? pt('range', { ...range, n: steps[0].minXp })
      : pt('levels', range)
    : ready.length
      ? pt('waiting', { n: ready.length })
      : wait
        ? pt('days_left', { n: wait.daysLeft })
        : pt('levels', range)
  let side: ReactNode = null
  if (past && !open)
    side = single ? (
      <ClaimButton className="relative" onClick={(e) => onClaim(ready, e.currentTarget)}>
        {pt('claim')}
      </ClaimButton>
    ) : (
      <span className="pth-stack pointer-events-none relative">
        {steps.filter((_, i) => i % 2 === 0).map((s) => (
          <RankSign key={s.key} level={s.level} size={28} />
        ))}
      </span>
    )
  const Icon = open ? ChevronUp : past && !wait && !ready.length ? Check : ChevronDown
  return (
    <div className="pth-head">
      {onToggle && (
        <button
          type="button"
          className="pth-head-hit"
          aria-expanded={open}
          aria-label={`${t('rank.' + rank.id)}. ${pt(open ? 'hide' : 'back_to', range)}`}
          onClick={onToggle}
        />
      )}
      <Lane done={past} />
      <div className="pointer-events-none relative min-w-0 flex-1">
        <h2 className="whitespace-nowrap text-[17px] font-extrabold leading-snug">
          {t('rank.' + rank.id)}
          {onToggle && !(past && !open) && <Icon size={17} strokeWidth={2.6} className="pth-more" aria-hidden />}
        </h2>
        <div className="pth-sub">
          <Dots text={sub} />
        </div>
        {open && isRankEntry(rank.from) && path.level >= rank.from && <ReplayRank level={rank.from} className="pth-again" />}
      </div>
      {side}
      {past && !open && !single && <Icon size={18} strokeWidth={2.4} className="pointer-events-none relative shrink-0 opacity-70" aria-hidden />}
    </div>
  )
}
