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
const PILE = { 1: 54, 2: 46, 3: 46 }

/**
 * Подиум: первые три места. Делят место — стопка аватаров на одной ступени, а
 * следующей ступени тогда нет (двое первых → второго места нет, как и в списке).
 * `free` — на доске меньше трёх человек: место свободно, а не пропало.
 */
export function Podium({ view, bt, free }: { view: BoardView; bt: BoardText; free: boolean }) {
  // Узкий экран: аватары мельче, иначе стопка из трёх шире своей ступени.
  const k = window.innerWidth < 360 ? 0.84 : 1
  return (
    <div className="pgb-pod">
      {ORDER.map((place) => {
        const s = view.steps.find((x) => x.place === place)
        if (!s) return free ? <FreeStep key={place} place={place} bt={bt} size={Math.round(SOLO[place] * k)} /> : <span key={place} />
        return <Step key={place} place={place} players={s.players} kind={view.kind} bt={bt} k={k} />
      })}
    </div>
  )
}

function Step({ place, players, kind, bt, k }: { place: 1 | 2 | 3; players: Player[]; kind: BoardKind; bt: BoardText; k: number }) {
  const v = players[0].v
  const solo = players.length === 1 ? players[0] : null
  const title = solo && flexTitle(solo.e)
  const size = Math.round((solo ? SOLO : PILE)[place] * k)
  return (
    <div className="pgb-step" data-me={players.some((p) => p.me) ? '' : undefined} data-place={place}>
      <div className="pgb-pile">
        {players.slice(0, 3).map((p, i) => (
          <span key={p.e.id} style={i ? { marginLeft: -Math.round(size * 0.36) } : undefined}>
            <Avatar e={p.e} size={size} live={place === 1 && !!solo} />
            {solo && (
              <span className="pgb-corner">
                <RankSign level={safeLevel(p.e.level)} size={30} />
              </span>
            )}
          </span>
        ))}
      </div>
      <div className="pgb-who">
        <PodName p={players[0]} bt={bt} />
        {players.length === 2 && (
          <>
            {' '}
            {bt('and')} <PodName p={players[1]} bt={bt} />
          </>
        )}
        {players.length > 2 && <span className="whitespace-nowrap"> {bt('more', { n: players.length - 1 })}</span>}
      </div>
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
    <div className="pgb-step">
      <span className="pgb-free" style={{ width: size, height: size }} />
      <div className="pgb-score">{bt('free')}</div>
      <div className={`pgb-block pgb-b${place} pgb-bfree`}>
        <span>{place}</span>
      </div>
    </div>
  )
}
