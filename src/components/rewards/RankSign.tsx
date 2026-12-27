import { HEX, RewardBadge } from './RewardBadge'
import { rankOf, type RankId } from '../../lib/ranks'

/**
 * Знак уровня: 1–10 — прежний жетон-шестиугольник (RewardBadge), с 11-го — знак
 * ранга: материал (луна, солнце, сапфир, чёрный шар с кольцом) и число внутри.
 *
 * Рисунок — самостоятельная картинка (`data:image/svg+xml`, CSP `img-src data:`):
 * свои градиенты внутри, поэтому он не зависит от того, скрыт ли соседний экран
 * (общий спрайт с `<use>` теряет градиенты, если его владелец не отрисован), и
 * браузер разбирает его один раз на ранг, сколько бы строк рейтинга ни было.
 * Число — живым текстом поверх: шрифт приложения в картинку не попадает.
 */
type Material = Exclude<RankId, 'trail' | 'summit'>

const ART: Record<Material, string> = {
  moon:
    '<defs><radialGradient id="moon-a" cx=".32" cy=".28" r=".85"><stop stop-color="#FFFFFF"/><stop offset=".5" stop-color="#D5DDE5"/><stop offset="1" stop-color="#8C99A7"/></radialGradient></defs><circle cx="24" cy="24" r="22" fill="url(#moon-a)"/><path d="M33.5 4.2A22 22 0 0 1 33.5 43.8A27 27 0 0 0 33.5 4.2Z" fill="#33404E" fill-opacity=".62"/><g fill="#7B8997"><circle cx="11.5" cy="14.5" r="3" fill-opacity=".34"/><circle cx="20" cy="7" r="1.9" fill-opacity=".34"/><circle cx="8" cy="29" r="1.7" fill-opacity=".4"/><circle cx="16.5" cy="38.5" r="3.2" fill-opacity=".38"/><circle cx="28" cy="41" r="1.7" fill-opacity=".45"/></g><circle cx="24" cy="24" r="21.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>',
  sun:
    '<defs><linearGradient id="sun-a" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="#FFE79C"/><stop offset=".5" stop-color="#EBA92B"/><stop offset="1" stop-color="#B26409"/></linearGradient><radialGradient id="sun-b" cx=".36" cy=".28" r=".85"><stop stop-color="#FFF6D2"/><stop offset=".55" stop-color="#FFD061"/><stop offset="1" stop-color="#E39A1E"/></radialGradient></defs><path d="M24 0.4L27.39 6.93L33.03 2.2L33.67 9.53L40.69 7.31L38.47 14.33L45.8 14.97L41.07 20.61L47.6 24L41.07 27.39L45.8 33.03L38.47 33.67L40.69 40.69L33.67 38.47L33.03 45.8L27.39 41.07L24 47.6L20.61 41.07L14.97 45.8L14.33 38.47L7.31 40.69L9.53 33.67L2.2 33.03L6.93 27.39L0.4 24L6.93 20.61L2.2 14.97L9.53 14.33L7.31 7.31L14.33 9.53L14.97 2.2L20.61 6.93Z" fill="url(#sun-a)" stroke="url(#sun-a)" stroke-width=".6" stroke-linejoin="round"/><circle cx="24" cy="24" r="16.2" fill="url(#sun-b)"/><circle cx="24" cy="24" r="16.2" fill="none" stroke="#8A4A04" stroke-opacity=".38" stroke-width=".9"/>',
  stars:
    '<defs><linearGradient id="stars-a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#3D76DE"/><stop offset="1" stop-color="#0E2557"/></linearGradient></defs><path d="M13 2.5L35 2.5L31 9.5L17 9.5Z" fill="#A9CCFF"/><path d="M35 2.5L45.5 13L38.5 17L31 9.5Z" fill="#6EA2F2"/><path d="M45.5 13L45.5 35L38.5 31L38.5 17Z" fill="#2F62C4"/><path d="M45.5 35L35 45.5L31 38.5L38.5 31Z" fill="#17397F"/><path d="M35 45.5L13 45.5L17 38.5L31 38.5Z" fill="#102A63"/><path d="M13 45.5L2.5 35L9.5 31L17 38.5Z" fill="#16377A"/><path d="M2.5 35L2.5 13L9.5 17L9.5 31Z" fill="#2A58B2"/><path d="M2.5 13L13 2.5L17 9.5L9.5 17Z" fill="#5C90E6"/><path d="M17 9.5L31 9.5L38.5 17L38.5 31L31 38.5L17 38.5L9.5 31L9.5 17Z" fill="url(#stars-a)"/><path d="M17 9.5H31L9.5 31V17Z" fill="#fff" fill-opacity=".12"/><path d="M6 17.5L16 5.8L31.5 6L42 15.5L41.8 32" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".7"/><g fill="#fff"><circle cx="6" cy="17.5" r="1.3"/><circle cx="16" cy="5.8" r="1.6"/><circle cx="31.5" cy="6" r="1.2"/><circle cx="42" cy="15.5" r="1.7"/><circle cx="41.8" cy="32" r="1.2"/></g>',
  galaxy:
    '<defs><radialGradient id="galaxy-a" cx=".34" cy=".22" r=".95"><stop stop-color="#5A5573"/><stop offset=".4" stop-color="#1E1B2C"/><stop offset="1" stop-color="#060509"/></radialGradient><linearGradient id="galaxy-b"><stop stop-color="#8F5B14"/><stop offset=".3" stop-color="#F6C863"/><stop offset=".55" stop-color="#FFF4D2"/><stop offset=".8" stop-color="#E7AD40"/><stop offset="1" stop-color="#7C4C0C"/></linearGradient></defs><g transform="rotate(-20 24 26)"><path d="M1.5 27A22.5 7.5 0 0 1 46.5 27" fill="none" stroke="url(#galaxy-b)" stroke-width="3.2"/></g><circle cx="24" cy="22.5" r="18" fill="url(#galaxy-a)"/><circle cx="24" cy="22.5" r="17.5" fill="none" stroke="#B9A8F0" stroke-opacity=".4" stroke-width="1"/><g transform="rotate(-20 24 26)"><path d="M1.5 27A22.5 8.5 0 0 0 46.5 27" fill="none" stroke="url(#galaxy-b)" stroke-width="3.6" stroke-linecap="round"/></g>',
}

const SRC = Object.fromEntries(
  Object.entries(ART).map(([id, body]) => [
    id,
    'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${body}</svg>`),
  ]),
) as Record<Material, string>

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

/** Где и чем писать число (viewBox 48): x, базовая линия, кегль, цвет, блик под ним. */
const NUM: Record<Material, { x: number; y: number; size: number; ink: string; lit: string }> = {
  moon: { x: 23, y: 30.6, size: 19, ink: '#26303B', lit: '#fff' },
  sun: { x: 24, y: 29.9, size: 17, ink: '#5B3202', lit: '#FFF1C2' },
  stars: { x: 24, y: 30.2, size: 17.5, ink: '#fff', lit: '#0A1F4D' },
  galaxy: { x: 24, y: 26.5, size: 15.5, ink: '#FFEBB8', lit: '#000' },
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
  /** Блик по жетону 1–10 (как у RewardBadge); у знаков рангов его нет. */
  shine?: boolean | number
}

/** Декоративный: уровень рядом говорит текст (диктору — `aria-hidden`). */
export function RankSign({ level, size = 40, slot, bare, shine }: Props) {
  const id = rankOf(level).id
  const old = id === 'trail' || id === 'summit'
  if (slot) {
    const p = old ? { x: 24, y: 30.2, size: 17.5 } : { ...NUM[id], ink: undefined, lit: undefined }
    return (
      <svg className="shrink-0" width={size} height={size} viewBox="0 0 48 48" fill="currentColor" aria-hidden>
        <g style={{ opacity: 'var(--slot-a, .1)' }}>{old ? <path d={HEX} /> : SLOT[id]}</g>
        {!bare && (
          <g style={{ opacity: 'var(--slot-n, .55)' }}>
            <Num n={level} {...p} />
          </g>
        )}
      </svg>
    )
  }
  if (old) return <RewardBadge level={level} size={size} shine={shine} />
  return (
    <span className="relative block shrink-0" style={{ width: size, height: size }} aria-hidden>
      <img src={SRC[id]} width={size} height={size} alt="" draggable={false} decoding="sync" className="block" />
      {!bare && (
        <svg className="absolute inset-0" width={size} height={size} viewBox="0 0 48 48">
          <Num n={level} {...NUM[id]} />
        </svg>
      )}
    </span>
  )
}

function Num({ n, x, y, size, ink, lit }: { n: number; x: number; y: number; size: number; ink?: string; lit?: string }) {
  const at = { x, textAnchor: 'middle' as const, fontSize: size, fontWeight: 800, letterSpacing: -0.7 }
  return (
    <>
      {lit && (
        <text {...at} y={y + 0.9} fill={lit} fillOpacity={0.5}>
          {n}
        </text>
      )}
      <text {...at} y={y} fill={ink}>
        {n}
      </text>
    </>
  )
}
