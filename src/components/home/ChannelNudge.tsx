import { useEffect, useRef, useState } from 'react'
import { Megaphone, X } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { checkSubscription } from '../../lib/api'
import { hapticNotify, hapticSelect, openTelegramLink } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'
import { CHANNEL_URL, dismissNudge, markSubscribed } from '../../lib/channelNudge'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Канал обновлений Кошеля',
    text: 'Новые функции, советы по бюджету и ролики — первым. Пара постов в месяц, без спама.',
    open: 'Открыть канал',
    close: 'Скрыть',
    thanks: 'Ты в канале\u00A0— спасибо!',
    thanksSub: 'Новое в Кошеле теперь увидишь первым',
  },
  en: {
    title: 'Koshel updates channel',
    text: 'New features, budgeting tips and videos — first. A couple of posts a month, no spam.',
    open: 'Open the channel',
    close: 'Hide',
    thanks: 'You’re in\u00A0— thanks!',
    thanksSub: 'You’ll see what’s new in Koshel first',
  },
}

/**
 * «Канал обновлений» на Главной. Сначала спрашиваем воркер, подписан ли человек
 * (тот же `/check-sub`, что у задания «подпишись», шаг воронки 'saw'), — и
 * подписанным карточку не показываем вовсе; пока ответа нет, её тоже нет (не
 * мелькает). Сеть подвела — показываем: лучше лишний раз позвать. «Открыть
 * канал» ведёт по именной ссылке «Кошель — задание» (вступивших видно в канале),
 * шаг 'click'; вернулся в приложение подписанным — спасибо и больше никогда.
 * Воронка — в админке, «Продукт → Канал обновлений».
 */
export default function ChannelNudge() {
  const lang = useStore((s) => s.lang)
  const t = TEXT[lang === 'en' ? 'en' : 'ru']
  const [state, setState] = useState<'wait' | 'show' | 'gone'>('wait')
  const link = useRef<string | null>(null)
  const clicked = useRef(false)

  useEffect(() => {
    let live = true
    checkSubscription('saw').then((r) => {
      if (!live) return
      if (r?.updates) {
        markSubscribed()
        setState('gone')
        return
      }
      link.current = r?.link ?? null
      setState('show')
      clarityEvent('channel_nudge_show')
    })
    return () => {
      live = false
    }
  }, [])

  // Вернулся из канала — проверяем, подписался ли.
  useEffect(() => {
    if (state !== 'show') return
    const onVis = () => {
      if (document.visibilityState !== 'visible' || !clicked.current) return
      checkSubscription('click').then((r) => {
        if (!r?.updates) return
        markSubscribed()
        hapticNotify('success')
        clarityEvent('channel_nudge_joined')
        showToast({ icon: 'check', text: t.thanks, sub: t.thanksSub })
        setState('gone')
      })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [state, t])

  if (state !== 'show') return null

  const open = () => {
    hapticSelect()
    clicked.current = true
    clarityEvent('channel_nudge_open')
    void checkSubscription('click')
    openTelegramLink(link.current ?? CHANNEL_URL)
  }
  const hide = () => {
    hapticSelect()
    clarityEvent('channel_nudge_hide')
    dismissNudge()
    setState('gone')
  }

  return (
    <div className="card tab-enter mx-4 mb-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/[.14] text-brand-600 dark:text-brand-300">
          <Megaphone size={20} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold leading-snug text-ink">{t.title}</div>
          <p className="mt-1 text-[13px] leading-snug text-ink-muted [text-wrap:pretty]">{t.text}</p>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-label={t.close}
          className="press-icon -mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-subtle"
        >
          <X size={17} strokeWidth={2.4} />
        </button>
      </div>
      <button
        type="button"
        onClick={open}
        className="press mt-3.5 w-full rounded-full bg-brand-500 px-3 py-2.5 text-[14px] font-bold text-white"
      >
        {t.open}
      </button>
    </div>
  )
}
