/** «Итоги года» ещё раз: строка в Профиле и кнопка в окошке 31 декабря. Мало записей — прежняя картинка в историю. */
import { Suspense, useState } from 'react'
import { useStore } from '../../store/transactions'
import { lazyRetry } from '../../lib/lazyRetry'
import { hapticTap } from '../../lib/telegram'
import { StoryShare } from '../StoryShare'
import { yearStoryOf } from './facts'

const YearStory = lazyRetry(() => import('./YearStory').then((m) => ({ default: m.YearStory })))

export default function YearAgain({ year, className = '', dark }: { year: number; className?: string; dark?: boolean }) {
  const en = useStore((s) => s.lang) === 'en'
  const [has] = useState(() => yearStoryOf(year) !== null)
  const [open, setOpen] = useState<{ from?: { x: number; y: number } } | null>(null)
  if (!has) return <StoryShare year={year} dark={dark} className={className} />
  return (
    <>
      <button
        type="button"
        data-year-again
        onClick={(e) => {
          hapticTap()
          setOpen({ from: e.detail > 0 ? { x: e.clientX, y: e.clientY } : undefined })
        }}
        className={`press-soft flex w-full items-center justify-center rounded-full py-2.5 text-[14px] font-bold ${
          dark ? 'bg-white/[.14] text-white' : 'bg-brand-500/[.14] text-brand-700 dark:text-brand-300'
        } ${className}`}
      >
        {en ? `Watch your ${year}` : `Смотреть итоги ${year} года`}
      </button>
      {open && (
        <Suspense fallback={null}>
          <YearStory year={year} from={open.from} onClose={() => setOpen(null)} />
        </Suspense>
      )}
    </>
  )
}
