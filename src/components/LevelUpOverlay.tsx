import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import '../styles/pg-path.css'
import { useStore } from '../store/transactions'
import { useT } from '../lib/i18n'
import '../lib/dict/items'
import { burst, BRAND_FX } from '../lib/fx'
import { canOpenTitleCard, openTitleCard } from '../lib/openTitleCard'
import { hapticNotify, hapticTap } from '../lib/telegram'
import { hideToast } from '../lib/toast'
import { getReward, type RewardDef, type RewardKind } from '../lib/rewards'
import { rankOf, rankStep, type Rank } from '../lib/ranks'
import { claimPrizes, selectPath, type PrizeGain } from '../lib/usePrizes'
import { BottomSheet } from './ui/BottomSheet'
import { RankSign } from './rewards/RankSign'
import { RankEntry } from './rankscene/RankEntry'
import { PathThumb } from './path/PathThumb'
import { Sky } from './path/Sky'
import { Plaque } from './shop/Plaque'
import { usePathT, type PathKey } from './path/text'

/**
 * Новый уровень. Вход в ранг выше прежних десяти (Луна, Солнце, Созвездие,
 * Галактика) — во весь экран, с катсценой (rankscene/RankEntry). Остальные
 * уровни — нижний лист: небо и край земли того же места, что на «Пути».
 *
 * Награды взятых уровней вручаются здесь же, если условие выполнено: праздник
 * даёт вещь, а не обещание. Надевает её человек сам — отдельной кнопкой.
 */
export function LevelUpOverlay({ level, from = level - 1, onClose }: { level: number; /** С какого уровня поднялись. */ from?: number; onClose: () => void }) {
  const rank = rankOf(level)
  const entry = rank.index >= 2 && rankOf(from).index < rank.index
  const [gain, setGain] = useState<PrizeGain | null>(null)
  // До первого кадра — вещь на экране сразу. Повторный вызов эффекта получит null и ничего не затрёт.
  useLayoutEffect(() => {
    const keys: string[] = []
    for (let l = from + 1; l <= level; l++) keys.push(`l:${l}`)
    const got = claimPrizes(keys)
    if (got) setGain(got)
  }, [from, level])

  const [open, setOpen] = useState(true)
  const close = () => {
    setOpen(false)
    // Лист уезжает вниз — снимаем после.
    if (!entry) setTimeout(onClose, 280)
    else onClose()
  }
  const props = { level, rank, gain, onClose: close }
  if (entry) {
    return <RankEntry level={level} gains={<Gains gain={gain} level={level} />} actions={<Actions gain={gain} onClose={close} />} onClose={close} />
  }
  return (
    <BottomSheet open={open} onClose={close} z={84} padBottom={20} maxHeight="94dvh" className={`lvl lvl-${rank.id}`}>
      <div data-v={rank.id} data-levelup={level}>
        <Sheet {...props} />
      </div>
    </BottomSheet>
  )
}

interface Body {
  level: number
  rank: Rank
  gain: PrizeGain | null
  onClose: () => void
}

/** Вибрация и конфетти — один раз, когда знак «приземлился». */
function useCelebrate(colors: string[]) {
  const sign = useRef<HTMLDivElement>(null)
  useEffect(() => {
    hapticNotify('success')
    // Тост «Записано · Отменить» лёг бы поверх праздника (он выше слоем).
    hideToast()
    const id = setTimeout(() => burst(sign.current, { colors, count: 34, spread: 150, confetti: true }), 620)
    return () => clearTimeout(id)
    // Один раз на показ: цвета — новый массив на каждый рендер.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return sign
}

const RANK_FX: Record<string, string[]> = {
  moon: ['#FFFFFF', '#D5DDE5', '#8C99A7', '#F0C667'],
  sun: ['#FFF6D2', '#FFD061', '#E39A1E', '#FFFFFF'],
  stars: ['#A9CCFF', '#6EA2F2', '#FFFFFF', '#F0C667'],
  galaxy: ['#F6C863', '#FFF4D2', '#B9A8F0', '#FFFFFF'],
}

function Sheet({ level, rank, gain, onClose }: Body) {
  const t = useT()
  const pt = usePathT()
  const sign = useCelebrate(RANK_FX[rank.id] ?? [...BRAND_FX, '#FCD34D'])
  const step = rankStep(level)
  return (
    <div className="text-center" role="group" aria-labelledby="lvlup-title">
      <div className="lvl-sky px-5 pt-1">
        <div ref={sign} className="lvlup-badge mx-auto w-fit">
          <RankSign level={level} size={104} shine={900} />
        </div>
        <div className="mt-4 text-[14px] font-semibold text-white/75">{pt('level_rank', { rank: t('rank.' + rank.id), n: level })}</div>
        <div id="lvlup-title" className="mt-0.5 text-[28px] font-extrabold leading-tight">
          {t('level.t' + level)}
        </div>
        <div className="mx-auto mt-4 flex w-[200px] gap-1" aria-hidden>
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-white' : 'bg-white/20'}`} />
          ))}
        </div>
        <div className="lvl-land dark" aria-hidden>
          <div className="pth h-full">
            <Sky rank={rank.id} />
          </div>
        </div>
      </div>
      <div className="lvl-field px-5">
        <Gains gain={gain} level={level} />
      </div>
      <div className="lvl-foot px-5">
        <Actions gain={gain} onClose={onClose} />
      </div>
    </div>
  )
}

/** Что вручено: вещи и монеты строками. Награда, которой не хватает дней учёта, — одной тихой строкой. */
function Gains({ gain, level }: { gain: PrizeGain | null; level: number }) {
  const pt = usePathT()
  const step = useStore((s) => selectPath(s).steps[level - 1])
  const row = (key: string, thumb: ReactNode, title: string, sub: string) => (
    <div key={key} className="fade-up flex items-center gap-3.5 border-b border-white/[.14] py-3">
      <span className="flex w-16 shrink-0 justify-center">{thumb}</span>
      <span className="min-w-0 text-left">
        <span className="block text-[15px] font-bold leading-snug">{title}</span>
        <span className="mt-px block text-[13px] leading-snug text-white/70">{sub}</span>
      </span>
    </div>
  )
  const items = (gain?.rewards ?? []).map(getReward).filter((r): r is RewardDef => !!r)
  const titles = items.filter((r) => r.kind === 'title')
  const seen = <span className="min-w-0 text-balance text-left text-[13px] leading-snug text-white/70">{pt('up.title_sub')}</span>
  return (
    <div className="relative w-full">
      {gain && (
        <div className="border-t border-white/[.14]">
          {/* Титул — табличкой с самим текстом: он и есть вещь. Подпись одна на все. */}
          {titles.length === 1 && (
            <div className="fade-up flex items-center gap-3.5 border-b border-white/[.14] py-3">
              <Plaque reward={titles[0]} className="max-w-[200px] shrink-0 basis-[58%]" />
              {seen}
            </div>
          )}
          {titles.length > 1 && (
            <div className="fade-up border-b border-white/[.14] pb-2.5 pt-3 text-left">
              <div className="mb-1.5 grid grid-cols-2 gap-2">
                {titles.map((r) => (
                  <Plaque key={r.id} reward={r} />
                ))}
              </div>
              {seen}
            </div>
          )}
          {items.map((r) =>
            r.kind === 'title' ? null : row(r.id, <PathThumb reward={r.id} rank={rankOf(level).id} big />, pt.item(r.id), pt(r.kind === 'card' ? 'up.card_sub' : 'up.frame_sub')),
          )}
          {gain.coins > 0 && row('coins', <PathThumb reward={null} rank="trail" big />, pt.count(gain.coins, 'coins'), pt('up.coins_sub'))}
        </div>
      )}
      {step?.state === 'days' && step.reward && (
        <p className="mx-auto mt-3 max-w-[300px] text-balance text-[13px] leading-relaxed text-white/70">{pt('up.later_days', { what: pt.item(step.reward), n: step.daysLeft })}</p>
      )}
    </div>
  )
}

const QUIET = 'press min-h-[44px] flex-1 rounded-full px-1 text-[14px] font-semibold text-white/80'

/** Одна белая кнопка: надеть вручённое (или просто дальше); под ней тихие «Показать другу» и «Позже». */
function Actions({ gain, onClose }: { gain: PrizeGain | null; onClose: () => void }) {
  const pt = usePathT()
  const equipReward = useStore((s) => s.equipReward)
  // По одной вещи каждого вида: из двух титулов надеваем старший.
  const wear = new Map<RewardKind, string>()
  for (const id of gain?.rewards ?? []) {
    const r = getReward(id)
    if (r) wear.set(r.kind, id)
  }
  const share = canOpenTitleCard()
  const only = wear.size === 1 ? [...wear.keys()][0] : null
  return (
    <div className="pt-5">
      <button
        type="button"
        className="press-soft w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-[#14181c]"
        onClick={() => {
          hapticTap()
          for (const [kind, id] of wear) equipReward(kind, id)
          onClose()
        }}
      >
        {pt(only ? (`up.wear_${only}` as PathKey) : wear.size ? 'up.wear_all' : 'up.ok')}
      </button>
      {(share || wear.size > 0) && (
        <div className="mt-1.5 flex">
          {share && (
            <button
              type="button"
              className={QUIET}
              onClick={() => {
                hapticTap()
                openTitleCard(wear.get('title'))
              }}
            >
              {pt('up.share')}
            </button>
          )}
          {wear.size > 0 && (
            <button type="button" className={QUIET} onClick={onClose}>
              {pt('up.later')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
