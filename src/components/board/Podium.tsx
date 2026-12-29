import { MASK } from '../../lib/clarity'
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

/** Лучи за первым местом — те же, что на плитке «Рейтинг», по которой сюда пришли. */
const RAYS = (
  <svg className="pgb-rays" width={480} height={480} viewBox="-240 -240 480 480" aria-hidden>
    <path
      d={Array.from({ length: 12 }, (_, i) => {
        const p = (deg: number) => `${(240 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(240 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`
        return `M0 0L${p(i * 30)}L${p(i * 30 + 13)}z`
      }).join('')}
    />
  </svg>
)

/** Корона первого места: светлая и тёмная грань, без блеска. */
const CROWN = (
  <span className="pgb-crown" aria-hidden>
    <svg width={34} height={22} viewBox="0 0 34 22">
      <path d="M4 20L1 5L10 11L17 1L24 11L33 5L30 20z" fill="#FFD27A" />
      <path d="M17 1L24 11L33 5L30 20H20z" fill="#DB9431" />
      <path d="M4 20L3.4 17H30.6L30 20z" fill="#A9651B" />
    </svg>
  </span>
)

/**
 * Подиум: первые три места. Делят место — стопка аватаров на одной ступени, а
 * следующей ступени тогда нет (двое первых → второго места нет, как и в списке).
 * `free` — на доске меньше трёх человек: место свободно, а не пропало.
 * Сцена — плакат плитки «Рейтинг»: бирюза, лучи, пол; тёмная в обеих темах.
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
      {title && <Plaque reward={title} className="pgb-plq" />}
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
