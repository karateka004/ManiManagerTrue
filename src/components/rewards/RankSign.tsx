import moon from '../../assets/photo/sign-moon.webp'
import moonS from '../../assets/photo/sign-moon-s.webp'
import galaxy from '../../assets/photo/sign-galaxy.webp'
import galaxyS from '../../assets/photo/sign-galaxy-s.webp'
import stars from '../../assets/photo/sign-stars.webp'
import starsS from '../../assets/photo/sign-stars-s.webp'
import summit from '../../assets/photo/sign-summit.webp'
import summitS from '../../assets/photo/sign-summit-s.webp'
import sun from '../../assets/photo/sign-sun.webp'
import sunS from '../../assets/photo/sign-sun-s.webp'
import trail from '../../assets/photo/sign-trail.webp'
import trailS from '../../assets/photo/sign-trail-s.webp'
import { HEX, LEVEL_ICONS } from './RewardBadge'
import { rankOf, type RankId } from '../../lib/ranks'

/**
 * Знак уровня — фотография вещи из материала ранга (3.0): бронзовый и стальной
 * шестиугольники, лунный камень, золотое солнце, сапфир, оникс с кольцом.
 *
 * Снимок — файл (крупный 480 px и мелкий 132 px для строк): браузер разбирает
 * его один раз на ранг, сколько бы строк рейтинга ни было. Число и иконка —
 * живые, поверх: гравировка — тёмный знак и светлая кромка под ним.
 */
const ART: Record<RankId, [big: string, small: string]> = {
  trail: [trail, trailS],
  summit: [summit, summitS],
  moon: [moon, moonS],
  sun: [sun, sunS],
  stars: [stars, starsS],
  galaxy: [galaxy, galaxyS],
}

type Material = Exclude<RankId, 'trail' | 'summit'>

/** Силуэты закрытых уровней — цветом текста. */
const SLOT: Record<Material, JSX.Element> = {
  moon: <circle cx="24" cy="24" r="22" />,
  sun: <path d="M24 0.4L27.39 6.93L33.03 2.2L33.67 9.53L40.69 7.31L38.47 14.33L45.8 14.97L41.07 20.61L47.6 24L41.07 27.39L45.8 33.03L38.47 33.67L40.69 40.69L33.67 38.47L33.03 45.8L27.39 41.07L24 47.6L20.61 41.07L14.97 45.8L14.33 38.47L7.31 40.69L9.53 33.67L2.2 33.03L6.93 27.39L0.4 24L6.93 20.61L2.2 14.97L9.53 14.33L7.31 7.31L14.33 9.53L14.97 2.2L20.61 6.93Z" />,
  stars: <path d="M13 2.5L35 2.5L45.5 13L45.5 35L35 45.5L13 45.5L2.5 35L2.5 13Z" />,
  galaxy: (
    <>
      <circle cx="24" cy="22.5" r="18" />
      <path transform="rotate(-20 24 26)" d="M1.5 27A22.5 8.5 0 0 0 46.5 27" fill="none" stroke="currentColor" strokeWidth="3.6" />
    </>
  ),
}

interface NumAt {
  x: number
  y: number
  size: number
  /** Цвет числа и кромка под ним. */
  ink?: string
  lit?: string
}

/** Где и чем писать число (viewBox 48). */
const NUM: Record<Material, NumAt> = {
  moon: { x: 24, y: 30.8, size: 19.5, ink: '#10151a', lit: '#f4f7fa' },
  sun: { x: 24, y: 29.9, size: 16.5, ink: '#3d2204', lit: '#ffeab0' },
  stars: { x: 24, y: 30.2, size: 17, ink: '#f2f6ff', lit: '#020a1f' },
  galaxy: { x: 23.4, y: 28.6, size: 14.5, ink: '#f3d999', lit: '#000' },
}

/** Гравировка на шестиугольниках: знак, кромка, плашка номера. */
const HEX_INK = {
  trail: { ink: '#331704', lit: 'rgb(255 214 170 / 0.55)', plate: '#3a1d0a' },
  summit: { ink: '#1b2126', lit: 'rgb(255 255 255 / 0.6)', plate: '#2a3137' },
}

interface Props {
  /** Уровень 1…30; больше — рисуем как последний ранг. */
  level: number
  size?: number
  /**
   * Закрытый уровень: силуэт цветом текста (`currentColor`) с тем же числом.
   * Плотность — CSS-переменными `--slot-a` (силуэт, .1) и `--slot-n` (число, .55).
   */
  slot?: boolean
  /** Без числа — знак ранга, а не уровня (шапка ранга). */
  bare?: boolean
  /** Блик по шестиугольнику 1–10; у знаков рангов его нет. */
  shine?: boolean | number
}

/** Декоративный: уровень рядом говорит текст (диктору — `aria-hidden`). */
export function RankSign({ level, size = 40, slot, bare, shine }: Props) {
  const id = rankOf(level).id
  const hex = id === 'trail' || id === 'summit'
  if (slot) {
    const p = hex ? { x: 24, y: 30.2, size: 17.5 } : { ...NUM[id], ink: undefined, lit: undefined }
    return (
      <svg className="shrink-0" width={size} height={size} viewBox="0 0 48 48" fill="currentColor" aria-hidden>
        <g style={{ opacity: 'var(--slot-a, .1)' }}>{hex ? <path d={HEX} /> : SLOT[id]}</g>
        {!bare && (
          <g style={{ opacity: 'var(--slot-n, .55)' }}>
            <Num n={level} {...p} />
          </g>
        )}
      </svg>
    )
  }
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }} aria-hidden>
      <img src={ART[id][size > 44 ? 0 : 1]} width={size} height={size} alt="" draggable={false} decoding="async" className="block" />
      {hex && shine !== undefined && shine !== false && <Glint size={size} delay={typeof shine === 'number' ? shine : undefined} />}
      {!bare &&
        (hex ? (
          <Engraved level={level} size={size} {...HEX_INK[id]} />
        ) : (
          <svg className="absolute inset-0" width={size} height={size} viewBox="0 0 48 48">
            <Num n={level} {...NUM[id]} />
          </svg>
        ))}
    </span>
  )
}

/** Уровни 1–10: символ уровня гравировкой и номер на плашке в углу (в мелком знаке номера нет). */
function Engraved({ level, size, ink, lit, plate }: { level: number; size: number; ink: string; lit: string; plate: string }) {
  const Icon = LEVEL_ICONS[Math.max(1, Math.floor(level)) - 1]
  const px = Math.round(size * 0.44)
  const at = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'
  const n = Math.round(size * 0.42)
  return (
    <>
      <Icon className={at} style={{ color: lit, marginTop: Math.max(0.75, size / 60) }} size={px} strokeWidth={2.2} />
      <Icon className={at} style={{ color: ink }} size={px} strokeWidth={2.2} />
      {size >= 34 && (
        <span
          className="tabular absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 font-extrabold text-white"
          style={{ width: n, height: n, fontSize: Math.max(9, Math.round(size * 0.18)), background: plate, borderColor: 'rgb(var(--c-surface-raised))' }}
        >
          {Math.max(1, Math.floor(level))}
        </span>
      )}
    </>
  )
}

/** Полоса света по шестиугольнику — один раз; в покое её нет (`.badge-glint`). */
function Glint({ size, delay }: { size: number; delay?: number }) {
  return (
    <svg className="absolute inset-0" width={size} height={size} viewBox="0 0 48 48">
      <clipPath id="sign-glint-clip">
        <path d={HEX} />
      </clipPath>
      <linearGradient id="sign-glint" x1="0" x2="1">
        <stop stopColor="#fff" stopOpacity="0" />
        <stop offset=".5" stopColor="#fff" stopOpacity=".5" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <g clipPath="url(#sign-glint-clip)">
        <rect className="badge-glint" x="17" y="-6" width="14" height="60" fill="url(#sign-glint)" style={delay ? { animationDelay: `${delay}ms` } : undefined} />
      </g>
    </svg>
  )
}

function Num({ n, x, y, size, ink, lit }: NumAt & { n: number }) {
  const at = { x, textAnchor: 'middle' as const, fontSize: size, fontWeight: 800, letterSpacing: -0.7 }
  return (
    <>
      {lit && (
        <text {...at} y={y + 0.8} fill={lit} fillOpacity={0.6}>
          {n}
        </text>
      )}
      <text {...at} y={y} fill={ink}>
        {n}
      </text>
    </>
  )
}
