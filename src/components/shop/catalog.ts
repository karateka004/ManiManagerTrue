import { useMemo } from 'react'
import { dayjs } from '../../lib/format'
import {
  ADVENT_REWARDS,
  DEFAULT_OWNED,
  REWARDS,
  SHOP_REWARDS,
  discountedPrice,
  featuredToday,
  rewardPrice,
  rewardsByKind,
  type RewardDef,
  type RewardKind,
} from '../../lib/rewards'

/** Разделы магазина в порядке экрана; 'ny' и 'mine' видны не всегда. */
export type SectionId = RewardKind | 'ny' | 'mine'
export const KIND_ORDER: readonly RewardKind[] = ['card', 'frame', 'title', 'accent', 'effect']

/** Товары за монеты: куплены все — витрине нечего предлагать. */
export const GOODS: readonly RewardDef[] = SHOP_REWARDS.filter((r) => !DEFAULT_OWNED.includes(r.id))

/**
 * Что считаем в «2 из 14» на полках: и стартовые — они у человека есть, и «0 из 10»
 * рядом с надетой «Классикой» читалось ошибкой. «Без рамки» и «Без эффекта» — не вещи.
 */
export const COUNTED: readonly RewardDef[] = SHOP_REWARDS.filter((r) => r.id !== 'frame_none' && r.id !== 'effect_none')

/** Полка вида: стартовая вещь, новинки, остальное — порядком каталога. */
export const SHELF: Record<RewardKind, RewardDef[]> = Object.fromEntries(
  KIND_ORDER.map((k) => {
    const rank = (r: RewardDef) => (DEFAULT_OWNED.includes(r.id) ? 0 : r.fresh ? 1 : 2)
    return [k, [...rewardsByKind(k)].sort((a, b) => rank(a) - rank(b))]
  }),
) as Record<RewardKind, RewardDef[]>

const byKind = (list: readonly RewardDef[]) =>
  [...list].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))

/** Не товар и не адвент: «Путь», титулы уровня, задания, подарки. Видны только полученные. */
export const EARNED: readonly RewardDef[] = byKind(REWARDS.filter((r) => r.source && r.source !== 'advent'))

/** Новогодняя коллекция — тоже по видам: на досках ровнее. */
export const NEW_YEAR: readonly RewardDef[] = byKind(ADVENT_REWARDS)

/** Цена вещи сегодня: в витрине дня — со скидкой, и она одна во всём Магазине. */
export const priceOf = (r: RewardDef, deal: readonly string[]): number =>
  deal.includes(r.id) ? discountedPrice(r) : rewardPrice(r)

/** Ключ снимка витрины дня: набор фиксируется при первом заходе за день. */
const DEAL_KEY = 'koshel:deal'

/**
 * Витрина дня — снимок на сутки. Купленное в набор не попадает (скидка на то,
 * что у человека уже есть, витрину только занимала), но и после покупки
 * витрина не перемешивается: купленная вещь остаётся на месте с пометкой.
 */
export function useDailyDeal(owned: string[]): string[] {
  const today = dayjs().format('YYYY-MM-DD')
  return useMemo(() => {
    try {
      const raw = localStorage.getItem(DEAL_KEY)
      const saved = raw ? (JSON.parse(raw) as { date?: string; ids?: unknown }) : null
      if (saved?.date === today && Array.isArray(saved.ids) && saved.ids.every((x) => typeof x === 'string')) {
        return saved.ids as string[]
      }
    } catch {
      /* битый снимок — соберём заново */
    }
    const ids = featuredToday(today, owned)
    try {
      localStorage.setItem(DEAL_KEY, JSON.stringify({ date: today, ids }))
    } catch {
      /* приватный режим — витрина просто пересчитается */
    }
    return ids
    // Снимок зависит только от дня: покупка не должна менять витрину.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])
}
