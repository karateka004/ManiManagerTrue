import type { ReactNode } from 'react'
import { ArrowUp, Flag, PenLine, TrendingUp, Trophy, UserPlus } from 'lucide-react'
import { MASK } from '../../lib/clarity'
import { shownName, type BoardView, type Player } from './model'
import type { BoardText } from './text'

/**
 * Одна строка о том, что дальше: сколько до ближайшего выше и сколько это записей,
 * а на неделе — что даст запись прямо сейчас. Имена не склоняем («до Ирины»):
 * в Telegram они любые, поэтому «Ирина впереди на …».
 */
export function GoalCard({ view, bt, sunday, onRecord }: { view: BoardView; bt: BoardText; sunday: boolean; onRecord?: () => void }) {
  const { goal, kind } = view
  const unit = (n: number) => (kind === 'xp' ? 'XP' : bt.w(kind === 'week' ? 'points' : 'friendsBy', n))
  const first = view.steps[0]?.players.length ?? 0
  const behind = (p: Player, diff: number) => (
    <>
      <bdi className="pgb-gname" {...MASK}>
        {shownName(p.e.name) || bt('noname')}
      </bdi>{' '}
      {bt('ahead', { n: diff, unit: unit(diff) })}
    </>
  )
  const leader = first > 1 ? bt('lead.same', { n: first }) : bt('lead.solo')

  let Icon = TrendingUp
  let title: ReactNode
  let sub: ReactNode
  let record = false
  switch (goal.t) {
    case 'out':
      record = kind !== 'refs'
      Icon = kind === 'refs' ? UserPlus : PenLine
      if (kind === 'week' && goal.gain) {
        title = bt('gain.first', { n: goal.gain, unit: unit(goal.gain) })
        sub = goal.place ? bt('gain.place', { n: goal.place }) : bt('gain.x')
      } else {
        title = bt(kind === 'refs' ? 'out.refs' : 'out.xp')
        sub = bt(kind === 'refs' ? 'out.refs.x' : 'out.xp.x')
      }
      break
    case 'gain':
      Icon = PenLine
      record = goal.gain > 1
      title = bt(goal.gain > 1 ? 'gain.first' : 'gain.more', { n: goal.gain, unit: unit(goal.gain) })
      sub = goal.place ? bt('gain.place', { n: goal.place }) : goal.ahead ? behind(goal.ahead, goal.diff) : view.me?.rank === 1 ? leader : bt('gain.x')
      break
    case 'max':
      Icon = Flag
      title = bt('max')
      sub = goal.ahead ? behind(goal.ahead, goal.diff) : bt(sunday ? 'max.sun' : 'max.x')
      break
    case 'lead':
      Icon = Trophy
      title = goal.same > 1 ? bt('lead.same', { n: goal.same }) : bt('lead.solo')
      sub =
        goal.same > 1
          ? bt(kind === 'xp' ? 'lead.xp' : kind === 'week' ? 'lead.week' : 'chase.refs')
          : goal.next
            ? bt('lead.next', { n: goal.lead, unit: unit(goal.lead) })
            : bt('lead.alone')
      break
    case 'top':
      Icon = ArrowUp
      title = bt('top', { n: goal.diff, unit: unit(goal.diff) })
      sub = kind === 'xp' ? bt('top.x', { n: Math.ceil(goal.diff / 12) }) : bt(kind === 'week' ? 'gain.x' : 'chase.refs')
      break
    default:
      title = behind(goal.ahead, goal.diff)
      sub = kind === 'xp' ? bt('chase.xp', { n: goal.records }) : bt(kind === 'week' ? 'gain.x' : 'chase.refs')
  }

  return (
    <div className="card pgb-goal">
      <Icon size={20} strokeWidth={2.1} className="shrink-0 text-brand-600 dark:text-brand-300" />
      <div className="pgb-goalmain">
        <div className="pgb-goalt">{title}</div>
        <div className="pgb-goals">{sub}</div>
      </div>
      {record && onRecord && <RecordButton bt={bt} onClick={onRecord} />}
    </div>
  )
}

export const RecordButton = ({ bt, onClick }: { bt: BoardText; onClick: () => void }) => (
  <button onClick={onClick} data-add-from="tile" className="press pgb-btn">
    {bt('record')}
  </button>
)
