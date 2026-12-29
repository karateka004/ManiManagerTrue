import type { CSSProperties } from 'react'
import type { RewardDef } from '../../../lib/rewards'
import { PathThumb } from '../../path/PathThumb'
import { FrameRing } from '../../rewards/FrameRing'
import { metal } from '../../shop/Plaque'
import { Jar, Spool } from '../../shop/Goods'

/**
 * Вещь из окошка самой вещью: рамка — кольцом, палитра — катушкой, эффект — баночкой (как на
 * полках Магазина), обложка — картой, титул — маленьким плакатом: ровные плоскости, свет слева
 * сверху, как у плиток (rewards/TileScene).
 */
export function GiftArt({ reward }: { reward: RewardDef }) {
  switch (reward.kind) {
    case 'frame':
      return (
        <span className="ga-ring" style={HOLE} aria-hidden>
          <FrameRing frameId={reward.id} size={40} animate={false}>
            {null}
          </FrameRing>
        </span>
      )
    case 'accent':
      return reward.palette ? <Spool palette={reward.palette} size={42} /> : null
    case 'effect':
      return <Jar effect={reward.effect ?? 'none'} size={44} />
    case 'card':
      return <PathThumb reward={reward.id} rank="trail" />
    case 'title': {
      const [bg, art] = TITLES[reward.id] ?? plate(reward)
      return (
        <svg className={`ga ga-${bg}`} viewBox="0 0 48 48" aria-hidden>
          {art}
        </svg>
      )
    }
  }
}

/** Кольцо без середины: сквозь него видно бумагу ящичка. */
const CUT = 'radial-gradient(farthest-side, transparent calc(68% - .5px), #000 68%)'
const HOLE: CSSProperties = { WebkitMask: CUT, mask: CUT }

/** Титул Магазина из сундучка — гравированная табличка его металла. */
function plate(r: RewardDef): [string, JSX.Element] {
  const [a, b, c, ink] = METAL[metal(r)] ?? METAL.copper
  return [
    'ochre',
    <>
      <path d="M10 33L42 33L52 45H20z" fill="#24150A" />
      <path d="M5 15H43V33H5z" fill={b} />
      <path d="M5 15H19L13 33H5z" fill={a} />
      <path d="M36 15H43V33H30z" fill={c} />
      <path d="M14 21H34V23.4H14zM18 26H30V28.2H18z" fill={ink} />
      <path d="M7.5 23h2v2h-2zM38.5 23h2v2h-2z" fill={ink} fillOpacity=".55" />
    </>,
  ]
}
const METAL: Record<string, [string, string, string, string]> = {
  copper: ['#EAB184', '#DC9862', '#C37D47', '#4B2409'],
  gold: ['#FFDF94', '#F7C863', '#E0A53C', '#4F3003'],
  steel: ['#B9C4CA', '#A3B0B8', '#8B99A3', '#12181B'],
  lacquer: ['#33363D', '#25272D', '#191A1F', '#F3D591'],
}

/** Титулы новогодней коллекции: фон и рисунок. */
const TITLES: Record<string, [string, JSX.Element]> = {
  // Снеговик: ведро, морковка, шарф.
  title_snowman: [
    'night',
    <>
      <path d="M0 41C14 37 34 38 48 41V48H0z" fill="#DCE9F2" />
      <path d="M27 44L48 45V48H34z" fill="#A9C2D6" />
      <circle cx="23" cy="33" r="11" fill="#F4F9FC" />
      <path d="M28 23.2A11 11 0 0 1 16 41.5A14 14 0 0 0 28 23.2z" fill="#B5CBDC" />
      <circle cx="23" cy="17.5" r="7.6" fill="#F4F9FC" />
      <path d="M26.5 10.8A7.6 7.6 0 0 1 18.5 23.6A9.6 9.6 0 0 0 26.5 10.8z" fill="#B5CBDC" />
      <path d="M15.5 21.5C19.5 24.6 26.5 24.6 30.5 21.5L31 25C27 28 19 28 15 25z" fill="#E4473F" />
      <path d="M27 25.8L31 24.8L32 33.5L28 34z" fill="#A52A33" />
      <path d="M23 16L33 18.5L23 20z" fill="#F58A2E" />
      <path d="M19.3 14.5h2v2h-2zM25 14.5h2v2h-2z" fill="#1B1338" />
      <path d="M15 9.5H31V12H15z" fill="#1B1338" />
      <path d="M18 2.5H28V9.5H18z" fill="#3A2A6B" />
      <path d="M24.5 2.5H28V9.5H24.5z" fill="#1B1338" />
    </>,
  ],
  // Бюджетный эльф: монета в колпаке.
  title_elf: [
    'violet',
    <>
      <path d="M31 40L48 48H22z" fill="#150C33" />
      <path d="M14 27L3.5 22L12.5 34z" fill="#F2B48A" />
      <path d="M34 27L44.5 22L35.5 34z" fill="#B9713F" />
      <circle cx="24" cy="31" r="12.5" fill="#FFD27A" />
      <path d="M29.5 19.8A12.5 12.5 0 0 1 16.5 41A16 16 0 0 0 29.5 19.8z" fill="#E09A33" />
      <path d="M18.5 30h2.6v3h-2.6zM27 30h2.6v3H27z" fill="#5E3814" />
      <path d="M20 36C22.3 38.6 25.7 38.6 28 36" fill="none" stroke="#5E3814" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M11.5 24C14 12 23 5 40 4.5C35 9.5 35.5 17 36.5 24C28 20.5 20 20.5 11.5 24z" fill="#46B27A" />
      <path d="M40 4.5C35 9.5 35.5 17 36.5 24C34 22.9 31.5 22.2 29 21.8C28 14 32 8 40 4.5z" fill="#25704A" />
      <path d="M10.5 22.5C19 18.3 29 18.3 37.5 22.5L37 27.5C29 23.6 19 23.6 11 27.5z" fill="#FBE6C8" />
      <path d="M29 19.7C32 20.3 35 21.3 37.5 22.5L37 27.5C34.5 26.3 32 25.5 29 24.9z" fill="#DDB98C" />
      <circle cx="40.5" cy="6" r="3" fill="#FFD27A" />
      <path d="M41.5 3.2A3 3 0 0 1 39.5 8.8A4 4 0 0 0 41.5 3.2z" fill="#C98528" />
    </>,
  ],
  // Барон Мандарин: цилиндр, усы, монокль.
  title_tangerine: [
    'teal',
    <>
      <path d="M31 40L48 47V48H20z" fill="#06191D" />
      <circle cx="24" cy="31.5" r="13.5" fill="#F58A2E" />
      <path d="M30 19.4A13.5 13.5 0 0 1 16 42.4A17 17 0 0 0 30 19.4z" fill="#C95F17" />
      <path d="M11 28A13.5 13.5 0 0 1 18 19.5A18 18 0 0 0 12.5 30z" fill="#FFB765" />
      <path d="M33 19C35.5 13.5 41 12.5 45 14C43.5 20 38 22 33 19z" fill="#46B27A" />
      <path d="M33 19C36.5 17.8 41 16 45 14C43.5 20 38 22 33 19z" fill="#25704A" />
      <path d="M12 16.5H36V20H12z" fill="#2B2150" />
      <path d="M16.5 3H31.5V16.5H16.5z" fill="#2B2150" />
      <path d="M26 3H31.5V16.5H36V20H26z" fill="#150D30" />
      <path d="M16.5 11.5H31.5V15H16.5z" fill="#FFD27A" />
      <path d="M26 11.5H31.5V15H26z" fill="#C98528" />
      <path d="M17.5 27h2.8v3h-2.8z" fill="#3B1604" />
      <circle cx="29.5" cy="28.5" r="4.2" fill="#FBE6C8" stroke="#FFD27A" strokeWidth="1.8" />
      <path d="M28.3 27h2.8v3h-2.8z" fill="#3B1604" />
      <path d="M24 34.5C21 32.5 16.5 33.8 14.5 37.5C18.5 39 22.5 38.3 24 36.3C25.5 38.3 29.5 39 33.5 37.5C31.5 33.8 27 32.5 24 34.5z" fill="#3B1604" />
    </>,
  ],
  // Олень-эконом: рога и красный нос.
  title_reindeer: [
    'teal',
    <>
      <path d="M30 40L48 46V48H20z" fill="#06191D" />
      <path d="M18 17C13 15 9.5 10.5 9.5 4M10.5 10.5L4.5 8" fill="none" stroke="#F0CC9B" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 17C35 15 38.5 10.5 38.5 4M37.5 10.5L43.5 8" fill="none" stroke="#C08F5C" strokeWidth="3" strokeLinecap="round" />
      <path d="M15 22L5 18.5L12.5 28.5z" fill="#D89A66" />
      <path d="M33 22L43 18.5L35.5 28.5z" fill="#7A4A2B" />
      <path d="M24 13.5C32 13.5 36 18.5 35.5 26C35 34 31.5 43 24 43C16.5 43 13 34 12.5 26C12 18.5 16 13.5 24 13.5z" fill="#C98A56" />
      <path d="M27.5 13.9C33.5 15.2 36 19.5 35.5 26C35 34 31.5 43 24 43C30 37 32 24 27.5 13.9z" fill="#8F5C34" />
      <path d="M24 28.5C30 28.5 31.5 33 31 36.5C30.5 40.5 28 43 24 43C20 43 17.5 40.5 17 36.5C16.5 33 18 28.5 24 28.5z" fill="#F2D3AA" />
      <path d="M26.5 28.8C30.5 29.7 31.5 33.3 31 36.5C30.5 40.5 28 43 24 43C28 39.5 28.5 33.5 26.5 28.8z" fill="#D0A273" />
      <path d="M17.5 23h2.8v3.2h-2.8zM27.7 23h2.8v3.2h-2.8z" fill="#2A1410" />
      <circle cx="24" cy="32" r="4.2" fill="#F0564B" />
      <path d="M25.5 28.1A4.2 4.2 0 0 1 22.5 35.9A5.5 5.5 0 0 0 25.5 28.1z" fill="#B12F35" />
    </>,
  ],
  // Хладнокровный: пингвин в тёмных очках.
  title_strategist: [
    'night',
    <>
      <path d="M0 41L48 38V48H0z" fill="#DCE9F2" />
      <path d="M28 43L48 44V48H36z" fill="#A9C2D6" />
      <path d="M15 42H23V46H13zM25 42H33L35 46H25z" fill="#F0A13A" />
      <path d="M24 4C33 4 37 10.5 37 18C37 24 40 28 40 34C40 40 33 44 24 44C15 44 8 40 8 34C8 28 11 24 11 18C11 10.5 15 4 24 4z" fill="#2C3F75" />
      <path d="M27.5 4.3C34 5.5 37 11 37 18C37 24 40 28 40 34C40 40 33 44 24 44C32 39 35 20 27.5 4.3z" fill="#152046" />
      <path d="M24 12C29 8.5 34 11.5 34 17.5C34 21 33 23 33 27C33 36 30 42 24 42C18 42 15 36 15 27C15 23 14 21 14 17.5C14 11.5 19 8.5 24 12z" fill="#F4F9FC" />
      <path d="M28 10.5C31.5 10.5 34 13 34 17.5C34 21 33 23 33 27C33 36 30 42 24 42C30 36 30.5 22 28 10.5z" fill="#BCD0E0" />
      <path d="M20.5 21H27.5L24 27z" fill="#F0A13A" />
      <path d="M24 21H27.5L24 27z" fill="#C06A2C" />
      <path d="M12 14H36V16.5H34.5C34.5 20.5 32.5 22 29.8 22C27 22 25.2 20 25 17H23C22.8 20 21 22 18.2 22C15.5 22 13.5 20.5 13.5 16.5H12z" fill="#0A0F1E" />
      <path d="M15.5 16H19.5L16.8 20zM27 16H31L28.3 20z" fill="#5C8FCB" />
    </>,
  ],
  // Царь сугробов: сугроб в короне.
  title_drifts: [
    'teal',
    <>
      <path d="M1 48C4 30 13 19 24 19C35 19 44 30 47 48z" fill="#F4F9FC" />
      <path d="M28.5 19.5C37 22.5 44.5 33 47 48H29C36 39 35.5 27 28.5 19.5z" fill="#A9C2D6" />
      <path d="M17.5 29h3v3.4h-3zM27.5 29h3v3.4h-3z" fill="#2A3F5C" />
      <path d="M20.5 36.5C22.5 38.7 25.5 38.7 27.5 36.5" fill="none" stroke="#2A3F5C" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M13 20.5L10.5 6L18 12L24 3L30 12L37.5 6L35 20.5C28 17.3 20 17.3 13 20.5z" fill="#FFD27A" />
      <path d="M24 3L30 12L37.5 6L35 20.5C32 19.1 29.5 18.5 27 18.2C27.8 13 26.8 8 24 3z" fill="#DB9431" />
      <path d="M13 20.5C20 17.3 28 17.3 35 20.5L34.5 24.5C28 21.5 20 21.5 13.5 24.5z" fill="#E0A53C" />
      <path d="M27 18.2C30 18.6 32.5 19.4 35 20.5L34.5 24.5C32 23.3 29.5 22.6 27 22.3z" fill="#A9651B" />
      <path d="M24 17.5L26 20L24 22.5L22 20z" fill="#E4473F" />
      <path d="M0 48V44C8 40 14 45 21 45.5C30 46 38 42 48 45V48z" fill="#DCE9F2" />
    </>,
  ],
  // Дед Мороз.
  title_santa: [
    'night',
    <>
      <path d="M9 21C5.5 37 14 48 24 48C34 48 42.5 37 39 21z" fill="#F4F9FC" />
      <path d="M31 21H39C42.5 37 34 48 24 48C32 43 34 33 31 23z" fill="#B5CBDC" />
      <path d="M14.5 21H33.5V29.5C33.5 34 29 36 24 36C19 36 14.5 34 14.5 29.5z" fill="#F5C7A3" />
      <path d="M28 21H33.5V29.5C33.5 34 29 36 24 36C28.5 32 29.5 27 28 21z" fill="#D39A72" />
      <path d="M18 24.5h2.7v3H18zM27.3 24.5H30v3h-2.7z" fill="#3A1E14" />
      <path d="M24 32C20 29.5 14 31 12 36C17 38.5 22 37.5 24 34.5C26 37.5 31 38.5 36 36C34 31 28 29.5 24 32z" fill="#FFFFFF" />
      <path d="M24 32C28 29.5 34 31 36 36C31 38.5 26 37.5 24 34.5z" fill="#D5E3EE" />
      <circle cx="24" cy="29.5" r="2.8" fill="#E8765A" />
      <path d="M10.5 18C10.5 7 16 1.5 24 1.5C32 1.5 37.5 7 37.5 18z" fill="#EE5B4F" />
      <path d="M27.5 1.8C34 3.5 37.5 9 37.5 18H29.5C31 11.5 30.5 6 27.5 1.8z" fill="#A52A33" />
      <path d="M10.3 15H37.7A3.7 3.7 0 0 1 37.7 22.4H10.3A3.7 3.7 0 0 1 10.3 15z" fill="#F4F9FC" />
      <path d="M30 15H37.7A3.7 3.7 0 0 1 37.7 22.4H30.5z" fill="#B5CBDC" />
      <path d="M24 5L27.5 9.2L24 13.4L20.5 9.2z" fill="#FFD27A" />
      <path d="M24 5L27.5 9.2L24 13.4z" fill="#DB9431" />
    </>,
  ],
  // Новогодний дух: привидение в колпаке.
  title_newyear: [
    'violet',
    <>
      <g transform="translate(0 2.4)">
        <path d="M32 42L48 46V48H20z" fill="#150C33" />
        <path d="M9.5 45V26C9.5 16.5 16 11 24 11C32 11 38.5 16.5 38.5 26V45L33.7 41L28.8 45L24 41L19.2 45L14.3 41z" fill="#FFF4E0" />
        <path d="M28 11.5C34.5 13.2 38.5 18.5 38.5 26V45L33.7 41L29.3 44.6C33 34 32.5 20 28 11.5z" fill="#DDBE9C" />
        <path d="M17 24.5h3.6v4.6H17zM27 24.5h3.6v4.6H27z" fill="#3A1220" />
        <path d="M20 33A4 4 0 0 0 28 33z" fill="#3A1220" />
        <path d="M15 14L26.5 0L34 13.5C28 10.3 21 10.5 15 14z" fill="#3FB39B" />
        <path d="M26.5 0L34 13.5C31.8 12.3 29.5 11.7 27 11.5C28 7.5 27.8 3.8 26.5 0z" fill="#25806F" />
        <path d="M20 8L30.3 6.9L31.8 9.6L17.6 10.9z" fill="#FFD27A" />
        <circle cx="26.5" cy="2.5" r="3" fill="#FFD27A" />
        <path d="M27.5 -.3A3 3 0 0 1 25.5 5.3A4 4 0 0 0 27.5 -.3z" fill="#C98528" />
      </g>
    </>,
  ],
}
