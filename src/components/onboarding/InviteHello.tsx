import { useEffect, useState } from 'react'
import { titleName } from '../../../shared/titles'
import { parseRefParam } from '../../lib/api'
import { clarityEvent, MASK } from '../../lib/clarity'
import { tg } from '../../lib/telegram'

const TX = {
  ru: { hello: 'Тебя зовут в Кошель', from: ' зовёт тебя в Кошель', q: ['«', '»'], sub: 'Первый титул\u00A0— за 5 дней учёта' },
  en: { hello: 'You’re invited to Koshel', from: ' invites you to Koshel', q: ['“', '”'], sub: 'Your first title takes 5 days of tracking' },
}

/** Ответ воркера о пригласившем: App кладёт его под этот ключ и шлёт событие с тем же именем. */
const KEY = 'koshel:refDone'

function saved(): { ref?: string; name?: string; title?: string } {
  try {
    return Object(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return {}
  }
}

/**
 * Кто зовёт — строка над предложением обучения тому, кто пришёл по приглашению.
 * Место под две строки занято сразу: имя приходит из сети и ничего не сдвигает.
 */
export function InviteHello({ lang }: { lang: 'ru' | 'en' }) {
  const ref = parseRefParam(tg.startParam)
  const [who, setWho] = useState(saved)
  useEffect(() => {
    if (!ref || ref === String(tg.user?.id)) return
    clarityEvent('invite_hello')
    const read = () => setWho(saved())
    read()
    addEventListener(KEY, read)
    return () => removeEventListener(KEY, read)
  }, [ref])
  // Своя ссылка или другая после первой: приглашения нет.
  if (!ref || ref === String(tg.user?.id) || (who.ref && who.ref !== ref)) return null
  const x = TX[lang]
  const name = typeof who.name === 'string' && who.name
  const title = titleName(who.title, lang)
  return (
    <div className="tour-invite" data-invite aria-live="polite" {...MASK}>
      <p>
        {/* Имя — чужие данные: только текст; длинное обрезается само, «зовёт» остаётся. */}
        {name ? <b><bdi>{name}</bdi><span>{x.from}</span></b> : <b>{x.hello}</b>}
        {name && title && <em>{x.q[0] + title + x.q[1]}</em>}
      </p>
      <p>{x.sub}</p>
    </div>
  )
}
