import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { CloudOff, PenLine, Send, UserPlus, type LucideIcon } from 'lucide-react'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import { SegTrack } from './ui/SegTrack'
import { getLeaderboard, type LeaderBoard, type WeekBoard } from '../lib/api'
import { afterFrame } from '../lib/afterFrame'
import { levelFor } from '../lib/levels'
import { useRowsInSteps } from './rewards/useRowsInSteps'
import { tg, hapticSelect, hapticTap } from '../lib/telegram'
import { selectXp, useStore } from '../store/transactions'
import { deviceDay, weekCounts, weekKey, weekNow, weekPoints, weekStart } from '../../shared/week'
import { buildBoard, type BoardKind, type BoardView, type Self } from './board/model'
import { useBoardT, type BoardText } from './board/text'
import { PlayerRow } from './board/PlayerRow'
import { Podium } from './board/Podium'
import { GoalCard, RecordButton } from './board/GoalCard'
import '../styles/pg-board.css'

interface Props {
  open: boolean
  onClose: () => void
  /** «Записать» прямо из рейтинга: шторка закрывается сама. Нет — без кнопки. */
  onAdd?: () => void
}

interface Boards {
  total: number
  xp: LeaderBoard
  refs: LeaderBoard
  /** Нет у старого воркера и до первой «Недели» — тогда нет и вкладки. */
  week?: WeekBoard
}

/**
 * Последний ответ — на весь сеанс: повторное открытие показывает места сразу, а
 * свежие встают следом. Доски прошлой недели не показываем.
 */
let kept: Boards | null = null
const keptNow = (): Boards | null => (kept?.week && kept.week.from !== weekKey(weekNow()) ? (kept = null) : kept)

const hasTop = (b: unknown): b is LeaderBoard => Array.isArray((b as LeaderBoard | undefined)?.top)
const EMPTY: LeaderBoard = { top: [], me: null }

/** Рейтинг: «Всё время», «Неделя», «Друзья». */
export function LeaderboardSheet({ open, onClose, onAdd }: Props) {
  // В body, а не во вкладке: у «Прогресса» свой слой, и нижняя панель ложилась поверх
  // низа шторки — ровно на закреплённую свою строку.
  return createPortal(
    <BottomSheet open={open} onClose={onClose} layout="flex" height="94vh" padBottom={null} className="pgb-sheet overflow-hidden">
      <Content onClose={onClose} onAdd={onAdd} />
    </BottomSheet>,
    document.body,
  )
}

/** Живёт, пока шторка открыта: данные и выбранная доска — с каждого открытия заново. */
function Content({ onClose, onAdd }: Omit<Props, 'open'>) {
  const bt = useBoardT()
  const [data, setData] = useState<Boards | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<BoardKind>('xp')
  const [attempt, setAttempt] = useState(0)

  // Места с прошлого раза — следующим кадром: нажатие трогает шторку сразу, а доска
  // встаёт, пока та ещё за нижним краем.
  useEffect(() => afterFrame(() => startTransition(() => setData((d) => d ?? keptNow()))), [])

  useEffect(() => {
    let alive = true
    setFailed(false)
    getLeaderboard()
      .then((r) => {
        if (!r.ok || !hasTop(r.xp)) throw new Error('leaderboard')
        kept = { total: r.total, xp: r.xp, refs: hasTop(r.refs) ? r.refs : EMPTY, ...(hasTop(r.week) ? { week: r.week } : {}) }
        // Строки готовятся урывками, пока стоит скелетон, а не одной задачей.
        if (alive) startTransition(() => setData(kept))
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [attempt])

  // Плашка переключателя отзывается сразу, доска под ней меняется следом.
  const wanted = useDeferredValue(tab)
  const kind: BoardKind = wanted === 'week' && !data?.week ? 'xp' : wanted
  const board = !data ? null : kind === 'week' ? data.week! : data[kind]

  const { self, days, dow } = useSelf(kind === 'week' ? data?.week?.from : undefined)
  const view = useMemo(() => (board ? buildBoard(kind, board, self) : null), [board, kind, self])

  const record = onAdd && (() => {
    onClose()
    onAdd()
  })
  const pick = (k: BoardKind) => {
    setTab(k)
    hapticSelect()
  }

  // В «участников» входят все, а не только присланная сотня; себя сервер мог ещё не видеть.
  const total = data ? Math.max(data.total || 0, data.xp.top.length) : 0
  const subtitle = !data
    ? failed ? undefined : bt('sub.load')
    : kind === 'week'
      ? bt('sub.week', { n: 7 - dow })
      : kind === 'refs'
        ? bt('sub.refs')
        : bt('sub.xp', { n: total })

  return (
    <>
      <SheetHeader title={bt('title')} subtitle={subtitle} onClose={onClose} />
      {data ? (
        <div className="shrink-0 px-4 pb-3">
          <SegTrack active={tab}>
            {(['xp', ...(data.week ? (['week'] as const) : []), 'refs'] as BoardKind[]).map((k) => (
              <button key={k} onClick={() => pick(k)} aria-pressed={tab === k} className={`seg-item relative !px-1 py-1.5 after:absolute after:inset-x-0 after:-inset-y-1.5 ${tab === k ? 'seg-on' : ''}`}>
                {bt(`tab.${k}`)}
              </button>
            ))}
          </SegTrack>
        </div>
      ) : null}
      {view ? (
        <BoardBody
          key={kind}
          view={view}
          bt={bt}
          days={days}
          sunday={dow === 6}
          record={record}
          note={failed ? bt('err.stale') : undefined}
        />
      ) : failed ? (
        tg.isInTelegram ? (
          <Notice icon={CloudOff} title={bt('err')} text={bt('err.x')}>
            <button onClick={() => { hapticTap(); setAttempt((n) => n + 1) }} className="press pgb-btn mt-4">
              {bt('err.retry')}
            </button>
          </Notice>
        ) : (
          <Notice icon={Send} title={bt('tg')} text={bt('tg.x')} />
        )
      ) : (
        <Skeleton />
      )}
    </>
  )
}

/** Своя карточка по данным телефона: сервер узнаёт о новых записях позже. */
function useSelf(weekFrom: string | undefined): { self: Self | null; days: number; dow: number } {
  const xp = useStore(selectXp)
  const tx = useStore((s) => s.transactions)
  const equipped = useStore((s) => s.equipped)
  const user = tg.user
  const no = weekNow()
  const today = deviceDay(Date.now())
  return useMemo(() => {
    const dow = today - weekStart(no)
    const same = no >= 0 && weekFrom === weekKey(no)
    const counts = same ? weekCounts(tx, no) : null
    return {
      dow,
      days: counts ? counts.filter((n) => n > 0).length : 0,
      self: user
        ? {
            id: user.id,
            name: user.first_name ?? '',
            level: levelFor(xp).level,
            xp,
            title: equipped.title,
            frame: equipped.frame,
            accent: equipped.accent,
            week: counts && { points: weekPoints(counts), today: counts[dow] },
          }
        : null,
    }
  }, [xp, tx, equipped, user?.id, user?.first_name, no, today, weekFrom]) // eslint-disable-line react-hooks/exhaustive-deps
}

function BoardBody({ view, bt, days, sunday, record, note }: {
  view: BoardView
  bt: BoardText
  days: number
  sunday: boolean
  record?: () => void
  note?: string
}) {
  const { kind, steps, list, near, me } = view
  const scroller = useRef<HTMLDivElement>(null)
  // Над списком — подиум и цель, а то и «Рядом с тобой»: столько строк уже не видно.
  // Остальные дорастают порциями под нижним краем.
  const shown = useRowsInSteps(list.length, near.length ? -700 : -380)
  const [first] = useState(shown)
  const empty = steps.length === 0
  const EmptyIcon = kind === 'refs' ? UserPlus : PenLine
  const people = steps.reduce((s, x) => s + x.players.length, 0)
  const free = people < 3 && list.length <= people
  const mine = kind === 'week' ? days : 0
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scroller} data-board={kind} className="h-full overflow-y-auto overscroll-contain px-4 pt-3" style={{ paddingBottom: `calc(var(--safe-bottom, 0px) + ${me ? 92 : 24}px)` }}>
        {note && <p className="caption-sm mb-3 text-center text-ink-muted">{note}</p>}
        <Podium view={view} bt={bt} free={free} />
        {empty ? (
          <div className="card pgb-goal">
            <EmptyIcon size={20} strokeWidth={2.1} className="shrink-0 text-brand-600 dark:text-brand-300" />
            <div className="pgb-goalmain">
              <div className="pgb-goalt">{bt(`empty.${kind}`)}</div>
              <div className="pgb-goals">{bt(`empty.${kind}.x`)}</div>
            </div>
            {kind !== 'refs' && record && <RecordButton bt={bt} onClick={record} />}
          </div>
        ) : (
          <GoalCard view={view} bt={bt} sunday={sunday} onRecord={record} />
        )}

        {near.length > 0 && (
          <>
            <h3 className="section-title px-1 pb-2.5 pt-5">{bt('near')}</h3>
            <div role="list" className="card pgb-list stagger">
              {near.map((p) => (
                <PlayerRow key={p.e.id} p={p} kind={kind} bt={bt} days={p.me ? mine : 0} />
              ))}
            </div>
          </>
        )}

        {list.length > 0 && (
          <>
            {near.length > 0 ? (
              <h3 className="section-title px-1 pb-2.5 pt-5">{bt(list[0].rank !== 1 ? 'all' : kind === 'week' ? 'best.week' : 'best')}</h3>
            ) : (
              <div className="h-3" />
            )}
            <div role="list" className="card pgb-list stagger">
              {list.slice(0, shown).map((p, i) => (
                <PlayerRow key={p.e.id} p={p} kind={kind} bt={bt} days={p.me ? mine : 0} still={i >= first} />
              ))}
            </div>
          </>
        )}
        <p className="mt-4 text-balance px-2 text-center text-[12px] leading-relaxed text-ink-muted">{bt('privacy')}</p>
      </div>
      {me && <Pinned scroller={scroller} view={view} rows={Math.min(shown, list.length)} bt={bt} days={mine} />}
    </div>
  )
}

/**
 * Своя строка у нижнего края, пока ни на подиуме, ни «Рядом с тобой», ни в списке
 * её не видно. Нажатие — к ней. Отдельным компонентом: прокрутка меняет только его.
 */
function Pinned({ scroller, view, rows, bt, days }: {
  scroller: RefObject<HTMLDivElement>
  view: BoardView
  rows: number
  bt: BoardText
  days: number
}) {
  const [hidden, setHidden] = useState(true)
  useEffect(() => {
    const root = scroller.current
    if (!root || typeof IntersectionObserver === 'undefined') return
    const seen = new Set<Element>()
    const io = new IntersectionObserver(
      (list) => {
        for (const x of list) if (x.isIntersecting) seen.add(x.target)
          else seen.delete(x.target)
        setHidden(seen.size > 0)
      },
      // Снизу — высота самой плашки: строка под ней ещё не видна.
      { root, rootMargin: '0px 0px -40px 0px', threshold: 0.6 },
    )
    root.querySelectorAll('[data-me]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [scroller, view, rows])

  const go = () => {
    const root = scroller.current
    const el = root?.querySelector<HTMLElement>('[data-me]')
    if (!root || !el) return
    hapticTap()
    const top = root.scrollTop + el.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientHeight / 3
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    root.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' })
  }
  return (
    <div className="pgb-pin" data-hid={hidden ? '' : undefined} aria-hidden={hidden || undefined}>
      <button type="button" onClick={go} className="press-soft block w-full text-left">
        <PlayerRow p={view.me!} kind={view.kind} bt={bt} days={days} still pinned />
        <span className="sr-only">{bt('mine')}</span>
      </button>
    </div>
  )
}

function Notice({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-8 pb-24 text-center">
      <Icon size={34} strokeWidth={1.8} className="text-ink-muted" />
      <div className="mt-4 text-[17px] font-bold text-ink">{title}</div>
      <p className="mt-1.5 text-[14px] leading-snug text-ink-muted">{text}</p>
      {children}
    </div>
  )
}

/** Силуэт доски: подиум и строки той же высоты — ничего не прыгает, когда придут места. */
function Skeleton() {
  return (
    <div className="min-h-0 flex-1 overflow-hidden px-4" aria-hidden>
      <span className="skeleton mb-4 block h-[44px] w-full" />
      <div className="pgb-pod">
        {[66, 82, 60].map((s, i) => (
          <div key={s} className="pgb-step">
            <span className="skeleton block" style={{ width: s, height: s }} />
            <span className="skeleton mb-3 mt-3 block h-3 w-2/3" />
            <span className={`pgb-block pgb-b${[2, 1, 3][i]} pgb-bfree`} />
          </div>
        ))}
      </div>
      <div className="card h-[68px]" />
      <div className="h-3" />
      <div className="card">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="pgb-row">
            <span className="skeleton h-4 w-[30px] shrink-0" />
            <span className="skeleton h-10 w-10 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="skeleton block h-3 w-2/5" />
              <span className="skeleton mt-2 block h-2.5 w-3/5" />
            </span>
            <span className="skeleton h-3.5 w-12 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  )
}

