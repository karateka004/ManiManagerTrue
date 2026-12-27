import { memo, useEffect, useRef, type ReactNode } from 'react'
import { ChevronRight, Coins } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { coinsWord, daysWord, useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { levelFor, recordsFor } from '../../lib/levels'
import { rankOf } from '../../lib/ranks'
import { getReward, type RewardDef } from '../../lib/rewards'
import { usePath, type PathState } from '../../lib/usePrizes'
import { useHeroSkin } from '../../lib/useHeroSkin'
import { hapticTap } from '../../lib/telegram'
import { replay } from '../../lib/fx'
import { fmtNum } from '../../lib/fmtNum'
import { ClaimButton } from '../ui/ClaimButton'
import { Odometer } from '../ui/Odometer'
import { Garland } from '../advent/Festive'
import { RankSign } from '../rewards/RankSign'
import { RewardThumb } from '../rewards/RewardPreview'
import { Plaque } from '../shop/Plaque'
import { aboutRecords, useHubT } from './text'
import { claim } from './bits'

/** До скольких дней учёта награда взятого уровня «ближе», чем вещь следующего. */
const NEAR_DAYS = 7

/**
 * Карточка уровня — вход на «Путь»: знак, имя, ступени ранга, сколько осталось
 * словами «около N записей» и ближайшая вещь. Подписана на стор сама, страница
 * от опыта и монет не перерисовывается.
 *
 * Нажимается вся карточка: кнопка лежит слоем под содержимым, а «Забрать» —
 * поверх неё своей кнопкой (кнопка в кнопке — невалидная разметка).
 */
export const LevelHero = memo(function LevelHero({ fest, onOpen }: { fest: boolean; onOpen: () => void }) {
  const t = useT()
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const path = usePath()
  const lvl = levelFor(path.xp)
  const skin = useHeroSkin()
  const rank = rankOf(lvl.level)
  const name = t('level.t' + lvl.level)

  // Опыт вырос (забрал задание или серию) — знак подпрыгивает.
  const signRef = useRef<HTMLDivElement>(null)
  const prevXp = useRef(path.xp)
  useEffect(() => {
    if (path.xp > prevXp.current) replay(signRef.current, 'badge-bump')
    prevXp.current = path.xp
  }, [path.xp])

  const xp = fmtNum(lang, path.xp)
  const left = recordsFor(lvl.toNext)

  return (
    <div
      data-tour="level"
      data-level-hero
      className={`hero-surface pgh-hero mx-4 overflow-hidden rounded-5xl px-[18px] ${fest ? 'mt-5 pt-8' : 'mt-3 pt-[18px]'} ${skin}`}
    >
      {fest && <Garland />}
      <button
        type="button"
        className="pgh-hero-tap"
        aria-label={h('hero.open', { name, n: lvl.level })}
        onClick={() => {
          hapticTap()
          onOpen()
        }}
      />
      <div className="flex items-center gap-3.5 max-[359px]:gap-3">
        <div ref={signRef} className="badge-land shrink-0">
          <RankSign key={lvl.level > 10 ? 'rank' : path.xp} level={lvl.level} size={60} shine />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[21px] font-extrabold leading-[1.15] tracking-tight max-[359px]:text-[19px]">{name}</div>
          <div className="pgh-dots caption mt-1 leading-snug text-white/70">
            <span>
              <i>{t('rank.' + rank.id)}</i> <i>{h('hero.level', { n: lvl.level })}</i>
            </span>
          </div>
          <div className="caption mt-0.5 tabular-nums text-white/70 min-[360px]:hidden">{xp} XP</div>
        </div>
        <div className="shrink-0 text-right max-[359px]:hidden">
          <div className="text-[25px] font-extrabold leading-none tabular-nums">
            <Odometer text={xp} />
          </div>
          <div className="caption mt-1 text-white/70">XP</div>
        </div>
      </div>

      {/* Пять ступеней ранга; ширина — данные, стоит сразу итоговой. */}
      <div className="mt-4 flex gap-1" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => {
          const n = rank.from + i
          const p = n < lvl.level || lvl.isMax ? 1 : n === lvl.level ? lvl.ratio : 0
          return (
            <span key={rank.id + i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
              <span
                className="block h-full origin-left rounded-full bg-white transition-transform duration-700"
                style={{ transform: `scaleX(${p})` }}
              />
            </span>
          )
        })}
      </div>
      <div className="caption mt-2.5 flex flex-wrap justify-between gap-x-3 gap-y-0.5 tabular-nums text-white/70">
        {lvl.isMax ? (
          <span>{h('hero.top')}</span>
        ) : (
          <>
            <span>
              {h('hero.to', { n: lvl.level + 1 })}{' '}
              <b className="whitespace-nowrap font-bold text-white">{fmtNum(lang, lvl.toNext)} XP</b>
            </span>
            <span>{h('hero.about', { n: left, word: aboutRecords(lang, left) })}</span>
          </>
        )}
      </div>

      <NextReward path={path} />
    </div>
  )
})

/** Нижняя строка: что можно забрать или что впереди — самой вещью. */
function NextReward({ path }: { path: PathState }) {
  const h = useHubT()
  const lang = useStore((s) => s.lang)

  if (path.ready.length > 0) {
    const steps = path.steps.filter((x) => x.state === 'ready')
    const item = steps.map((x) => getReward(x.reward)).find((r) => r !== undefined)
    const one = steps.length === 1 ? steps[0] : null
    return (
      <Foot wrap art={item && <span className="max-[359px]:hidden"><RewardThumb reward={item} /></span>}>
        <span className="min-w-[6em] flex-1 text-[15px]">
          <span className="block text-[15px] font-bold leading-snug">{one ? h('hero.ready1') : h('hero.ready', { n: steps.length })}</span>
          <span className="caption block leading-snug text-white/70">
            {one ? h('hero.ready_at', { n: one.level }) : h('hero.ready_coins', { coins: path.readyCoins, word: coinsWord(lang, path.readyCoins) })}
          </span>
        </span>
        <ClaimButton tone="white" data-path-claim className="pointer-events-auto" onClick={(e) => claim(path.ready, e.currentTarget, h)}>
          {h('claim')}
        </ClaimButton>
      </Foot>
    )
  }

  // Ближайшая вещь: монеты за уровни между — на «Пути». Награда уже взятого
  // уровня, которой не хватает нескольких дней учёта, ближе — тогда она.
  const far = path.steps.find((x) => x.state === 'locked' && x.reward) ?? null
  const days = path.nextDays
  const next = days && (!far || days.daysLeft <= NEAR_DAYS) ? days : far
  if (!next) return <div className="pb-[18px]" />
  const reward = getReward(next.reward)
  const title = reward
    ? h(reward.kind === 'card' ? 'hero.new_card' : reward.kind === 'frame' ? 'hero.new_frame' : 'hero.new_title')
    : `${next.coins} ${coinsWord(lang, next.coins)}`
  return (
    <Foot art={reward ? <Art reward={reward} /> : <Coins size={22} className="text-[#f0c667]" aria-hidden />}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug">{title}</span>
        <span className="caption block leading-snug text-white/70">
          {next.state === 'days'
            ? h('hero.days', { n: next.daysLeft, word: daysWord(lang, next.daysLeft) })
            : h('hero.at', { n: next.level })}
        </span>
      </span>
      <ChevronRight size={18} strokeWidth={2.2} className="shrink-0 text-white/60" aria-hidden />
    </Foot>
  )
}

/** Сквозь строку нажимается сама карточка (`pointer-events: none`), кроме «Забрать». */
function Foot({ art, wrap, children }: { art?: ReactNode; wrap?: boolean; children: ReactNode }) {
  return (
    <div
      className={`pointer-events-none relative z-[2] -mx-[18px] mt-3.5 flex items-center gap-3 border-t border-white/10 px-[18px] pb-3.5 pt-3 ${wrap ? 'flex-wrap' : ''}`}
    >
      {art}
      {children}
    </div>
  )
}

/** Титул — табличкой с именем (жетон его не называет), остальное — превью магазина. */
function Art({ reward }: { reward: RewardDef }) {
  if (reward.kind !== 'title') return <RewardThumb reward={reward} />
  return <Plaque reward={reward} className="pgh-plate" />
}
