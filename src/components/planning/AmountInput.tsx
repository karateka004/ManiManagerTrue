import { useLayoutEffect, useReducer, useRef, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** Число как набрано, без пробелов: «12000», «99,5». */
  value: string
  onChange: (raw: string) => void
}

const clean = (s: string) => s.replace(/[^\d.,]/g, '')
/** «12000,5» → «12 000,5»: разряды — только у целой части. */
const group = (s: string) => s.replace(/^\d+/, (int) => int.replace(/\B(?=(\d{3})+$)/g, '\u00A0'))

/** Поле суммы: разряды встают прямо при наборе, каретка остаётся у той же цифры. */
export function AmountInput({ value, onChange, ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  /** Сколько знаков (без пробелов) было до каретки; null — правки не было. */
  const caret = useRef<number | null>(null)
  // Стёрли сам пробел — число прежнее, а каретку поставить надо.
  const [, redraw] = useReducer((n: number) => n + 1, 0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || caret.current === null) return
    let pos = 0
    for (let left = caret.current; left > 0 && pos < el.value.length; pos++) if (el.value[pos] !== '\u00A0') left--
    caret.current = null
    el.setSelectionRange(pos, pos)
  })

  return (
    <input
      autoComplete="off"
      inputMode="decimal"
      {...rest}
      ref={ref}
      type="text"
      value={group(value)}
      onChange={(e) => {
        const el = e.target
        caret.current = clean(el.value.slice(0, el.selectionStart ?? el.value.length)).length
        onChange(clean(el.value))
        redraw()
      }}
    />
  )
}
