import { MOTION, speed, type Move, type MoveId } from './motion'
import { canBounce, motionCss } from './motionCss'

/**
 * Настройки «Мастерской движения»: применить на живом приложении, сохранить,
 * достать. Ленивый модуль — у обычных людей не грузится (main.tsx).
 */
export type Table = Record<MoveId, Move>

const KEY = 'koshel:motion'
/** Каким движение собрано — «как было». */
export const BASE: Table = structuredClone(MOTION)
export const IDS = Object.keys(BASE) as MoveId[]

/** Пределы ползунков; ими же чиним прочитанное из хранилища. */
export const LIMITS = {
  ms: [60, 1000],
  k: [4, 16],
  b: [0, 0.6],
  s: [0, 1.5],
} as const
/** Ход: у каждого движения свой смысл. Нет в списке — хода нет. */
export const REACH: Partial<Record<MoveId, { label: string; max: number; step: number; show: (v: number) => string }>> = {
  tab: { label: 'Сдвиг', max: 80, step: 1, show: (v) => `${v} px` },
  deep: { label: 'Сдвиг', max: 120, step: 1, show: (v) => `${v} px` },
  back: { label: 'Сдвиг', max: 120, step: 1, show: (v) => `${v} px` },
  rise: { label: 'Сдвиг', max: 60, step: 1, show: (v) => `${v} px` },
  toast: { label: 'Сдвиг', max: 80, step: 1, show: (v) => `${v} px` },
  capsule: { label: 'Вытягивание', max: 2.5, step: 0.05, show: (v) => `${Math.round(v * 100)} %` },
  press: { label: 'Глубина', max: 0.12, step: 0.002, show: (v) => `${(v * 100).toFixed(1).replace('.', ',')} %` },
}

const clamp = (v: unknown, [lo, hi]: readonly [number, number] | readonly number[], or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or

/** Поправить движение. Кривую тронули — точная cubic-bezier больше не подходит, подберём по пружине. */
export function patch(id: MoveId, m: Move, p: Partial<Move>): Move {
  const next = { ...m, ...p }
  if (p.k !== undefined || p.b !== undefined || p.s !== undefined) delete next.ease
  if (!canBounce(id)) delete next.b
  return next
}

/** Поставить таблицу живому приложению: код читает MOTION, CSS — переменные. */
export function apply(table: Table, rate = speed.rate) {
  speed.rate = rate
  // Копия: в таблице могут лежать сами движения приложения.
  table = structuredClone(table)
  for (const id of IDS) {
    for (const f of Object.keys(MOTION[id])) delete MOTION[id][f as keyof Move]
    Object.assign(MOTION[id], table[id])
  }
  let el = document.getElementById('koshel-motion')
  if (!el) {
    el = document.createElement('style')
    el.id = 'koshel-motion'
    document.head.append(el)
  }
  el.textContent = motionCss(MOTION, rate)
}

export interface Saved {
  v: 1
  preset: string
  moves: Table
}

export function read(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null
    if (!raw?.moves) return null
    const moves = structuredClone(BASE)
    for (const id of IDS) {
      const m = raw.moves[id]
      if (!m) continue
      const was = BASE[id]
      const next: Move = {
        ms: clamp(m.ms, LIMITS.ms, was.ms),
        k: clamp(m.k, LIMITS.k, was.k),
        b: clamp(m.b, LIMITS.b, 0),
        s: clamp(m.s, LIMITS.s, 0),
      }
      if (was.d !== undefined) next.d = clamp(m.d, [0, REACH[id]?.max ?? 0], was.d)
      // Кривую не трогали — остаётся собранная.
      if (was.ease && next.k === was.k && (next.b ?? 0) === (was.b ?? 0) && next.s === (was.s ?? 0)) next.ease = was.ease
      moves[id] = next
    }
    return { v: 1, preset: String(raw.preset ?? 'Своё').slice(0, 40), moves }
  } catch {
    return null
  }
}

/** Рассказать о сохранении: `cb` получает настройки. Возвращает «больше не надо». */
export function onSaveMotion(cb: (s: Saved) => void): () => void {
  const on = (e: Event) => cb((e as CustomEvent<Saved>).detail)
  addEventListener('koshel:motion-save', on)
  return () => removeEventListener('koshel:motion-save', on)
}

export function save(s: Saved): boolean {
  let ok = true
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    ok = false
  }
  dispatchEvent(new CustomEvent('koshel:motion-save', { detail: s }))
  return ok
}

/* ---------- Готовые наборы ---------- */
const all = (f: (id: MoveId, m: Move) => Partial<Move>): Table => {
  const t = structuredClone(BASE)
  for (const id of IDS) t[id] = patch(id, t[id], f(id, t[id]))
  return t
}
const r2 = (v: number) => Math.round(v * 100) / 100
export const PRESETS: { name: string; make: () => Table }[] = [
  {
    name: 'Спокойно',
    make: () =>
      all((_, m) => ({ ms: Math.round((m.ms * 1.35) / 10) * 10, b: 0, s: r2((m.s ?? 0) * 0.6), d: m.d && r2(m.d * 0.8) })),
  },
  {
    name: 'Как iOS',
    make: () => {
      const t = structuredClone(BASE)
      const set: Partial<Record<MoveId, Partial<Move>>> = {
        sheetIn: { ms: 500, k: 10.5, s: 0 },
        sheetOut: { ms: 420, k: 9, s: 0.3 },
        sheetBack: { ms: 460, k: 10, b: 0.05 },
        tab: { ms: 240, d: 8 },
        deep: { ms: 420, k: 10.5, s: 0.2, d: 64 },
        back: { ms: 420, k: 10.5, s: 0.2, d: 48 },
        swipe: { ms: 420, k: 10 },
        capsule: { ms: 420, k: 7, d: 0.8 },
        press: { ms: 340, b: 0.12, d: 0.034 },
        rise: { ms: 440, d: 10 },
        toast: { ms: 420, k: 9, b: 0.15, d: 28 },
        fold: { ms: 400, k: 9, s: 0.3 },
        pill: { ms: 300, k: 8, s: 0.3 },
      }
      for (const id of IDS) if (set[id]) t[id] = patch(id, t[id], set[id]!)
      return t
    },
  },
  {
    name: 'Резко',
    make: () => all((_, m) => ({ ms: Math.round((m.ms * 0.65) / 10) * 10, b: 0, s: Math.max(0.8, m.s ?? 0) })),
  },
  {
    name: 'Живо',
    make: () =>
      all((id, m) => ({
        ms: Math.round((m.ms * 1.3) / 10) * 10,
        b: id === 'press' ? 0.5 : id === 'sheetIn' ? 0.22 : 0.32,
        d: m.d && r2(m.d * (id === 'press' ? 1.35 : 1.6)),
      })),
  },
]
