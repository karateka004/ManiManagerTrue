import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/transactions'
import { prefersReducedMotion } from '../../lib/fx'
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
      // Категории целиком не видны — подкручиваем форму к ним. Клавиатуру не трогаем: уезжая
      // сама, она подставляла под палец категорию вместо следующей цифры.
      const form = sheet.querySelector<HTMLElement>('[data-tour="form"]')
      const cats = form?.querySelector('[data-tour="categories"]')
      if (form && cats) form.scrollBy({ top: cats.getBoundingClientRect().top - form.getBoundingClientRect().top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
    return () => {
      delete sheet.dataset.hint
    }
  }, [step])

  return (
    <div ref={root} className="sh" data-sheet-hint={step} {...UNMASK}>
      <span className="sh-cat" aria-hidden />
      <p aria-live="polite">
        <span key={step}>
          {step !== 'save' ? (
            t[kind][step === 'amount' ? 0 : 1]
          ) : keypad ? (
            // «Галочка» — то, что видно; диктор зовёт эту кнопку «Записать».
            <>
              <span aria-hidden>{t.save}</span>
              <span className="sr-only">{t.wide}</span>
            </>
          ) : (
            t.wide
          )}
        </span>
      </p>
    </div>
  )
}
