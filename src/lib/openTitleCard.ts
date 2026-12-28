import { useStore } from '../store/transactions'
import { tg } from './telegram'

/**
 * Показывать ли «Показать другу»: только в Telegram (без id не построить ссылку)
 * и тому, у кого есть хоть одна запись.
 */
export const canOpenTitleCard = (): boolean => !!tg.initData && !!tg.user && useStore.getState().transactions.length > 0

/**
 * Открыть «Карточку титула» — ТОЛЬКО по касанию человека, сама она не всплывает.
 * Без `titleId` — надетый титул, а если его нет — имя уровня.
 */
export function openTitleCard(titleId?: string): void {
  // Слушает App: поднимает шторку поверх всего.
  window.dispatchEvent(new CustomEvent('koshel:title-card', { detail: titleId }))
}
