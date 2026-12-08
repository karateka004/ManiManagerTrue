import { useState } from 'react'
import { Share2 } from 'lucide-react'
import { useStore, selectAllCategories } from '../store/transactions'
import { useCatName } from '../lib/i18n'
import { computeXp, levelFor } from '../lib/levels'
import { canShareToStory, hapticSelect } from '../lib/telegram'
import { showToast } from '../lib/toast'
import { clarityEvent } from '../lib/clarity'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: { share: 'Поделиться в истории', wait: 'Рисую картинку…', fail: 'Не получилось открыть историю', few: 'Пока мало записей для итогов' },
  en: { share: 'Share to story', wait: 'Drawing…', fail: 'Couldn’t open the story editor', few: 'Not enough entries for a recap yet' },
}

/**
 * «Поделиться в истории»: итоги месяца (`monthStart`) или года (`year`) картинкой
 * без сумм. Кнопки нет, где Telegram этого не умеет. Сам рисовальщик —
 * ленивый модуль (`lib/storyCard`), грузится по нажатию.
 */
export function StoryShare({ monthStart, year, className = '', dark }: { monthStart?: number; year?: number; className?: string; dark?: boolean }) {
  const lang: 'ru' | 'en' = useStore((s) => s.lang) === 'en' ? 'en' : 'ru'
  const catName = useCatName()
  const [busy, setBusy] = useState(false)
  if (!canShareToStory()) return null
  const t = TEXT[lang]

  const go = async () => {
    if (busy) return
    hapticSelect()
    setBusy(true)
    try {
      const m = await import('../lib/storyCard')
      const s = useStore.getState()
      const src = {
        transactions: s.transactions,
        categories: selectAllCategories(s),
        currency: s.currency,
        lang,
        bestStreak: Math.max(s.streak.best, s.streak.count),
        level: levelFor(computeXp(s.transactions.length, s.bonusXp)).level,
        catName,
      }
      const data = monthStart !== undefined ? m.monthStory(src, monthStart) : m.yearStory(src, year ?? new Date().getFullYear())
      if (!data) {
        showToast({ text: t.few })
        return
      }
      clarityEvent(monthStart !== undefined ? 'story_month' : 'story_year')
      if (!(await m.shareStory(data, lang))) showToast({ text: t.fail })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={go}
      aria-busy={busy || undefined}
      className={`press-soft flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[14px] font-bold ${
        dark ? 'bg-white/[.14] text-white' : 'bg-brand-500/[.14] text-brand-700 dark:text-brand-300'
      } ${busy ? 'opacity-60' : ''} ${className}`}
    >
      <Share2 size={16} strokeWidth={2.3} aria-hidden />
      {busy ? t.wait : t.share}
    </button>
  )
}
