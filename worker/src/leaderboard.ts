/**
 * Рейтинг: чистые расчёты — уровень, потолок опыта, очки недели, места и соседи.
 * Хранение и маршруты (`/profile`, `/leaderboard`, сборка кроном) — в index.ts.
 *
 * ЧЬЯ НЕДЕЛЯ ИДЁТ
 *
 * Неделя у каждого своя, местная: понедельник во Владивостоке начинается на семь
 * часов раньше московского. Очки человека считаются по ЕГО поясу (tz из метаданных
 * облака, нет — МСК) и лежат с номером недели (`wk`/`wp`). Доску собираем для
 * СМОТРЯЩЕГО: показываем неделю, которая идёт у него (`tz` из запроса) — ту же, что
 * на карточке «Неделя» в приложении. Новая доска открывается ему в его полночь
 * понедельника. Кто к этому времени уже живёт в следующей неделе, для него стоит с
 * очками прошлой (`wq`), а не пропадает; у кого неделя ещё старая — на новой доске
 * его пока нет.
 */
import { LEVEL_MIN_XP, XP_ADVENT, XP_ALL_QUESTS, XP_PER_REFERRAL, XP_PER_TRANSACTION, XP_WEEK } from '../../shared/xp'
import { weekNo, weekPoints, weekStart } from '../../shared/week'

/**
 * Публичная карточка участника для таблицы лидеров.
 * Лежит в метаданных `lb:<id>`; общий ключ `leaderboard` — map `{ [id]: LeaderEntry }`.
 * Финансовые данные сюда НЕ попадают — только геймификация (XP/уровень и т.п.).
 */
export interface LeaderEntry {
  id: number
  name: string
  username?: string
  xp: number
  level: number
  /** ID надетой косметики (каталог на клиенте; здесь — просто строки). */
  title?: string
  frame?: string
  accent?: string
  ops: number
  coins: number
  streakBest: number
  /** Сколько друзей пригласил (для рейтинга по рефералам). */
  refs: number
  /** epoch ms последнего обновления */
  at: number
  /**
   * epoch ms первого запуска. Профиль уходит при КАЖДОМ старте, поэтому здесь
   * дата регистрации точнее, чем в метаданных `data:` (те появляются только
   * после первой синхронизации). Проставляется один раз и больше не меняется.
   */
  firstSeen?: number
  /** firstSeen — оценка (запись существовала до появления поля). */
  fsx?: 1
  /**
   * Метка рекламной ссылки, по которой человек впервые открыл приложение
   * (sources.ts). Только для аналитики — в публичный рейтинг не уходит.
   */
  src?: string
  /**
   * Дни запусков приложения: маска и день её нулевого бита (days.ts). По ним
   * считается честное удержание D1…D30. Только для аналитики.
   */
  vm?: string
  vd?: number
  /** Последняя неделя с записями (номер, shared/week.ts), её очки и очки недели перед ней. */
  wk?: number
  wp?: number
  wq?: number
}

/** Уровень считаем из XP сами, а не берём из тела запроса. */
export function levelForXp(xp: number): number {
  let level = 1
  for (let i = 0; i < LEVEL_MIN_XP.length; i++) if (xp >= LEVEL_MIN_XP[i]) level = i + 1
  return level
}

/* ---------- Потолок опыта ---------- */

/**
 * Запас на XP от ежедневной серии (src/lib/streak.ts: 2 XP в день плюс 20/40/100
 * на рубежах 7/14/30). Величина не фиксированная — она копится со временем: кто
 * раз в месяц пропускает день, берёт рубежи заново, а рекорд серии не растёт.
 * Дороже всего выходит серия ровно в 30 дней: 220 XP, 7,4 за день. Поэтому считаем
 * по дням записи (или по рекорду, если он больше: дни бывают и без записи) с
 * множителем 4 — 8 XP за день. По одному рекорду потолок резал честного месяцев
 * через восемь. Слагаемое 600 — запас на дни без записи и на игрока, у которого
 * рекорд ещё нулевой. Потолок обязан быть щедрым: заниженный отнимает прогресс у
 * честного человека, а это хуже, чем оставить накрутчику немного простора.
 */
const XP_PER_STREAK_DAY = 2
const STREAK_REBUILD_FACTOR = 4
const XP_STREAK_BASE = 600
/**
 * Запас на операции, записанные ПОСЛЕ последней выгрузки в облако: профиль
 * уходит при запуске, а блоб мог отстать на несколько записей. Потолок не должен
 * задевать честного человека, поэтому небольшой люфт закладываем намеренно.
 */
const XP_GRACE = 30 * XP_PER_TRANSACTION
/**
 * Опыт недель — не больше этого на одну запись: дороже всего выходит ровно 20
 * (3 дня + испытание = 60 XP за три записи). Без этого пустой аккаунт набирал бы
 * по 130 XP в неделю, ничего не записывая.
 */
const XP_WEEK_PER_RECORD = 20

export interface XpFacts {
  /** Операции, которые дают опыт (без импорта, созданного с WEEK_FROM). */
  xpOps: number
  refs: number
  streakBest: number
  /** Дни записи за всё время, вместе с записями бота. */
  days?: number
  /** Сколько недель «Недели» началось, вместе с идущей. */
  weeks: number
}

/** Больше этого честный человек набрать не мог: операции, друзья, задания, адвент, серия, недели и запас. */
export function xpCeiling(f: XpFacts): number {
  return (
    f.xpOps * XP_PER_TRANSACTION +
    f.refs * XP_PER_REFERRAL +
    XP_ALL_QUESTS +
    XP_ADVENT +
    Math.max(f.streakBest, f.days ?? 0) * XP_PER_STREAK_DAY * STREAK_REBUILD_FACTOR +
    XP_STREAK_BASE +
    Math.min(Math.max(0, f.weeks) * XP_WEEK, f.xpOps * XP_WEEK_PER_RECORD) +
    XP_GRACE
  )
}

/* ---------- Очки недели ---------- */

export interface WeekSlice {
  wk?: number
  wp?: number
  wq?: number
}

/**
 * Неделя для карточки рейтинга: дни из карточки облака (`wk`/`wc`, их считает
 * buildUserCard по самому блобу — числу из запроса не верим) плюс записи боту,
 * которые ещё ждут в очереди.
 *
 * Двойного счёта нет: приложение забирает очередь целиком и по порядку, поэтому
 * всё, что не новее последней записи бота в блобе (`bt`), в нём уже лежит, даже
 * если подтверждение приёма потерялось.
 *
 * Очки одной недели не убывают (как и XP): удалённая запись или отставшее облако
 * не роняют место.
 */
export function weekSlice(
  card: { wk?: number; wc?: string; bt?: number } | undefined,
  queue: readonly { at?: number; imp?: 1 }[],
  prev: WeekSlice | undefined,
  dayOf: (ms: number) => number,
  now: number,
): WeekSlice {
  const current = weekNo(dayOf(now))
  const kept: WeekSlice = typeof prev?.wk === 'number' ? { wk: prev.wk, wp: prev.wp, wq: prev.wq } : {}
  if (current < 0) return kept

  const counts = card?.wk === current ? cardCounts(card.wc) : [0, 0, 0, 0, 0, 0, 0]
  const start = weekStart(current)
  for (const e of queue) {
    if (e.imp || typeof e.at !== 'number' || e.at <= (card?.bt ?? 0)) continue
    const i = dayOf(e.at) - start
    if (i >= 0 && i < 7) counts[i]++
  }
  let wk = current
  let wp = weekPoints(counts)
  if (wp === 0) {
    // На этой неделе записей нет — остаётся прошлая: она ещё нужна тем, у кого не кончилась.
    if (typeof card?.wk !== 'number' || card.wk > current) return kept
    wk = card.wk
    wp = weekPoints(cardCounts(card.wc))
  }
  if (kept.wk !== undefined && kept.wk > wk) return kept
  const wq = kept.wk === wk ? kept.wq : kept.wk === wk - 1 ? kept.wp : undefined
  return { wk, wp: Math.max(wp, kept.wk === wk ? (kept.wp ?? 0) : 0), ...(wq ? { wq } : {}) }
}

/** Семь цифр карточки (записей в день, до пяти) → числа. */
function cardCounts(wc: string | undefined): number[] {
  const s = typeof wc === 'string' && /^[0-5]{7}$/.test(wc) ? wc : '0000000'
  return [...s].map(Number)
}

/** Очки человека за неделю `week` (0 — не записывал или его неделя ещё не началась). */
export function pointsIn(e: WeekSlice, week: number): number {
  const v = e.wk === week ? e.wp : e.wk === week + 1 ? e.wq : 0
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
}

/* ---------- Доски ---------- */

/** Сколько строк отдаём сверху и сколько соседей с каждой стороны у тех, кто ниже. */
export const TOP = 100
const NEAR = 2

export type PublicEntry = Pick<
  LeaderEntry,
  'id' | 'name' | 'xp' | 'level' | 'title' | 'frame' | 'accent' | 'ops' | 'coins' | 'streakBest' | 'refs' | 'wp'
> & { rank: number }

export interface Board {
  top: PublicEntry[]
  /** Своя строка; same — сколько человек делят это место (с самим собой). */
  me: (PublicEntry & { same: number }) | null
  /** Ты и по двое выше и ниже — только тем, кто не попал в top. */
  near?: PublicEntry[]
}

/**
 * Карточка для чужих глаз — перечислением полей: рейтинг видят все участники.
 * Метка источника, дни визитов и дата прихода нужны только аналитике владельца;
 * `username` и `at` (время последнего захода) клиент не рисует, а по @username
 * человека можно найти в Telegram напрямую. `id` оставляем: по нему клиент помечает
 * строку «· ты». Уровень — из опыта: в карточке, записанной до 30 уровней, он
 * остался прежним десятым.
 */
function publicEntry(e: LeaderEntry, rank: number, wp?: number): PublicEntry {
  return {
    rank,
    id: e.id,
    name: e.name,
    xp: e.xp,
    level: levelForXp(e.xp),
    title: e.title,
    frame: e.frame,
    accent: e.accent,
    ops: e.ops,
    coins: e.coins,
    streakBest: e.streakBest,
    refs: e.refs,
    ...(wp !== undefined ? { wp } : {}),
  }
}

/**
 * Доска: топ, своя строка и соседи. Места общие при равном счёте (1, 1, 3): порядок
 * среди равных нужен только списку, чтобы он не прыгал.
 */
function board(entries: LeaderEntry[], myId: string, value: (e: LeaderEntry) => number, showPoints: boolean): Board {
  const rows = entries
    .map((e) => ({ e, v: value(e) }))
    .sort((a, b) => b.v - a.v || b.e.xp - a.e.xp || b.e.ops - a.e.ops || (a.e.at ?? 0) - (b.e.at ?? 0))
  const ranks: number[] = []
  rows.forEach((r, i) => ranks.push(i > 0 && rows[i - 1].v === r.v ? ranks[i - 1] : i + 1))
  const row = (i: number) => publicEntry(rows[i].e, ranks[i], showPoints ? rows[i].v : undefined)

  const mine = rows.findIndex((r) => String(r.e.id) === myId)
  const out: Board = {
    top: rows.slice(0, TOP).map((_, i) => row(i)),
    me: mine >= 0 ? { ...row(mine), same: rows.filter((r) => r.v === rows[mine].v).length } : null,
  }
  if (mine >= TOP) {
    out.near = []
    for (let i = mine - NEAR; i <= Math.min(mine + NEAR, rows.length - 1); i++) out.near.push(row(i))
  }
  return out
}

export const xpBoard = (all: LeaderEntry[], myId: string): Board => board(all, myId, (e) => e.xp, false)
export const refsBoard = (all: LeaderEntry[], myId: string): Board => board(all, myId, (e) => e.refs ?? 0, false)
/** Доска недели — только те, кто на ней записывал. */
export const weekBoard = (all: LeaderEntry[], myId: string, week: number): Board & { total: number } => {
  const wrote = all.filter((e) => pointsIn(e, week) > 0)
  return { ...board(wrote, myId, (e) => pointsIn(e, week), true), total: wrote.length }
}
