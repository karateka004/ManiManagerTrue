import { reportQuickStart } from './api'
import { CLOUD_EVENT, cloudKnown, newcomer } from './introGate'
import { useStore } from '../store/transactions'

type Step = 0 | 2 | 3 | 4

/**
 * Воронка новичка (`/qs`, `v: 2`; номера — как в worker/src/quickstart.ts):
 * 0 — увидел вопрос про последнюю трату, 2 — открыл шторку записи, 3 — записал,
 * 4 — запись осталась. Шага 1 («начал») больше нет: воркер считает «дошёл до
 * шага» по дальнему. Назад не идём; суммы и категории не уходят.
 *
 * Пока облако не ответило, новичок ли это, не знаем: человек мог прийти с нового
 * телефона, и его записи ещё едут. Самый дальний шаг ждёт ответа (сбой сети — не
 * ответ); записи приехали — «увидел» и «открыл» не отправляем вовсе.
 */
let sent = -1
let waiting: Step | null = null

function flush() {
  if (!cloudKnown() || waiting === null) return
  removeEventListener(CLOUD_EVENT, flush)
  const s = waiting
  waiting = null
  if (s < 3 && useStore.getState().transactions.length > 0) return
  funnel(s)
}

export function funnel(s: Step) {
  if (!newcomer() || s <= sent) return
  if (!cloudKnown()) {
    if (waiting === null) addEventListener(CLOUD_EVENT, flush)
    waiting = Math.max(waiting ?? 0, s) as Step
    return
  }
  sent = s
  reportQuickStart({ s, e: s >= 3 ? 1 : 0, i: false, v: 2, ...(s === 4 ? { d: true } : {}) })
}
