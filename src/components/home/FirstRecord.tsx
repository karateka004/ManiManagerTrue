import { Plus, Send } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { BOT_USERNAME } from '../../lib/api'
import { hapticTap, openTelegramLink, tg } from '../../lib/telegram'
import { MASK, UNMASK, clarityEvent } from '../../lib/clarity'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Начни с одной траты',
    text: 'Какая была последняя покупка? Запиши её\u00A0— и\u00A0здесь появится картина месяца.',
    add: 'Записать первую трату',
    bot: 'Написать боту',
    botHint: 'Например: «Ушло\u00A0300 на\u00A0кофе»',
    demo: 'Посмотреть на примере',
  },
  en: {
    title: 'Start with one expense',
    text: 'What was your last purchase? Log it\u00A0— and your month starts taking shape here.',
    add: 'Log your first expense',
    bot: 'Message the bot',
    botHint: 'For example: “Spent 300 on\u00A0coffee”',
    demo: 'See an example',
  },
}

/**
 * Главная человека без единой записи (не демо и не пустой период — у тех своё
 * «пусто»). Раньше здесь была одна кнопка — «Включить демо-режим», а в демо
 * своя запись пряталась за чужими цифрами. Теперь главное действие — первая
 * трата (та же шторка, что «+» и тап по балансу); в Telegram — второй путь,
 * бот: записывать фразой проще, и пишущие боту возвращаются чаще. Демо —
 * тихой ссылкой. Ленивым чанком: нужен только новичкам, тексты — свои.
 *
 * Clarity: empty_cta, empty_bot, empty_demo — без данных. Карточка открыта
 * (в ней ничего личного), пример фразы — под маской, как всё с суммами.
 */
export default function FirstRecord({ onAdd }: { onAdd: () => void }) {
  const lang = useStore((s) => s.lang)
  const setDemoMode = useStore((s) => s.setDemoMode)
  const t = TEXT[lang === 'en' ? 'en' : 'ru']

  const add = () => {
    hapticTap()
    clarityEvent('empty_cta')
    onAdd()
  }
  const bot = () => {
    hapticTap()
    clarityEvent('empty_bot')
    openTelegramLink(`https://t.me/${BOT_USERNAME}`)
  }
  const demo = () => {
    hapticTap()
    clarityEvent('empty_demo')
    setDemoMode(true)
  }

  return (
    <div className="px-4 pb-28 pt-1">
      <div className="card tab-enter px-5 pb-3 pt-4" data-first-record {...UNMASK}>
        <h3 className="text-[17px] font-bold leading-snug text-ink">{t.title}</h3>
        <p className="mt-1 text-[14px] leading-snug text-ink-muted [text-wrap:pretty]">{t.text}</p>
        <button
          type="button"
          onClick={add}
          data-add-from="empty"
          className="press-soft mt-3.5 flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 px-2 py-3 text-[15px] font-bold leading-tight text-white"
        >
          {/* Уже 360 px — без «+»: с крупным шрифтом надпись ломалась, и он уезжал к краю. */}
          <Plus size={18} strokeWidth={2.8} className="hidden shrink-0 min-[360px]:block" aria-hidden />
          {t.add}
        </button>
        {tg.isInTelegram && (
          <>
            <button
              type="button"
              onClick={bot}
              className="press-soft mt-2.5 flex w-full items-center justify-center gap-2 rounded-full bg-surface-sunken px-4 py-3 text-[15px] font-semibold text-ink"
            >
              <Send size={16} strokeWidth={2.4} className="text-ink-muted" aria-hidden />
              {t.bot}
            </button>
            <p className="caption mt-1.5 text-balance text-center text-ink-subtle" {...MASK}>
              {t.botHint}
            </p>
          </>
        )}
        <button
          type="button"
          onClick={demo}
          className="press mx-auto mt-1.5 flex min-h-[44px] items-center px-3 text-[14px] font-semibold text-ink-subtle underline decoration-1 underline-offset-4"
        >
          {t.demo}
        </button>
      </div>
    </div>
  )
}
