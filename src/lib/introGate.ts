import { APP_VERSION, ONBOARDED_KEY, QS_KEY, VERSION_KEY } from './introKeys'
import { useStore } from '../store/transactions'
import { tg } from './telegram'

/**
 * Первый запуск. Отдельного «обучения» с окнами больше нет (3.6): новичок сразу
 * на Главной, где карточка-костёр спрашивает про последнюю трату
 * (home/FirstRecord). Здесь — кто новичок, ответило ли облако и чья запись —
 * первая. Модуль в стартовом чанке: без текстов и без сети.
 */

/** Ключ persist-стора (см. store/transactions.ts) — признак, что приложением уже пользовались. */
const STORE_KEY = 'finance-mini-app:v1'

/** Начал и не записал: стор уже есть (открывал вкладки, шторку), а записей нет — всё ещё новичок. */
function unfinished(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(QS_KEY) ?? 'null') as { s?: unknown } | null
    return !!v && typeof v.s === 'number' && v.s >= 1 && useStore.getState().transactions.length === 0
  } catch {
    return false
  }
}

function detect(): boolean {
  try {
    if (localStorage.getItem(ONBOARDED_KEY)) return false
    const hasUsedApp = !!localStorage.getItem(STORE_KEY)
    // Первый запуск на этом устройстве: всё, что вышло до него, — не новость
    // (иначе Профиль новичка показывал «Обновления 81»). Отказ записи не должен
    // отменить остальное.
    if (!hasUsedApp && !localStorage.getItem(VERSION_KEY)) {
      try {
        localStorage.setItem(VERSION_KEY, APP_VERSION)
      } catch {
        /* нет места — счётчик обновлений покажется, не страшно */
      }
    }
    resumed = hasUsedApp && unfinished()
    return !hasUsedApp || resumed
  } catch {
    return false
  }
}

let resumed = false
let fresh: boolean | undefined
/**
 * Новичок ли это — решается один раз за запуск, до первой записи стора на диск
 * (сохранённый стор = «уже пользовался»). От этого зависит только воронка
 * первых шагов: карточку первой траты видит каждый, у кого записей нет.
 */
export function newcomer(): boolean {
  return (fresh ??= detect())
}

/** Записи приехали из облака или файла — человек здесь не впервые: в воронку дальше не идёт. */
export function notNewcomer() {
  fresh = false
}

/** Первое касание новичка: дальше стор сохраняется, но до записи он всё ещё новичок. */
export function keepNewcomer() {
  if (!newcomer()) return
  try {
    if (!localStorage.getItem(ONBOARDED_KEY)) localStorage.setItem(QS_KEY, '{"v":4,"s":1}')
  } catch {
    /* приватный режим */
  }
}

/** Знакомство позади: есть запись (или человек не новичок вовсе). */
export function markOnboarded() {
  try {
    localStorage.removeItem(QS_KEY)
    if (localStorage.getItem(ONBOARDED_KEY) !== '1') localStorage.setItem(ONBOARDED_KEY, '1')
  } catch {
    /* приватный режим */
  }
}

/**
 * Показать карточку первой траты самому, у любого: `?startapp=tour` в боте или
 * `?tour=1` в браузере. В воронку не идёт.
 */
export function tourForced(): boolean {
  try {
    if (new URLSearchParams(location.search).get('tour') === '1') return true
  } catch {
    /* нет адреса — не браузер */
  }
  return tg.startParam === 'tour'
}

/* ------------------------------------------------------------------ */

/** Событие окна: облако ответило (или его нет) — пустой стор и правда пуст. */
export const CLOUD_EVENT = 'koshel:cloud'
let cloudIn = false
export const cloudAnswered = () => cloudIn
/** Запрос кончился (хоть ошибкой) — вопрос можно показывать. */
export function markCloudAnswered() {
  cloudIn = true
  dispatchEvent(new Event(CLOUD_EVENT))
}

let known = false
/** Знаем наверняка, лежит ли в облаке копия: сбой сети — не ответ. По этому решает воронка. */
export const cloudKnown = () => known
/** `records` — сколько записей в облаке; `copy` — есть ли там копия вообще. */
export function markCloudKnown(records: number, copy: boolean) {
  newcomer()
  // Копия есть, а человек на этом телефоне впервые — он здесь не новичок.
  if (records > 0 || (copy && !resumed)) notNewcomer()
  known = true
  dispatchEvent(new Event(CLOUD_EVENT))
}

/**
 * Первая запись и показ по просьбе. Обычные поля, а не состояние: шторка ставит
 * `saved` сразу после записи в стор, а карточка читает его при перерисовке от
 * той же записи — так пришедшее из облака не принять за своё.
 */
export const camp = {
  /** id первой записи из шторки. */
  saved: null as string | null,
  /** Шторка записи открыта: огонь ждёт, пока она уедет. */
  sheet: false,
  /** Показываем по просьбе (ссылка, Настройки) человеку, у которого записи есть. */
  replay: false,
}
