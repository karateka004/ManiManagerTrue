/**
 * Рефералы (правила 2.16).
 *
 * Раньше друг засчитывался в момент открытия ссылки — любым, кто её открыл, в
 * том числе давним пользователем Кошелька: награду можно было «намотать», а
 * рейтинг по друзьям считал заходы, а не людей, которые начали вести учёт.
 * Теперь:
 *  - пришёл по ссылке — отмечаем, откуда (`claimed:<id>`: источник для админки)
 *    и ставим ожидание `refp:<id>` = id пригласившего; в список друзей —
 *    с пометкой `pending`; пригласившему — «засчитаем после первой записи»;
 *  - уже ведёт учёт (в облаке есть записи) — не засчитываем вовсе;
 *  - первая синхронизация с записями (`/data/put`, `ops > 0`) снимает ожидание:
 *    `count:<ref>` + 1, пометка снимается, пригласившему — «друг засчитан».
 * Засчитанные до 2.16 остаются как были.
 */
import type { Env } from './index'
import { sendMessage, escapeHtml } from './tg'

export const REF_PENDING_PREFIX = 'refp:'
/** Сколько ждём первую запись друга. */
export const REF_PENDING_TTL = 60 * 86_400

export interface ReferralFriend {
  id: number
  name: string
  username?: string
  /** epoch ms момента присоединения */
  at: number
  /** Ещё не сделал первую запись — в счёт не идёт. */
  pending?: boolean
}

export function readFriends(raw: string | null): ReferralFriend[] {
  try {
    const v = JSON.parse(raw ?? '[]')
    return Array.isArray(v) ? (v.filter((f) => f && typeof f === 'object' && typeof f.id === 'number') as ReferralFriend[]) : []
  } catch {
    return []
  }
}

/** Сколько записей в облаке у человека (по карточке метаданных; нет облака — 0). */
export async function cloudOps(env: Env, id: string): Promise<number> {
  const { metadata } = await env.REFERRALS.getWithMetadata<{ c?: { ops?: unknown } }>(`data:${id}`)
  const ops = Number(metadata?.c?.ops)
  return Number.isFinite(ops) ? ops : 0
}

export type ClaimResult =
  | { counted: false; reason: 'self_or_empty' | 'already' | 'existing' | 'unknown_inviter' }
  | { counted: false; pending: true }

/** Пришёл по ссылке `refId`. */
export async function claimReferral(
  env: Env,
  user: { id: number; first_name?: string; last_name?: string; username?: string },
  rawRef: unknown,
  now = Date.now(),
): Promise<ClaimResult> {
  // slice до санитайза — чтобы не гонять регексп по гигантской строке.
  const refId = String(rawRef ?? '').slice(0, 32).replace(/[^0-9]/g, '')
  const me = String(user.id)
  if (!refId || refId === me) return { counted: false, reason: 'self_or_empty' }
  if (await env.REFERRALS.get(`claimed:${me}`)) return { counted: false, reason: 'already' }
  // Уже ведёт учёт — это не новый человек, а переход по чужой ссылке.
  if ((await cloudOps(env, me)) > 0) return { counted: false, reason: 'existing' }
  // Приглашающий обязан быть настоящим пользователем приложения: ссылку-приглашение
  // держит только тот, кто его открывал (у него есть карточка рейтинга `lb:` или
  // облако `data:`). Иначе через этот эндпоинт бота можно было заставить написать
  // любому Telegram id, подставив его в `ref`.
  const inviterSeen = (await env.REFERRALS.get(`lb:${refId}`)) !== null || (await cloudOps(env, refId)) > 0
  if (!inviterSeen) return { counted: false, reason: 'unknown_inviter' }

  await env.REFERRALS.put(`claimed:${me}`, refId)
  await env.REFERRALS.put(REF_PENDING_PREFIX + me, refId, { expirationTtl: REF_PENDING_TTL })
  const listKey = `refs:${refId}`
  let list = readFriends(await env.REFERRALS.get(listKey))
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Без имени'
  list.push({ id: user.id, name, ...(user.username ? { username: user.username } : {}), at: now, pending: true })
  if (list.length > 100) list = list.slice(-100) // не даём значению KV разрастаться
  await env.REFERRALS.put(listKey, JSON.stringify(list))
  await sendMessage(
    env,
    refId,
    `🎉 По твоей ссылке пришёл ${label(name, user.username)}.\nДруг засчитается, как только сделает первую запись.`,
  ).catch(() => {})
  return { counted: false, pending: true }
}

/**
 * Синхронизация с записями: ждал засчёта — засчитываем. Возвращает новый счёт
 * пригласившего или null (ждать было нечего).
 */
export async function settleReferral(env: Env, id: string, ops: number): Promise<number | null> {
  if (!(ops > 0)) return null
  const pendKey = REF_PENDING_PREFIX + id
  const refId = await env.REFERRALS.get(pendKey)
  if (!refId) return null
  await env.REFERRALS.delete(pendKey)
  const cntKey = `count:${refId}`
  const total = Number((await env.REFERRALS.get(cntKey)) ?? '0') + 1
  await env.REFERRALS.put(cntKey, String(total))
  const listKey = `refs:${refId}`
  const list = readFriends(await env.REFERRALS.get(listKey))
  const f = list.find((x) => String(x.id) === id)
  if (f) {
    delete f.pending
    await env.REFERRALS.put(listKey, JSON.stringify(list))
  }
  await sendMessage(
    env,
    refId,
    `✅ ${f ? label(f.name, f.username) : 'Друг'}: первая запись сделана — друг засчитан, награда в приложении.\nВсего друзей: <b>${total}</b>`,
  ).catch(() => {})
  return total
}

function label(name: string, username?: string): string {
  return `<b>${escapeHtml(name.slice(0, 60))}</b>${username ? ' (@' + escapeHtml(username) + ')' : ''}`
}
