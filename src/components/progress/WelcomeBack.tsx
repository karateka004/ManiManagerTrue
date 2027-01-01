import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import dayjs from 'dayjs'
import { useStore } from '../../store/transactions'
import { selectPauseDays } from '../../lib/usePrizes'
import { useTabActive } from '../../lib/tabActive'
import { hapticTap } from '../../lib/telegram'
import { clarityEvent } from '../../lib/clarity'
import { useHubT } from './text'

/** После скольких дней без записей встречаем. */
const PAUSE_DAYS = 7
/** День последней записи, о котором уже встретили: пауза та же — второй раз не показываем. */
const KEY = 'koshel:backSeen'

const read = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
/** Что было отмечено до этого запуска: показанная карточка живёт до конца сеанса. */
let seenBefore: string | null | undefined

/**
 * «С возвращением» — один раз за паузу в 7+ дней: приветствие и одна кнопка.
 * Ничего не считаем и не напоминаем о пропуске. Записал — карточка ушла сама.
 */
export function WelcomeBack({ onAdd }: { onAdd?: () => void }) {
  const pause = useStore(selectPauseDays)
  if (pause === null || pause < PAUSE_DAYS) return null
  return <Card key={pause} last={dayjs().subtract(pause, 'day').format('YYYY-MM-DD')} onAdd={onAdd} />
}

/** Рассвет над городком, кот машет лапой (scripts/skins/tiles/back.mjs): основа, теплеющий свет, взмах. */
const DAWN = (
  <span className="pgh-dawn" aria-hidden>
    <i className="pgh-sun" />
    <i className="pgh-paw" />
  </span>
)

function Card({ last, onAdd }: { last: string; onAdd?: () => void }) {
  const h = useHubT()
  const active = useTabActive()
  const [show] = useState(() => {
    if (seenBefore === undefined) seenBefore = read()
    return seenBefore !== last
  })
  // «Показали» — только когда человек её увидел: вкладка бывает отрисована скрытой.
  useEffect(() => {
    if (!show || !active) return
    try {
      if (read() === last) return
      localStorage.setItem(KEY, last)
    } catch {
      /* приватный режим — покажем и в следующий раз */
    }
    clarityEvent('welcome_back')
  }, [show, active, last])
  if (!show) return null
  return (
    <section className="pgh-back tab-enter mx-4 mt-3 rounded-5xl px-[18px] py-5" data-welcome-back>
      {DAWN}
      <h2 className="text-[21px] font-extrabold leading-tight tracking-tight">{h('back.title')}</h2>
      <button
        type="button"
        data-add-from="tile"
        onClick={() => {
          hapticTap()
          onAdd?.()
        }}
        className="press mt-4 inline-flex items-center gap-2 rounded-full bg-white px-[18px] py-2.5 text-[15px] font-bold text-[#141614]"
      >
        <Plus size={18} strokeWidth={2.6} aria-hidden />
        {h('back.add')}
      </button>
    </section>
  )
}
