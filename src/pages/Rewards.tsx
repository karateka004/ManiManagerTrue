import {
  createContext,
  lazy,
  memo,
  startTransition,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import {
  useStore,
  selectCategoriesUsed,
  selectLogDayStreak,
  selectGoalsReached,
  selectBudgetMonthKept,
} from '../store/transactions'
import { tg, hapticNotify, openTelegramLink } from '../lib/telegram'
import {
  getLeaderboard,
  getReferralStats,
  submitProfile,
  isBackendConfigured,
  checkSubscription,
  NO_SUB,
  type SubStatus,
  type ReferralFriend,
} from '../lib/api'
import { useLevel } from '../components/LevelBar'
import {
  QUESTS,
  questBoard,
  questsLeft,
  limitedQuest,
  openLimited,
  boardCooling,
  type QuestDef,
  type QuestProgress,
} from '../lib/quests'
import { useT } from '../lib/i18n'
import '../lib/dict/progress'
import { StreakTile } from '../components/rewards/StreakTile'
import { Tile } from '../components/ui/Tile'
import { QuestRows } from '../components/rewards/QuestRow'
import { LimitedQuestCard } from '../components/rewards/LimitedQuest'
import { showToast } from '../lib/toast'
import { ReferralBlock } from '../components/rewards/ReferralBlock'
import { ShopScreen } from './Shop'
import { warmArt } from '../components/shop/warmArt'
import { LevelRewardsScreen } from './LevelRewards'
import { LevelHero } from '../components/progress/LevelHero'
import { WeekCard } from '../components/progress/WeekCard'
import { WelcomeBack } from '../components/progress/WelcomeBack'
import { PathTile, ShopTile } from '../components/progress/Tiles'
import { useHubT } from '../components/progress/text'
import { celebrate } from '../components/progress/bits'
import { useBackButton } from '../lib/useBackButton'
import { onRewardsReset, requestAdventFocus, rewardsNav, type RewardsScreen } from '../lib/rewardsNav'
import { afterFrame } from '../lib/afterFrame'
import { TabActiveContext, useTabActive } from '../lib/tabActive'
import { festive, daysToNewYear } from '../lib/season'
import { useSeason } from '../components/advent/useSeason'
import { AdventTile } from '../components/advent/AdventHub'
import { Bullfinch, FestiveSky } from '../components/advent/Festive'
import { useAdventT } from '../components/advent/text'
import { TreePine } from 'lucide-react'
// Плитки, блик, жетон, особое задание — CSS вкладки (раньше в стартовом); до advent.css, как и было.
import '../styles/progress.css'
import '../styles/advent.css'
import '../styles/pg-hub.css'

// Таблица лидеров — отдельным чанком, грузится по первому открытию.
const LeaderboardSheet = lazy(() => import('../components/LeaderboardSheet').then((m) => ({ default: m.LeaderboardSheet })))
// Адвент-календарь (2.12.1) — прямо на хабе между плитками и заданиями, своим
// чанком: грузится только в новогодний сезон. memo: пропсы — стабильные колбэки
// App, а за своими данными календарь ходит в стор сам; перерисовка страницы
// (запись, монеты, задание) не должна перерисовывать 31 окошко.
const AdventCalendar = memo(lazy(() => import('../components/advent/calendar/AdventCalendar')))

interface HostProps {
  onAdd?: () => void
  onAsk?: (q: string) => void
}

/**
 * Вкладка «Прогресс» открыта — даже если хаб сейчас под Магазином или Титулами.
 * TabActiveContext внутри хаба говорит другое: «хаб виден».
 */
const TabShownContext = createContext(true)

/**
 * Вкладка «Прогресс»: хаб и его вложенные экраны — Магазин и Титулы уровня.
 *
 * Хаб под вложенным экраном не размонтируется, а прячется, как соседние вкладки
 * (`.tab-panel[data-off]`, content-visibility: hidden — браузер хранит его стили и
 * раскладку). Раньше «назад» заново монтировал весь хаб: ~970 элементов, доска из
 * 31 окошка и сцены плиток — под CPU ×4 до 100 мс одной задачей. Скрытый хаб ведёт
 * себя как скрытая вкладка: таймеры и сцены смотрят в TabActiveContext.
 */
export function RewardsPage({ onAdd, onAsk }: HostProps = {}) {
  const tabShown = useTabActive()
  const shownNow = useRef(tabShown)
  shownNow.current = tabShown
  // Вложенный экран вкладки: Магазин или Титулы. `enter` — как он появился:
  // вглубь (справа), назад на хаб (слева, как в нативной навигации) или без
  // своей анимации — когда вкладка просто открылась заново.
  // Открытый под-экран переживает уход с вкладки (см. lib/rewardsNav).
  const [view, setView] = useState<{ screen: RewardsScreen; enter: 'none' | 'deep' | 'back' }>(() => ({
    screen: rewardsNav.screen,
    enter: 'none',
  }))
  const { screen } = view
  useEffect(() => {
    rewardsNav.screen = screen
  }, [screen])
  // Повторный тап по вкладке «Прогресс» из Магазина — назад на хаб (как в iOS).
  useEffect(
    () =>
      onRewardsReset((next) =>
        setView((v) => {
          if (v.screen === next) return v
          if (v.screen === 'hub' && shownNow.current) rewardsNav.hubScroll = window.scrollY
          return { screen: next, enter: next === 'hub' ? 'back' : 'deep' }
        }),
      ),
    [],
  )
  const goHub = useCallback(() => setView({ screen: 'hub', enter: 'back' }), [])
  const goDeep = useCallback((next: RewardsScreen) => {
    rewardsNav.hubScroll = window.scrollY
    // Экран собирается урывками, пока плитка под пальцем отыгрывает нажатие.
    startTransition(() => setView({ screen: next, enter: 'deep' }))
  }, [])

  // Вложенный экран открывается с начала, хаб — там, где его оставили. Только
  // при переходе внутри вкладки: при открытии самой вкладки прокрутку ставит
  // App, и этот эффект (он срабатывает раньше App) её бы сбил.
  const shownScreen = useRef(screen)
  useLayoutEffect(() => {
    if (shownScreen.current === screen) return
    shownScreen.current = screen
    if (tabShown) window.scrollTo(0, screen === 'hub' ? rewardsNav.hubScroll : 0)
  }, [screen, tabShown])

  // Системная «Назад» Telegram возвращает из Магазина и Титулов на хаб.
  useBackButton(tabShown && screen !== 'hub', goHub)

  // Магазин и Титулы уровня — полноэкранные под-виды этой же вкладки (нижняя
  // панель остаётся). Въезжают «вглубь», хаб при возврате — слева.
  const hub = screen === 'hub'
  const deep = view.enter === 'deep' ? 'tab-in-deep' : ''
  return (
    <>
      <div
        // Класс — только спрятанному: открытая «.tab-panel» на странице одна, и это
        // вкладка (её ищут SegTrack, обучение и сценарии scripts/e2e).
        className={hub ? (view.enter === 'back' ? 'tab-in-back' : '') : 'tab-panel'}
        data-off={hub ? undefined : ''}
        aria-hidden={hub ? undefined : true}
      >
        <TabShownContext.Provider value={tabShown}>
          <TabActiveContext.Provider value={tabShown && hub}>
            <RewardsHub onAdd={onAdd} onAsk={onAsk} onOpen={goDeep} />
          </TabActiveContext.Provider>
        </TabShownContext.Provider>
      </div>
      {screen === 'shop' && (
        <div className={deep}>
          <ShopScreen onBack={goHub} />
        </div>
      )}
      {screen === 'titles' && (
        <div className={deep}>
          <LevelRewardsScreen onBack={goHub} />
        </div>
      )}
    </>
  )
}

/**
 * Хаб «Прогресса» (3.0): уровень → «Неделя» → четыре плитки → задания → друзья.
 * memo: переход в Магазин и обратно меняет только видимость — хаб не перерисовывается.
 *
 * Уровень, «Неделя» и плитки с монетами подписаны на стор сами (components/progress):
 * страницу перерисовывают только задания, друзья и сезон.
 *
 * До первой записи экран простой: уровень, одно задание с кнопкой и плитки.
 * «Неделя», друзья и остальные задания приходят вместе с первой записью —
 * новичку с нулями они только закрывали то единственное, что стоит сделать.
 */
const RewardsHub = memo(function RewardsHub({ onAdd, onAsk, onOpen }: HostProps & { onOpen: (screen: RewardsScreen) => void }) {
  const t = useT()
  const at = useAdventT()
  const h = useHubT()
  // Новогодний сезон: праздничный вид, а в декабре окошко адвента вместо «Серии дня».
  const { s: sea, now: seaNow } = useSeason()
  const fest = festive(sea)
  // Число записей, а не сам список: правка записи заданиям и уровню не важна.
  const txCount = useStore((s) => s.transactions.length)
  const claimedQuests = useStore((s) => s.claimedQuests)
  const claimQuest = useStore((s) => s.claimQuest)
  const track = useStore((s) => s.track)
  const streak = useStore((s) => s.streak)
  const questClaims = useStore((s) => s.questClaims)
  // Метрики заданий: счётчики действий и «поведенческие» показатели.
  const events = useQuestEvents()
  const categoriesUsed = useStore(selectCategoriesUsed)
  const logDays = useStore(selectLogDayStreak)
  const goalsReached = useStore(selectGoalsReached)
  const budgetKept = useStore(selectBudgetMonthKept)
  const reconcileReferralRewards = useStore((s) => s.reconcileReferralRewards)

  // Вкладка может быть отрисована скрытой рядом с открытой (свайп, см. App):
  // тогда она не ходит в сеть «при открытии», не трогает прокрутку и «Назад».
  // Всё, что зависит от этого, — в RewardsWhenShown ниже: хаб сам
  // useTabActive() не читает (см. там).
  const [referral, setReferral] = useState<{ count: number; friends: ReferralFriend[] } | null>(null)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const seenLeaderboard = useRef(false)
  if (leaderboardOpen) seenLeaderboard.current = true
  const rank = useMyRank()

  // Подписки на каналы (subscribe_channel и особое fan_channel) — проверяет бот
  // через getChatMember. Пока особое задание на экране, проверка — ещё и шаг его
  // воронки для аналитики ('saw'; нажатие «Подписаться» — 'click').
  // Применяется только ответ на последний запрос: запоздавший старый не
  // перетрёт свежий, а сбой (null) оставит то, что уже знали.
  const [sub, setSub] = useState<SubStatus>(NO_SUB)
  const subSeq = useRef(0)
  // Тот же ответ, что уже на экране, страницу не перерисовывает (React
  // отбрасывает обновление, вернувшее прежнее значение).
  const recheckSub = (fan?: 'click') => {
    const seq = ++subSeq.current
    const shown = openLimited(useStore.getState().claimedQuests)
    checkSubscription(shown ? (fan ?? 'saw') : undefined)
      .then((r) => { if (r && seq === subSeq.current) setSub((p) => (sameSub(p, r) ? p : r)) })
      .catch(() => {})
  }
  const metrics = {
    transactions: txCount,
    referrals: referral?.count ?? 0,
    subscribed: sub.subscribed,
    subscribedUpdates: sub.updates,
    events,
    streak: Math.max(streak.count, streak.best),
    categories: categoriesUsed,
    logDays,
    goalsReached,
    budgetKept,
  }
  // Борд-конвейер: показываем только ближайшие невыполненные задания, забранные
  // уходят и уступают место следующим (см. questBoard).
  // `now` подтягивает и тикает RewardsWhenShown — только на экране и только пока
  // на борде есть перезаряжающийся слот (без тика таймер замер бы).
  const [now, setNow] = useState(() => Date.now())
  const cooling = boardCooling(questClaims, now)
  const fresh = txCount === 0
  const board = questBoard(metrics, claimedQuests, questClaims, 'main', now)
  // Новичку — готовое (терять заработанное нельзя) и одно ближайшее: первая запись.
  const mainSlots = fresh
    ? board.filter((s, i, all) => s.kind === 'quest' && (s.quest.claimable || i === all.findIndex((x) => x.kind === 'quest' && !x.quest.claimable)))
    : board
  const ready = mainSlots.filter((s) => s.kind === 'quest' && s.quest.claimable).length
  // Сколько ещё впереди, кроме показанных: пул конечный, это честно сказать.
  const more = questsLeft(claimedQuests, 'main') - mainSlots.length

  const onClaim = (list: QuestProgress[], from: Element) => {
    const got = list.filter((q) => q.claimable)
    if (got.length === 0) return
    hapticNotify('success')
    celebrate(from, got.reduce((n, q) => n + q.def.xp, 0), got.reduce((n, q) => n + q.def.coins, 0))
    for (const q of got) claimQuest(q.def.id, q.def.xp, q.def.coins)
  }
  const onFriendClaim = (list: QuestDef[], from: Element) => {
    const got = list.filter((q) => (referral?.count ?? 0) >= q.goal)
    if (got.length === 0) return
    hapticNotify('success')
    celebrate(from, got.reduce((n, q) => n + q.xp, 0), got.reduce((n, q) => n + q.coins, 0))
    for (const q of got) claimQuest(q.id, q.xp, q.coins)
  }

  // Подписка: открыть канал и через момент перепроверить членство.
  const onSubscribe = (q: QuestProgress) => {
    if (q.def.actionUrl) openTelegramLink(q.def.actionUrl)
    setTimeout(recheckSub, 1500)
  }

  // Особое задание: своя карточка над бордом, пока идёт его время. Таймер
  // карточки по окончании перерисовывает вкладку — и карточка уходит.
  const [, setLimitedEnded] = useState(0)
  // Вне Telegram подписку не проверить — невыполнимое задание не показываем.
  const fanQuest = tg.initData && isBackendConfigured() ? limitedQuest(metrics, claimedQuests) : null
  const equipReward = useStore((s) => s.equipReward)
  // Канал — по ссылке «из приложения» (Telegram считает вступивших по ней).
  const onFanSubscribe = (q: QuestProgress) => {
    const url = sub.link ?? q.def.actionUrl
    if (url) openTelegramLink(url)
    recheckSub('click')
    setTimeout(recheckSub, 1500)
  }
  const onFanClaim = (q: QuestProgress, from: Element | null) => {
    if (!q.claimable) return
    hapticNotify('success')
    celebrate(from, q.def.xp, q.def.coins)
    claimQuest(q.def.id, q.def.xp, q.def.coins, q.def.reward)
    const reward = q.def.reward
    if (reward)
      showToast({
        icon: 'gift',
        text: t('quest.fan_toast'),
        action: { label: t('quest.fan_wear'), run: () => equipReward('title', reward) },
      })
  }

  const openShop = useCallback(() => {
    track('open_achievements')
    onOpen('shop')
  }, [track, onOpen])
  const openPath = useCallback(() => onOpen('titles'), [onOpen])
  // Плитка «Адвент» — к календарю ниже на этом же экране.
  const openAdvent = () => {
    track('open_advent')
    requestAdventFocus()
  }

  const openLeaderboard = () => { track('open_leaderboard'); setLeaderboardOpen(true) }

  // Отсчёт до Нового года — до 31 декабря; в январе шапка просто поздравляет.
  const nyDays = sea.phase === 'teaser' || sea.phase === 'live' ? daysToNewYear(seaNow) : 0

  // Всё выполнено — блока нет вовсе.
  const quests = mainSlots.length > 0 && (
    <section className="card mx-4 mt-4 overflow-hidden" data-quests>
      <div className="flex items-baseline justify-between gap-3 px-4 pb-1 pt-3.5">
        <h2 className="text-[16px] font-bold leading-tight text-ink">{t('profile.quests')}</h2>
        {!fresh && more > 0 && ready < 2 && <span className="caption text-ink-muted">{t('quest.left', { n: more })}</span>}
      </div>
      <div>
        <QuestRows slots={mainSlots} now={now} t={t} onClaim={onClaim} onAction={onSubscribe} onAdd={onAdd} />
      </div>
    </section>
  )

  return (
    <div className="relative isolate pb-28">
      <RewardsWhenShown
        recheckSub={recheckSub}
        setReferral={setReferral}
        reconcileReferralRewards={reconcileReferralRewards}
        ops={txCount}
        streakBest={streak.best}
        cooling={cooling}
        questClaims={questClaims}
        setNow={setNow}
      />
      {fest && <FestiveSky />}
      <div className="flex items-end justify-between gap-3 px-5 pb-1 pt-6">
        <div className="min-w-0">
          <div className="kicker">
            {fest ? at(sea.phase === 'finale' ? 'hub.kicker_ny' : 'hub.kicker') : t('rewards.kicker')}
          </div>
          <div className="mt-0.5 text-2xl font-bold tracking-tight text-ink">{t('nav.rewards')}</div>
        </div>
        {nyDays > 0 && (
          <span className="ny-chip mb-1 shrink-0" data-ny-chip>
            <TreePine size={14} strokeWidth={2.4} />
            {nyDays === 1 ? (
              at('hub.countdown_today')
            ) : (
              <>
                {/* На 320 px полная фраза выдавливала «С наступающим!» в две строки. */}
                <span className="max-[359px]:hidden">{at('hub.countdown', { n: nyDays })}</span>
                <span className="hidden max-[359px]:inline">{at('hub.countdown_short', { n: nyDays })}</span>
              </>
            )}
          </span>
        )}
      </div>

      {!fresh && <WelcomeBack onAdd={onAdd} />}

      {/* Снегирь сидит на краю карты, у крючка гирлянды: у карты overflow
          hidden (обложки), поэтому он снаружи — в обёртке. */}
      <div className="relative">
        {fest && <Bullfinch className="hub-bullfinch" />}
        <LevelHero fest={fest} onOpen={openPath} />
      </div>

      {fresh ? quests : <WeekCard />}

      {/* Плитки 2×2: Магазин · Рейтинг · Серия · Путь — рисунок и данные. */}
      <div className="stagger mx-4 mt-4 grid grid-cols-2 gap-3">
        <ShopTile onOpen={openShop} />
        <Tile
          scene="podium"
          title={h('tile.rating')}
          subtitle={
            rank
              ? rank.total >= rank.rank
                ? t('progress.rank', { rank: rank.rank, total: rank.total })
                : t('progress.rank_only', { rank: rank.rank })
              : tg.isInTelegram
                ? undefined
                : h('tile.rating_tg')
          }
          onClick={openLeaderboard}
        />
        {/* В декабре — окошко адвента: оно засчитывает и день серии. */}
        {sea.phase === 'live' ? <AdventTile onOpen={openAdvent} /> : <StreakTile />}
        <PathTile onOpen={openPath} />
      </div>

      {/* Адвент-календарь: с 24 ноября (окошки закрыты) по 14 января. */}
      {fest && (
        <Suspense fallback={<div className="adv-cal-ph mx-4 mt-4" />}>
          <AdventCalendar onAdd={onAdd} onAsk={onAsk} />
        </Suspense>
      )}

      {fanQuest && (
        <LimitedQuestCard
          q={fanQuest}
          t={t}
          onAction={() => onFanSubscribe(fanQuest)}
          onClaim={(from) => onFanClaim(fanQuest, from)}
          onExpire={() => setLimitedEnded((n) => n + 1)}
        />
      )}

      {!fresh && (
        <BelowFold>
          {quests}
          <ReferralBlock count={referral?.count ?? null} friends={referral?.friends ?? []} onClaim={onFriendClaim} />
        </BelowFold>
      )}

      <Suspense fallback={null}>
        {seenLeaderboard.current && <LeaderboardSheet open={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} onAdd={onAdd} />}
      </Suspense>
    </div>
  )
})

/**
 * Ниже первого экрана. Вкладку открыли раньше, чем её посчитал прогрев, — эти блоки
 * встают следом за первым кадром: всё сразу было одной задачей под 200 мс (CPU ×4).
 */
function BelowFold({ children }: { children: ReactNode }) {
  const active = useTabActive()
  const [on, setOn] = useState(!active)
  useEffect(() => (on ? undefined : afterFrame(() => setOn(true))), [on])
  return on && children
}

/**
 * Место в рейтинге по XP для строки «Таблица лидеров».
 *
 * Запрос один на сессию: место меняется медленно, а вкладку открывают много
 * раз — каждое открытие не должно стоить запроса к воркеру. Вне Telegram
 * рейтинга нет, и строка остаётся без значения.
 */
let rankRequest: Promise<{ rank: number; total: number } | null> | null = null

function useMyRank() {
  const [rank, setRank] = useState<{ rank: number; total: number } | null>(null)
  useEffect(() => {
    if (!isBackendConfigured() || !tg.isInTelegram) return
    let alive = true
    rankRequest ??= getLeaderboard()
      .then((r) => (r.ok && r.xp.me ? { rank: r.xp.me.rank, total: r.total } : null))
      .catch(() => {
        rankRequest = null // сбой сети — попробуем при следующем открытии
        return null
      })
    rankRequest.then((r) => { if (alive) setRank(r) })
    return () => { alive = false }
  }, [])
  return rank
}

/**
 * То, что «Прогресс» делает, только пока он на экране (хаб или его под-экран):
 * проверка подписок, друзья, профиль в рейтинге, тик перезарядки заданий.
 *
 * Отдельным компонентом, а не в RewardsHub: вкладку прячут и показывают при
 * каждом переходе, и useTabActive() в самой странице перерисовывал её целиком
 * (~160 компонентов, плитки со сценами, задания) на вход и на уход, а ответы
 * сети — ещё раз. Здесь на смену видимости перерисовывается только этот пустой
 * компонент; страницу трогают лишь новые данные.
 */
function RewardsWhenShown({
  recheckSub,
  setReferral,
  reconcileReferralRewards,
  ops,
  streakBest,
  cooling,
  questClaims,
  setNow,
}: {
  recheckSub: () => void
  setReferral: Dispatch<SetStateAction<{ count: number; friends: ReferralFriend[] } | null>>
  reconcileReferralRewards: (count: number) => void
  ops: number
  streakBest: number
  cooling: boolean
  questClaims: Record<string, number>
  setNow: Dispatch<SetStateAction<number>>
}) {
  const active = useContext(TabShownContext)
  // Рисунки Магазина и рамок — готовы к первому касанию.
  useEffect(() => (active ? warmArt() : undefined), [active])
  // Последняя recheckSub страницы: эффект ниже живёт от показа до скрытия.
  const recheck = useRef(recheckSub)
  recheck.current = recheckSub

  useEffect(() => {
    if (!active) return
    recheck.current()
    // Вернулись из канала во вкладку — перепроверяем подписку.
    const onVis = () => { if (document.visibilityState === 'visible') recheck.current() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [active])

  useEffect(() => {
    if (!active || !isBackendConfigured()) return
    let alive = true
    getReferralStats()
      .then((r) => {
        if (!alive || !r.ok) return
        const next = { count: r.referrals, friends: r.friends ?? [] }
        setReferral((p) => (p && sameReferral(p, next) ? p : next))
        reconcileReferralRewards(r.referrals) // фикс-награда за каждого нового друга
      })
      .catch(() => {})
    return () => { alive = false }
  }, [active, setReferral, reconcileReferralRewards])

  // Закрепляем статистику участника в таблице лидеров (только геймификация, без сумм).
  const { xp, level } = useLevel()
  const coins = useStore((s) => s.coins)
  const { title, frame, accent } = useStore((s) => s.equipped)
  useEffect(() => {
    if (!active || !isBackendConfigured() || !tg.isInTelegram) return
    submitProfile({ xp, level, ops, coins, streakBest, title, frame, accent }).catch(() => {})
  }, [active, xp, level, ops, coins, streakBest, title, frame, accent])

  // Тик раз в полминуты, пока на борде есть перезаряжающийся слот: без него
  // таймер замер бы до следующей перерисовки страницы. При показе время сразу
  // подтягивается — страница могла провисеть скрытой несколько часов. Скрытая
  // вкладка не тикает (перезарядка — 8 ч), а без перезарядок время борду не
  // нужно вовсе: остывших слотов со временем только меньше, перерисовывать
  // страницу ради нового «сейчас» незачем.
  useEffect(() => {
    if (!cooling || !active) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [cooling, questClaims, active, setNow])

  return null
}

const sameSub = (a: SubStatus, b: SubStatus) => a.subscribed === b.subscribed && a.updates === b.updates && a.link === b.link

function sameReferral(a: { count: number; friends: ReferralFriend[] }, b: { count: number; friends: ReferralFriend[] }): boolean {
  if (a.count !== b.count || a.friends.length !== b.friends.length) return false
  return a.friends.every((f, i) => {
    const g = b.friends[i]
    return f.id === g.id && f.name === g.name && f.username === g.username && f.at === g.at && f.pending === g.pending
  })
}

/**
 * Счётчики действий для заданий (`s.events`) — только то, что видно на борде:
 * значение до цели задания. Борд показывает min(счётчик, цель) и «выполнено»,
 * поэтому счётчик сверх цели ничего не меняет. Подписка на весь `s.events`
 * перерисовывала скрытый «Прогресс» целиком на каждое событие — «+» (add_open),
 * заход в Аналитику, смену периода, — хотя задания давно выполнены.
 */
const QUEST_EVENT_GOALS: [string, number][] = (() => {
  const goal = new Map<string, number>()
  for (const q of QUESTS) if (q.metric === 'event' && q.event) goal.set(q.event, Math.max(goal.get(q.event) ?? 0, q.goal))
  return [...goal]
})()

function useQuestEvents(): Record<string, number> {
  const key = useStore((s) => QUEST_EVENT_GOALS.map(([k, goal]) => Math.min(s.events[k] ?? 0, goal)).join(','))
  return useMemo(() => {
    const v = key.split(',')
    return Object.fromEntries(QUEST_EVENT_GOALS.map(([k], i) => [k, Number(v[i])]))
  }, [key])
}
