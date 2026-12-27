import type { Lang } from './i18n'

/** Число с разрядами на языке интерфейса: «8 890» и «8,890». */
export const fmtNum = (lang: Lang, n: number): string => n.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU')
