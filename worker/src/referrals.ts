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
 *
 * 3.0: друг сразу видит, кто его зовёт (`from` — имя и титул, без ника, id и дат),
 * а в метаданных `claimed:<id>` — каким приглашением пришёл (`v`: карточка титула,
 * история, ссылка), когда (`at`) и когда сделал первую запись (`f`) — для админки.
 */
import type { Env } from './index'
import type { RefVia } from './sources'
import { levelForXp } from './leaderboard'
import { titleAllowed } from '../../shared/titles'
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

/** Кто пригласил — для приветствия на первом экране друга. */
export interface Inviter {
  name: string
  /** ID титула из каталога, если он положен по уровню. */
  title?: string
  level: number
}

export type ClaimResult =
  | { counted: false; reason: 'self_or_empty' | 'already' | 'existing' | 'unknown_inviter'; from?: Inviter }
  | { counted: false; pending: true; from?: Inviter }

/** Метаданные `claimed:<id>` (у пришедших до 3.0 их нет). */
export interface ClaimMeta {
  v?: RefVia
  at: number
  /** Первая запись. */
  f?: number
}

type InviterCard = { name?: unknown; xp?: unknown; title?: unknown }

function inviterOf(card: InviterCard | null): Inviter | undefined {
  // Управляющие знаки и переводы строк — вон; \u200D оставляем: он склеивает эмодзи.
  const name = [...String(card?.name ?? '').replace(/(?!\u200D)[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, 40).join('')
  if (!name || name === 'Без имени') return undefined
  const level = levelForXp(Number(card?.xp) || 0)
  return { name, level, ...(titleAllowed(card?.title, level) ? { title: card!.title as string } : {}) }
}

/** Пришёл по ссылке `refId`. */
export async function claimReferral(
  env: Env,
  user: { id: number; first_name?: string; last_name?: string; username?: string },
  rawRef: unknown,
  now = Date.now(),
  /** Каким приглашением пришёл — из ПОДПИСАННОГО start_param (sources.viaOf). */
  viaOf?: (refId: string) => RefVia | undefined,
): Promise<ClaimResult> {
  // slice до санитайза — чтобы не гонять регексп по гигантской строке.
  const refId = String(rawRef ?? '').slice(0, 32).replace(/[^0-9]/g, '')
  const me = String(user.id)
  if (!refId || refId === me) return { counted: false, reason: 'self_or_empty' }
  const inviterCard = () => env.REFERRALS.getWithMetadata<InviterCard>(`lb:${refId}`)
  const claimed = await env.REFERRALS.get(`claimed:${me}`)
  if (claimed) {
    // Открыл ту же ссылку ещё раз, а записей пока нет — приветствие то же.
    const same = claimed === refId && (await env.REFERRALS.get(REF_PENDING_PREFIX + me)) === refId
    const from = same ? inviterOf((await inviterCard()).metadata) : undefined
    return { counted: false, reason: 'already', ...(from ? { from } : {}) }
  }
  // Уже ведёт учёт — это не новый человек, а переход по чужой ссылке.
  if ((await cloudOps(env, me)) > 0) return { counted: false, reason: 'existing' }
  // Приглашающий обязан быть настоящим пользователем приложения: ссылку-приглашение
  // держит только тот, кто его открывал (у него есть карточка рейтинга `lb:` или
  // облако `data:`). Иначе через этот эндпоинт бота можно было заставить написать
  // любому Telegram id, подставив его в `ref`.
  const inviter = await inviterCard()
  const inviterSeen = inviter.value !== null || (await cloudOps(env, refId)) > 0
  if (!inviterSeen) return { counted: false, reason: 'unknown_inviter' }

  const via = viaOf?.(refId)
  const meta: ClaimMeta = { ...(via ? { v: via } : {}), at: now }
  await env.REFERRALS.put(`claimed:${me}`, refId, { metadata: meta })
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
  const from = inviterOf(inviter.metadata)
  return { counted: false, pending: true, ...(from ? { from } : {}) }
}

/**
 * Синхронизация с записями: ждал засчёта — засчитываем. Возвращает новый счёт
 * пригласившего или null (ждать было нечего).
 */
export async function settleReferral(env: Env, id: string, ops: number, now = Date.now()): Promise<number | null> {
  if (!(ops > 0)) return null
  const pendKey = REF_PENDING_PREFIX + id
  const refId = await env.REFERRALS.get(pendKey)
  if (!refId) return null
  await env.REFERRALS.delete(pendKey)
  // Первая запись — в метаданные источника (админка: карточка → первая запись).
  const claimed = await env.REFERRALS.getWithMetadata<ClaimMeta>(`claimed:${id}`)
  if (claimed.value !== null && claimed.metadata?.at) {
    await env.REFERRALS.put(`claimed:${id}`, claimed.value, { metadata: { ...claimed.metadata, f: now } })
  }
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
