import { startTransition, useEffect, useState } from 'react'
import { afterFrame } from '../../lib/afterFrame'

/** Строка списка ниже не бывает (строки Магазина и Титулов — 64 px) — с запасом. */
const ROW_PX = 58
/** Шапка экрана и заголовок первой группы. */
const HEAD_PX = 110
/** Столько строк добавляется за один заход: монтаж и раскладка влезают в кадр-другой. */
const STEP = 8

/**
 * Сколько строк рисовать сейчас — для экранов-списков (Магазин, Титулы).
 *
 * Экран открывается с начала, и видно столько строк, сколько влезает в окно. Они
 * стоят на месте с первого кадра, а то, что ниже экрана, дорисовывается следом
 * порциями: раньше тридцать строк с превью монтировались одной задачей, и
 * нажатие ждало её целиком. Порция ничего не двигает — она под краем экрана.
 */
export function useRowsInSteps(total: number): number {
  const [n, setN] = useState(() => {
    const first = Math.ceil(Math.max(0, window.innerHeight - HEAD_PX) / ROW_PX)
    return first < total ? first : Infinity
  })
  useEffect(() => {
    if (n === Infinity) return
    // Дошли до конца — потолок снят: другой вид в Магазине длиннее, и его строки
    // должны встать сразу.
    return afterFrame(() => startTransition(() => setN(n + STEP < total ? n + STEP : Infinity)))
  }, [n, total])
  return n
}
