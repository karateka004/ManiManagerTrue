/**
 * Вторая копия данных — файлом приложения.
 *
 * ЗАЧЕМ. Стор и все отметки живут в localStorage, а в приложении это хранилище
 * WebView: Capacitor прямо пишет, что система может его стереть, когда на телефоне
 * мало места, и что считать его надо временным
 * (https://capacitorjs.com/docs/guides/storage). К тому же WebKit пишет localStorage
 * на диск с задержкой: приложение убили сразу после записи — её может не быть.
 * Файл в папке приложения система не трогает, и он попадает в резервную копию
 * телефона.
 *
 * КАК. Стор не меняется совсем: `Storage.setItem/removeItem` обёрнуты, и через
 * SAVE_DELAY после любой правки все наши ключи уходят одним файлом. Файла два,
 * пишем по очереди: оборвали запись — цел предыдущий.
 *
 * КТО ПРАВ при запуске — номер записи. Он лежит и в файле, и в localStorage (ставится
 * туда перед записью файла). У файла номер больше — localStorage стёрли или он
 * откатился, восстанавливаем; равен или меньше — верим localStorage.
 */

/** Файлы — через этот интерфейс: на телефоне Filesystem, в тесте память. */
export interface MirrorFiles {
  /** null — файла нет или он не читается. */
  read(name: string): Promise<string | null>
  write(name: string, text: string): Promise<void>
}

export interface Snapshot {
  rev: number
  at: number
  data: Record<string, string>
}

export const REV_KEY = 'koshel:mirror'
export const STORE_KEY = 'finance-mini-app:v1'
export const SLOTS = ['koshel-a.json', 'koshel-b.json'] as const
const SAVE_DELAY = 700

/** Наши ключи: стор и отметки. Чужое (плагины Capacitor) не трогаем. */
const ours = (key: string) => key !== REV_KEY && (key.startsWith('koshel:') || key.startsWith('finance-mini-app'))

export function parseSnapshot(text: string | null): Snapshot | null {
  if (!text) return null
  try {
    const v = JSON.parse(text) as Partial<Snapshot> | null
    if (!v || !Number.isSafeInteger(v.rev) || v.rev! < 1 || !v.data || typeof v.data !== 'object') return null
    const data: Record<string, string> = {}
    for (const [k, x] of Object.entries(v.data)) if (ours(k) && typeof x === 'string') data[k] = x
    return { rev: v.rev!, at: Number.isFinite(v.at) ? v.at! : 0, data }
  } catch {
    return null // оборванная запись
  }
}

function localRev(storage: Storage): number {
  const n = Number(storage.getItem(REV_KEY))
  return Number.isSafeInteger(n) && n > 0 ? n : 0
}

function collect(storage: Storage): Record<string, string> {
  const data: Record<string, string> = {}
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key && ours(key)) data[key] = storage.getItem(key)!
  }
  return data
}

export type RestoreResult = 'restored' | 'kept' | 'empty'

/**
 * До загрузки приложения: вернуть данные из файла, если localStorage стёрли или он
 * отстал. Восстанавливаем целиком: WebKit стирает хранилище сайта тоже целиком, и
 * смесь старых отметок с новым стором хуже любой из копий.
 */
export async function restore(files: MirrorFiles, storage: Storage): Promise<RestoreResult> {
  const found = (await Promise.all(SLOTS.map((n) => files.read(n).catch(() => null)))).map(parseSnapshot)
  const best = found.reduce<Snapshot | null>((a, b) => (b && (!a || b.rev > a.rev) ? b : a), null)
  if (!best) return 'empty'
  if (localRev(storage) >= best.rev) return 'kept'
  const old = collect(storage)
  try {
    for (const k of Object.keys(old)) storage.removeItem(k)
    for (const [k, v] of Object.entries(best.data)) storage.setItem(k, v)
    storage.setItem(REV_KEY, String(best.rev))
    return 'restored'
  } catch {
    // Не влезло (места совсем нет) — возвращаем как было, файл остаётся целым.
    for (const k of Object.keys(best.data)) storage.removeItem(k)
    for (const [k, v] of Object.entries(old)) storage.setItem(k, v)
    return 'kept'
  }
}

export interface Mirror {
  /** Дописать отложенное сейчас (приложение сворачивают). */
  flush(): Promise<void>
}

/** Следить за localStorage и писать копию. Вызывать после restore и до приложения. */
export function startMirror(files: MirrorFiles, storage: Storage, onError: (e: unknown) => void = () => {}): Mirror {
  const proto = Object.getPrototypeOf(storage) as Storage
  const { setItem, removeItem, clear } = proto
  let timer: ReturnType<typeof setTimeout> | null = null
  let dirty = false
  let writing: Promise<void> | null = null
  /** Номер и отметки последней копии: по ним видно, что хранилище стёрли на ходу. */
  let last = localRev(storage)
  let marks: Record<string, string> = {}
  let hadStore = storage.getItem(STORE_KEY) !== null

  const save = async () => {
    while (dirty) {
      dirty = false
      // Система стёрла localStorage, пока приложение спало в памяти: отметки
      // возвращаем, а копию без стора поверх полной не пишем — стор придёт со
      // следующей правкой, не придёт — его вернёт restore при запуске.
      if (last > 0 && storage.getItem(REV_KEY) === null)
        for (const [k, v] of Object.entries(marks)) if (storage.getItem(k) === null) setItem.call(storage, k, v)
      const data = collect(storage)
      if (hadStore && !(STORE_KEY in data)) return
      const rev = Math.max(last, localRev(storage)) + 1
      last = rev
      hadStore = STORE_KEY in data
      const text = JSON.stringify({ rev, at: Date.now(), data } satisfies Snapshot)
      const { [STORE_KEY]: _store, ...rest } = data
      marks = rest
      try {
        setItem.call(storage, REV_KEY, String(rev))
      } catch {
        /* нет места в localStorage — тем нужнее файл: он окажется новее */
      }
      try {
        await files.write(SLOTS[rev % 2], text)
      } catch (e) {
        // Не записалось — localStorage цел, следующая правка или сворачивание повторит.
        dirty = true
        onError(e)
        return
      }
    }
  }
  const run = () => {
    if (timer) clearTimeout(timer)
    timer = null
    // Записи строго по одной: иначе старый снимок мог бы лечь поверх нового.
    writing ??= save().finally(() => {
      writing = null
    })
    return writing
  }
  const touched = (key: string | null) => {
    if (key !== null && !ours(key)) return
    dirty = true
    timer ??= setTimeout(() => void run(), SAVE_DELAY)
  }

  proto.setItem = function (key: string, value: string) {
    setItem.call(this, key, value)
    if (this === storage) touched(String(key))
  }
  proto.removeItem = function (key: string) {
    removeItem.call(this, key)
    if (this === storage) touched(String(key))
  }
  proto.clear = function () {
    clear.call(this)
    if (this === storage) touched(null)
  }

  // Первая копия — сразу: у того, кто обновился с версии без неё, файла ещё нет.
  dirty = Object.keys(collect(storage)).length > 0
  if (dirty) timer = setTimeout(() => void run(), SAVE_DELAY)

  return { flush: async () => void (dirty || writing ? await run() : undefined) }
}
