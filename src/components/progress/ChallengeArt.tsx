import type { ReactNode } from 'react'
import type { ChallengeId } from '../../lib/usePrizes'

/**
 * Рисунок испытания недели — маленький плакат в кольце прогресса, мягкий
 * объём, свет слева сверху, как у вещей Магазина. Подвижная
 * часть — отдельный <svg>, движение — `.pgh-a-*` в styles/pg-hub.css.
 */
export function ChallengeArt({ id }: { id: ChallengeId }) {
  return <span className={`pgh-art pgh-art-${id}`}>{ART[id]}</span>
}

function L({ c, children }: { c?: string; children: ReactNode }) {
  return (
    <svg className={c} width={34} height={34} viewBox="0 0 34 34">
      {children}
    </svg>
  )
}

/** Градиент сверху вниз (чуть наискось). Каждый рисунок на экране один, поэтому id постоянные. */
function G({ id, stops, flat }: { id: string; stops: string[]; /** Слева направо. */ flat?: boolean }) {
  return (
    <linearGradient id={`cha-${id}`} x1={flat ? 0 : 0.2} y1={0} x2={flat ? 1 : 0.7} y2={flat ? 0 : 1}>
      {stops.map((v, i) => <stop key={v} offset={i / (stops.length - 1)} stopColor={v} />)}
    </linearGradient>
  )
}
const fill = (id: string) => `url(#cha-${id})`
/** Тень под предметом. */
const shade = (y: number, rx: number) => <ellipse cx={17} cy={y} rx={rx} ry={1.7} fill="#000" opacity={0.32} />

const ART: Record<ChallengeId, ReactNode> = {
  // Записал сразу — костёр ещё горячий.
  fresh: (
    <>
      <L>
        <radialGradient id="cha-heat"><stop stopColor="#ff7a2e" stopOpacity=".55" /><stop offset="1" stopColor="#ff7a2e" stopOpacity="0" /></radialGradient>
        <circle cx={17} cy={21} r={15} fill={fill('heat')} />
        {shade(29.2, 7.5)}
      </L>
      <L c="pgh-a-sway">
        <G id="flame" stops={['#ff9a4a', '#ec4a2a', '#b3201f']} />
        <path d="M17 5C18.5 11 25.5 13 25.5 20.5C25.5 26 21.8 29 17 29C12.2 29 8.5 25.8 8.5 20.8C8.5 17 10.8 15.5 11.5 12C13 13 13.7 14.5 13.8 16C16 13 17.3 9.5 17 5z" fill={fill('flame')} />
        <path d="M10 21.5C9.8 18.4 11.5 16.8 12.2 14.4" fill="none" stroke="#ffd0a0" strokeOpacity={0.75} strokeWidth={1.1} strokeLinecap="round" />
      </L>
      <L c="pgh-a-sway pgh-a-sway2">
        <G id="core" stops={['#ffb13d', '#ffd978', '#fff6d0']} />
        <path d="M17.2 14.5C18.5 18 21.5 19 21.5 23C21.5 26.5 19.5 29 17 29C14.5 29 12.5 27 12.5 23.8C12.5 20 16.5 19 17.2 14.5z" fill={fill('core')} />
      </L>
    </>
  ),
  // Траты по категориям: круг из долей, одна выдвигается.
  cats: (
    <>
      <L>
        <G id="pie" stops={['#ffd779', '#eea83c', '#cf8323']} />
        <G id="milk" stops={['#fffaf0', '#f0d3ab']} />
        <G id="rust" stops={['#d8923a', '#a8641a']} />
        {shade(29.6, 9)}
        {/* Толщина круга. */}
        <path d="M6.5 17.5v2A10.5 10.5 0 0 0 24.4 26.9v-2z" fill="#8a4f12" />
        <path d="M17 17.5V7A10.5 10.5 0 1 0 24.4 24.9z" fill={fill('pie')} stroke="#3b2360" strokeWidth={0.8} strokeLinejoin="round" />
        <path d="M17 17.5L7.9 12.25A10.5 10.5 0 0 1 17 7z" fill={fill('milk')} stroke="#3b2360" strokeWidth={0.8} strokeLinejoin="round" />
        <path d="M17 17.5L24.4 24.9A10.5 10.5 0 0 1 11.75 26.6z" fill={fill('rust')} stroke="#3b2360" strokeWidth={0.8} strokeLinejoin="round" />
        <path d="M8 21.4A9.6 9.6 0 0 1 8.4 13.1" fill="none" stroke="#fff3cf" strokeOpacity={0.8} strokeWidth={0.9} strokeLinecap="round" />
      </L>
      <L c="pgh-a-slice">
        <G id="mint" stops={['#7fe3cb', '#35ab92', '#1c7a69']} />
        <path d="M28.5 16.5v2A10.5 10.5 0 0 1 25.4 25.9v-2z" fill="#0e4a40" />
        <path d="M18 16.5V6A10.5 10.5 0 0 1 25.4 23.9z" fill={fill('mint')} />
        <path d="M19.2 7.2A9.3 9.3 0 0 1 26.2 12.4" fill="none" stroke="#e2fff7" strokeOpacity={0.85} strokeWidth={0.9} strokeLinecap="round" />
      </L>
    </>
  ),
  // Записка, по строке идёт карандаш.
  notes: (
    <>
      <L>
        <G id="sheet" stops={['#fffdf6', '#f8e6cb', '#dfbf95']} />
        {shade(28.4, 9)}
        <path d="M9 9.5H26V28H9z" fill="#a47748" opacity={0.75} />
        <path d="M9 8.5H24a1 1 0 0 1 1 1V23l-4 4H9a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z" fill={fill('sheet')} />
        <path d="M25 23l-4 4v-3a1 1 0 0 1 1-1z" fill="#c69a68" />
        <path d="M11 13H20V14.8H11zM11 17H18V18.8H11z" fill="#a9764a" />
      </L>
      <L c="pgh-a-write">
        <linearGradient id="cha-pencil" gradientUnits="userSpaceOnUse" x1={18.5} y1={14.5} x2={21.4} y2={17.4}><stop stopColor="#ffe28c" /><stop offset=".45" stopColor="#f3b03a" /><stop offset="1" stopColor="#b55e1f" /></linearGradient>
        <path d="M13.3 24.3L15 20.4L25.2 10.2L27.4 12.5L17.2 22.7z" fill="#000" opacity={0.2} />
        <path d="M12.5 23.5L14 19.7L24.2 9.5L26.7 12L16.5 22.2z" fill={fill('pencil')} />
        <path d="M22.6 11.1L24.2 9.5a1 1 0 0 1 1.4 0l1.1 1.1a1 1 0 0 1 0 1.4L25.1 13.6z" fill="#f08a86" />
        <path d="M12.5 23.5L14 19.7L16.5 22.2z" fill="#f6d9ae" />
        <path d="M12.5 23.5L13.2 21.8L14.3 22.9z" fill="#3a2010" />
      </L>
    </>
  ),
  // Сообщение боту: три точки набирают ответ.
  bot: (
    <>
      <L>
        <G id="bubble" stops={['#ffffff', '#dbe9f4', '#9dbbd2']} />
        {shade(28.6, 8)}
        <path d="M9.5 9.5H24.5A2.5 2.5 0 0 1 27 12V20A2.5 2.5 0 0 1 24.5 22.5H15.5L10.5 27V22.5H9.5A2.5 2.5 0 0 1 7 20V12A2.5 2.5 0 0 1 9.5 9.5z" fill="#0a1c33" opacity={0.45} transform="translate(0 1.3)" />
        <path d="M9.5 9.5H24.5A2.5 2.5 0 0 1 27 12V20A2.5 2.5 0 0 1 24.5 22.5H15.5L10.5 27V22.5H9.5A2.5 2.5 0 0 1 7 20V12A2.5 2.5 0 0 1 9.5 9.5z" fill={fill('bubble')} />
        <path d="M9.6 10.5H24.4" stroke="#fff" strokeWidth={0.9} strokeLinecap="round" />
      </L>
      {[12, 17, 22].map((x, i) => (
        <L key={x} c={`pgh-a-type pgh-a-t${i}`}>
          <circle cx={x} cy={16} r={1.9} fill="#1f5580" />
          <circle cx={x - 0.6} cy={15.4} r={0.6} fill="#9fd0f2" />
        </L>
      ))}
    </>
  ),
}
