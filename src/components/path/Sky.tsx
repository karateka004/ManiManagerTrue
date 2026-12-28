import type { ReactElement } from 'react'
import type { RankId } from '../../lib/ranks'
import { RankSign } from '../rewards/RankSign'

/**
 * Небо «Пути»: крыши внизу, над ними горы, Луна, Солнце, созвездие и галактика.
 * Всё неподвижно; звёзды отстают от прокрутки только там, где это умеет CSS
 * (`animation-timeline`, styles/pg-path.css). Цвета — переменными темы.
 */

/**
 * Звёзды одной линией: точка — отрезок нулевой длины с круглыми концами. `left` —
 * откуда по ширине: крупные держатся справа, у текста они читались бы опечаткой.
 */
function dots(n: number, seed: number, left = 0): string {
  let r = seed
  const next = (max: number) => {
    r = (r * 16807) % 2147483647
    return Math.round((r / 2147483647) * max)
  }
  let d = ''
  for (let i = 0; i < n; i++) d += `M${left + next(390 - left)} ${next(420)}h0`
  return d
}
const STARS: Partial<Record<RankId, [string, string]>> = {
  moon: [dots(16, 41), dots(5, 97, 262)],
  sun: [dots(12, 7), dots(3, 211, 262)],
  stars: [dots(34, 53), dots(9, 131, 262)],
  galaxy: [dots(44, 17), dots(12, 307, 262)],
}

const PEAKS = (
  <svg className="pth-peaks" viewBox="0 0 390 120" preserveAspectRatio="xMidYMax slice">
    <path d="M0 120V84l52-30 40 22 62-58 46 46 30-18 58 50 40-24 62 34v14z" fillOpacity=".5" />
    <path d="M154 18l46 46-18-6-12 12-14-16-20 14z" className="pth-snow" />
    <path d="M0 120v-16l70-24 60 22 80-30 74 30 56-16 50 20v14z" />
  </svg>
)

const BODY: Record<RankId, ReactElement | null> = {
  trail: null,
  summit: PEAKS,
  moon: <span className="pth-moon"><RankSign level={11} size={210} bare /></span>,
  sun: <span className="pth-sun"><RankSign level={16} size={156} bare /></span>,
  stars: (
    <svg className="pth-figure" viewBox="72 108 124 88" fill="currentColor">
      <path d="M82 184L92 142L122 150L142 118L184 124L174 166L134 182L122 150" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.1" />
      <circle cx="82" cy="184" r="3" /><circle cx="92" cy="142" r="2" /><circle cx="122" cy="150" r="2.2" /><circle cx="142" cy="118" r="3.2" />
      <circle cx="184" cy="124" r="2.2" /><circle cx="174" cy="166" r="2" /><circle cx="134" cy="182" r="3" />
    </svg>
  ),
  galaxy: <span className="pth-swirl" />,
}

/** Задник одного ранга. */
export function Sky({ rank }: { rank: RankId }) {
  const stars = STARS[rank]
  return (
    <div className="pth-back" aria-hidden>
      {stars && (
        <svg className="pth-stars" viewBox="0 0 390 420" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeLinecap="round">
          <path d={stars[0]} strokeWidth="1.4" strokeOpacity=".4" />
          <path d={stars[1]} strokeWidth="2.4" strokeOpacity=".8" />
        </svg>
      )}
      {BODY[rank]}
    </div>
  )
}

/** Откуда всё началось: крыши с горящими окнами. */
export function Roofs() {
  return (
    <svg className="pth-roofs" viewBox="0 0 390 150" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <path className="pth-roof-far" d="M0 150V84l34-24 34 24V66h14v28l22 14V74l46-32 46 32v26h16V60h10v22l28-20 42 30V74h12v34l20-22 26 26 40-30v68z" />
      <path className="pth-roof" d="M0 150v-32l40-22 44 26 40-22 60 32 44-30 52 28 44-24 66 32v12z" />
      <path className="pth-window" d="M28 86h9v11h-9zM140 68h8v11h-8zM154 68h8v11h-8zM262 90h9v11h-9zM60 126h8v9h-8zM214 128h8v9h-8zM330 130h8v9h-8z" />
    </svg>
  )
}

const COIN =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="a" x1=".1" y1="0" x2=".9" y2="1"><stop stop-color="#FFF0B8"/><stop offset=".5" stop-color="#EAB43C"/><stop offset="1" stop-color="#A8690E"/></linearGradient></defs><circle cx="24" cy="24" r="23" fill="url(#a)"/><circle cx="24" cy="24" r="17.5" fill="none" stroke="#8A5206" stroke-opacity=".5" stroke-width="1.6"/><path d="M18 15.5v17M31 15.5 19.5 25 31.5 32.5" fill="none" stroke="#7A4704" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  )

/** Подброшенная монета — это ты: стоит на дороге, кольцо вокруг — доля пути до следующего уровня. */
export function Coin({ ratio }: { ratio: number }) {
  return (
    <span className="pth-coin" aria-hidden>
      <svg viewBox="0 0 52 52" fill="none" strokeWidth="3.5" strokeLinecap="round">
        <circle cx="26" cy="26" r="24" className="pth-coin-off" />
        {ratio > 0.01 && <circle cx="26" cy="26" r="24" className="pth-coin-on" pathLength="100" strokeDasharray={`${Math.round(ratio * 100)} 100`} transform="rotate(-90 26 26)" />}
      </svg>
      <img src={COIN} width={36} height={36} alt="" draggable={false} decoding="sync" />
    </span>
  )
}
