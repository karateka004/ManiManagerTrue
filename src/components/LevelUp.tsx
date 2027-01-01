import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLevel } from './LevelBar'
import { useStore } from '../store/transactions'
import { rememberLevel, seenLevel } from '../lib/levelSeen'
import { isImportedId } from '../../shared/stamp'

// Сам праздничный экран — ленивый чанк: нужен раз в несколько недель.
const LevelUpOverlay = lazy(() => import('./LevelUpOverlay').then((m) => ({ default: m.LevelUpOverlay })))

/**
 * Стор перечитан целиком (приняли облачную копию, откат после сбоя) — это
 * загрузка, а не рост: уровень запоминается без праздника. Иначе уровень,
 * взятый вчера на другом телефоне, праздновался бы здесь как только что
 * заработанный. Слушатель срабатывает до того, как React перерисует экран
 * с новыми данными, поэтому наблюдатель ниже видит уже запомненный уровень.
 * Итог слияния (setState после перечитывания) запоминает сам lib/cloud.
 */
useStore.persist.onFinishHydration(() => rememberLevel())

/** Загрузили файл (приложение или бот): уровень из выписки — тоже молча. */
useStore.subscribe((s, p) => {
  if (s.transactions !== p.transactions && s.transactions.length > p.transactions.length && isImportedId(s.transactions[0].id)) rememberLevel()
})

/**
 * Следит за уровнем и празднует новый — один раз и сразу последний, даже если
 * уровней прибавилось несколько («Забрать всё», записи бота, новые уровни после
 * обновления): `from` — с какого.
 *
 * Самый первый запуск только запоминает текущий уровень. Загрузку — импорт файла
 * и облачную копию — отсекают слушатели выше. Уровень, потерянный удалением
 * операций, «отпраздновать заново» нельзя: запоминаем максимум. Записи из бота,
 * слитые при запуске, празднуются: этот уровень человек заработал сам и ещё не видел.
 */
export function LevelUpWatcher() {
  const { level } = useLevel()
  const [shown, setShown] = useState<{ level: number; from: number } | null>(null)
  // С какого уровня поднялись, пока праздник ждёт показа. «Отпраздновано» пишем только
  // при показе: «Отменить» под тостом снимает его, и настоящий уровень потом не теряется.
  const from = useRef<number | null>(null)

  useEffect(() => {
    const stored = seenLevel()
    if (stored === null) return
    const since = from.current ?? stored
    if (!since || level <= since || (from.current === null && document.visibilityState !== 'visible')) {
      from.current = null
      rememberLevel(level)
      return
    }
    from.current = since
    // Уровень обычно приходит вместе с наградой (монетки летят к счётчику,
    // закрывается шторка операции) — даём им доиграть, потом праздник. Идёт
    // обучение или человек уже открыл другую шторку — ждём, пока закончит.
    let id = 0
    // Главный подарок адвента открывается несколько секунд — праздник уровня его не перебивает.
    let gift = 9
    const show = () => {
      if (document.body.hasAttribute('data-touring') || document.querySelector('[aria-modal="true"]') || (document.querySelector('[data-advent-reveal="final"]') && gift-- > 0)) {
        id = window.setTimeout(show, 500)
        return
      }
      from.current = null
      // Пока ждали, пришла облачная копия (она запомнила уровень) и в ней его награда
      // уже забрана — отпраздновали на другом телефоне.
      if ((seenLevel() ?? 0) >= level && useStore.getState().prizes.includes(`l:${level}`)) return
      rememberLevel(level)
      setShown({ level, from: since })
    }
    id = window.setTimeout(show, 900)
    return () => clearTimeout(id)
  }, [level])

  if (shown === null) return null
  return (
    <Suspense fallback={null}>
      <LevelUpOverlay key={shown.level} level={shown.level} from={shown.from} onClose={() => setShown(null)} />
    </Suspense>
  )
}
