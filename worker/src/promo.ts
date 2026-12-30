/**
 * Промо-ролик обновления — владельцу в личку, чтобы переслать или поставить на
 * стартовый экран бота. Ролик собирается в promo/ (render.cjs) и лежит в
 * репозитории; бот берёт его по публичному адресу, закреплённому за коммитом.
 *
 * Уходит сам один раз после выката (крон рейтинга сверяет PROMO_ID с KV) и по
 * команде /promo — когда он снова нужен.
 */
import type { Env } from './env'
import { sendFile } from './tg'

/** Новый ролик — новый id: тогда крон отправит его владельцу ещё раз. */
export const PROMO_ID = '3.2-preview'
/** Коммит, в котором лежат файлы ролика. */
const PROMO_COMMIT = 'c1b7167d706cf8774674f42874111717686051ea'
const BASE = `https://raw.githubusercontent.com/karateka004/ManiManagerTrue/${PROMO_COMMIT}/promo/media/`
const SENT_KEY = 'promo:sent'

const FILES: { name: string; kind: 'animation' | 'video' | 'document'; caption: string }[] = [
  {
    name: 'koshel-3.2-preview-ru.mp4',
    kind: 'video',
    caption: '<b>Ролик для предпросмотра бота</b> — на русском, 1080×1920, со звуком. Набор «По умолчанию».',
  },
  {
    name: 'koshel-3.2-preview-en.mp4',
    kind: 'video',
    caption: 'Тот же ролик на английском. Набор «английский».',
  },
]

/** Отправить ролик в чат. false — хотя бы один файл не дошёл. */
export async function sendPromo(env: Env, chatId: string | number): Promise<boolean> {
  let ok = true
  for (const f of FILES) {
    try {
      const res = await fetch(BASE + f.name)
      if (!res.ok) throw new Error(`${res.status}`)
      const blob = new Blob([await res.arrayBuffer()], { type: f.name.endsWith('.gif') ? 'image/gif' : 'video/mp4' })
      ok = (await sendFile(env, chatId, f.kind, blob, f.name, f.caption, f.kind === 'document')) && ok
    } catch (e) {
      console.error(`[promo] ${f.name} не скачан`, e)
      ok = false
    }
  }
  return ok
}

/**
 * Один раз после выката — владельцу. Метка ставится до отправки: крон идёт раз
 * в пять минут, и сбой посреди отправки не должен обернуться потоком одинаковых
 * сообщений. Не дошло — есть /promo.
 */
export async function sendPromoOnce(env: Env): Promise<void> {
  const owner = String(env.OWNER_CHAT_ID ?? '').trim()
  if (!owner || (await env.REFERRALS.get(SENT_KEY)) === PROMO_ID) return
  await env.REFERRALS.put(SENT_KEY, PROMO_ID)
  await sendPromo(env, owner)
}
