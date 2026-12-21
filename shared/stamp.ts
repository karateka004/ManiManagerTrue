/**
 * Момент создания записи — по её id. Общий код приложения и воркера.
 *
 * Хвост id — Date.now() в base36 (cuid приложения: случайная часть + момент;
 * запись бота: случайная часть + момент сообщения). По нему облачный синк
 * узнаёт записи, сделанные после последней синхронизации, а серия записей
 * (2.16) — день, в который человек записал операцию. Формат не менять.
 */

/** Хвост — восемь знаков base36: хватит до 2059 года. */
const STAMP_LEN = 8
/** Раньше этого момента наших id не было — значит, хвост не метка времени. */
const EPOCH_MIN = Date.UTC(2020, 0, 1)

/** Когда создан объект с таким id. null — id не нашего формата (не судим по нему). */
export function createdAtOf(id: string, now = Date.now()): number | null {
  if (typeof id !== 'string' || id.length < STAMP_LEN + 1) return null
  const tail = id.slice(-STAMP_LEN)
  if (!/^[0-9a-z]+$/.test(tail)) return null
  const t = parseInt(tail, 36)
  return t >= EPOCH_MIN && t <= now + 86_400_000 ? t : null
}

/**
 * Приставка id операций из файла (CSV в Настройках и файлом боту): их момент
 * создания — момент загрузки, а не день записи, — серия и дни записей их не
 * считают ни в приложении, ни в воркере.
 */
export const IMPORT_ID_PREFIX = 'imp_'

export const isImportedId = (id: string): boolean => typeof id === 'string' && id.startsWith(IMPORT_ID_PREFIX)
