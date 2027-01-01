import { MASK } from '../../lib/clarity'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { RankSign } from '../rewards/RankSign'
import { canOpenTitleCard } from '../../lib/openTitleCard'
import { Plaque } from '../shop/Plaque'
import { Avatar, flexTitle, safeLevel, TitleTap } from './PlayerRow'
import { shownName, type BoardKind, type BoardView, type Player } from './model'
import type { BoardText } from './text'

/** Порядок ступеней слева направо. */
const ORDER = [2, 1, 3] as const
const SOLO = { 1: 82, 2: 66, 3: 60 }
/** Стопка на ступени: двое крупнее, трое мельче — буквы видны у всех. */
const PILE = { 1: [54, 46], 2: [46, 40], 3: [46, 40] }

/** Лучи за первым местом: свет сходит на нет к краям, концов клиньев не видно. */
const RAYS = (
  <svg className="pgb-rays" width={480} height={480} viewBox="-240 -240 480 480" aria-hidden>
    <radialGradient id="pgb-ray" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="236">
      <stop offset=".16" stopColor="#bff3e4" stopOpacity=".17" />
      <stop offset=".55" stopColor="#9fe3d2" stopOpacity=".07" />
      <stop offset="1" stopColor="#9fe3d2" stopOpacity="0" />
    </radialGradient>
    <path
      fill="url(#pgb-ray)"
      d={Array.from({ length: 12 }, (_, i) => {
        const p = (deg: number) => `${(240 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(240 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`
        return `M0 0L${p(i * 30)}L${p(i * 30 + 13)}z`
      }).join('')}
    />
  </svg>
)

/** Корона первого места: литое золото, свет слева; обод с камнями. */
const CROWN = (
  <span className="pgb-crown" aria-hidden>
    <svg width={40} height={30} viewBox="0 0 40 30">
      <defs>
        <linearGradient id="pgb-gold" x1="0" x2="1" y1="0" y2=".18">
          <stop stopColor="#f6cd74" />
          <stop offset=".2" stopColor="#fff3c9" />
          <stop offset=".42" stopColor="#f0b94c" />
          <stop offset=".7" stopColor="#c07c22" />
          <stop offset=".86" stopColor="#e9b350" />
          <stop offset="1" stopColor="#97591a" />
        </linearGradient>
        <linearGradient id="pgb-band" x1="0" x2="1">
          <stop stopColor="#c98a2e" />
          <stop offset=".24" stopColor="#ffe9ad" />
          <stop offset=".6" stopColor="#d4922f" />
          <stop offset="1" stopColor="#7e4813" />
        </linearGradient>
        <radialGradient id="pgb-ball" cx=".34" cy=".3" r=".8">
          <stop stopColor="#fffbe6" />
          <stop offset=".45" stopColor="#f4c157" />
          <stop offset="1" stopColor="#9a5b18" />
        </radialGradient>
      </defs>
      <path d="M8 13Q20 8.5 32 13L31.5 20H8.5z" fill="#7a4512" />
      <path d="M6.4 21.5L3.6 8.4Q8.6 13.6 12.4 14.4Q17.6 11.6 20 4.6Q22.4 11.6 27.6 14.4Q31.4 13.6 36.4 8.4L33.6 21.5Q20 26 6.4 21.5z" fill="url(#pgb-gold)" />
      <path d="M3.6 8.4Q8.6 13.6 12.4 14.4Q17.6 11.6 20 4.6Q22.4 11.6 27.6 14.4Q31.4 13.6 36.4 8.4" fill="none" stroke="#fff6d6" strokeOpacity=".85" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M6 20.4Q20 25.2 34 20.4L33.4 25Q20 29.8 6.6 25z" fill="url(#pgb-band)" />
      <path d="M6 20.4Q20 25.2 34 20.4" fill="none" stroke="#fff3c9" strokeOpacity=".9" strokeWidth=".8" />
      <path d="M6.6 25Q20 29.8 33.4 25" fill="none" stroke="#5c320a" strokeOpacity=".65" strokeWidth=".8" />
      <g fill="url(#pgb-ball)">
        <circle cx="3.4" cy="7.4" r="2.3" />
        <circle cx="20" cy="3.2" r="2.7" />
        <circle cx="36.6" cy="7.4" r="2.3" />
      </g>
      <ellipse cx="20" cy="26" rx="2.6" ry="1.7" fill="#b3202f" />
      <ellipse cx="19.3" cy="25.4" rx="1.1" ry=".55" fill="#ffb3ac" />
      <ellipse cx="12" cy="25" rx="1.6" ry="1.2" fill="#1f8a80" />
      <ellipse cx="28" cy="25" rx="1.6" ry="1.2" fill="#15645f" />
      <ellipse cx="11.6" cy="24.6" rx=".6" ry=".4" fill="#b9f5e8" />
    </svg>
  </span>
)

/**
 * Подиум: первые три места. Делят место — стопка аватаров на одной ступени, а
 * следующей ступени тогда нет (двое первых → второго места нет, как и в списке).
 * `free` — на доске меньше трёх человек: место свободно, а не пропало.
 * Сцена — бирюзовая студия: мягкий свет за первым, ступени из металла; тёмная в обеих темах.
 */
export function Podium({ view, bt, free }: { view: BoardView; bt: BoardText; free: boolean }) {
  // Узкий экран: аватары мельче, иначе стопка из трёх шире своей ступени.
  const k = window.innerWidth < 360 ? 0.84 : 1
  return (
    <div className="pgb-pod">
      {ORDER.map((place) => {
        const s = view.steps.find((x) => x.place === place)
        if (!s) return free ? <FreeStep key={place} place={place} bt={bt} size={Math.round(SOLO[place] * k)} /> : null
        return <Step key={place} place={place} players={s.players} kind={view.kind} bt={bt} k={k} />
      })}
    </div>
  )
}

function Step({ place, players, kind, bt, k }: { place: 1 | 2 | 3; players: Player[]; kind: BoardKind; bt: BoardText; k: number }) {
  const t = useT()
  const v = players[0].v
  const solo = players.length === 1 ? players[0] : null
  const title = solo && flexTitle(solo.e)
  const size = Math.round((solo ? SOLO[place] : PILE[place][players.length > 2 ? 1 : 0]) * k)
  // Трое: названный под стопкой — посередине и сверху, корона над ним.
  const pile = players.length > 2 ? [players[1], players[0], players[2]] : players
  return (
    <div className="pgb-step" data-me={players.some((p) => p.me) ? '' : undefined} data-place={place}>
      {place === 1 && RAYS}
      <div className="pgb-pile">
        {place === 1 && CROWN}
        {pile.map((p, i) => (
          <span key={p.e.id} className="pgb-one" style={{ marginLeft: i ? -Math.round(size * 0.22) : 0, zIndex: p === players[0] ? 1 : 0 }}>
            <Avatar e={p.e} size={size} live={place === 1 && !!solo} />
            {solo && (
              <span className="pgb-corner">
                <RankSign level={safeLevel(p.e.level)} size={30} />
              </span>
            )}
          </span>
        ))}
      </div>
      {/* Делят место — по строке на имя: обрезается имя, а не «и ещё 2». */}
      <div className={solo ? 'pgb-who' : 'pgb-who pgb-who1'}>
        <PodName p={players[0]} bt={bt} />
      </div>
      {!solo && (
        <div className="pgb-who pgb-who1">
          {players.length > 2 ? bt('more', { n: players.length - 1 }) : <>{bt('and')} <PodName p={players[1]} bt={bt} /></>}
        </div>
      )}
      {/* Слово от 12 букв («Первопроходец») на узком экране набрано плотнее: рвать его нельзя. */}
      {title && <Plaque reward={title} className={/\p{L}{12}/u.test(t('reward.' + title.id + '.name')) ? 'pgb-plq is-long' : 'pgb-plq'} />}
      <div className="pgb-score">
        {bt.n(v)} {kind === 'xp' ? 'XP' : bt.w(kind === 'week' ? 'points' : 'friends', v)}
      </div>
      <div className={`pgb-block pgb-b${place}`}>
        <span>{place}</span>
      </div>
      {players.some((p) => p.me) && canOpenTitleCard() && <TitleTap label={bt('show')} />}
    </div>
  )
}

const PodName = ({ p, bt }: { p: Player; bt: BoardText }) =>
  p.me ? <>{bt('you.pod')}</> : <bdi {...MASK}>{shownName(p.e.name) || bt('noname')}</bdi>

function FreeStep({ place, bt, size }: { place: 1 | 2 | 3; bt: BoardText; size: number }) {
  return (
    <div className="pgb-step" data-free={place}>
      {place === 1 && RAYS}
      <span className="pgb-free" style={{ width: size, height: size }} />
      <div className="pgb-score">{bt('free')}</div>
      <div className={`pgb-block pgb-b${place} pgb-bfree`}>
        <span>{place}</span>
      </div>
    </div>
  )
}
