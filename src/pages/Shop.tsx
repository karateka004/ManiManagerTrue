import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Coins } from 'lucide-react'
import { useStore } from '../store/transactions'
import { useTabActive } from '../lib/tabActive'
import { hapticSelect } from '../lib/telegram'
import { UNMASK } from '../lib/clarity'
import { festive, season } from '../lib/season'
import { ScreenHeader } from '../components/ui/ScreenHeader'
import { Odometer } from '../components/ui/Odometer'
import { getReward, msToMidnight, type RewardDef } from '../lib/rewards'
import { useRowsInSteps } from '../components/rewards/useRowsInSteps'
import { EARNED, GOODS, KIND_ORDER, NEW_YEAR, SHELF, priceOf, useDailyDeal, type SectionId } from '../components/shop/catalog'
import { Deal } from '../components/shop/Deal'
import { Shelves, type ShelfItem } from '../components/shop/Shelf'
import { useShopT, type ShopT } from '../components/shop/text'
import '../styles/pg-shop.css'

// Карточка вещи — отдельным чанком по первому открытию (в нём примерка).
const ProductSheet = lazy(() => import('../components/rewards/ProductSheet').then((m) => ({ default: m.ProductSheet })))

const minutesToMidnight = () => Math.max(1, Math.ceil(msToMidnight() / 60_000))

/** «5 ч 12 мин» до полуночи; тикает раз в полминуты, без секунд. */
function useUntilMidnight(st: ShopT): string {
  // Минуты, а не мс: то же число экран не перерисовывает (с мс — каждый тик и
  // второй раз сразу при открытии).
  const [minutes, setMinutes] = useState(minutesToMidnight)
  const active = useTabActive()
  useEffect(() => {
    setMinutes(minutesToMidnight())
    if (!active) return
    const id = setInterval(() => setMinutes(minutesToMidnight()), 30_000)
    return () => clearInterval(id)
  }, [active])
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? st('hm', { h, m }) : st('m', { m })
}

const NARROW = '(max-width: 359px)'
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches)
  useEffect(() => {
    const mq = window.matchMedia(NARROW)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return narrow
}

interface Section {
  id: SectionId
  title: string
  /** «2 из 13» — без стартовых. */
  count?: string
  note?: string
  items: ShelfItem[]
}

/** Полноэкранный магазин кастомизации (под-вид вкладки «Прогресс»). */
export function ShopScreen({ onBack }: { onBack: () => void }) {
  const st = useShopT()
  const coins = useStore((s) => s.coins)
  const owned = useStore((s) => s.owned)
  const equipped = useStore((s) => s.equipped)
  const [product, setProduct] = useState<RewardDef | null>(null)
  const seenProduct = useRef(false)
  if (product) seenProduct.current = true
  const open = useCallback((reward: RewardDef) => setProduct(reward), [])
  const close = useCallback(() => setProduct(null), [])

  const narrow = useNarrow()
  const deal = useDailyDeal(owned)
  const until = useUntilMidnight(st)
  const collected = GOODS.filter((r) => owned.includes(r.id)).length

  const { sections, dealItems } = useMemo(() => {
    const item = (reward: RewardDef): ShelfItem => {
      const price = priceOf(reward, deal)
      const has = owned.includes(reward.id)
      const state = equipped[reward.kind] === reward.id ? 'on' : has ? 'owned' : reward.source === 'advent' ? 'advent' : 'sale'
      return { reward, state, price, affordable: coins >= price }
    }
    const of = (list: readonly RewardDef[]) => st('of', { n: list.filter((r) => owned.includes(r.id)).length, total: list.length })
    const out: Section[] = []
    // Новогодняя коллекция: в сезон — всем (видно, что ждёт в окошках), после —
    // тем, у кого есть её вещи.
    const ny = festive(season()) || NEW_YEAR.some((r) => owned.includes(r.id))
    const nySection: Section = { id: 'ny', title: st('ny.title'), count: of(NEW_YEAR), note: st('ny.hint'), items: ny ? NEW_YEAR.map(item) : [] }
    if (ny && festive(season())) out.push(nySection)
    for (const k of KIND_ORDER)
      out.push({ id: k, title: st(`kind.${k}`), count: of(GOODS.filter((r) => r.kind === k)), items: SHELF[k].map(item) })
    if (ny && !festive(season())) out.push(nySection)
    // Титулы уровня, вещи «Пути», подарки — здесь только полученные: закрытые
    // показывает «Путь», а надеть удобнее там, где всё остальное.
    const mine = EARNED.filter((r) => owned.includes(r.id) || equipped[r.kind] === r.id)
    if (mine.length > 0) out.push({ id: 'mine', title: st('mine.title'), note: st('mine.hint'), items: mine.map(item) })
    const dealt = deal.map(getReward).filter((r): r is RewardDef => Boolean(r)).map(item)
    // Всё собрано — витрине нечего предлагать.
    return { sections: out, dealItems: GOODS.every((r) => owned.includes(r.id)) ? [] : dealt }
  }, [coins, deal, equipped, owned, st])

  // Полки ниже экрана дорисовываются порциями; чип просит раздел, до которого
  // ещё не дошли, — рисуем всё сразу и прокручиваем.
  const total = sections.reduce((n, s) => n + s.items.length, 0)
  const steps = useRowsInSteps(total)
  const [jump, setJump] = useState<{ id: SectionId } | null>(null)
  const limit = jump ? Infinity : steps
  const barRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!jump) return
    const el = document.getElementById('shop-' + jump.id)
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - (barRef.current?.offsetHeight ?? 0) - 10
    window.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [jump])
  const go = useCallback((id: SectionId) => {
    hapticSelect()
    setJump({ id })
  }, [])

  let before = 0
  const all = limit >= total
  return (
    <div className="pb-28">
      <ScreenHeader
        kicker={st('kicker')}
        title={st('title')}
        onBack={onBack}
        trailing={
          // Счётчик монет — барабаном: покупка видна как убывание суммы.
          <span
            data-coin-target
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-raised px-3 py-2 text-[15px] font-bold tabular-nums text-ink shadow-soft"
          >
            <Coins size={16} strokeWidth={2.4} className="shop-gold" />
            <Odometer text={coins.toLocaleString('ru-RU')} />
          </span>
        }
      />

      {dealItems.length > 0 && <Deal items={dealItems} until={until} onOpen={open} />}

      <Chips barRef={barRef} ids={sections.map((s) => s.id).join()} ready={all} onGo={go} />

      {sections.map((s) => {
        const left = limit - before
        before += s.items.length
        if (left <= 0) return null
        return (
          <section key={s.id} id={'shop-' + s.id} data-shop-section={s.id} className="shop-section">
            <div className="flex items-baseline justify-between gap-3 px-4">
              <h2 className="text-[16px] font-bold leading-tight text-ink" {...UNMASK}>{s.title}</h2>
              {s.count && <span className="shrink-0 text-[13px] font-medium tabular-nums text-ink-subtle">{s.count}</span>}
            </div>
            {s.note && <p className="mt-1 px-4 text-[13px] font-medium leading-snug text-ink-subtle">{s.note}</p>}
            <Shelves id={s.id} items={left >= s.items.length ? s.items : s.items.slice(0, left)} narrow={narrow} onOpen={open} />
          </section>
        )
      })}

      {all && (
        <div className="mx-4 mt-2 text-center">
          <p className="text-[15px] font-semibold text-ink" data-shop-collected>
            {st(collected === GOODS.length ? 'collected.all' : 'collected', { n: collected, total: GOODS.length })}
          </p>
          <p className="mt-1 text-[13px] font-medium leading-snug text-ink-subtle">{st('earn')}</p>
        </div>
      )}

      {seenProduct.current && (
        <Suspense fallback={null}>
          <ProductSheet reward={product} deal={deal} onClose={close} onEarn={onBack} />
        </Suspense>
      )}
    </div>
  )
}

/**
 * Чипы-якоря: прилипают к верху, ведут к разделу и подсвечивают тот, что сейчас
 * под ними (IntersectionObserver — без чтения раскладки при прокрутке).
 */
const Chips = memo(function Chips({
  barRef,
  ids,
  ready,
  onGo,
}: {
  barRef: RefObject<HTMLDivElement>
  ids: string
  /** Все разделы нарисованы — можно наблюдать за последними. */
  ready: boolean
  onGo: (id: SectionId) => void
}) {
  const st = useShopT()
  const list = ids.split(',') as SectionId[]
  const [active, setActive] = useState<SectionId>(list[0])
  const trackRef = useRef<HTMLDivElement>(null)
  // Нажатый чип остаётся выбранным, пока человек не прокрутит сам: последние
  // разделы короче экрана, и до полосы под чипами они не доезжают.
  const held = useRef(false)
  useEffect(() => {
    const free = () => {
      held.current = false
    }
    window.addEventListener('touchmove', free, { passive: true })
    window.addEventListener('wheel', free, { passive: true })
    return () => {
      window.removeEventListener('touchmove', free)
      window.removeEventListener('wheel', free)
    }
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const seen = new Set<string>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.shopSection!
          if (e.isIntersecting) seen.add(id)
          else seen.delete(id)
        }
        const first = ids.split(',').find((id) => seen.has(id))
        if (first && !held.current) setActive(first as SectionId)
      },
      // Полоса под чипами: раздел, который её пересекает, и есть текущий.
      { rootMargin: '-90px 0px -70% 0px' },
    )
    for (const id of ids.split(',')) {
      const el = document.getElementById('shop-' + id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [ids, ready])

  // Активный чип — в видимую часть ряда (двигаем сам ряд, не страницу).
  useEffect(() => {
    const track = trackRef.current
    const chip = track?.querySelector<HTMLElement>('[aria-current="true"]')
    if (track && chip) track.scrollTo({ left: chip.offsetLeft - 48, behavior: 'smooth' })
  }, [active])

  return (
    <div ref={barRef} className="shop-chips">
      <nav ref={trackRef} aria-label={st('chips')} className="no-scrollbar relative flex gap-2 overflow-x-auto px-4 py-2" {...UNMASK}>
        {list.map((id) => (
          <button key={id} type="button" data-chip={id} aria-current={id === active} onClick={() => { held.current = true; setActive(id); onGo(id) }} className="shop-chip press">
            {st(`kind.${id}`)}
          </button>
        ))}
      </nav>
    </div>
  )
})
