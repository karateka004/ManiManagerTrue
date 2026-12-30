import { memo } from 'react'
import { useCatName } from '../../lib/i18n'
import { hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { selectFinds } from '../../store/analytics'
import type { BlockProps } from './block'
import { says } from './say'

const useSay = says({
  ru: {
    title: 'Спроси Кошель',
    why: 'Почему в категории «{name}» ушло больше обычного?',
    save: 'Где мне сэкономить в этом месяце?',
    per_day: 'Сколько можно тратить в день до конца месяца?',
    compare: 'Сравни этот месяц с прошлым',
    weekend: 'Как тратить меньше по выходным?',
  },
  en: {
    title: 'Ask Koshel',
    why: 'Why is “{name}” higher than usual?',
    save: 'Where can I save this month?',
    per_day: 'How much can I spend per day until month end?',
    compare: 'Compare this month with the last one',
    weekend: 'How do I spend less on weekends?',
  },
})

/**
 * «Спроси Кошель» — готовые вопросы по своим цифрам, лентой вбок. Нажатие
 * открывает ассистента и сразу спрашивает.
 */
export const AskBlock = memo(function AskBlock({ o, data, period, on }: BlockProps) {
  const t = useSay()
  const catName = useCatName()
  // Ассистент отвечает про текущий месяц. Вопрос о всплеске категории — только
  // когда и экран показывает текущий месяц: всплеск прошлой недели он не видит.
  const current = period.mode === 'month' && !o.complete
  const questions: string[] = []
  const spike = current ? o.insights.find((i) => i.kind === 'spike') : undefined
  if (spike && 'categoryId' in spike) questions.push(t('why', { name: catName(spike.categoryId, spike.name) }))
  // Про выходные уже сказала находка — второй раз тем же не беспокоим.
  if (o.insights.some((i) => i.kind === 'weekend') && !selectFinds(data).some((f) => f.kind === 'weekend')) questions.push(t('weekend'))
  questions.push(t('save'), current ? t('per_day') : t('compare'))

  return (
    <section className="an-block" data-an="ask">
      <h2 className="an-h">{t('title')}</h2>
      <div data-swipe-ignore className="an-asks mt-3 flex gap-2.5 overflow-x-auto px-5 pb-1">
        {questions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              hapticTap()
              on.ask(q)
            }}
            className="an-ask press-soft flex w-[196px] items-start shrink-0 rounded-[22px] px-4 py-3.5 text-left text-[15px] font-bold leading-snug text-ink"
            {...MASK}
          >
            {q}
          </button>
        ))}
      </div>
    </section>
  )
})
