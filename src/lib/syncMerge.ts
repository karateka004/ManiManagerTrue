/**
 * Слияние облачного синка — чистыми функциями, без стора и сети: их проверяет
 * scripts/test-sync.mjs.
 *
 * ЧТО ЗАЩИЩАЕМ. Облако — снимок всего стора. Раньше побеждал тот, кто отправил
 * последним, и записи пропадали молча: связь при запуске подвела, человек
 * записал траты, а облако тем временем обновил другой телефон; или два
 * устройства открыты одновременно и затирают друг друга.
 *
 * КАК (с 2.6). Устройство хранит ОСНОВУ — каким облако было при последней
 * синхронизации: значения настроек целиком и отпечатки (хеши) записей по id.
 * Облако изменилось без нас — сливаем три версии, как система контроля версий:
 *   - изменено только здесь — берём своё; только там — облачное;
 *   - удалено здесь, а там не трогали — удаляем; удалено там — тоже;
 *   - добавлено с обеих сторон — оставляем всё (запись бота, которую забрали
 *     оба телефона, — один раз: ключ содержимого `sameAs`);
 *   - изменено с обеих сторон: счётчики (монеты, опыт, события) складываются
 *     приращениями (разовая награда, полученная на обоих устройствах, — одна:
 *     `doubledRewards`), купленное и полученные задания объединяются, у серии дней
 *     побеждает более поздняя, у меток времени — поздняя; настройки-объекты
 *     (лимиты) сливаются по ключам; в остальном побеждает это устройство —
 *     в нём человек действовал последним.
 * Часы устройств сравниваются только в одном месте — у приложения до 2.6, где
 * основы ещё нет (`localAdditions`), и то один раз.
 */

import { createdAtOf } from '../../shared/stamp.ts'

/* ---------- Отпечатки ---------- */

/** JSON имени поля: имён немного, а canonical зовут на каждое поле каждой записи. */
const quotedKeys = new Map<string, string>()
function quotedKey(k: string): string {
  let q = quotedKeys.get(k)
  if (q === undefined) {
    q = JSON.stringify(k)
    if (quotedKeys.size < 1000) quotedKeys.set(k, q)
  }
  return q
}

/**
 * JSON с ключами по алфавиту: один и тот же объект — одна строка, в каком бы порядке ни шли поля.
 * Циклом, без цепочки filter/sort/map/join: отпечаток считается для каждой операции
 * (основа после каждой отправки), и промежуточные массивы стоили больше самих строк.
 */
export function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null'
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']'
  const o = v as Record<string, unknown>
  const keys = Object.keys(o).sort()
  let s = ''
  for (let i = 0; i < keys.length; i++) {
    const x = o[keys[i]]
    if (x === undefined) continue
    s += (s ? ',' : '') + quotedKey(keys[i]) + ':' + canonical(x)
  }
  return '{' + s + '}'
}

/** FNV-1a, 32 бита — для сравнения «менялось ли», не для защиты. */
export function hashString(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

const fingerprint = (v: unknown) => hashString(canonical(v))
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b)

/*
 * Отпечатки записей последней основы — по id и JSON записи. Основа
 * пересчитывается после каждой принятой отправки (то есть после каждой записи
 * операции) из только что разобранного снимка: объекты в нём новые, а
 * содержимое — почти всё прежнее. JSON.stringify (встроенный) в несколько раз
 * дешевле canonical с хешем: совпал JSON записи с прошлым — отпечаток тот же.
 *
 * Точно, потому что записи — данные JSON (из снимка или из стора, который сам
 * сохраняется и читается JSON): одинаковый JSON — одно и то же содержимое, а
 * значит и одинаковый canonical. Объектов с toJSON, функций и дат в них нет.
 * Удалённые записи не копятся: кэш вдвое больше списка — собираем заново.
 */
const knownPrints = new Map<string, Map<string, { json: string; fp: string }>>()

function listPrints(key: string, list: unknown[]): Record<string, string> {
  let known = knownPrints.get(key)
  if (!known) knownPrints.set(key, (known = new Map()))
  const map: Record<string, string> = {}
  let count = 0
  for (const item of list) {
    const id = (item as { id?: unknown })?.id
    if (typeof id !== 'string') continue
    count++
    const json = JSON.stringify(item)
    const hit = known.get(id)
    if (hit && hit.json === json) {
      map[id] = hit.fp
      continue
    }
    const fp = fingerprint(item)
    if (json !== undefined) known.set(id, { json, fp })
    map[id] = fp
  }
  if (known.size > 2 * count + 64) {
    const next = new Map<string, { json: string; fp: string }>()
    for (const id of Object.keys(map)) {
      const e = known.get(id)
      if (e) next.set(id, e)
    }
    knownPrints.set(key, next)
  }
  return map
}

/** Одинаковы ли две записи списка — сперва по ссылке и JSON (см. knownPrints), отпечаток не нужен. */
const sameItem = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/* ---------- Основа ---------- */

/** Списки записей с id: сливаются поштучно. Остальное — значениями целиком. */
export const LIST_KEYS = ['transactions', 'customCategories', 'goals', 'investments', 'debts', 'recurringManual'] as const

export interface SyncBase {
  /** Версия облака (выдаёт сервер), которой соответствует основа. */
  v: number
  /** Значения всего, что не списки записей (настройки, монеты, бюджеты…). */
  scalars: Record<string, unknown>
  /** Отпечатки записей по id. */
  lists: Record<string, Record<string, string>>
}

type Data = Record<string, unknown>

/** Данные стора без функций-действий. */
export function dataOf(state: object): Data {
  const out: Data = {}
  for (const [k, v] of Object.entries(state)) if (typeof v !== 'function') out[k] = v
  return out
}

export function makeBase(data: Data, v: number): SyncBase {
  const scalars: Data = {}
  const lists: Record<string, Record<string, string>> = {}
  for (const [k, val] of Object.entries(data)) {
    if ((LIST_KEYS as readonly string[]).includes(k) && Array.isArray(val)) lists[k] = listPrints(k, val)
    else scalars[k] = val
  }
  return { v, scalars, lists }
}

/** Основа из недоверенного хранилища: форма проверяется, мусор — как «основы нет». */
export function parseBase(raw: string | null): SyncBase | null {
  if (!raw) return null
  try {
    const b = JSON.parse(raw) as SyncBase
    if (!b || typeof b.v !== 'number' || !Number.isFinite(b.v) || !isPlainObject(b.scalars) || !isPlainObject(b.lists)) return null
    return b
  } catch {
    return null
  }
}

/* ---------- Слияние ---------- */

/** Списки строк: применить к облачному то, что здесь добавили и убрали относительно основы. */
function mergeStringArrays(local: string[], cloud: string[], base: string[]): string[] {
  const l = new Set(local)
  const b = new Set(base)
  const out = cloud.filter((x) => !(b.has(x) && !l.has(x)))
  for (const x of local) if (!b.has(x) && !out.includes(x)) out.push(x)
  return out
}

function isPlainObject(v: unknown): v is Data {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/** Счётчик: оба устройства прибавляли или тратили — складываем приращения. */
function counter(l: unknown, c: unknown, b: unknown): unknown {
  if (!num(l) || !num(c)) return l
  return num(b) ? Math.max(0, b + (l - b) + (c - b)) : Math.max(l, c)
}

function perKey(l: unknown, c: unknown, b: unknown, leaf: (l: unknown, c: unknown, b: unknown) => unknown): unknown {
  if (!isPlainObject(l) || !isPlainObject(c)) return l
  const base = isPlainObject(b) ? b : {}
  const out: Data = {}
  for (const k of new Set([...Object.keys(c), ...Object.keys(l)])) {
    const lv = l[k]
    const cv = c[k]
    const bv = base[k]
    const v = same(lv, cv) || same(lv, bv) ? cv : same(cv, bv) ? lv : leaf(lv, cv, bv)
    if (v !== undefined) out[k] = v
  }
  return out
}

const later = (l: unknown, c: unknown) => (num(l) && num(c) ? Math.max(l, c) : l)

/**
 * Поля, изменённые с обеих сторон, где «побеждает это устройство» было бы
 * неправдой. Остальное — своё (объекты — по ключам).
 */
const BOTH_CHANGED: Record<string, (l: unknown, c: unknown, b: unknown) => unknown> = {
  coins: counter,
  bonusXp: counter,
  events: (l, c, b) => perKey(l, c, b, counter),
  owned: (l, c, b) => strings(l, c, b),
  claimedQuests: (l, c, b) => strings(l, c, b),
  // Окошки адвента (2.12) — открытые на любом устройстве остаются открытыми.
  advent: (l, c, b) => strings(l, c, b),
  // Награды «Пути» и «Недели»: забранное на любом устройстве — забрано.
  prizes: (l, c, b) => strings(l, c, b),
  // Сколько друзей уже вознаграждено — не прибавляется, а догоняется.
  rewardedReferrals: later,
  // Когда получены награды заданий — по ключам, поздняя метка.
  questClaims: (l, c, b) => perKey(l, c, b, later),
  // Серия дня: та, что забрана позже (при равенстве — длиннее); рекорд — больший.
  streak: (l, c) => {
    const a = l as { count?: number; best?: number; lastClaim?: string | null }
    const z = c as { count?: number; best?: number; lastClaim?: string | null }
    if (!isPlainObject(a) || !isPlainObject(z)) return l
    const la = a.lastClaim ?? ''
    const lz = z.lastClaim ?? ''
    const win = la > lz ? a : lz > la ? z : (a.count ?? 0) >= (z.count ?? 0) ? a : z
    return { ...win, best: Math.max(a.best ?? 0, z.best ?? 0) }
  },
}

function strings(l: unknown, c: unknown, b: unknown): unknown {
  const isStrings = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === 'string')
  if (!isStrings(l) || !isStrings(c)) return l
  return mergeStringArrays(l, c, isStrings(b) ? b : [])
}

function mergeValue(key: string, local: unknown, cloud: unknown, base: unknown): unknown {
  if (same(local, cloud)) return cloud
  if (same(local, base)) return cloud // менялось только там
  if (same(cloud, base)) return local // менялось только здесь
  const special = BOTH_CHANGED[key]
  if (special) return special(local, cloud, base)
  // Объект настроек (лимиты по категориям, надетое) — по ключам: правка разных
  // ключей на двух устройствах сохраняется вся; одного и того же — своя.
  if (isPlainObject(local) && isPlainObject(cloud)) return perKey(local, cloud, base, (l) => l)
  return local
}

/**
 * Записи списка. Порядок — облачный; свои новые — в начало (`newFirst`, у
 * операций новые сверху) или в конец.
 */
export function mergeList<T>(
  local: T[],
  cloud: T[],
  base: Record<string, string>,
  opts: { newFirst?: boolean; sameAs?: (x: T) => string } = {},
): T[] {
  const idOf = (x: T) => (x as { id?: unknown } | null)?.id
  const localById = new Map<string, T>()
  for (const x of local) {
    const id = idOf(x)
    if (typeof id === 'string') localById.set(id, x)
  }
  const cloudIds = new Set<string>()
  const out: T[] = []
  for (const c of cloud) {
    const id = idOf(c)
    if (typeof id !== 'string') {
      out.push(c)
      continue
    }
    cloudIds.add(id)
    const l = localById.get(id)
    const b = base[id]
    if (l !== undefined) {
      // Не менялась ни здесь, ни там (почти все записи) — облачная, без отпечатков.
      if (sameItem(l, c)) {
        out.push(c)
        continue
      }
      const hl = fingerprint(l)
      // Правили только там — облачное; только здесь или с обеих сторон — своё:
      // здесь человек действовал последним.
      out.push(hl === fingerprint(c) || hl === b ? c : l)
    } else if (b !== undefined) {
      // Удалено здесь. Там не трогали — удаляем; там успели поправить — оставляем.
      if (fingerprint(c) !== b) out.push(c)
    } else out.push(c) // добавлено там
  }

  // Своё, чего в облаке нет.
  const theirsNew = new Map<string, number>()
  if (opts.sameAs) {
    for (const c of cloud) {
      const id = idOf(c)
      if (typeof id === 'string' && base[id] === undefined && !localById.has(id)) {
        const k = opts.sameAs(c)
        theirsNew.set(k, (theirsNew.get(k) ?? 0) + 1)
      }
    }
  }
  const mineNew: T[] = []
  for (const l of local) {
    const id = idOf(l)
    if (typeof id !== 'string' || cloudIds.has(id)) continue
    const b = base[id]
    if (b !== undefined) {
      // Удалено там. Здесь не трогали — удаляем; здесь поправили — оставляем.
      if (fingerprint(l) !== b) mineNew.push(l)
      continue
    }
    if (opts.sameAs) {
      // Добавлено с обеих сторон одно и то же (запись бота забрали два телефона).
      const k = opts.sameAs(l)
      const n = theirsNew.get(k) ?? 0
      if (n > 0) {
        theirsNew.set(k, n - 1)
        continue
      }
    }
    mineNew.push(l)
  }
  return opts.newFirst ? [...mineNew, ...out] : [...out, ...mineNew]
}

/** Таблицы разовых наград. Даёт вызывающий: у этого модуля нет зависимостей. */
export interface OnceRewards {
  quest: (id: string) => { xp: number; coins: number } | undefined
  streak: (count: number) => { xp: number; coins: number }
  referral: { xp: number; coins: number }
  /** Окошко адвента по ключу без ':late' (lib/advent: adventKeyGift); price — цена пропущенного. */
  advent?: (key: string) => { xp: number; coins: number; price: number } | undefined
  /** Награда «Пути» или «Недели» по ключу (lib/prizes: prizeGift). */
  prize?: (key: string) => { xp: number; coins: number } | undefined
}

/** Окошко, открытое позже своего дня (за монеты): ключ с этим хвостом. */
const ADVENT_LATE = ':late'

type StreakLike = { count?: unknown; lastClaim?: unknown }

/**
 * Разовые награды, полученные на ОБОИХ устройствах с прошлой синхронизации:
 * одно и то же задание, один и тот же день серии, одни и те же друзья. Каждая
 * сидит в обоих приращениях, и счётчик сложил бы её дважды — сколько вычесть.
 * Без нужного поля в основе — ничего не вычитаем (не знаем, что было).
 */
export function doubledRewards(local: Data, cloud: Data, base: Data, r: OnceRewards): { xp: number; coins: number } {
  let xp = 0
  let coins = 0
  const add = (v: { xp: number; coins: number } | undefined, n = 1) => {
    if (v) {
      xp += v.xp * n
      coins += v.coins * n
    }
  }
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : [])
  if (Array.isArray(base.claimedQuests)) {
    const was = new Set(ids(base.claimedQuests))
    const there = new Set(ids(cloud.claimedQuests))
    for (const id of new Set(ids(local.claimedQuests))) if (!was.has(id) && there.has(id)) add(r.quest(id))
  }
  const ls = local.streak as StreakLike | undefined
  const cs = cloud.streak as StreakLike | undefined
  const bs = base.streak as StreakLike | undefined
  if (isPlainObject(bs) && isPlainObject(ls) && isPlainObject(cs) && typeof ls.lastClaim === 'string' && num(ls.count)) {
    // Один и тот же день серии засчитан на обоих (2.16: первой записью дня). Длина
    // серии у них может разойтись (на одном уже слиты вчерашние записи бота):
    // слияние оставит длинную, лишняя — награда короткой.
    if (ls.lastClaim === cs.lastClaim && ls.lastClaim !== bs.lastClaim && num(cs.count)) {
      add(r.streak(Math.min(ls.count as number, cs.count as number)))
    }
  }
  const [lr, cr, br] = [local.rewardedReferrals, cloud.rewardedReferrals, base.rewardedReferrals]
  if (num(lr) && num(cr) && num(br) && Math.min(lr, cr) > br) add(r.referral, Math.min(lr, cr) - br)
  // Адвент: одно окошко, открытое на обоих устройствах. Подарок — один; если
  // хоть с одной стороны за него платили (пропущенное), одна оплата лишняя —
  // её возвращаем (поэтому coins бывает и отрицательным: «вычесть минус»).
  if (r.advent && Array.isArray(base.advent)) {
    const was = new Set(ids(base.advent))
    const fresh = (list: unknown) => {
      const out = new Map<string, boolean>()
      for (const k of ids(list)) {
        if (was.has(k)) continue
        const late = k.endsWith(ADVENT_LATE)
        const door = late ? k.slice(0, -ADVENT_LATE.length) : k
        out.set(door, (out.get(door) ?? false) || late)
      }
      return out
    }
    const mine = fresh(local.advent)
    const theirs = fresh(cloud.advent)
    for (const [door, lateHere] of mine) {
      if (!theirs.has(door)) continue
      const g = r.advent(door)
      if (!g) continue
      xp += g.xp
      coins += g.coins - (lateHere || theirs.get(door) ? g.price : 0)
    }
  }
  // «Путь» и «Неделя». В отличие от адвента, основа без поля — пустой список, а
  // не «не знаем»: сразу после обновления основа ещё старая, и именно тогда оба
  // телефона забирают накопленное за десять уровней.
  if (r.prize) {
    const was = new Set(ids(base.prizes))
    const there = new Set(ids(cloud.prizes))
    for (const k of new Set(ids(local.prizes))) if (!was.has(k) && there.has(k)) add(r.prize(k))
  }
  return { xp, coins }
}

/** Есть ли разовая награда (задание, окошко, «Путь», «Неделя»), полученная только здесь. */
function claimedOnlyHere(local: Data, cloud: Data, base: Data): boolean {
  return ['claimedQuests', 'advent', 'prizes'].some((k) => {
    const mine = local[k]
    if (!Array.isArray(mine)) return false
    const has = (list: unknown, id: unknown) => Array.isArray(list) && list.includes(id)
    return mine.some((id) => !has(base[k], id) && !has(cloud[k], id))
  })
}

/** Массив без дырок: у такого canonical — ровно столько значений, сколько элементов. */
function dense(x: unknown[]): boolean {
  for (let j = 0; j < x.length; j++) if (!(j in x)) return false
  return true
}

/**
 * То же, что `same(a, b)` для двух состояний, но без canonical всего стора:
 * итог слияния почти целиком состоит из тех же объектов, что облако (неменявшиеся
 * записи mergeList берёт облачными), — одинаковые ссылки не разворачиваем.
 * Точно: canonical — однозначная запись (JSON), поэтому строки состояний равны
 * тогда и только тогда, когда равны ключи и canonical каждого значения, а у
 * списков без дырок — длины и canonical каждого элемента. Дырки (в данных их не
 * бывает: canonical пишет на их месте пустоту) — сравниваем целиком, как раньше.
 */
function sameData(a: Data, b: Data): boolean {
  const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort()
  const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort()
  if (ka.length !== kb.length) return false
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] !== kb[i]) return false
    const x = a[ka[i]]
    const y = b[kb[i]]
    if (x === y) continue
    if (Array.isArray(x) && Array.isArray(y) && dense(x) && dense(y)) {
      if (x.length !== y.length) return false
      for (let j = 0; j < x.length; j++) if (x[j] !== y[j] && !same(x[j], y[j])) return false
    } else if (!same(x, y)) return false
  }
  return true
}

/**
 * Слить локальное состояние с облачным относительно основы. Возвращает итог и
 * признак «отличается от облачного» — тогда итог надо отправить. `rewards` —
 * таблицы разовых наград: без них награда с двух устройств могла задвоиться.
 */
export function mergeStates(
  local: Data,
  cloud: Data,
  base: SyncBase,
  sameAs?: (t: unknown) => string,
  rewards?: OnceRewards,
): { merged: Data; differs: boolean } {
  const merged: Data = {}
  for (const k of new Set([...Object.keys(cloud), ...Object.keys(local)])) {
    if ((LIST_KEYS as readonly string[]).includes(k) && Array.isArray(local[k]) && Array.isArray(cloud[k])) {
      merged[k] = mergeList(local[k] as unknown[], cloud[k] as unknown[], base.lists[k] ?? {}, {
        newFirst: k === 'transactions',
        sameAs: k === 'transactions' ? sameAs : undefined,
      })
    } else {
      const v = mergeValue(k, local[k], cloud[k], base.scalars[k])
      if (v !== undefined) merged[k] = v
    }
  }
  if (rewards) {
    const dup = doubledRewards(local, cloud, base.scalars, rewards)
    // Приращения обеих сторон минус задвоенное. Числа совпали — обычно это одна и та
    // же награда, и трогать нечего. Но разные награды бывают одной цены («Путь» — по
    // 20 монет за уровень, «Неделя» — по 40 опыта): здесь забрали то, чего в облаке
    // нет, — складываем и тогда, иначе одна из них пропала бы.
    const fresh = claimedOnlyHere(local, cloud, base.scalars)
    const sum = (k: string, dup: number) => {
      const [l, c, b] = [local[k], cloud[k], base.scalars[k]]
      // Обе стороны на месте (забрал и потратил поровну) — изменений не видно, не гадаем.
      if (!num(l) || !num(c) || !num(b) || (l === c && (!fresh || l === b))) return
      merged[k] = Math.max(0, l + c - b - dup)
    }
    sum('bonusXp', dup.xp)
    // Монеты — в обе стороны: задвоенный подарок вычитаем, задвоенную оплату
    // пропущенного окошка возвращаем.
    sum('coins', dup.coins)
  }
  return { merged, differs: !sameData(merged, cloud) }
}

/* ---------- Приложение до 2.6: основы нет ---------- */

// Момент создания по id — общий со стором (серия записей) и воркером. Здесь —
// реэкспорт: синк и его тест берут его отсюда. Расширение в пути — чтобы тест
// (`node scripts/test-sync.mjs`) шёл без резолвера.
export { createdAtOf }

/**
 * Без основы (первый запуск 2.6 на устройстве со старыми данными): что создано
 * здесь после `since` (метка последней отправки старого приложения) и в облаке
 * отсутствует. Грубее трёхстороннего слияния, но случается один раз.
 */
export function localAdditions<T extends { id: string }>(local: T[], cloud: T[], since: number, now = Date.now()): T[] {
  if (!Array.isArray(local) || local.length === 0) return []
  const inCloud = new Set((Array.isArray(cloud) ? cloud : []).map((x) => x?.id))
  return local.filter((x) => {
    if (!x || typeof x.id !== 'string' || inCloud.has(x.id)) return false
    const at = createdAtOf(x.id, now)
    return at !== null && at > since
  })
}

/* ---------- Запуск ---------- */

/**
 * Что делать при запуске, когда облако скачано.
 *   'push'  — облака нет или оно не менялось без нас: отправить своё;
 *   'merge' — облако изменилось без нас, основа есть: слить три версии;
 *   'adopt' — основы нет (приложение до 2.6), облако новее или здесь пусто:
 *             принять облако и вернуть свои новые записи по времени создания.
 */
export type StartupPlan = 'push' | 'merge' | 'adopt'

export function planStartup(i: {
  /** Версия облака; null — облака нет. */
  cloudAt: number | null
  cloudTx: number
  localTx: number
  /** Метка последнего снимка у приложения до 2.6. */
  localAt: number
  /** Версия, от которой ведёт основа; undefined — основы нет. */
  baseV?: number
}): StartupPlan {
  if (i.cloudAt === null) return 'push'
  // Пусто здесь, а в облаке есть операции — новое устройство или сбой загрузки,
  // а не «человек всё удалил»: принимаем облако как есть. Трёхстороннее слияние
  // тут опасно — пустота против основы выглядела бы как удаление всего.
  if (i.localTx === 0 && i.cloudTx > 0) return 'adopt'
  if (i.baseV !== undefined) return i.cloudAt === i.baseV ? 'push' : 'merge'
  return i.cloudAt > i.localAt ? 'adopt' : 'push'
}
