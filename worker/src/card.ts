/**
 * «Карточка титула»: картинка, которую человек сам отправляет другу из приложения.
 *
 * Картинку рисует приложение (canvas) и присылает по касанию «Отправить другу»;
 * воркер держит её сутки под случайным адресом (story.ts) и готовит сообщение
 * через savePreparedInlineMessage. Подпись, кнопка и ссылка — наши: строк от
 * клиента не берём, титул называем, только если он положен по уровню сервера.
 * Сам воркер ничего никому не шлёт — чат выбирает человек в окне Telegram.
 */
import type { Env } from './env'
import { cardButton, cardCaption, titleAllowed, titleLang, titleName } from '../../shared/titles'
import { CARD_TTL, putStory, STORY_PREFIX } from './story'
import { savePreparedPhoto } from './tg'

/** Та же ссылка, что у приглашения в приложении (src/lib/api.ts), с меткой карточки. */
const cardLink = (id: number) => `https://t.me/TrueManiManager_Bot/koshelapp?startapp=ref${id}_c`
const SIZE = { width: 1080, height: 1350 }

export type CardResult =
  | { ok: true; id: string; exp: number }
  | { ok: false; error: 'inline_off' | 'too_large' | 'bad_image' | 'telegram' }

export async function prepareCard(
  env: Env,
  userId: number,
  body: { image?: unknown; title?: unknown; lang?: unknown },
  origin: string,
  /** Уровень человека по данным сервера; спрашиваем, только когда есть что проверять. */
  levelOf: () => Promise<number>,
): Promise<CardResult> {
  const lang = titleLang(body.lang)
  const name = titleName(body.title, lang)
  const pic = await putStory(env, body.image, CARD_TTL)
  if ('error' in pic) return { ok: false, error: pic.error }
  // Уровень на сервере ещё не догнал телефон — отправке не мешаем: подпись без титула.
  const confirmed = name !== null && titleAllowed(body.title, await levelOf().catch(() => 0))
  const r = await savePreparedPhoto(env, userId, {
    url: `${origin}/story/${pic.id}.jpg`,
    ...SIZE,
    caption: cardCaption(confirmed ? name : null, lang),
    button: { text: cardButton(lang), url: cardLink(userId) },
  })
  if ('id' in r) return { ok: true, id: r.id, exp: r.exp }
  // Сообщения не будет — и картинка больше не нужна. Причину Telegram наружу не отдаём.
  await env.REFERRALS.delete(STORY_PREFIX + pic.id).catch(() => {})
  return { ok: false, error: r.inline ? 'inline_off' : 'telegram' }
}
