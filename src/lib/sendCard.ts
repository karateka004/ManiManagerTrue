/**
 * Отправка «Карточки титула»: родное окно «Поделиться» Telegram (Bot API 8.0), а
 * где оно не вышло — обычная ссылка с тем же текстом. Ленивый модуль.
 */
import { cardCaption, titleLang, titleName } from '../../shared/titles'
import { post } from './api'
import { inviteLink, toBase64 } from './openStory'
import { openTelegramLink, tg } from './telegram'

/** Дольше человека не держим: Android не откроет окно через 10 с после касания. */
const PATIENCE_MS = 7000

/** Inline-режим у бота выключен — до конца сеанса сразу ссылка. */
let inlineOff = false

export const canSendCard = (): boolean => !inlineOff && !!tg.webApp?.shareMessage && !!tg.webApp.isVersionAtLeast?.('8.0')

/** Запасной путь: окно «Поделиться ссылкой». */
export function sendLink(titleId: string | undefined, lang: string): void {
  const l = titleLang(lang)
  const text = cardCaption(titleName(titleId, l), l)
  openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(inviteLink('c'))}&text=${encodeURIComponent(text)}`)
}

/** Подготовленное сообщение: id или null — не вышло за отведённое время. */
export async function prepareMessage(image: Promise<Blob>, titleId: string | undefined, lang: string): Promise<string | null> {
  const work = async () => {
    const r = await post('/card', { initData: tg.initData, image: await toBase64(await image), title: titleId, lang }, PATIENCE_MS)
    if (r?.error === 'inline_off') inlineOff = true
    return r?.ok && typeof r.id === 'string' ? (r.id as string) : null
  }
  let timer = 0
  const late = new Promise<null>((ok) => { timer = window.setTimeout(ok, PATIENCE_MS, null) })
  return Promise.race([work().catch(() => null), late]).finally(() => clearTimeout(timer))
}

/**
 * Открыть окно выбора чата. 'sent' — отправлено, 'declined' — человек передумал,
 * 'expired' — сообщение устарело, 'failed' — клиент не смог.
 */
export function shareMessage(id: string): Promise<'sent' | 'declined' | 'expired' | 'failed'> {
  const wa = tg.webApp!
  return new Promise((ok) => {
    const off = () => wa.offEvent('shareMessageFailed', failed)
    const failed = (e?: { error?: string }) => {
      off()
      ok(e?.error === 'USER_DECLINED' ? 'declined' : e?.error === 'MESSAGE_EXPIRED' ? 'expired' : 'failed')
    }
    wa.onEvent('shareMessageFailed', failed)
    try {
      wa.shareMessage!(id, (sent) => {
        if (!sent) return
        off()
        ok('sent')
      })
    } catch {
      failed()
    }
  })
}
