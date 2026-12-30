import { Suspense, useCallback, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useStore } from '../store/transactions'
import { selectMonthStory } from '../store/analytics'
import { monthKey, previousMonthStart } from '../lib/monthly'
import { afterFrame } from '../lib/afterFrame'
import { useT } from '../lib/i18n'
import { hapticTap } from '../lib/telegram'
import { lazyRetry } from '../lib/lazyRetry'
import { StoryCover } from './analytics/StoryCover'

const importStory = () => import('./analytics/MonthStory')
const MonthStory = lazyRetry(() => importStory().then((m) => ({ default: m.MonthStory })))

/** Ключ последнего месяца, за который итоги уже посмотрели или закрыли. */
const SEEN_KEY = 'koshel:recap'

function seenMonth(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY)
  } catch {
    return null
  }
}

function markSeen(start: number) {
  try {
    localStorage.setItem(SEEN_KEY, monthKey(start))
  } catch {
    /* приватный режим — закроется до перезагрузки */
  }
}

/**
 * Итоги прошедшего месяца — обложка на Главной в первые дни нового. По касанию —
 * история на весь экран (та же, что в «Находках» Аналитики). Закрыл или посмотрел —
 * со следующего запуска не показываем; пересмотреть можно в Аналитике.
 *
 * Ленивый чанк: нужна десять дней в месяц, даты проверяет RecapGate в Home.tsx.
 */
export default function MonthlyRecap() {
  const t = useT()
  const [start] = useState(() => previousMonthStart(Date.now()))
  const [closed, setClosed] = useState(() => seenMonth() === monthKey(start))
  const [story, setStory] = useState<{ from?: { x: number; y: number } } | null>(null)

  // Месяц целиком считаем после кадра: Главная уже на экране, ждать обложку ей незачем.
  const [ready, setReady] = useState(false)
  useEffect(() => (closed ? undefined : afterFrame(() => setReady(true))), [closed])
  const has = useStore((s) => ready && !closed && selectMonthStory(s, start) !== null)

  const open = useCallback(() => {
    const e = window.event
    markSeen(start)
    setStory({ from: e instanceof MouseEvent && e.detail > 0 ? { x: e.clientX, y: e.clientY } : undefined })
  }, [start])

  if (!has) return null
  return (
    // Чанк истории просим уже по касанию: к отпусканию пальца он часто на месте.
    <div className="relative mx-4 mb-3" onPointerDown={() => void importStory().catch(() => {})}>
      <StoryCover monthStart={start} onOpen={open} wide />
      <button
        onClick={() => {
          hapticTap()
          markSeen(start)
          setClosed(true)
        }}
        aria-label={t('common.close')}
        className="press-icon absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/25 text-white after:absolute after:-inset-2"
      >
        <X size={16} strokeWidth={2.4} />
      </button>
      {story && (
        <Suspense fallback={null}>
          <MonthStory monthStart={start} from={story.from} onClose={() => setStory(null)} />
        </Suspense>
      )}
    </div>
  )
}
