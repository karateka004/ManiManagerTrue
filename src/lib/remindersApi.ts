/**
 * Выбор уведомлений на сервере (воркер `/reminders`): чтение и итог недели.
 * Отдельно от api.ts: нужно только ленивым экранам (Настройки, обучение, карточка
 * на Главной), а api.ts целиком в стартовом чанке.
 */
import { isBackendConfigured, post } from './api'
import { tg } from './telegram'
import { WEEKLY_KEY } from './notifyNudge'

/** Последний известный выбор итога недели на устройстве (см. notifyNudge.ts). */
export function setWeeklyMark(v: '1' | '0' | 'x'): void {
  try {
    localStorage.setItem(WEEKLY_KEY, v)
  } catch {
    /* приватный режим */
  }
}


/** Последний известный здесь выбранный час напоминаний (`koshel:remHour`); null — «вечером, 18–21». */
const HOUR_KEY = 'koshel:remHour'
export function hourMark(): number | null {
  try {
    const v = Number(localStorage.getItem(HOUR_KEY))
    return Number.isInteger(v) && v >= 7 && v <= 23 ? v : null
  } catch {
    return null
  }
}
export function setHourMark(hour: number | null): void {
  try {
    if (hour === null) localStorage.removeItem(HOUR_KEY)
    else localStorage.setItem(HOUR_KEY, String(hour))
  } catch {
    /* приватный режим */
  }
}

/**
 * Час напоминаний (2.16): 7–23 по местному времени, null — как раньше, вечером в
 * окне 18–21. В этот же час по воскресеньям приходит итог недели. false — не
 * принято (нет сети, воркер до 2.16 вернёт ответ без `hour`).
 */
export async function setReminderHour(hour: number | null): Promise<boolean> {
  if (!isBackendConfigured() || !tg.initData) return false
  try {
    const res = await post('/reminders', { initData: tg.initData, hour })
    return res?.ok === true && 'hour' in res && res.hour === hour
  } catch {
    return false
  }
}

/**
 * Итог недели (2.16) — отдельно от напоминаний: по воскресеньям бот пришлёт его
 * и при выключенных (`weekly:<id>` в воркере). `reminders` — заодно выбор
 * напоминаний (обучение: «Только итог недели»). false — не принято: нет сети
 * или воркер до 2.16 (он поля не знает и `weekly` в ответе не вернёт).
 */
export async function setWeekly(weekly: boolean, reminders?: boolean): Promise<boolean> {
  if (!isBackendConfigured() || !tg.initData) return false
  try {
    const res = await post('/reminders', { initData: tg.initData, weekly, enabled: reminders })
    return res?.ok === true && res.weekly === weekly
  } catch {
    return false
  }
}

/**
 * Включены ли напоминания на сервере. Их можно выключить и в боте (/reminders,
 * кнопка под напоминанием), поэтому тумблер в Настройках сверяется с сервером, а
 * не верит устройству. null — узнать не получилось (вне Telegram, нет сети).
 * `weekly` — явный выбор итога недели (2.16; кнопка под отчётом тоже его пишет),
 * null — выбора нет: итог идёт вместе с напоминаниями.
 */
export async function fetchReminders(): Promise<{ enabled: boolean; weekly: boolean | null; hour: number | null } | null> {
  if (!isBackendConfigured() || !tg.initData) return null
  try {
    // Чтение — отдельным путём. Воркер до 2.2 понимал «/reminders без enabled»
    // как «выключить»: при откате воркера каждое открытие Настроек молча
    // выключало бы напоминания. Старый воркер на этот путь ответит 404 — и
    // тумблер просто останется как есть.
    const res = await post('/reminders/get', { initData: tg.initData })
    if (res?.ok !== true || typeof res.enabled !== 'boolean') return null
    const hour = typeof res.hour === 'number' && Number.isInteger(res.hour) ? res.hour : null
    return { enabled: res.enabled, weekly: typeof res.weekly === 'boolean' ? res.weekly : null, hour }
  } catch {
    return null
  }
}
