/**
 * Итог недели (2.16) на устройстве: карточка «Присылать итог недели?» на Главной
 * и последний известный выбор. Крошечный модуль стартового чанка — только решить,
 * пора ли; карточка ленивая (`home/NotifyNudge`), а сам выбор хранит воркер
 * (`weekly:<id>`).
 *
 * `koshel:weekly`: '1' — присылать, '0' — не присылать (выбор сделан — карточка
 * больше не нужна; Настройкам — значение до ответа сервера), 'x' — карточку
 * закрыли «×» или не дали боту писать: больше не показывать.
 */
import { useStore, type Transaction } from '../store/transactions'
import { createdAtOf } from './syncMerge'

export const WEEKLY_KEY = 'koshel:weekly'

export function weeklyMark(): string | null {
  try {
    return localStorage.getItem(WEEKLY_KEY)
  } catch {
    return 'x' // без localStorage спрашивали бы на каждом запуске — лучше не спрашивать
  }
}

/**
 * Записи хотя бы в двух разных днях: день записи — местный день создания (хвост
 * id). Импорт файлом (`imp_`) и корректировки баланса — не записи человека.
 */
export function twoRecordDays(txs: readonly Transaction[]): boolean {
  let first = ''
  for (const t of txs) {
    if (t.adjust || t.id.startsWith('imp_')) continue
    const at = createdAtOf(t.id)
    if (at === null) continue
    const day = new Date(at).toDateString()
    if (!first) first = day
    else if (day !== first) return true
  }
  return false
}

/** Пора ли спросить — по стору: напоминания выключены, не демо, записи в двух днях. */
export const notifyEligible = (s: { remindersEnabled: boolean; demoMode: boolean; transactions: Transaction[] }) =>
  !s.remindersEnabled && !s.demoMode && twoRecordDays(s.transactions)

let offAtStart: boolean | undefined
/**
 * Напоминания были выключены уже при запуске. Выключил только что («Не нужно» на
 * карточке напоминаний, Настройки) — второй вопрос следом навязчив: спросим в
 * следующий раз. Первый вызов — с первой отрисовки Главной.
 */
export function remindersOffAtStart(): boolean {
  return (offAtStart ??= !useStore.getState().remindersEnabled)
}

/**
 * Карточка итога недели ждёт своей очереди: остальные карточки Главной молчат.
 * remindersOffAtStart — ДО остальных условий: с `&&` впереди он впервые
 * вызывался только после «Не нужно» на карточке напоминаний и запоминал уже
 * выключенные — второй вопрос всплывал сразу следом.
 */
export function useNotifyFirst(): boolean {
  const offAtLaunch = remindersOffAtStart()
  return useStore(notifyEligible) && offAtLaunch && !weeklyMark()
}
