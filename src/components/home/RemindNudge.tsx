import { BellRing } from 'lucide-react'
import { useT } from '../../lib/i18n'
import '../../lib/dict/notify'
import { useRemind } from './useRemind'

/**
 * «Напоминать вечером?» — для тех, кому бот не может написать.
 *
 * Кто открыл Кошель по ссылке и ни разу не нажимал Start в чате с ботом, не
 * получает ни одного напоминания: Telegram отвечает боту отказом. Напоминания у
 * такого человека «включены», а на деле молчат — и на второй день его никто не
 * зовёт обратно. Спрашиваем один раз, когда записи уже есть: человек видел, что
 * учёт работает, и понятно, о чём напоминать.
 *
 * Сами ответы — в useRemind: тот же вопрос задаёт костёр после первой записи.
 */
export default function RemindNudge() {
  const t = useT()
  const { done, yes, no } = useRemind()
  if (done) return null

  return (
    <div className="card tab-enter mx-4 mb-3 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500/[.14] text-brand-600 dark:text-brand-300">
          <BellRing size={20} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-bold leading-snug text-ink">{t('remind.nudge_title')}</div>
          <p className="mt-1 text-[13px] leading-snug text-ink-muted [text-wrap:pretty]">{t('remind.nudge_text')}</p>
        </div>
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={yes}
          className="press flex-[1_1_40%] rounded-full bg-brand-500 px-3 py-2.5 text-[14px] font-bold text-white"
        >
          {t('remind.nudge_yes')}
        </button>
        <button
          type="button"
          onClick={no}
          className="press flex-[1_1_40%] rounded-full bg-surface-sunken px-3 py-2.5 text-[14px] font-bold text-ink"
        >
          {t('remind.nudge_no')}
        </button>
      </div>
    </div>
  )
}
