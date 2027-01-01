import { CRATERS, MARIA, RAYS_OF, SMALL } from './moonMap'
import { type ReactNode } from 'react'
import { Briefcase, Calculator, Coins, Crown, Gem, GraduationCap, Landmark, PiggyBank, Sprout, TrendingUp } from 'lucide-react'
import { rankOf, type RankId } from '../../lib/ranks'
import '../../styles/rank-sign.css'

/**
 * Знак уровня — тот же плакатный рисунок кодом, что у плиток «Прогресса» (3.0):
 * ровные грани в два-три тона, свет слева сверху. Бронзовый и стальной
 * шестиугольники, Луна, Солнце, звезда-оригами, планета с кольцом.
 *
 * Градиентов нет, поэтому нет и id в <defs>: знаков на экране бывает полсотни
 * (строки рейтинга). Крупный знак живой: лучи крутятся, по кольцу летит спутник.
 * Каждая подвижная часть — свой внешний <svg> (движение ведёт композитор).
 */
type Material = Exclude<RankId, 'trail' | 'summit'>

/** Символы уровней 1–10. */
const LEVEL_ICONS = [Sprout, PiggyBank, Coins, Calculator, Briefcase, TrendingUp, Crown, GraduationCap, Gem, Landmark]

/** Скруглённый шестиугольник (viewBox 48×48) и его правая половина. */
const HEX =
  'M24 2.6c1.6 0 3.1.4 4.5 1.2l12 6.9a9 9 0 0 1 4.5 7.8v13.8a9 9 0 0 1-4.5 7.8l-12 6.9a9 9 0 0 1-9 0l-12-6.9a9 9 0 0 1-4.5-7.8V18.5a9 9 0 0 1 4.5-7.8l12-6.9A9 9 0 0 1 24 2.6z'
const HALF = 'M43.9 14.3A9 9 0 0 1 45 18.5V32.3a9 9 0 0 1-4.5 7.8l-12 6.9a9 9 0 0 1-4.5 1.2V25.2z'
const PLATE = 'translate(24 25.2) scale(.78) translate(-24 -25.2)'

/** Гранёный шестиугольник: кромка, тёмная правая грань, площадка в два тона. */
function Hex({ lit, base, dark }: { lit: string; base: string; dark: string }) {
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

const rad = (deg: number) => (deg * Math.PI) / 180
const at = (r: number, deg: number, cy = 24) => `${(24 + r * Math.sin(rad(deg))).toFixed(2)} ${(cy - r * Math.cos(rad(deg))).toFixed(2)}`

/** Лучи Солнца: 12 треугольников; звезда: пять лучей, каждый — светлая и тёмная грань. */
const RAYS = Array.from({ length: 12 }, (_, i) => `M${at(23.6, i * 30)}L${at(15.5, i * 30 + 13)}L${at(15.5, i * 30 - 13)}z`).join('')
const star = (side: 1 | -1) => Array.from({ length: 5 }, (_, i) => `M24 25.5L${at(24, i * 72, 25.5)}L${at(12.6, i * 72 + side * 36, 25.5)}z`).join('')
const STAR_L = star(-1)
const STAR_D = star(1)
const STAR = Array.from({ length: 10 }, (_, i) => `${i ? 'L' : 'M'}${at(i % 2 ? 12.6 : 24, i * 36, 25.5)}`).join('') + 'z'

/** Кольцо планеты: дальняя и ближняя половины. */
const RING = 'rotate(-18 24 24.5)'
const RING_FAR = 'M1.6 24.5A22.4 7.2 0 0 1 46.4 24.5'
const RING_NEAR = 'M1.6 24.5A22.4 7.2 0 0 0 46.4 24.5'

/** Силуэты закрытых уровней — цветом текста. */
const SLOT: Record<Material, JSX.Element> = {
  moon: <circle cx="24" cy="24" r="22" />,
  sun: (
    <>
      <path d={RAYS} />
      <circle cx="24" cy="24" r="16" />
    </>
  ),
  stars: <path d={STAR} />,
  galaxy: (
    <>
      <circle cx="24" cy="24" r="16.5" />
      <path transform={RING} d={RING_NEAR} fill="none" stroke="currentColor" strokeWidth="3" />
    </>
  ),
}

/**
 * Край знака: мягкая тень под силуэтом, на светлой теме ещё и тонкий контур — бледная Луна не тает на белой
 * строке. Обводками, а не filter: знаков в списке полсотни. Плотность — styles/rank-sign.css.
 */
const rim = (shape: JSX.Element) => (
  <g className="rs-rim" strokeLinejoin="round">
    <g strokeWidth="6.5" transform="translate(0 1)">{shape}</g>
    <g strokeWidth="3.8" transform="translate(0 .7)">{shape}</g>
    <g strokeWidth="1.7">{shape}</g>
  </g>
)

/** Кратеры; у крупного знака (`.rs-part`) видны ещё моря, лучи и мелочь (styles/rank-sign.css). */
function MoonFace() {
  return (
    <>
      <g className="rs-fine">
        <path d={MARIA} fill="#DCE4EA" />
        <path d={RAYS_OF} fill="#F8FAFC" />
        {SMALL.map(([x, y, r]) => (
          <g key={x + y}>
            <circle cx={x + r * 0.16} cy={y + r * 0.18} r={r * 1.2} fill="#F8FAFC" />
            <circle cx={x} cy={y} r={r} fill="#B4C0CB" />
            <circle cx={x + r * 0.2} cy={y + r * 0.22} r={r * 0.78} fill="#C7D1DA" />
          </g>
        ))}
      </g>
      {CRATERS.map(([x, y, r]) => (
        <g key={x}>
          <circle className="rs-fine" cx={x + r * 0.09} cy={y + r * 0.1} r={r * 1.12} fill="#F8FAFC" />
          <circle cx={x} cy={y} r={r} fill="#A5B3C0" />
          <circle cx={x + r * 0.17} cy={y + r * 0.2} r={r * 0.8} fill="#C7D1DA" />
        </g>
      ))}
    </>
  )
}

/** Луна целиком (сетка 48×48): знак и небо «Пути». */
export function MoonDisc() {
  return (
    <>
      <circle cx="24" cy="24" r="22" fill="#E9EEF2" />
      <MoonFace />
      <path d="M31.5 3.3A22 22 0 0 1 31.5 44.7A25 25 0 0 0 31.5 3.3z" fill="#AEBCC9" />
    </>
  )
}

/** Части знака снизу вверх: рисунок и класс движения у крупного (styles/rank-sign.css). */
const PARTS: Record<Material, [art: JSX.Element, move?: string][]> = {
  moon: [
    [
      <MoonDisc />,
      'rs-rock',
    ],
  ],
  sun: [
    [<path d={RAYS} fill="#EE9427" />, 'rs-spin'],
    [
      <>
        <circle cx="24" cy="24" r="16" fill="#FFD56E" />
        <path d="M29.5 9A16 16 0 0 1 14.5 36.9A19.5 19.5 0 0 0 29.5 9z" fill="#F3B443" />
      </>,
    ],
  ],
  stars: [
    [
      <>
        <path d={STAR} fill="#5C96F2" stroke="#5C96F2" strokeWidth="1.6" strokeLinejoin="round" />
        <path d={STAR_L} fill="#8FBDFF" />
        <path d={STAR_D} fill="#3568CE" />
        <circle cx="24" cy="25.5" r="11.2" fill="#14316F" />
      </>,
      'rs-rock',
    ],
    [
      <g fill="#8FBDFF">
        <circle cx="39" cy="4.5" r="1.5" />
        <circle cx="4.5" cy="7.5" r="1.1" />
        <circle cx="44.5" cy="41" r="1.2" />
      </g>,
      'rs-blink',
    ],
  ],
  galaxy: [
    [<path transform={RING} d={RING_FAR} fill="none" stroke="#B87A25" strokeWidth="3" />],
    [
      <>
        <circle cx="24" cy="24" r="16.5" fill="#7A63CE" />
        <path d="M9.7 15.8A16.5 16.5 0 0 1 14 11C21 13.5 31 11.5 36.5 13.2A16.5 16.5 0 0 1 39 17C29 15.5 19 19 9.7 15.8z" fill="#9A86E6" />
        <path d="M29 8.3A16.5 16.5 0 0 1 16 38.4A21 21 0 0 0 29 8.3z" fill="#4B378F" />
      </>,
    ],
    [<path transform={RING} d={RING_NEAR} fill="none" stroke="#F6C869" strokeWidth="3" />],
    [<circle cx="24" cy="24.5" r="2.2" fill="#FFF3D3" />, 'rs-orbit'],
  ],
}

interface NumAt {
  x: number
  y: number
  size: number
  /** Цвет числа и сдвинутая тень под ним. */
  ink?: string
  cast?: string
}

/** Где и чем писать число (viewBox 48). */
const NUM: Record<Material, NumAt> = {
  moon: { x: 24, y: 30.8, size: 19.5, ink: '#26323D', cast: '#fff' },
  sun: { x: 24, y: 29.9, size: 16.5, ink: '#5A3104', cast: '#FFEDB8' },
  stars: { x: 24, y: 30.8, size: 14.5, ink: '#fff', cast: '#081A45' },
  galaxy: { x: 24, y: 27.4, size: 13.6, ink: '#fff', cast: '#35246E' },
}

/** Шестиугольники 1–10: тона граней, знак с тенью, плашка номера. */
const HEXES = {
  trail: { base: '#C8763F', lit: '#E59C64', dark: '#96502A', ink: '#FFF1E2', cast: '#7C3F1E', plate: '#5E2F16' },
  summit: { base: '#8E9FAE', lit: '#B7C5D0', dark: '#64768A', ink: '#fff', cast: '#526273', plate: '#37444F' },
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
  const box = { width: size, height: size, viewBox: '0 0 48 48' }
  if (slot) {
    const p = hex ? { x: 24, y: 30.2, size: 17.5 } : { ...NUM[id], ink: undefined, cast: undefined }
    return (
      <svg className="shrink-0 overflow-visible" {...box} fill="currentColor" aria-hidden>
        <g style={{ opacity: 'var(--slot-a, .1)' }}>{hex ? <path d={HEX} /> : SLOT[id]}</g>
        {!bare && (
          <g style={{ opacity: 'var(--slot-n, .55)' }}>
            <Num n={level} {...p} />
          </g>
        )}
      </svg>
    )
  }
  const parts: [ReactNode, string?][] = hex ? [[<Hex {...HEXES[id]} />]] : PARTS[id]
  const edge = rim(hex ? <path d={HEX} /> : SLOT[id])
  // Крупный знак — слоями, чтобы двигались; мелкий (строки списков) — одним рисунком.
  const live = size > 44 && parts.some(([, move]) => move)
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }} aria-hidden>
      {live ? (
        parts.map(([art, move], i) => (
          <svg key={i} {...box} className={`rs-part ${move ?? ''}`}>
            {i === 0 && edge}
            {art}
          </svg>
        ))
      ) : (
        <svg {...box} className="block overflow-visible">
          {edge}
          {parts.map(([art], i) => (
            <g key={i}>{art}</g>
          ))}
        </svg>
      )}
      {hex && shine !== undefined && shine !== false && <Glint size={size} delay={typeof shine === 'number' ? shine : undefined} />}
      {!bare &&
        (hex ? (
          <Mark level={level} size={size} {...HEXES[id]} />
        ) : (
          <svg className="absolute inset-0" {...box}>
            <Num n={level} {...NUM[id]} />
          </svg>
        ))}
    </span>
  )
}

/** Уровни 1–10: символ уровня со сдвинутой тенью и номер на плашке в углу (в мелком знаке номера нет). */
function Mark({ level, size, ink, cast, plate }: { level: number; size: number; ink: string; cast: string; plate: string }) {
  const Icon = LEVEL_ICONS[Math.max(1, Math.floor(level)) - 1]
  const px = Math.round(size * 0.44)
  const mid = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'
  const off = Math.max(1, size / 36)
  const n = Math.round(size * 0.42)
  return (
    <>
      <Icon className={mid} style={{ color: cast, marginLeft: off, marginTop: off }} size={px} strokeWidth={2.2} />
      <Icon className={mid} style={{ color: ink }} size={px} strokeWidth={2.2} />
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

function Num({ n, x, y, size, ink, cast }: NumAt & { n: number }) {
  const text = { textAnchor: 'middle' as const, fontSize: size, fontWeight: 800, letterSpacing: -0.7 }
  return (
    <>
      {cast && (
        <text {...text} x={x + 0.8} y={y + 0.8} fill={cast}>
          {n}
        </text>
      )}
      <text {...text} x={x} y={y} fill={ink}>
        {n}
      </text>
    </>
  )
}
