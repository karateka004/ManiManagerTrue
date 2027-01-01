import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/transactions'
import { UNMASK } from '../../lib/clarity'
import '../../styles/sheet-hint.css'

const TEXT = {
  ru: {
    expense: ['Сколько ушло?', 'На что?'],
    income: ['Сколько пришло?', 'Откуда?'],
    save: 'Готово\u00A0— жми галочку',
    wide: 'Готово\u00A0— записывай',
  },
  en: {
    expense: ['How much was it?', 'What was it for?'],
    income: ['How much came in?', 'Where from?'],
    save: 'All set\u00A0— tap the check',
    wide: 'All set\u00A0— log it',
  },
}

type Step = 'amount' | 'category' | 'save'
/** Палец замер на сумме — значит, набрал. Назад к сумме — только если стёр её. */
const SETTLE = 1000

/**
 * Подсказка первой записи: одна строка кота под карточкой суммы — чего не
 * хватает прямо сейчас. Ничего не затемняет и не запирает. Место нужной цели
 * говорит само: сетка категорий или «Записать» вздрагивают (`data-hint` на листе,
 * стили в sheet-hint.css).
 */
export function SheetHint({ amount, category, kind, keypad }: { amount: number; category: string; kind: 'expense' | 'income'; keypad: boolean }) {
  const t = TEXT[useStore((s) => (s.lang === 'en' ? 'en' : 'ru'))]
  const root = useRef<HTMLDivElement>(null)
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (amount <= 0) return setSettled(false)
    if (settled) return
    const id = window.setTimeout(() => setSettled(true), SETTLE)
    return () => clearTimeout(id)
  }, [amount, settled])
  const step: Step = amount <= 0 || !settled ? 'amount' : category ? 'save' : 'category'

  useEffect(() => {
    const sheet = root.current?.closest<HTMLElement>('[role="dialog"]')
    if (!sheet) return
    sheet.dataset.hint = step
    if (step === 'category') {
      // Низкий экран: сетка закрыта клавишами — они своё дело сделали.
      const form = sheet.querySelector('[data-tour="form"]')?.getBoundingClientRect()
      const cats = sheet.querySelector('[data-tour="categories"]')?.getBoundingClientRect()
      if (form && cats && cats.bottom > form.bottom + 8) sheet.querySelector('[data-tour="keypad"]')?.dispatchEvent(new Event('hint-fold'))
    }
    return () => {
      delete sheet.dataset.hint
    }
  }, [step])

  return (
    <div ref={root} className="sh" data-sheet-hint={step} {...UNMASK}>
      <span className="sh-cat" aria-hidden />
      <p aria-live="polite">
        <span key={step}>{step === 'save' ? (keypad ? t.save : t.wide) : t[kind][step === 'amount' ? 0 : 1]}</span>
      </p>
    </div>
  )
}
