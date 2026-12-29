import type { ComponentType } from 'react'
import {
  Heart,
  Sprout, Calculator, PiggyBank, Briefcase, TrendingUp, Crown,
  GraduationCap, Gem, Landmark, Coins, Sparkles, Bitcoin, Swords, BadgeCheck,
  Star, Leaf, Anchor, Grape, Sunset, Flower, TreePalm, Pencil,
  Feather, Vault, Mountain, CircleOff, PartyPopper,
  Snowflake, WandSparkles, Citrus, Gift, Target, CloudSnow, TreePine, Cherry, MountainSnow, ThermometerSnowflake,
  Moon, Sun, Stars, Orbit,
  type LucideProps,
} from 'lucide-react'
import { type AccentPalette, type Rarity } from '../../lib/rewards'

/**
 * Жетон награды: гранёный шестиугольник цвета редкости (у палитр — своего цвета)
 * с осмысленной иконкой. Рисунок общий со знаками уровней (`Hex`): ровные грани,
 * свет слева сверху, без градиентов — одинаково в светлой и тёмной теме.
 */

/** Иконка по id награды. Ключи совпадают с REWARDS в lib/rewards.ts. */
const ICON_BY_ID: Record<string, ComponentType<LucideProps>> = {
  // Титулы магазина
  title_newbie: Sprout,
  title_saver: Coins,
  title_budget: Calculator,
  title_guru: Sparkles,
  title_lord: Crown,
  title_investor: TrendingUp,
  title_shark: Swords,
  title_crypto: Bitcoin,
  title_ambassador: BadgeCheck,
  title_fan: Heart,
  title_minimal: Feather,
  title_treasurer: Vault,
  title_stoic: Mountain,

  // Эффекты записи
  effect_none: CircleOff,
  effect_sparks: Sparkles,
  effect_confetti: PartyPopper,
  effect_stars: Star,

  // Титулы за уровень (совпадают с иконками уровней)
  title_lvl1: Sprout,
  title_lvl2: PiggyBank,
  title_lvl3: Coins,
  title_lvl4: Calculator,
  title_lvl5: Briefcase,
  title_lvl6: TrendingUp,
  title_lvl7: Crown,
  title_lvl8: GraduationCap,
  title_lvl9: Gem,
  title_lvl10: Landmark,

  // «Путь» и новые товары
  title_moon: Moon,
  title_sun: Sun,
  title_stars: Stars,
  title_galaxy: Orbit,
  effect_coins: Coins,

  // Акцентные палитры — иконка по «характеру» цвета
  accent_mint: Leaf,
  accent_ocean: Anchor,
  accent_grape: Grape,
  accent_sunset: Sunset,
  accent_rose: Flower,
  accent_lagoon: TreePalm,
  accent_gold: Sparkles,
  accent_graphite: Pencil,

  // Новогодняя коллекция (адвент): у каждого титула свой знак.
  title_snowman: Snowflake,
  title_elf: WandSparkles,
  title_tangerine: Citrus,
  title_reindeer: Gift,
  title_strategist: Target,
  title_drifts: MountainSnow,
  title_santa: TreePine,
  title_newyear: PartyPopper,
  accent_frost: ThermometerSnowflake,
  accent_cranberry: Cherry,
  effect_snow: CloudSnow,
}

/** Скруглённый шестиугольник жетона (viewBox 48×48). */
export const HEX =
  'M24 2.6c1.6 0 3.1.4 4.5 1.2l12 6.9a9 9 0 0 1 4.5 7.8v13.8a9 9 0 0 1-4.5 7.8l-12 6.9a9 9 0 0 1-9 0l-12-6.9a9 9 0 0 1-4.5-7.8V18.5a9 9 0 0 1 4.5-7.8l12-6.9A9 9 0 0 1 24 2.6z'

/** Иконка уровня 1..10 — та же система символов, что у титулов за уровень. */
export const LEVEL_ICONS: ComponentType<LucideProps>[] = [
  Sprout, PiggyBank, Coins, Calculator, Briefcase,
  TrendingUp, Crown, GraduationCap, Gem, Landmark,
]

/** Тона граней: свет, середина, тень. */
export interface Tones {
  lit: string
  base: string
  dark: string
}

const PLATE = 'translate(24 25.2) scale(.78) translate(-24 -25.2)'
/** Правая половина шестиугольника. */
const HALF = 'M43.9 14.3A9 9 0 0 1 45 18.5V32.3a9 9 0 0 1-4.5 7.8l-12 6.9a9 9 0 0 1-4.5 1.2V25.2z'

/** Гранёный шестиугольник (viewBox 48×48): кромка, тёмная правая грань, площадка в два тона. */
export function Hex({ lit, base, dark }: Tones) {
  return (
    <>
      <path d={HEX} fill={lit} />
      <path d="M24 25.2L4.2 36.6A9 9 0 0 0 7.5 40.1l12 6.9a9 9 0 0 0 4.5 1.2z" fill={base} />
      <path d={HALF} fill={dark} />
      <path transform={PLATE} d={HEX} fill={base} />
      <path transform={PLATE} d={HALF} fill={dark} fillOpacity={0.45} />
    </>
  )
}

/** Цвет жетона по редкости: от спокойного серого к золоту. */
const RARITY: Record<Rarity, Tones> = {
  common: { lit: '#A9B5C0', base: '#7C8A98', dark: '#586573' },
  rare: { lit: '#7DB5FF', base: '#3F82EC', dark: '#2459BC' },
  epic: { lit: '#C79CFF', base: '#9360E8', dark: '#6836B8' },
  legendary: { lit: '#FFD27A', base: '#EFA030', dark: '#B86E17' },
}

interface Props {
  /** id награды — определяет иконку. */
  rewardId: string
  rarity?: Rarity
  size?: number
  /** Приглушить (заблокированная награда). */
  dim?: boolean
  /**
   * Палитра акцента: жетон окрашивается её собственными цветами, а не
   * градиентом редкости — так в магазине сразу видно, что именно покупаешь.
   */
  palette?: AccentPalette
}

export function RewardBadge({ rewardId, rarity: finalRarity = 'common', size = 40, dim, palette }: Props) {
  const Icon = ICON_BY_ID[rewardId] ?? Star
  const tones = palette
    ? { lit: `rgb(${palette[300]})`, base: `rgb(${palette[500]})`, dark: `rgb(${palette[700]})` }
    : RARITY[finalRarity]
  const px = Math.round(size * 0.44)
  const mid = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size, filter: dim ? 'grayscale(0.75) opacity(0.65)' : undefined }}
      aria-hidden
    >
      <svg width={size} height={size} viewBox="0 0 48 48" className="block overflow-visible">
        <Hex {...tones} />
      </svg>
      <Icon className={mid} style={{ color: tones.dark, marginLeft: 1, marginTop: 1 }} size={px} strokeWidth={2.1} />
      <Icon className={`${mid} text-white`} size={px} strokeWidth={2.1} />
    </div>
  )
}
