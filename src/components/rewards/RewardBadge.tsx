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
 * Значок награды: вместо буквы-заглушки и эмодзи — самостоятельный бейдж
 * с градиентом по редкости и осмысленной иконкой внутри.
 *
 * Градиенты заданы кодом, а не картинками: масштабируются без потери качества,
 * не тянут ассеты в бандл и одинаково выглядят в светлой и тёмной теме.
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

/** Градиент фона по редкости: от спокойного серого к «драгоценному» золоту. */
const RARITY_GRADIENT: Record<Rarity, [string, string]> = {
  common: ['#8E9BA8', '#63707E'],
  rare: ['#4DA3FF', '#2563EB'],
  epic: ['#B57BFF', '#7C3AED'],
  legendary: ['#FFC24D', '#F0851B'],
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
  const Icon = ICON_BY_ID[rewardId]
  // У палитр градиент строится из их же оттенков (400 → 700).
  const [from, to] = palette
    ? [`rgb(${palette[400]})`, `rgb(${palette[700]})`]
    : RARITY_GRADIENT[finalRarity]
  // Уникальный id градиента: несколько бейджей на экране не должны мешать друг другу.
  const gid = `bg-${rewardId}-${finalRarity}${palette ? '-p' : ''}`

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size, filter: dim ? 'grayscale(0.75) opacity(0.65)' : undefined }}
      aria-hidden
    >
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        {/* Скруглённый шестиугольник — форма «жетона», узнаваемая и спокойная */}
        <path d={HEX} fill={`url(#${gid})`} />
        {/* Мягкий блик сверху — объём без «пластика» */}
        <path
          d="M24 2.6c1.6 0 3.1.4 4.5 1.2l12 6.9c1.6.9 2.8 2.2 3.6 3.7-6 3.6-13 5.6-20.1 5.6s-14.1-2-20.1-5.6c.8-1.5 2-2.8 3.6-3.7l12-6.9A9 9 0 0 1 24 2.6z"
          fill="#fff"
          opacity="0.16"
        />
      </svg>

      {/* Символ поверх жетона */}
      <div className="absolute inset-0 flex items-center justify-center text-white">
        {Icon ? (
          <Icon size={Math.round(size * 0.44)} strokeWidth={2.1} />
        ) : (
          <Star size={Math.round(size * 0.44)} strokeWidth={2.1} />
        )}
      </div>
    </div>
  )
}
