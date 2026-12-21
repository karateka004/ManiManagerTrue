/**
 * Версия приложения и ключи localStorage быстрого старта и «Что нового».
 * Отдельным крошечным модулем: их читают стартовый чанк и быстрый старт, а
 * whatsnew.ts с полной историей обновлений (~25 КБ текста) должен оставаться
 * в ленивых чанках — нужен только в Профиле.
 */

/** Версия (semver). Поднимай при заметном релизе вместе с записью в RELEASES (lib/whatsnew.ts) и номером в RELEASE_VERSIONS (lib/releaseVersions.ts). */
export const APP_VERSION = '2.18.0'

export const ONBOARDED_KEY = 'koshel:onboarded'
export const VERSION_KEY = 'koshel:lastVersion'
/**
 * Незаконченный быстрый старт: шаг и id записанных в нём операций. Кто закрыл
 * приложение посреди быстрого старта (а не крестиком), при следующем входе
 * продолжает с того же шага, а не попадает на пустую Главную навсегда.
 */
export const QS_KEY = 'koshel:qs'
/** Обучение пройдено до конца — повторно его не предлагаем. */
export const TOUR_DONE_KEY = 'koshel:tourDone'
/** Повторные предложения обучения: сколько раз и в какой день последний раз. */
export const TOUR_ASK_KEY = 'koshel:tourAsk'
/** Событие окна: пройти обучение заново (Настройки → App). */
export const TOUR_EVENT = 'koshel:tour'
