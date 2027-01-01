import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, ChevronDown, Layers, Scale, ShoppingBag } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { REWARDS } from '../../lib/rewards'
import { heroSkinClass } from '../../lib/useHeroSkin'
import { useBackButton } from '../../lib/useBackButton'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import '../../styles/balance-menu.css'

const TEXT = {
  ru: { label: 'Действия с балансом', expense: 'Расход', income: 'Доход', covers: 'Сменить карточку', reconcile: 'Сверить баланс', shop: 'В Магазин', more: 'ещё {n}' },
  en: { label: 'Balance actions', expense: 'Expense', income: 'Income', covers: 'Change card', reconcile: 'Reconcile balance', shop: 'To the Shop', more: '{n} more' },
}

const CARDS = REWARDS.filter((r) => r.kind === 'card')
/** Сколько меню уходит (styles/balance-menu.css). */
const LEAVE_MS = 170

/**
 * Меню карточки баланса (3.4): касание карточки — записать расход или доход, сменить
 * карточку прямо здесь, сверить остаток. Выезжает из-под карточки; повторное касание
 * карточки, касание мимо, «Назад» и Escape закрывают. Место — в разметке под карточкой:
 * едет вместе с ней. Не помещается до низа экрана — поднимается на карточку.
 */
export default function BalanceMenu({
  leaving,
  onLeave,
  onGone,
  onExpense,
  onIncome,
  onReconcile,
  onShop,
}: {
  leaving: boolean
  onLeave: () => void
  /** Меню уехало — можно убрать из разметки. */
  onGone: () => void
  onExpense: () => void
  onIncome?: () => void
  onReconcile?: () => void
  onShop?: () => void
}) {
  const t = TEXT[useStore((s) => s.lang) === 'en' ? 'en' : 'ru']
  const tr = useT()
  const owned = useStore((s) => s.owned)
  const card = useStore((s) => s.equipped.card)
  const equip = useStore((s) => s.equipReward)
  const mine = CARDS.filter((r) => owned.includes(r.id) || r.id === card)
  // «Ещё N» — только то, что продаётся: вещи «Пути» и адвента в Магазине не купить.
  const left = CARDS.filter((r) => !r.source && !mine.includes(r)).length
  const [covers, setCovers] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [up, setUp] = useState(0)
  // Повернули экран — место считаем заново.
  const [size, setSize] = useState(0)
  const [hold, setHold] = useState(true)

  useBackButton(!leaving, onLeave, true)
  useEffect(() => {
    if (!leaving) return
    // Фокус был в меню — возвращаем карточке, а не теряем.
    if (box.current?.contains(document.activeElement)) box.current.parentElement?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true })
    const id = setTimeout(onGone, LEAVE_MS)
    return () => clearTimeout(id)
  }, [leaving, onGone])

  // Не помещается до низа экрана — поднимается; лента карточек добавляет свою высоту сразу, до конца раскрытия.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const top = (el.offsetParent?.getBoundingClientRect().top ?? 0) + el.offsetTop
    const h = el.offsetHeight - (strip.current?.parentElement?.offsetHeight ?? 0) + (covers ? (strip.current?.scrollHeight ?? 0) : 0)
    setUp(Math.max(0, Math.min(top - 12, top + h - (window.innerHeight - 28))))
    // Прокручиваем саму ленту: scrollIntoView сдвинул бы и страницу.
    const line = strip.current
    const on = covers && line?.querySelector('[aria-checked="true"]')
    if (line && on) {
      const a = line.getBoundingClientRect()
      const b = on.getBoundingClientRect()
      line.scrollLeft += b.left + b.width / 2 - a.left - a.width / 2
    }
  }, [covers, size])
  // Страницу под меню прокрутили — оно уехало бы вместе с карточкой.
  useEffect(() => {
    let at = window.scrollY
    let turned = -1e9
    const turn = () => {
      turned = performance.now()
      setSize((n) => n + 1)
    }
    const scroll = () => {
      // После поворота страницу сдвигает сам браузер.
      if (performance.now() - turned < 1000) {
        at = window.scrollY
        setSize((n) => n + 1)
      }
      if (Math.abs(window.scrollY - at) > 24) onLeave()
    }
    const id = setTimeout(() => setHold(false), 420)
    window.addEventListener('resize', turn)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      clearTimeout(id)
      window.removeEventListener('resize', turn)
      window.removeEventListener('scroll', scroll)
    }
  }, [onLeave])
  // Клавиатуре и диктору — сразу внутрь.
  useEffect(() => box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true }), [])

  const go = (run: () => void) => () => {
    hapticTap()
    onLeave()
    run()
  }
  const arrows = (e: React.KeyboardEvent) => {
    // Tab уводит с меню на страницу под затемнением — тогда и меню закрываем.
    if (e.key === 'Tab') {
      e.preventDefault()
      return onLeave()
    }
    // Клавишу держат с карточки: повтор нажал бы первый пункт.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault()
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const all = [...(box.current?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"])') ?? [])]
    all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus()
  }

  return (
    <>
      <button type="button" aria-hidden tabIndex={-1} data-swipe-ignore data-balance-scrim onClick={onLeave} className={`bm-scrim ${leaving ? 'is-off' : ''}`} />
      <div ref={box} role="menu" aria-label={t.label} data-swipe-ignore data-balance-menu data-hold={(hold && up > 0) || undefined} onKeyDown={arrows} className={`bm ${leaving ? 'is-off' : ''}`} style={{ translate: `0 ${-up}px` }}>
        <div className="bm-in">
          <div className="bm-two">
            <button type="button" role="menuitem" className="bm-big press" onClick={go(onExpense)}>
              <span className="bm-ic bm-out"><ArrowUpRight size={20} strokeWidth={2.5} /></span>
              {t.expense}
            </button>
            {onIncome && (
              <button type="button" role="menuitem" className="bm-big press" onClick={go(onIncome)}>
                <span className="bm-ic bm-inc"><ArrowDownLeft size={20} strokeWidth={2.5} /></span>
                {t.income}
              </button>
            )}
          </div>
          <button
            type="button"
            role="menuitem"
            aria-expanded={covers}
            className="bm-row"
            onClick={() => {
              hapticTap()
              setCovers((v) => !v)
            }}
          >
            <Layers size={19} strokeWidth={2.2} />
            <span className="bm-name">{t.covers}</span>
            <ChevronDown size={18} strokeWidth={2.4} className={`bm-chev ${covers ? 'is-up' : ''}`} />
          </button>
          <div className={`bm-fold ${covers ? 'is-open' : ''}`} aria-hidden={!covers}>
            <div ref={strip} className="bm-strip">
              {mine.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={r.id === card}
                  tabIndex={covers ? undefined : -1}
                  data-cover={r.id}
                  className="bm-card"
                  onClick={() => {
                    if (r.id === card) return
                    hapticSelect()
                    equip('card', r.id)
                  }}
                >
                  <span className="bm-pic">
                    <span aria-hidden className={`bm-art hero-surface ${heroSkinClass(r.id)}`} />
                    {r.id === card && <span className="bm-on"><Check size={12} strokeWidth={3.4} /></span>}
                  </span>
                  <span className="bm-cap">{tr('reward.' + r.id + '.name')}</span>
                </button>
              ))}
              {left > 0 && onShop && (
                <button type="button" role="menuitem" tabIndex={covers ? undefined : -1} className="bm-card" onClick={go(onShop)}>
                  <span className="bm-pic bm-shop"><ShoppingBag size={20} strokeWidth={2.2} /><small>{t.more.replace('{n}', String(left))}</small></span>
                  <span className="bm-cap">{t.shop}</span>
                </button>
              )}
            </div>
          </div>
          {onReconcile && (
            <button type="button" role="menuitem" className="bm-row" onClick={go(onReconcile)}>
              <Scale size={19} strokeWidth={2.2} />
              <span className="bm-name">{t.reconcile}</span>
            </button>
          )}
        </div>
      </div>
    </>
  )
}
