/**
 * Обложка «Итогов месяца»: вход в полноэкранную историю (MonthStory). Стоит первой
 * карточкой «Находок» и, широкая и низкая, — на Главной в первые дни месяца. Сама по
 * себе: ни историю, ни рисунки находок за собой не тянет — монета здесь своя.
 */
import { memo, useMemo, useRef, type CSSProperties } from 'react'
import { selectAnalyticsCurrency, useStore } from '../../store/transactions'
import { currencySymbol } from '../../lib/currencies'
import { dayjs } from '../../lib/format'
import { hapticTap } from '../../lib/telegram'
import { useArrive } from './arrive'
import { says } from './say'
import './storycover.css'

const useSay = says({
  ru: { sub: 'за минуту', label: 'Итоги месяца: {m} за минуту' },
  en: { sub: 'in under a minute', label: 'Monthly recap: {m} in under a minute' },
})

interface Coin {
  x: number
  y: number
  r: number
  turn: number
}

/** Ширина слоя с монетами: горка по центру, края срезает карточка. */
const LAYER = 440

/** Горка: ряды монет снизу вверх, каждая чуть сбита — насыпано, а не выложено. */
function heap(rows: readonly number[], floor: number, lift: number): Coin[] {
  let seed = 41
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out: Coin[] = []
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      out.push({
        x: Math.round(LAYER / 2 + (i - (n - 1) / 2) * 38.5 + (rnd() - 0.5) * 5),
        y: Math.round(floor - row * lift + (rnd() - 0.5) * 7),
        r: Math.round(18 + rnd() * 3.4),
        turn: Math.round(rnd() * 64 - 32),
      })
    }
  })
  return out
}
const TALL = { coins: heap([11, 8, 5, 2], 262, 31), play: { x: 226, y: 143, r: 29 } }
const WIDE = { coins: heap([10, 7, 3], 141, 29), play: { x: 222, y: 58, r: 26 } }

const FALL = 'cubic-bezier(.5,0,.9,.6)'
const EASE = 'cubic-bezier(.22,.8,.32,1)'

/** Монеты сыплются на свои места, сверху ложится та, что с треугольником; первая полоска доходит до конца. */
function arrive(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.sc-coin').forEach((el, i, all) => {
    const last = i === all.length - 1
    el.animate(
      [
        { transform: `translateY(${last ? -60 : -44}px)`, opacity: 0, easing: FALL },
        { transform: 'none', opacity: 1, offset: 0.55, easing: EASE },
        { transform: 'translateY(-5px)', offset: 0.75, easing: FALL },
        { transform: 'none' },
      ],
      { duration: last ? 560 : 460, delay: last ? 620 : i * 20, fill: 'backwards' },
    )
  })
  root.querySelector('.sc-bar > i')?.animate([{ transform: 'translateX(-101%)' }, { transform: 'none' }], { duration: 1180, easing: 'ease-out', fill: 'backwards' })
}

export const StoryCover = memo(function StoryCover({
  monthStart,
  onOpen,
  wide = false,
  className = '',
}: {
  /** Начало месяца, локальная полночь. */
  monthStart: number
  onOpen: () => void
  /** Низкая и широкая — для Главной. */
  wide?: boolean
  className?: string
}) {
  const say = useSay()
  const lang = useStore((s) => s.lang)
  const sign = currencySymbol(useStore(selectAnalyticsCurrency))
  const root = useRef<HTMLButtonElement>(null)
  useArrive(root, arrive)

  const month = useMemo(() => {
    const m = dayjs(monthStart).locale(lang === 'en' ? 'en' : 'ru').format('MMMM')
    return m.charAt(0).toUpperCase() + m.slice(1)
  }, [monthStart, lang])
  const { coins, play } = wide ? WIDE : TALL

  return (
    <button
      ref={root}
      type="button"
      data-an="story"
      aria-label={say('label', { m: month })}
      className={`sc press-soft ${wide ? 'is-wide' : ''} ${className}`}
      style={{ '--sc-n': month.length } as CSSProperties}
      onClick={() => {
        hapticTap()
        onOpen()
      }}
    >
      <span className="sc-heap" aria-hidden>
        {coins.map((c, i) => (
          <span key={i} className="sc-coin" style={{ left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2, fontSize: c.r }}>
            <i style={{ transform: `rotate(${c.turn}deg)`, fontSize: sign.length > 1 ? `${(1.5 / (sign.length + 0.6)).toFixed(2)}em` : undefined }}>{sign}</i>
          </span>
        ))}
        <span className="sc-coin is-play" style={{ left: play.x - play.r, top: play.y - play.r, width: play.r * 2, height: play.r * 2, fontSize: play.r }}>
          <svg viewBox="0 0 24 24" width="1em" height="1em">
            <path d="M7 5.4Q7 3.3 8.9 4.300L19.5 10.500Q21.3 12 19.5 13.500L8.9 19.700Q7 20.7 7 18.600Z" />
          </svg>
        </span>
      </span>
      <span className="sc-bars" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="sc-bar">
            {i === 0 && <i />}
          </span>
        ))}
      </span>
      <span className="sc-text" aria-hidden>
        <b>{month}</b>
        {say('sub')}
      </span>
    </button>
  )
})
