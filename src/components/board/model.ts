/**
 * Рейтинг: что показать из ответа сервера и своих свежих данных. Чистый расчёт
 * (тест — scripts/test-board.mjs).
 *
 * Сервер отстаёт: общий список собирается раз в пять минут, а свои записи доходят
 * до него только с синхронизацией. Поэтому своё значение — большее из двух, и если
 * оно меняет место, строка переезжает, а места соседей пересчитываются: иначе на
 * экране стояло бы «37-е место» рядом с числом, которого хватает на 35-е.
 */
import type { LeaderBoard, LeaderEntry } from '../../lib/api'
import { recordsFor } from '../../lib/levels'
import { dayPoints } from '../../../shared/week'

export type BoardKind = 'xp' | 'week' | 'refs'

export interface Player {
  e: LeaderEntry
  v: number
  /** Общее место при равном счёте (1, 1, 3). null — ниже первой сотни, а точнее не знаем. */
  rank: number | null
  me: boolean
}

export type Goal =
  /** Человека на доске ещё нет. */
  | { t: 'out'; gain: number; place: number | null }
  /** Первый: отрыв от следующего (0 — следующего нет) или с кем делит место. */
  | { t: 'lead'; same: number; next: Player | null; lead: number }
  /** Ближайший выше: сколько до него и сколько это записей (опыт). */
  | { t: 'chase'; ahead: Player; diff: number; records: number }
  /** Неделя: что даст запись прямо сейчас; place — новое место, если оно сменится. */
  | { t: 'gain'; gain: number; place: number | null; ahead: Player | null; diff: number }
  /** Неделя: за сегодня очков больше не взять. */
  | { t: 'max'; ahead: Player | null; diff: number }
  /** Ниже первой сотни, соседей сервер не прислал. */
  | { t: 'top'; diff: number }

export interface BoardView {
  kind: BoardKind
  /** Ступени подиума: место → кто на нём стоит (общие места — стопкой). */
  steps: { place: 1 | 2 | 3; players: Player[] }[]
  /** Список под подиумом: без тех, кто на нём назван (до двоих на ступени; больше — «и ещё 3», тогда все). */
  list: Player[]
  /** «Рядом с тобой» — если своя строка не видна сразу. */
  near: Player[]
  me: Player | null
  goal: Goal
}

/** Своя карточка по данным телефона: значения — что набрано, косметика — что надето сейчас. */
export interface Self {
  id: number
  name: string
  level: number
  xp: number
  title?: string
  frame?: string
  accent?: string
  /** Очки идущей недели и записей сегодня; null — доска не той недели, что на телефоне. */
  week: { points: number; today: number } | null
}

/** Своя строка до этого места видна без прокрутки — «Рядом с тобой» не нужен. */
const SEEN_ROWS = 7
/** Больше строк не рисуем: столько же присылает сервер. */
const TOP = 100

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)

export const valueOf = (kind: BoardKind, e: LeaderEntry): number => num(kind === 'xp' ? e.xp : kind === 'week' ? e.wp : e.refs)

export function buildBoard(kind: BoardKind, board: LeaderBoard, self: Self | null): BoardView {
  const mineId = self?.id ?? board.me?.id
  const all = board.top.filter((e) => e && typeof e.id === 'number')
  // Нулевые (никого не пригласил, ничего не записал) — ещё не участники доски.
  const others = all
    .filter((e) => e.id !== mineId)
    .map((e) => ({ e, v: valueOf(kind, e) }))
    .filter((o) => o.v > 0)
    .sort((a, b) => b.v - a.v)
  const server = board.me ?? all.find((e) => e.id === mineId) ?? null
  const sv = server ? valueOf(kind, server) : 0
  const local = !self ? 0 : kind === 'xp' ? num(self.xp) : kind === 'week' ? num(self.week?.points) : 0
  const v = Math.max(sv, local)

  // Соседи тех, кто ниже сотни, — с местами от сервера.
  const around = (board.near ?? [])
    .filter((e) => e && typeof e.id === 'number' && e.id !== mineId)
    .map((e) => ({ e, v: valueOf(kind, e), rank: num(e.rank) || null }))
    .filter((o) => o.v > 0)
    .sort((a, b) => b.v - a.v)
  const complete = all.length < TOP
  const last = others.length ? others[others.length - 1].v : 0

  /** Моё место с результатом x; null — по присланному не узнать. */
  const placeAt = (x: number): number | null => {
    if (complete || x >= last) return 1 + others.filter((o) => o.v > x).length
    const above = around.filter((o) => o.v > x).length
    if (!above) return null
    const next = around[above]
    return next && next.v > sv ? next.rank : (board.me?.rank ?? null)
  }

  let me: Player | null = null
  if (v > 0) {
    const e: LeaderEntry = {
      ...(server ?? { ops: 0, coins: 0, streakBest: 0, refs: 0 }),
      ...(self
        ? { id: self.id, name: server?.name || self.name, xp: Math.max(num(server?.xp), num(self.xp)), level: self.level, title: self.title, frame: self.frame, accent: self.accent }
        : (server as LeaderEntry)),
    }
    // Обогнал всех присланных соседей — точного места нет, но оно не ниже места первого из них.
    me = { e, v, rank: placeAt(v) ?? around[0]?.rank ?? board.me?.rank ?? null, me: true }
  }

  const inTop = !!me && (complete || v >= last)
  // Равный счёт — своя строка первой среди равных: место у всех одно, а искать себя не нужно.
  const at = inTop ? others.filter((o) => o.v > v).length : -1
  const seq: { e: LeaderEntry; v: number; me: boolean }[] = others.map((o) => ({ ...o, me: false }))
  if (me && inTop) seq.splice(at, 0, { e: me.e, v, me: true })
  const rows: Player[] = []
  for (const [i, o] of seq.slice(0, TOP).entries())
    rows.push({ ...o, rank: i > 0 && rows[i - 1].v === o.v ? rows[i - 1].rank : i + 1 })
  if (me && inTop) me = rows[at]

  const steps: BoardView['steps'] = []
  for (const p of rows) {
    if (p.rank! > 3) break
    const s = steps[steps.length - 1]
    if (s && s.place === p.rank) s.players.push(p)
    else steps.push({ place: p.rank as 1 | 2 | 3, players: [p] })
  }
  const list = steps.every((s) => s.players.length <= 2) ? rows.slice(steps.reduce((n, s) => n + s.players.length, 0)) : rows

  let near: Player[] = []
  if (me && inTop) {
    if (at >= SEEN_ROWS) near = rows.slice(at - 2, at + 3)
  } else if (me) {
    // Кого обошёл своим свежим результатом, тот на место ниже.
    const pass = (o: { v: number }) => (server && v > o.v && o.v >= sv ? 1 : 0)
    const rest = around.map((o) => ({ e: o.e, v: o.v, rank: o.rank && o.rank + pass(o), me: false }))
    near = [...rest.filter((o) => o.v > v), me, ...rest.filter((o) => o.v <= v)]
  }

  /* ---------- Цель ---------- */
  const today = kind === 'week' && self?.week && self.week.points >= sv ? self.week.today : null
  const gain = kind === 'week' ? (today === null ? 0 : dayPoints(today + 1) - dayPoints(today)) : 0
  const above = me ? (inTop ? rows.slice(0, at) : near.slice(0, near.indexOf(me))) : []
  const ahead = [...above].reverse().find((p) => p.v > v) ?? null
  const diff = ahead ? ahead.v - v : 0

  let goal: Goal
  if (!me) goal = { t: 'out', gain, place: gain ? placeAt(gain) : null }
  else if (gain) {
    const p = placeAt(v + gain)
    goal = { t: 'gain', gain, place: p !== null && p !== me.rank && (me.rank === null || p < me.rank) ? p : null, ahead, diff }
  } else if (kind === 'week' && today !== null && me.rank !== 1) goal = { t: 'max', ahead, diff }
  else if (me.rank === 1) {
    const same = rows.filter((p) => p.v === v).length
    const next = rows.find((p) => p.v < v) ?? null
    goal = { t: 'lead', same, next, lead: next ? v - next.v : 0 }
  } else if (ahead) goal = { t: 'chase', ahead, diff, records: kind === 'xp' ? recordsFor(diff) : 0 }
  else goal = { t: 'top', diff: Math.max(0, last - v) }

  return { kind, steps, list, near, me, goal }
}

/** Невидимые знаки и пробелы: имя из одних таких — пустое. */
const BLANK = /[\p{C}\p{Z}\u115F\u1160\u2800\u3164\uFFA0]/gu

/** Имя для строки; пустая строка — показать нечего. */
export const shownName = (name: unknown): string => {
  const s = typeof name === 'string' ? name.trim() : ''
  return s.replace(BLANK, '') ? s : ''
}

/** Первый знак имени целиком: эмодзи и флаги состоят из нескольких кодов. */
export function initialOf(name: string): string {
  if (!name) return ''
  const Seg = (Intl as { Segmenter?: new () => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter
  const first = Seg ? [...new Seg().segment(name.slice(0, 40))][0]?.segment : Array.from(name)[0]
  return (first ?? '').toUpperCase()
}
