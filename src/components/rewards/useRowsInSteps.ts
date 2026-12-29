import { startTransition, useEffect, useState } from 'react'
import { afterFrame } from '../../lib/afterFrame'

/** Строка списка ниже не бывает (Магазин — 64 px, рейтинг — 56) — с запасом. */
const ROW_PX = 52
/** Шапка экрана и заголовок первой группы. */
const HEAD_PX = 110
/** Столько строк добавляется за один заход: монтаж и раскладка влезают в кадр-другой. */
const STEP = 8
const HEAVY_STEP = 3

/**
 * Сколько строк рисовать сейчас — для длинных списков (Магазин, рейтинг).
 *
 * Экран открывается с начала, и видно столько строк, сколько влезает в окно. Они
 * стоят на месте с первого кадра, а то, что ниже экрана, дорисовывается следом
 * порциями: раньше тридцать строк с превью монтировались одной задачей, и
 * нажатие ждало её целиком. Порция ничего не двигает — она под краем экрана.
 * Список сменили, уже прокрутив (`scrolled`, px), — сразу рисуем и до этого места:
 * короткий список сбросил бы прокрутку. Первые `heavy` строк (обложки Магазина: каждая —
 * несколько рисунков) идут порциями поменьше.
 */
export function useRowsInSteps(total: number, scrolled = 0, heavy = 0): number {
  const [n, setN] = useState(() => {
    const first = Math.ceil(Math.max(0, window.innerHeight - HEAD_PX + scrolled) / ROW_PX)
    return first < total ? first : Infinity
  })
  useEffect(() => {
    if (n === Infinity) return
    // Дошли до конца — потолок снят: другой вид в Магазине длиннее, и его строки
    // должны встать сразу.
    const step = n < heavy ? HEAVY_STEP : STEP
    return afterFrame(() => startTransition(() => setN(n + step < total ? n + step : Infinity)))
  }, [n, total, heavy])
  return n
}
