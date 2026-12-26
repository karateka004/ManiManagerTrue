import { createContext, useContext } from 'react'

/**
 * Вкладка на экране или ждёт рядом скрытой.
 *
 * Соседние вкладки App держит отрисованными заранее: свайп сразу показывает
 * соседний экран и ведёт его за пальцем (lib/useSwipeNav). Скрытая вкладка не
 * должна вести себя как открытая — показывать «Назад» Telegram, ходить в сеть
 * «при открытии», двигать прокрутку окна. Такие эффекты смотрят сюда.
 */
export const TabActiveContext = createContext(true)

export function useTabActive(): boolean {
  return useContext(TabActiveContext)
}

/**
 * Событие на `.tab-panel`: скрытая вкладка посчитана (lib/panelWarm). До него
 * замер внутри неё раскладывал бы весь экран одной долгой задачей.
 */
export const WARM = 'koshel:warm'

/** Блоки скрытых вкладок, которые ещё ждут расчёта в простое (lib/panelWarm). */
export const waiting = new Map<HTMLElement, HTMLElement[]>()

/** Панель сейчас покажут: всё, что не успели посчитать, — открыть сразу. */
export function openBlocks(panel: HTMLElement) {
  waiting.get(panel)?.forEach((el) => (el.style.contentVisibility = ''))
  waiting.delete(panel)
}
