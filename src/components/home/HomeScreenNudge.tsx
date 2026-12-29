import { useEffect, useState } from 'react'
import { Smartphone, X } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { addToHomeScreen, hapticNotify, hapticSelect, homeScreenStatus } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'
import { dismissHomeNudge, markHomeNudgeDone } from '../../lib/homeNudge'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Кошель\u00A0— на главный экран',
    text: 'Иконка рядом с остальными приложениями: записать трату\u00A0— одно касание, без поиска бота в чатах.',
    add: 'Добавить иконку',
    close: 'Скрыть',
    done: 'Иконка добавлена',
    doneSub: 'Кошель теперь на главном экране',
  },
  en: {
    title: 'Koshel on your home screen',
    text: 'An icon next to your other apps: log an expense in one tap, no digging through chats.',
    add: 'Add the icon',
    close: 'Hide',
    done: 'Icon added',
    doneSub: 'Koshel is on your home screen now',
  },
}

/**
 * «На главный экран» (Bot API 8.0). Сначала спрашиваем Telegram, стоит ли ярлык
 * и умеет ли телефон: стоит или не умеет — карточки нет и больше не будет; пока
 * ответа нет, её тоже нет (не мелькает).
 */
export default function HomeScreenNudge() {
  const lang = useStore((s) => s.lang)
  const t = TEXT[lang === 'en' ? 'en' : 'ru']
  const [state, setState] = useState<'wait' | 'show' | 'gone'>('wait')

  useEffect(() => {
    let live = true
    void homeScreenStatus().then((status) => {
      if (!live) return
      if (status === 'added' || status === 'unsupported') {
        markHomeNudgeDone()
        setState('gone')
        return
      }
      setState('show')
      clarityEvent('home_icon_show')
    })
    return () => {
      live = false
    }
  }, [])

  if (state !== 'show') return null

  const add = () => {
    hapticSelect()
    clarityEvent('home_icon_tap')
    addToHomeScreen(() => {
      markHomeNudgeDone()
      hapticNotify('success')
      clarityEvent('home_icon_added')
      showToast({ icon: 'check', text: t.done, sub: t.doneSub })
      setState('gone')
    })
  }
  const hide = () => {
    hapticSelect()
    clarityEvent('home_icon_hide')
    dismissHomeNudge()
    setState('gone')
  }

  return (
    <div className="card tab-enter mx-4 mb-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/[.14] text-brand-600 dark:text-brand-300">
          <Smartphone size={20} strokeWidth={2.2} aria-hidden />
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
        onClick={add}
        className="press mt-3.5 w-full rounded-full bg-brand-500 px-3 py-2.5 text-[14px] font-bold text-white"
      >
        {t.add}
      </button>
    </div>
  )
}
