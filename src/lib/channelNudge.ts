/**
 * Карточка «Канал обновлений» на Главной (кампания подписки на @koshel_update).
 * Крошечный модуль стартового чанка: только решить, пора ли показать; сама
 * карточка — ленивая (`components/home/ChannelNudge`).
 *
 * `koshel:chNudge` = { s: 'in' — подписан (больше никогда), n — сколько раз
 * закрыли, until — не показывать до этого момента, checked — когда последний
 * раз спрашивали воркер }. Закрыли первый раз — пауза 3 недели, второй — навсегда.
 */
const KEY = 'koshel:chNudge'
const PAUSE_MS = 21 * 864e5
export const CHANNEL_URL = 'https://t.me/koshel_update'

export interface NudgeState {
  s?: 'in'
  n?: number
  until?: number
}

export function readNudge(): NudgeState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

function write(v: NudgeState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v))
  } catch {
    /* приватный режим — покажем ещё раз, не страшно */
  }
}

export function channelNudgeDue(now = Date.now()): boolean {
  const v = readNudge()
  if (v.s === 'in' || (v.n ?? 0) >= 2) return false
  return !v.until || now >= v.until
}

/** Подписан — больше не показываем никогда. */
export function markSubscribed() {
  write({ ...readNudge(), s: 'in' })
}

/** «×»: первый раз — пауза на 3 недели, второй — навсегда. */
export function dismissNudge(now = Date.now()) {
  const v = readNudge()
  write({ ...v, n: (v.n ?? 0) + 1, until: now + PAUSE_MS })
}
