import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useStore, selectTotalsByCurrency } from '../../store/transactions'
import type { AccentPalette, RewardDef } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { formatMoney } from '../../lib/format'
import { playSaveEffect } from '../../lib/saveEffect'
import { fmtNum } from '../../lib/fmtNum'
import { tg } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import '../../lib/dict/progress'
import { Money } from '../ui/Money'
import { Avatar } from '../Avatar'
import { BALANCE_LABEL } from '../BalanceCard'
import { useLevel } from '../LevelBar'
import { RankSign } from '../rewards/RankSign'
import { Jar, Spool } from './Goods'
import { Plaque } from './Plaque'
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
          <div className="mt-2 text-center text-[13px] font-medium text-ink-muted">{st('as.balance')}</div>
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
          <span className="block w-[250px] max-w-[84%]">
            <Plaque reward={reward} className="shop-plq-big" />
          </span>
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
      <span className="shop-spot" style={{ position: 'absolute' }} aria-hidden />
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
  return (
    <div>
      <div className="text-[13px] font-medium text-ink-muted">{st('as.rating')}</div>
      <div data-rating-row className="mt-2 flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 ring-inset ring-hairline">
        <Avatar size={44} frameId={reward.kind === 'frame' ? reward.id : undefined} />
        <div className="min-w-0 flex-1" {...MASK}>
          <div className="truncate text-[15px] font-semibold text-ink">{name}</div>
          <div className="text-[13px] font-medium leading-snug text-ink-muted [overflow-wrap:anywhere]">«{t('reward.' + title + '.name')}»</div>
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

/** Палитра на настоящих элементах: карта, кнопка, переключатель, полоса. */
function AccentStage({ reward }: { reward: RewardDef }) {
  const t = useT()
  const st = useShopT()
  if (!reward.palette) return null
  return (
    <>
      <div style={paletteVars(reward.palette)} className="rounded-3xl bg-surface-sunken/60 p-3">
        <div className="hero-surface flex items-center justify-between rounded-2xl px-4 py-3">
          <div>
            <div className="caption text-white/70">{t('balance.month')}</div>
            <div className="mt-1 text-[26px] font-bold leading-none">8 380 €</div>
          </div>
          <Spool color={reward.palette[500]} size={62} />
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <span className="flex-1 rounded-full bg-brand-500 py-2.5 text-center text-[14px] font-bold text-white">
            {t('add.save_expense')}
          </span>
          <span className="relative h-[26px] w-[44px] shrink-0 rounded-full bg-brand-500">
            <span className="absolute right-[3px] top-[3px] h-5 w-5 rounded-full bg-white shadow" />
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div className="grow-x h-full w-2/3 rounded-full bg-brand-500" />
        </div>
      </div>
      <div className="mt-2 text-center text-[13px] font-medium text-ink-muted">{st('as.accent')}</div>
    </>
  )
}

/** Обложка на карте с настоящим балансом за период — примеряешь на свои деньги. */
function CardStage({ reward }: { reward: RewardDef }) {
  const t = useT()
  const byCurrency = useStore(selectTotalsByCurrency)
  const currency = useStore((s) => s.account ?? s.currency)
  // Суммы — за период, выбранный на Главной, значит и подпись его же.
  const periodMode = useStore((s) => s.period.mode)
  const totals = byCurrency[currency] ?? Object.values(byCurrency)[0] ?? { income: 0, expense: 0, balance: 0 }
  const cur = byCurrency[currency] ? currency : ((Object.keys(byCurrency)[0] as typeof currency | undefined) ?? currency)

  return (
    <div className={`hero-surface cover-live rounded-4xl px-6 py-5 ${heroSkinClass(reward.id)}`}>
      <div className="caption text-white/70">{t(BALANCE_LABEL[periodMode])}</div>
      <div className="mt-1 text-[38px] font-bold leading-none tracking-tight">
        <Money value={totals.balance} currency={cur} sign={totals.balance < 0} />
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div>
          <div className="caption text-white/65">{t('common.income')}</div>
          <div className="tabular text-sm font-bold">+ {formatMoney(totals.income, cur)}</div>
        </div>
        <div className="h-8 w-px bg-white/20" />
        <div>
          <div className="caption text-white/65">{t('common.expense')}</div>
          <div className="tabular text-sm font-bold">− {formatMoney(totals.expense, cur)}</div>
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
      <div className="shop-velvet shop-stage flex-col gap-4">
        <span className="shop-spot" style={{ position: 'absolute' }} aria-hidden />
        <Jar effect={effect} size={96} />
        <button
          ref={ref}
          type="button"
          onClick={() => playSaveEffect(ref.current, effect)}
          className="press-soft w-[220px] rounded-full bg-brand-500 py-3 text-[15px] font-bold text-white"
        >
          {t('add.save_expense')}
        </button>
      </div>
      {effect !== 'none' && (
        <div className="mt-2 text-center text-[13px] font-medium leading-snug text-ink-muted">{t('shop.effect_try')}</div>
      )}
    </>
  )
}
