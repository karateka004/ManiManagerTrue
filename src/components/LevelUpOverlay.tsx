import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import '../styles/pg-path.css'
import { useStore } from '../store/transactions'
import { useT } from '../lib/i18n'
import '../lib/dict/items'
import { burst, BRAND_FX } from '../lib/fx'
import { hapticNotify, hapticTap } from '../lib/telegram'
import { useBackButton } from '../lib/useBackButton'
import { hideToast } from '../lib/toast'
import { getReward, type RewardKind } from '../lib/rewards'
import { rankOf, rankStep, type Rank } from '../lib/ranks'
import { claimPrizes, selectPath, type PrizeGain } from '../lib/usePrizes'
import { BottomSheet } from './ui/BottomSheet'
import { RankSign } from './rewards/RankSign'
import { PathThumb } from './path/PathThumb'
import { Plaque } from './shop/Plaque'
import { usePathT, type PathKey } from './path/text'

/**
 * Новый уровень. Вход в ранг выше прежних десяти (Луна, Солнце, Созвездие,
 * Галактика) — во весь экран: ремень дотягивается до нового знака. Остальные
 * уровни — нижний лист, как шторки приложения.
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
  if (entry) return <Entry {...props} />
  return (
    <BottomSheet open={open} onClose={close} z={84} padBottom={20} maxHeight="94dvh" className={`pth-velvet pth-sheet pth-v-${rank.id}`}>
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
    <div className="px-5 pt-1 text-center" role="group" aria-labelledby="lvlup-title">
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
      <Gains gain={gain} level={level} />
      <Actions gain={gain} onClose={onClose} />
    </div>
  )
}

function Entry({ level, rank, gain, onClose }: Body) {
  const t = useT()
  const pt = usePathT()
  const sign = useCelebrate(RANK_FX[rank.id])
  // «Назад» Telegram и Escape — через общую стопку (закрывает только этот слой).
  useBackButton(true, onClose, true)
  return (
    <div
      className="pth-velvet overlay-in fixed inset-0 z-[85] overflow-y-auto overscroll-contain bg-[#101214]"
      data-v={rank.id}
      data-levelup={level}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lvlup-title"
    >
      <div
        className="mx-auto flex min-h-full w-full max-w-[420px] flex-col items-center px-5 text-center"
        style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 20px)' }}
      >
        <span className="pth-stitch pth-grow h-9" aria-hidden />
        <RankSign level={rank.from - 1} size={52} />
        <span className="pth-stitch pth-grow h-[72px]" style={{ animationDelay: '120ms' }} aria-hidden />
        <div className="relative">
          <span className="pth-glow" aria-hidden />
          <div ref={sign} className="pth-drop relative">
            <RankSign level={level} size={148} />
          </div>
        </div>
        <div className="relative mt-6 text-[14px] font-semibold text-white/75">{pt('level', { n: level })}</div>
        <div id="lvlup-title" className="relative mt-1 text-[40px] font-extrabold leading-none tracking-tight">
          {t('rank.' + rank.id)}
        </div>
        <p className="relative mt-3 max-w-[290px] text-[15px] leading-relaxed text-white/80 [text-wrap:balance]">
          {pt(`up.${rank.id}` as PathKey, { name: t('level.t' + level) })}
        </p>
        <Gains gain={gain} level={level} />
        <div className="mt-auto w-full">
          <Actions gain={gain} onClose={onClose} />
        </div>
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
  return (
    <div className="relative mt-5 w-full">
      {gain && (
        <div className="border-t border-white/[.14]">
          {gain.rewards.map((id) => {
            const r = getReward(id)
            if (!r) return null
            if (r.kind !== 'title') return row(id, <PathThumb reward={id} rank={rankOf(level).id} big />, pt.item(id), pt(r.kind === 'card' ? 'up.card_sub' : 'up.frame_sub'))
            // Титул — табличкой с самим текстом: он и есть вещь.
            return (
              <div key={id} className="fade-up flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-white/[.14] py-3">
                <Plaque reward={r} className="max-w-[230px]" />
                <span className="text-left text-[13px] leading-snug text-white/70">{pt('up.title_sub')}</span>
              </div>
            )
          })}
          {gain.coins > 0 && row('coins', <PathThumb reward={null} rank="trail" big />, pt.count(gain.coins, 'coins'), pt('up.coins_sub'))}
        </div>
      )}
      {step?.state === 'days' && step.reward && (
        <p className="mx-auto mt-3 max-w-[300px] text-[13px] leading-relaxed text-white/70">{pt('up.later_days', { what: pt.item(step.reward), n: step.daysLeft })}</p>
      )}
    </div>
  )
}

/** Одна белая кнопка: надеть вручённое (или просто дальше), и тихое «Позже». */
function Actions({ gain, onClose }: { gain: PrizeGain | null; onClose: () => void }) {
  const pt = usePathT()
  const equipReward = useStore((s) => s.equipReward)
  // По одной вещи каждого вида: из двух титулов надеваем старший.
  const wear = new Map<RewardKind, string>()
  for (const id of gain?.rewards ?? []) {
    const r = getReward(id)
    if (r) wear.set(r.kind, id)
  }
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
      {wear.size > 0 && (
        <button type="button" className="press mt-1.5 w-full rounded-full py-2.5 text-[14px] font-semibold text-white/80" onClick={onClose}>
          {pt('up.later')}
        </button>
      )}
    </div>
  )
}
