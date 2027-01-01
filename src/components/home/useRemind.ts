import { useState } from 'react'
import { useStore } from '../../store/transactions'
import { BOT_USERNAME, setReminders } from '../../lib/api'
import { useT } from '../../lib/i18n'
import '../../lib/dict/notify'
import { canRequestBotWrite, hapticNotify, hapticSelect, openTelegramLink, requestBotWrite } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { markRemindAsked } from '../../lib/remindAsked'

/**
 * Ответ на «Напоминать вечером?» — общий для карточки Главной (RemindNudge) и
 * костра после первой записи (FirstRecord). «Да» — родное окно Telegram (Bot API
 * 6.9+), в старых клиентах — чат с ботом. Ждём сам ответ, сколько бы человек ни
 * читал окно: раньше через 8 с молчание считалось отказом.
 */
export function useRemind() {
  const t = useT()
  const setRemindersEnabled = useStore((s) => s.setRemindersEnabled)
  const [done, setDone] = useState(false)

  const yes = async () => {
    hapticSelect()
    if (!canRequestBotWrite()) {
      // Старый Telegram сам спросить не умеет: разрешение даёт Start в чате.
      markRemindAsked()
      setDone(true)
      showToast({ text: t('remind.open_chat') })
      openTelegramLink(`https://t.me/${BOT_USERNAME}`)
      return
    }
    const granted = await requestBotWrite()
    markRemindAsked()
    setDone(true)
    if (granted) {
      hapticNotify('success')
      setRemindersEnabled(true)
      void setReminders(true)
      showToast({ icon: 'check', text: t('remind.granted'), sub: t('remind.granted_sub') })
    } else {
      // Без разрешения напоминания не дойдут — тумблер честно выключаем. На
      // сервер не пишем: нажмёт Start в боте — напоминания оживут сами.
      setRemindersEnabled(false)
      showToast({ text: t('remind.denied'), sub: t('remind.denied_sub') })
    }
  }

  const no = () => {
    hapticSelect()
    markRemindAsked()
    setDone(true)
    setRemindersEnabled(false)
    void setReminders(false)
    // Выключение навсегда — с возможностью передумать сразу.
    showToast({ text: t('remind.off'), action: { label: t('remind.undo'), run: () => void yes() } })
  }

  return { done, yes: () => void yes(), no }
}
