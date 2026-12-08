/**
 * Карточка «Кошель на главный экран» (Главная). Крошечный модуль стартового
 * чанка: только решить, пора ли; сама карточка ленивая (`home/HomeScreenNudge`).
 *
 * `koshel:homeNudge` = { done — ярлык стоит или телефон не умеет (больше никогда),
 * n — сколько раз закрыли, until — не показывать до }. Закрыли первый раз —
 * пауза 3 недели, второй — навсегда.
 */
const KEY = 'koshel:homeNudge'
const PAUSE_MS = 21 * 864e5
/** Сколько записей нужно, чтобы предложить: человек уже пользуется. */
export const HOME_NUDGE_MIN_RECORDS = 5

interface HomeNudge {
  done?: 1
  n?: number
  until?: number
}

function read(): HomeNudge {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return { done: 1 }
  }
}

function write(v: HomeNudge) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* приватный режим */
  }
}

export function homeNudgeDue(now = Date.now()): boolean {
  const v = read()
  if (v.done || (v.n ?? 0) >= 2) return false
  return !v.until || now >= v.until
}

export function markHomeNudgeDone() {
  write({ ...read(), done: 1 })
}

export function dismissHomeNudge(now = Date.now()) {
  const v = read()
  write({ ...v, n: (v.n ?? 0) + 1, until: now + PAUSE_MS })
}
