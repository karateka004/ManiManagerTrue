import { useEffect, useState } from 'react'
import { MailCheck, X } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { BOT_USERNAME } from '../../lib/api'
import { fetchReminders, setWeekly, setWeeklyMark } from '../../lib/remindersApi'
import { useT } from '../../lib/i18n'
import '../../lib/dict/notify'
import { botCanWrite, canRequestBotWrite, hapticNotify, hapticSelect, openTelegramLink, requestBotWrite } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Присылать итог недели?',
    text: 'Раз в воскресенье\u00A0— сколько записал и на что ушло больше всего.',
    yes: 'Присылать',
    close: 'Скрыть',
    done: 'Готово\u00A0— пришлю в воскресенье',
    doneSub: 'Если за неделю будут записи хотя бы в двух днях',
    denied: 'Итог недели не включён',
  },
  en: {
    title: 'Get a weekly summary?',
    text: 'Once a week, on Sunday: how much you logged and where most of it went.',
    yes: 'Send it',
    close: 'Hide',
    done: 'Done\u00A0— see you on Sunday',
    doneSub: 'If you log entries on at least two days that week',
    denied: 'Weekly summary is off',
  },
}

/**
 * «Присылать итог недели?» (2.16) — тем, кто выключил напоминания: итог по
 * воскресеньям теперь отдельно от них. Сначала спрашиваем воркер: выбор уже есть
 * (Настройки, кнопка под отчётом в боте, другое устройство) — карточки нет и
 * больше не будет; пока ответа нет — её тоже нет (не мелькает); сеть подвела —
 * спросим в другой раз. Бот писать не может — сначала окно Telegram, как у
 * карточки напоминаний. «×» — больше не показываем.
 */
export default function NotifyNudge() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const tx = TEXT[lang === 'en' ? 'en' : 'ru']
  const [state, setState] = useState<'wait' | 'show' | 'busy' | 'gone'>('wait')

  useEffect(() => {
    let live = true
    void fetchReminders().then((r) => {
      if (!live) return
      if (!r || r.weekly !== null) {
        if (r) setWeeklyMark(r.weekly ? '1' : '0')
        setState('gone')
        return
      }
      setState('show')
      clarityEvent('notify_nudge_show')
    })
    return () => {
      live = false
    }
  }, [])

  if (state === 'wait' || state === 'gone') return null
  const busy = state === 'busy'

  const yes = async () => {
    if (busy) return
    hapticSelect()
    clarityEvent('notify_nudge_yes')
    if (!botCanWrite() && !canRequestBotWrite()) {
      // Старый Telegram сам спросить не умеет: разрешение даёт Start в чате.
      // Итог включаем сразу — пойдёт, как только бот сможет писать. Метка — по
      // ответу сервера: не сохранилось — карточка спросит снова в другой раз.
      setState('gone')
      void setWeekly(true).then((ok) => ok && setWeeklyMark('1'))
      showToast({ text: t('remind.open_chat') })
      openTelegramLink(`https://t.me/${BOT_USERNAME}`)
      return
    }
    setState('busy')
    if (!(await requestBotWrite())) {
      // Не дал боту писать — это ответ: не переспрашиваем (включить — в Настройках).
      setWeeklyMark('x')
      setState('gone')
      showToast({ text: tx.denied, sub: t('remind.denied_settings_sub') })
      return
    }
    if (await setWeekly(true)) {
      setWeeklyMark('1')
      setState('gone')
      hapticNotify('success')
      showToast({ icon: 'check', text: tx.done, sub: tx.doneSub })
    } else {
      setState('show')
      hapticNotify('error')
      showToast({ text: t('settings.save_failed'), sub: t('settings.save_failed_sub') })
    }
  }
  const hide = () => {
    if (busy) return
    hapticSelect()
    clarityEvent('notify_nudge_hide')
    setWeeklyMark('x')
    setState('gone')
  }

  return (
    <div className="card tab-enter mx-4 mb-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/[.14] text-brand-600 dark:text-brand-300">
          <MailCheck size={20} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold leading-snug text-ink">{tx.title}</div>
          <p className="mt-1 text-[13px] leading-snug text-ink-muted [text-wrap:pretty]">{tx.text}</p>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-label={tx.close}
          className="press-icon -mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-subtle"
        >
          <X size={17} strokeWidth={2.4} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => void yes()}
        disabled={busy}
        aria-busy={busy || undefined}
        className="press mt-3.5 flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-3 py-2.5 text-[14px] font-bold text-white disabled:opacity-80"
      >
        {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
        {tx.yes}
      </button>
    </div>
  )
}
