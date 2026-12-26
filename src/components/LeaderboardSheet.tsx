import { memo, startTransition, useDeferredValue, useEffect, useRef, useState, type RefObject } from 'react'
import { Flame } from 'lucide-react'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import { SegTrack } from './ui/SegTrack'
import { getLeaderboard, type LeaderBoard, type LeaderEntry } from '../lib/api'
import { LEVELS } from '../lib/levels'
import { getReward, RARITY } from '../lib/rewards'
import { RewardBadge } from './rewards/RewardBadge'
import { FrameRing, hasFrameRing } from './rewards/FrameRing'
import { useRowsInSteps } from './rewards/useRowsInSteps'
import { tg, hapticSelect } from '../lib/telegram'
import { useT, type TFunc } from '../lib/i18n'
import '../lib/dict/items'
import '../lib/dict/profile'
import { MASK } from '../lib/clarity'

interface Props {
  open: boolean
  onClose: () => void
}

type Tab = 'xp' | 'refs'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; total: number; xp: LeaderBoard; refs: LeaderBoard }

/**
 * Уровень из карточки лидерборда — недоверенное число (старые клиенты, битые
 * данные): зажимаем в диапазон существующих уровней, чтобы бейдж и титул
 * всегда находились.
 */
const levelMeta = (level: number): { lvl: number } => ({
  lvl: Math.min(Math.max(1, Math.floor(level) || 1), LEVELS.length),
})

/**
 * Призовые места — медальоны из «металла» с номером места вместо эмодзи-медалей.
 * Число остаётся числом: столбец мест ровный, а первое место читается так же,
 * как двадцатое, только с отливом. Эмодзи-медаль рисует шрифт системы — на
 * каждом телефоне своя, и рядом с линейными иконками выглядит игрушкой.
 */
const RANK_METAL: Record<number, string> = {
  1: 'bg-gradient-to-b from-[#F7DC8A] to-[#C99A35] text-[#4A3505]',
  2: 'bg-gradient-to-b from-[#EEF1F4] to-[#A8B0B9] text-[#2C3238]',
  3: 'bg-gradient-to-b from-[#EDC09A] to-[#A86C3F] text-[#3D2310]',
}

export function LeaderboardSheet({ open, onClose }: Props) {
  const t = useT()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [tab, setTab] = useState<Tab>('xp')
  const scroller = useRef<HTMLDivElement>(null)

  const myId = tg.user?.id

  useEffect(() => {
    if (!open) return
    let alive = true
    setState({ status: 'loading' })
    setTab('xp')
    getLeaderboard()
      .then((r) => {
        if (!alive) return
        if (!r.ok) return setState({ status: 'error' })
        // Строки готовятся урывками, пока стоит скелетон, а не одной задачей.
        startTransition(() => setState({ status: 'ok', total: r.total, xp: r.xp, refs: r.refs }))
      })
      .catch(() => alive && setState({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [open])

  // Плашка переключателя отзывается сразу, доска под ней меняется следом.
  const shownTab = useDeferredValue(tab)
  const board = state.status === 'ok' ? (shownTab === 'xp' ? state.xp : state.refs) : null

  // Показываем свою строку отдельно, если не попал в выведенный топ.
  const meOutsideTop =
    board && board.me && !board.top.some((e) => e.id === board.me!.id) ? board.me : null

  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" maxHeight="92vh" padBottom={0}>
      {/* 2.0: шапка как у остальных шторок — без значка в цветном квадрате. */}
      <SheetHeader
        title={t('lb.title')}
        subtitle={state.status === 'ok' ? t('lb.participants', { n: state.total }) : t('lb.subtitle')}
        onClose={onClose}
      />

      {/* Переключатель досок */}
      <div className="shrink-0 px-4 pb-3">
        <SegTrack active={tab}>
          <TabButton active={tab === 'xp'} onClick={() => { setTab('xp'); hapticSelect() }}>
            {t('lb.by_xp')}
          </TabButton>
          <TabButton active={tab === 'refs'} onClick={() => { setTab('refs'); hapticSelect() }}>
            {t('lb.by_refs')}
          </TabButton>
        </SegTrack>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        {/* Загрузка — скелетон строк той же высоты, а не слово «Загрузка»:
            список не прыгает, когда приходят данные. */}
        {state.status === 'loading' && <SkeletonRows />}

        {state.status === 'error' && (
          <div className="py-12 text-center text-sm text-ink-subtle">
            {tg.isInTelegram ? t('lb.error') : t('lb.error_tg')}
          </div>
        )}

        {board && board.top.length === 0 && (
          <div className="py-12 text-center text-sm text-ink-subtle">
            {shownTab === 'refs' ? t('lb.empty_refs') : t('lb.empty_xp')}
          </div>
        )}

        {board && board.top.length > 0 && (
          // Каскад строк при открытии и при смене доски (key).
          <Rows key={shownTab} scroller={scroller} board={board} me={meOutsideTop} myId={myId} tab={shownTab} t={t} />
        )}

        <p className="mt-4 px-2 text-center text-[11px] leading-relaxed text-ink-subtle">
          {t('lb.privacy')}
        </p>
      </div>
    </BottomSheet>
  )
}

/**
 * Строки доски. Их до сотни, а видно полтора десятка: сразу — первый экран с
 * каскадом, остальное дорисовывается следом под нижним краем и без анимации
 * (сто слоёв каскада, из которых видно пятнадцать, рисовались все).
 */
function Rows({
  scroller,
  board,
  me,
  myId,
  tab,
  t,
}: {
  scroller: RefObject<HTMLDivElement>
  board: LeaderBoard
  me: LeaderBoard['me']
  myId?: number
  tab: Tab
  t: TFunc
}) {
  const shown = useRowsInSteps(board.top.length, scroller.current?.scrollTop)
  const [first] = useState(shown)
  return (
    <div className="card grouped stagger overflow-hidden">
      {board.top.slice(0, shown).map((e, i) => (
        <Row key={e.id} entry={e} rank={i + 1} isMe={e.id === myId} tab={tab} t={t} still={i >= first} />
      ))}

      {me && shown === Infinity && (
        <>
          <div className="row" style={first < Infinity ? STILL : undefined}>
            <div className="row-main caption justify-center text-ink-subtle">· · ·</div>
          </div>
          <Row entry={me} rank={me.rank} isMe tab={tab} t={t} still={first < Infinity} />
        </>
      )}
    </div>
  )
}

const STILL = { animation: 'none' } as const

/** Заглушка списка на время загрузки: восемь строк-силуэтов. */
function SkeletonRows() {
  return (
    <div className="card grouped overflow-hidden" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="row">
          <div className="row-main gap-3">
            <span className="skeleton h-5 w-5 shrink-0" />
            <span className="skeleton h-9 w-9 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="skeleton block h-3 w-2/5" />
              <span className="skeleton mt-2 block h-2.5 w-3/5" />
            </span>
            <span className="skeleton h-3.5 w-10 shrink-0" />
          </div>
        </div>
      ))}
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`seg-item py-1.5 ${active ? 'seg-on' : ''}`}
    >
      {children}
    </button>
  )
}

const Row = memo(function Row({
  entry,
  rank,
  isMe,
  tab,
  t,
  still,
}: {
  entry: LeaderEntry
  rank: number
  isMe: boolean
  tab: Tab
  t: TFunc
  /** Строка под нижним краем — встаёт без появления. */
  still?: boolean
}) {
  const metal = RANK_METAL[rank]
  const initial = (entry.name?.[0] ?? '?').toUpperCase()
  const { lvl } = levelMeta(entry.level)
  // Надетый титул игрока — «флекс» рейтинга. Валидируем id по каталогу
  // (недоверенные данные с сервера); дефолтный «Новенький» не показываем.
  const titleReward = entry.title && entry.title !== 'title_newbie' ? getReward(entry.title) : undefined
  const flexTitle = titleReward?.kind === 'title' ? titleReward : undefined

  // Кастомизация кружка игрока: надетая рамка (та же FrameRing, что у своего
  // аватара), а без неё — тонкий ободок цвета надетого акцента. Дефолты (без
  // рамки / мятный) — без декора. id приходят с сервера — проверяем по каталогу.
  const frameId = getReward(entry.frame)?.kind === 'frame' ? entry.frame : undefined
  const hasFrame = hasFrameRing(frameId)
  const accentPalette =
    !hasFrame && entry.accent && entry.accent !== 'accent_mint' ? getReward(entry.accent)?.palette : undefined
  const ringStyle = accentPalette ? { padding: 2, background: `rgb(${accentPalette[500]})` } : undefined
  return (
    // 2.0: строка группы. Себя видно по тихой подложке и пометке «· ты», а не по
    // брендовой рамке вокруг отдельной карточки.
    <div className={`row ${isMe ? 'bg-brand-500/10' : ''}`} style={still ? STILL : undefined}>
      <div className="row-main gap-3">
      <div className="-ml-1 flex w-7 shrink-0 items-center justify-center">
        {metal ? (
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] ${metal}`}
          >
            {rank}
          </span>
        ) : (
          <span className="text-sm font-semibold tabular-nums text-ink-subtle">{rank}</span>
        )}
      </div>
      {hasFrame ? (
        <FrameRing frameId={frameId} size={36}>
          <div className="flex h-full w-full items-center justify-center rounded-full bg-surface-raised text-sm font-bold text-ink-muted">
            {initial}
          </div>
        </FrameRing>
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={ringStyle}>
          <div
            className={`flex h-full w-full items-center justify-center rounded-full text-sm font-bold ${
              ringStyle
                ? 'bg-surface-raised text-brand-600 dark:text-brand-300'
                : 'bg-surface-sunken text-ink-muted'
            }`}
          >
            {initial}
          </div>
        </div>
      )}
      {/* Жетон уровня — заметнее эмодзи и сразу читается «насколько игрок прокачан» */}
      <RewardBadge level={lvl} size={26} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 truncate text-sm font-semibold text-ink">
          <span className="truncate" {...MASK}>{entry.name}</span>
          {isMe && <span className="shrink-0 text-[10px] font-bold text-brand-600 dark:text-brand-300">· {t('lb.me')}</span>}
        </div>
        <div className="flex items-center gap-1.5 truncate text-[11px] text-ink-subtle">
          <span className="truncate">
            {t('lb.level_short')} {lvl} ·{' '}
            {flexTitle ? (
              <span className="font-semibold" style={{ color: RARITY[flexTitle.rarity].color }}>
                «{t('reward.' + flexTitle.id + '.name')}»
              </span>
            ) : (
              t('level.t' + lvl)
            )}
          </span>
          {entry.streakBest > 0 && (
            <span className="flex shrink-0 items-center gap-0.5">
              ·<Flame size={11} strokeWidth={2.4} fill="currentColor" />
              {entry.streakBest}
            </span>
          )}
        </div>
      </div>
      <div className="text-right">
        {tab === 'xp' ? (
          <>
            <div className="tabular text-sm font-extrabold text-ink">{entry.xp.toLocaleString('ru-RU')}</div>
            <div className="text-[10px] text-ink-subtle">XP</div>
          </>
        ) : (
          <>
            <div className="tabular text-sm font-extrabold text-ink">{(entry.refs ?? 0).toLocaleString('ru-RU')}</div>
            <div className="text-[10px] text-ink-subtle">{t('lb.friends')}</div>
          </>
        )}
      </div>
      </div>
    </div>
  )
})
