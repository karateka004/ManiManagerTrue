import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useStore, selectTotalsByCurrency } from '../../store/transactions'
import { getReward, RARITY, type AccentPalette, type RewardDef } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { onBrand } from '../../lib/useTheme'
import { formatMoney } from '../../lib/format'
import { playSaveEffect } from '../../lib/saveEffect'
import { fmtNum } from '../../lib/fmtNum'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import '../../lib/dict/progress'
import { Money } from '../ui/Money'
import { AnimatedMoney } from '../ui/Odometer'
import { Avatar } from '../Avatar'
import { BALANCE_LABEL } from '../BalanceCard'
import { useLevel } from '../LevelBar'
import { RankSign } from '../rewards/RankSign'
import { BigPlaque, Jar } from './Goods'
import { useShopT } from './text'
import '../../styles/pg-shop.css'

/** CSS-переменные палитры: всё, что внутри, перекрашивается без надевания. */
function paletteVars(p: AccentPalette): CSSProperties {
  const out: Record<string, string> = {}
  for (const k of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const) out[`--brand-${k}`] = p[k]
  return out as CSSProperties
}

/**
 * Крупная примерка в карточке вещи: как она будет выглядеть на тебе. Ничего не
 * надевает — надетое синхронизируется и уходит в рейтинг, а примерка должна
 * оставаться примеркой (палитра перекрашивает только этот блок через
 * CSS-переменные, рамка рисуется на копии аватара).
 */
export function RewardStage({ reward }: { reward: RewardDef }) {
  const st = useShopT()
  switch (reward.kind) {
    case 'card':
      return (
        <>
          <CardStage reward={reward} />
          <div className="mt-2 text-center text-[13px] font-medium leading-snug text-ink-muted [text-wrap:balance]">{st('as.balance')}</div>
        </>
      )
    case 'frame':
      return (
        <Velvet>
          <Avatar size={136} frameId={reward.id} />
        </Velvet>
      )
    case 'title':
      return (
        <Velvet>
          <BigPlaque reward={reward} />
        </Velvet>
      )
    case 'accent':
      return <AccentStage reward={reward} />
    case 'effect':
      return <EffectStage reward={reward} />
  }
}

/** Бархатная сцена со светом сверху. */
function Velvet({ children }: { children: ReactNode }) {
  return (
    <div className="shop-velvet shop-stage">
      <span className="shop-spot" aria-hidden />
      {children}
    </div>
  )
}

/** Своя строка рейтинга с примеряемой рамкой или титулом. Очки — как там, без денег. */
export function RatingRow({ reward }: { reward: RewardDef }) {
  const t = useT()
  const st = useShopT()
  const lvl = useLevel()
  const lang = useStore((s) => s.lang)
  const equippedTitle = useStore((s) => s.equipped.title)
  const user = tg.user
  const name = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || t('profile.guest')
  const title = reward.kind === 'title' ? reward.id : equippedTitle
  const tint = (reward.kind === 'title' ? reward : getReward(title))?.rarity
  return (
    <div>
      <div className="text-[13px] font-medium text-ink-muted">{st('as.rating')}</div>
      <div data-rating-row className="mt-2 flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 ring-inset ring-hairline">
        <Avatar size={44} frameId={reward.kind === 'frame' ? reward.id : undefined} />
        <div className="min-w-0 flex-1" {...MASK}>
          <div className="truncate text-[15px] font-semibold text-ink">{name}</div>
          {/* Цвет редкости — как у титула в самом рейтинге (board/PlayerRow). */}
          <div className="text-[13px] font-semibold leading-snug [overflow-wrap:anywhere]" style={{ color: tint && `color-mix(in srgb, ${RARITY[tint].color} 72%, rgb(var(--c-ink)))` }}>
            {lang === 'en' ? '“' : '«'}
            {t('reward.' + title + '.name')}
            {lang === 'en' ? '”' : '»'}
          </div>
        </div>
        {/* На узком экране место нужнее титулу: ради него строка и показана. */}
        <span className="shrink-0 max-[359px]:hidden">
          <RankSign level={lvl.level} size={30} />
        </span>
        <span className="shrink-0 text-[15px] font-bold tabular-nums text-ink">
          {fmtNum(lang, lvl.xp)} <span className="text-[13px] font-medium text-ink-muted">XP</span>
        </span>
      </div>
    </div>
  )
}

/** Свои итоги за период, выбранный на Главной, — и подпись его же. */
function useMyTotals() {
  const byCurrency = useStore(selectTotalsByCurrency)
  const currency = useStore((s) => s.account ?? s.currency)
  const periodMode = useStore((s) => s.period.mode)
  const cur = byCurrency[currency] ? currency : ((Object.keys(byCurrency)[0] as typeof currency | undefined) ?? currency)
  return { cur, label: BALANCE_LABEL[periodMode], ...(byCurrency[cur] ?? { income: 0, expense: 0, balance: 0 }) }
}

/** Палитра на настоящих элементах: карта, кнопка, переключатель, полоса. */
function AccentStage({ reward }: { reward: RewardDef }) {
  const t = useT()
  const st = useShopT()
  const my = useMyTotals()
  if (!reward.palette) return null
  const sum = formatMoney(my.balance, my.cur, { sign: my.balance < 0 })
  return (
    <>
      <div style={{ ...paletteVars(reward.palette), '--on-brand': onBrand(reward.id) || '255 255 255' } as CSSProperties} className="rounded-3xl bg-surface-sunken/60 p-3">
        <div className="shop-accent-card hero-surface rounded-2xl px-4 py-4">
          <div className="relative">
            <div className="caption text-white/70">{t(my.label)}</div>
            <div className={`mt-1 whitespace-nowrap font-bold leading-[28px] ${sum.length > 14 ? 'text-[18px]' : sum.length > 10 ? 'text-[22px]' : 'text-[28px]'}`}>
              <AnimatedMoney value={my.balance} currency={my.cur} sign={my.balance < 0} />
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <span className="flex-1 rounded-full bg-brand-500 px-2 py-2.5 text-center text-[15px] font-bold text-white">{t('add.save_expense')}</span>
          <span className="relative h-[26px] w-[44px] shrink-0 rounded-full bg-brand-500">
            <span className="absolute right-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow" />
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div className="grow-x h-full w-2/3 rounded-full bg-brand-500" />
        </div>
      </div>
      <div className="mt-2 text-center text-[13px] font-medium leading-snug text-ink-muted [text-wrap:balance]">{st('as.accent')}</div>
    </>
  )
}

/** Обложка на карте с настоящим балансом за период — примеряешь на свои деньги. */
function CardStage({ reward }: { reward: RewardDef }) {
  const t = useT()
  const my = useMyTotals()
  const box = useRef<HTMLDivElement>(null)
  // Длинная сумма не влезает — кегль меньше, как на Главной.
  useLayoutEffect(() => {
    const el = box.current
    const line = el?.firstElementChild as HTMLElement | null
    if (el && line && el.scrollWidth > el.clientWidth) line.style.fontSize = `${Math.floor((el.clientWidth / el.scrollWidth) * 100) / 100}em`
  }, [])
  return (
    <div className={`hero-surface cover-live rounded-4xl px-6 py-5 ${heroSkinClass(reward.id)}`}>
      {/* Разметка — как у карточки на Главной: по ней skins.css притеняет рисунок под длинной суммой. */}
      <div className="relative">
        <div className="caption text-white/70">{t(my.label)}</div>
        <div ref={box} className="mt-1 text-display-lg">
          <div>
            <AnimatedMoney value={my.balance} currency={my.cur} sign={my.balance < 0} />
          </div>
        </div>
        {/* Не влезли рядом — друг под другом; черту первого в строке срезает край. */}
        <div className="mt-4 overflow-hidden">
          <div className="-ml-[17px] flex flex-wrap gap-y-2.5">
            {([['+', 'income', 'common.income'], ['−', 'expense', 'common.expense']] as const).map(([sign, k, label]) => (
              <div key={k} className="border-l border-white/20 px-4">
                <div className="caption text-white/65">{t(label)}</div>
                <div className="tabular whitespace-nowrap text-sm font-bold">
                  {my[k] !== 0 && sign + '\u00A0'}
                  <Money value={my[k]} currency={my.cur} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Эффект: баночка и кнопка «Записать» — эффект играет при открытии и по нажатию. */
function EffectStage({ reward }: { reward: RewardDef }) {
  const t = useT()
  const ref = useRef<HTMLButtonElement>(null)
  const effect = reward.effect ?? 'none'

  useEffect(() => {
    const id = setTimeout(() => playSaveEffect(ref.current, effect), 380)
    return () => clearTimeout(id)
  }, [effect])

  return (
    <>
      <div className="shop-velvet shop-stage">
        <span className="shop-spot" aria-hidden />
        <Jar effect={effect} size={120} live />
      </div>
      {/* Кнопка — под сценой: вещь и помост она не закрывает, эффект вылетает из неё. */}
      <button ref={ref} type="button" onClick={() => playSaveEffect(ref.current, effect)} className="shop-try press-soft bg-brand-500 text-white">
        {t('add.save_expense')}
      </button>
      {effect !== 'none' && (
        <div className="mt-2 text-center text-[13px] font-medium leading-snug text-ink-muted [text-wrap:balance]">{t('shop.effect_try')}</div>
      )}
    </>
  )
}
