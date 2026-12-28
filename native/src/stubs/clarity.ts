/**
 * Clarity в приложении из магазина нет: vite.config.ts подставляет этот файл вместо
 * src/lib/clarity.ts. Те же имена (сверяет test/стыки — tsc, см. check внизу),
 * действий никаких.
 */
export const CLARITY_ID: string = ''
export const MASK = {} as { 'data-clarity-mask'?: 'true' }
export const UNMASK = {} as { 'data-clarity-unmask'?: 'true' }
export const clarityAvailable = (): boolean => false
export const clarityAllowed = (): boolean => false
export const startClarity = (): void => {}
export const addOrigin = (): string => 'other'
export const clarityEvent = (_name: string): void => {}
export const clarityTag = (_key: string, _value: string): void => {}
export const clarityKeep = (_reason: string): void => {}
export const setClarityAllowed = (_on: boolean): void => {}

/** Появится в настоящем модуле новое имя — здесь будет ошибка типов, а не падение на телефоне. */
type Missing = Exclude<keyof typeof import('../../../src/lib/clarity'), keyof typeof import('./clarity')>
export type Check = Missing extends never ? true : { нет_в_заглушке: Missing }
const ok: Check = true
void ok
