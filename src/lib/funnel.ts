import { reportQuickStart } from './api'
import { CLOUD_EVENT, cloudAnswered, newcomer } from './introGate'

type Step = 0 | 2 | 3 | 4

/**
 * Воронка новичка (`/qs`, `v: 2`; номера — как в worker/src/quickstart.ts):
 * 0 — увидел вопрос про последнюю трату, 2 — открыл шторку записи, 3 — записал,
 * 4 — запись осталась. Шага 1 («начал») больше нет: воркер считает «дошёл до
 * шага» по дальнему. Назад не идём; суммы и категории не уходят.
 *
 * Пока облако не ответило, новичок ли это, не знаем: человек мог прийти с нового
 * телефона, и его записи ещё едут. Шаг ждёт ответа.
 */
let sent = -1
let waiting: Step | null = null
export function funnel(s: Step) {
  if (!newcomer() || s <= sent) return
  if (!cloudAnswered()) {
    if (waiting === null) addEventListener(CLOUD_EVENT, () => setTimeout(() => waiting !== null && funnel(waiting), 300), { once: true })
    waiting = s
    return
  }
  sent = s
  reportQuickStart({ s, e: s >= 3 ? 1 : 0, i: false, v: 2, ...(s === 4 ? { d: true } : {}) })
}
