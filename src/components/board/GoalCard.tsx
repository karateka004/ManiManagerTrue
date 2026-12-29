import type { ReactNode } from 'react'
import { ArrowUp, Flag, PenLine, TrendingUp, Trophy, UserPlus } from 'lucide-react'
import { MASK } from '../../lib/clarity'
import { shownName, type BoardView, type Player } from './model'
import type { BoardText } from './text'

/**
 * Одна строка о том, что дальше: сколько записей до ближайшего выше, а на неделе —
 * что даст запись прямо сейчас. Имена не склоняем («до Ирины»):
 * в Telegram они любые, поэтому «Ирина впереди на …».
 */
export function GoalCard({ view, bt, onRecord }: { view: BoardView; bt: BoardText; onRecord?: () => void }) {
  const { goal, kind } = view
  const unit = (n: number) => (kind === 'xp' ? 'XP' : bt.w(kind === 'week' ? 'points' : 'friendsBy', n))
  const behind = (p: Player, what: string) => (
    <>
      <bdi className="pgb-gname" {...MASK}>
        {shownName(p.e.name) || bt('noname')}
      </bdi>{' '}
      {what}
    </>
  )

  let Icon = TrendingUp
  let title: ReactNode
  let record = false
  switch (goal.t) {
    case 'out':
      record = kind !== 'refs'
      Icon = kind === 'refs' ? UserPlus : PenLine
      title = kind === 'week' && goal.gain ? bt('gain.first', { n: goal.gain, unit: unit(goal.gain) }) : bt(kind === 'refs' ? 'out.refs' : 'out.xp')
      break
    case 'gain':
      Icon = PenLine
      record = goal.gain > 1
      title = bt(goal.gain > 1 ? 'gain.first' : 'gain.more', { n: goal.gain, unit: unit(goal.gain) })
      break
    case 'max':
      Icon = Flag
      title = bt('max')
      break
    case 'lead':
      Icon = Trophy
      title = goal.same > 1 ? bt('lead.same', { n: goal.same }) : bt('lead.solo')
      break
    case 'top':
      Icon = ArrowUp
      title = bt('top', { n: goal.diff, unit: unit(goal.diff) })
      break
    default:
      title = behind(goal.ahead, kind === 'xp' ? bt('ahead.recs', { n: goal.records }) : bt('ahead', { n: goal.diff, unit: unit(goal.diff) }))
  }

  return (
    <div className="card pgb-goal">
      <Icon size={20} strokeWidth={2.1} className="shrink-0 text-brand-600 dark:text-brand-300" />
      <div className="pgb-goalmain pgb-goalt">{title}</div>
      {record && onRecord && <RecordButton bt={bt} onClick={onRecord} />}
    </div>
  )
}

export const RecordButton = ({ bt, onClick }: { bt: BoardText; onClick: () => void }) => (
  <button onClick={onClick} data-add-from="tile" className="press pgb-btn">
    {bt('record')}
  </button>
)
