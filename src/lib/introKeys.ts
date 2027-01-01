/**
 * Версия приложения и ключи localStorage первого запуска и «Что нового».
 * Отдельным крошечным модулем: их читают стартовый чанк и первая трата, а
 * whatsnew.ts с полной историей обновлений (~25 КБ текста) должен оставаться
 * в ленивых чанках — нужен только в Профиле.
 */

/** Версия (semver). Поднимай при заметном релизе вместе с записью в RELEASES (lib/whatsnew.ts) и номером в RELEASE_VERSIONS (lib/releaseVersions.ts). */
export const APP_VERSION = '3.6.0'

export const ONBOARDED_KEY = 'koshel:onboarded'
export const VERSION_KEY = 'koshel:lastVersion'
/** Новичок уже трогал приложение (стор сохранён), но ещё ничего не записал: `{"v":4,"s":1}`. До 3.6 — шаг обучения. */
export const QS_KEY = 'koshel:qs'
/** Событие окна: показать карточку первой траты (Настройки → App → Главная). */
export const TOUR_EVENT = 'koshel:tour'
