/** Картинка в историю Telegram: общее у итогов (storyCard) и «Карточки титула». Ленивый. */
import { buildReferralLink, post, WORKER_URL } from './api'
import { tg } from './telegram'

/** Ссылка-приглашение с меткой вида; без id человека метке взяться неоткуда. */
export const inviteLink = (via: 'c' | 's'): string => buildReferralLink() + (tg.user?.id ? '_' + via : '')

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Картинку — воркеру (адрес на час), затем редактор историй. */
export async function openStory(image: Blob, text: string, linkName: string): Promise<boolean> {
  const r = await post('/story', { initData: tg.initData, image: await toBase64(image) }, 20_000)
  if (!r?.ok || typeof r.url !== 'string' || !r.url.startsWith(WORKER_URL)) return false
  const url = tg.user?.id ? inviteLink('s') : `${buildReferralLink()}?startapp=story`
  tg.webApp!.shareToStory!(r.url, { text: `${text} ${url}`, widget_link: { url, name: linkName } })
  return true
}
