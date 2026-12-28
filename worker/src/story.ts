/**
 * Картинка для истории Telegram («Итоги месяца/года»).
 *
 * `shareToStory` берёт медиа только по публичному адресу, а карточку рисует само
 * приложение (canvas) — у каждого она своя. Поэтому приложение присылает готовый
 * JPEG, воркер держит его час под случайным адресом и отдаёт Telegram.
 *
 * На картинке нет сумм — только счёт и доли (как и вся геймификация). Адрес не
 * угадать (128 бит), живёт час (карточка титула — сутки); подпись входа обязательна, размер и частота ограничены.
 */
import type { Env } from './env'

export const STORY_PREFIX = 'story:'
export const STORY_TTL = 3600
/** «Карточка титула» в сообщении: когда Telegram скачивает фото, в документации не сказано. */
export const CARD_TTL = 86_400
/** JPEG 1080×1920 с плоской графикой — 100–300 КБ; потолок с запасом. */
export const STORY_MAX_BYTES = 700_000

const b64ToBytes = (b64: string): Uint8Array | null => {
  try {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

/** Сохранить картинку. Возвращает id или причину отказа. */
export async function putStory(env: Env, jpegBase64: unknown, ttl = STORY_TTL): Promise<{ id: string } | { error: 'bad_image' | 'too_large' }> {
  if (typeof jpegBase64 !== 'string' || !jpegBase64) return { error: 'bad_image' }
  if (jpegBase64.length > STORY_MAX_BYTES * 1.4) return { error: 'too_large' }
  const bytes = b64ToBytes(jpegBase64)
  // Только JPEG: начало FF D8 FF, конец FF D9 — чужой файл под нашим адресом не держим.
  if (!bytes || bytes.length < 1000 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { error: 'bad_image' }
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return { error: 'bad_image' }
  if (bytes.length > STORY_MAX_BYTES) return { error: 'too_large' }
  const rnd = crypto.getRandomValues(new Uint8Array(16))
  const id = [...rnd].map((b) => b.toString(16).padStart(2, '0')).join('')
  await env.REFERRALS.put(`${STORY_PREFIX}${id}`, bytes, { expirationTtl: ttl })
  return { id }
}

/** Отдать картинку по адресу `/story/<id>.jpg`. */
export async function serveStory(env: Env, pathname: string): Promise<Response> {
  const m = /^\/story\/([0-9a-f]{32})\.jpg$/.exec(pathname)
  if (!m) return new Response('not found', { status: 404 })
  const body = await env.REFERRALS.get(`${STORY_PREFIX}${m[1]}`, 'arrayBuffer')
  if (!body) return new Response('not found', { status: 404 })
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  })
}
