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
  type SetStateAction,
} from 'react'
import { Coins } from 'lucide-react'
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
import { LEVELS } from '../lib/levels'
import {
  QUESTS,
  questBoard,
  questsLeft,
  limitedQuest,
  openLimited,
  boardCooling,
  BOARD_SIZE,
  type QuestProgress,
} from '../lib/quests'
import { useT } from '../lib/i18n'
import '../lib/dict/items'
import '../lib/dict/progress'
import { Group } from '../components/ui/Group'
import { StreakTile } from '../components/rewards/StreakTile'
import { Tile, TileBadge } from '../components/ui/Tile'
import { QuestRows } from '../components/rewards/QuestRow'
import { LimitedQuestCard } from '../components/rewards/LimitedQuest'
import { showToast } from '../lib/toast'
import { ReferralBlock } from '../components/rewards/ReferralBlock'
import { ShopScreen } from './Shop'
import { LevelRewardsScreen } from './LevelRewards'
import { DAILY_DISCOUNT_PCT, LEVEL_REWARDS } from '../lib/rewards'
import { RewardBadge } from '../components/rewards/RewardBadge'
import { Odometer } from '../components/ui/Odometer'
import { flyCoins, floatText, replay } from '../lib/fx'
import { useBackButton } from '../lib/useBackButton'
import { onRewardsReset, requestAdventFocus, rewardsNav, type RewardsScreen } from '../lib/rewardsNav'
import { useHeroSkin } from '../lib/useHeroSkin'
import { TabActiveContext, useTabActive } from '../lib/tabActive'
import { festive, daysToNewYear } from '../lib/season'
import { useSeason } from '../components/advent/useSeason'
import { AdventTile } from '../components/advent/AdventHub'
import { Bullfinch, FestiveSky, Garland } from '../components/advent/Festive'
import { useAdventT } from '../components/advent/text'
import { TreePine } from 'lucide-react'
// Плитки, блик, жетон, особое задание — CSS вкладки (раньше в стартовом); до advent.css, как и было.
import '../styles/progress.css'
import '../styles/advent.css'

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
        setView((v) => (v.screen === next ? v : { screen: next, enter: next === 'hub' ? 'back' : 'deep' })),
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
 * Хаб «Прогресса»: уровень, серия, магазин, рейтинг, задания, друзья.
 * memo: переход в Магазин и обратно меняет только видимость — хаб не перерисовывается.
 *
 * 2.0: вместо бенто-плиток 2×2 с нарисованными обложками — одна группа строк, и
 * у каждой строки справа данные: сколько монет, какое место, сколько титулов.
 * Картинка на плитке ничего не сообщала, а за цифрой приходили — и её как раз
 * не было видно.
 */
const RewardsHub = memo(function RewardsHub({ onAdd, onAsk, onOpen }: HostProps & { onOpen: (screen: RewardsScreen) => void }) {
  const t = useT()
  const at = useAdventT()
  // Новогодний сезон: праздничный вид, а в декабре окошко адвента вместо «Серии дня».
  const { s: sea, now: seaNow } = useSeason()
  const fest = festive(sea)
  // Число записей, а не сам список: правка записи заданиям и уровню не важна.
  const txCount = useStore((s) => s.transactions.length)
  const coins = useStore((s) => s.coins)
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
  const lvl = useLevel()
  const skin = useHeroSkin()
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
  const equipped = useStore((s) => s.equipped)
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
  const mainSlots = questBoard(metrics, claimedQuests, questClaims, 'main', now)
  const specialSlots = questBoard(metrics, claimedQuests, questClaims, 'special', now)
  const mainLeft = questsLeft(claimedQuests, 'main')
  const claimable = mainSlots.filter((s) => s.kind === 'quest' && s.quest.claimable).length
  const claimableSpecial = specialSlots.filter((s) => s.kind === 'quest' && s.quest.claimable).length
  // Готовых два и больше — одна брендовая «Забрать всё», у строк кнопки тихие.
  const manyReady = claimable + claimableSpecial >= 2

  // Награда — с полётом монеток к счётчику «Магазина» и всплывающим «+XP».
  // Опыт вырос (забрал задание или серию) — жетон уровня подпрыгивает.
  const badgeRef = useRef<HTMLDivElement>(null)
  const prevXp = useRef(lvl.xp)
  useEffect(() => {
    if (lvl.xp > prevXp.current) replay(badgeRef.current, 'badge-bump')
    prevXp.current = lvl.xp
  }, [lvl.xp])

  const celebrate = (from: Element | null, xp: number, coins: number) => {
    if (!from) return
    floatText(from, `+${xp} XP`)
    if (coins > 0) flyCoins(from, Math.min(9, 3 + Math.round(coins / 5)))
  }

  const onClaim = (q: QuestProgress, from: Element | null = null) => {
    if (!q.claimable) return
    hapticNotify('success')
    celebrate(from, q.def.xp, q.def.coins)
    claimQuest(q.def.id, q.def.xp, q.def.coins)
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

  // Всё готовое к получению — одним нажатием: восемь одинаковых зелёных
  // «Забрать» подряд превращали список в стену кнопок.
  const claimAllRef = useRef<HTMLButtonElement>(null)
  const claimAll = () => {
    const ready = [...mainSlots, ...specialSlots]
      .filter((s): s is Extract<typeof s, { kind: 'quest' }> => s.kind === 'quest' && s.quest.claimable)
      .map((s) => s.quest)
    if (ready.length === 0) return
    hapticNotify('success')
    const xp = ready.reduce((sum, q) => sum + q.def.xp, 0)
    const coinsSum = ready.reduce((sum, q) => sum + q.def.coins, 0)
    celebrate(claimAllRef.current, xp, coinsSum)
    for (const q of ready) claimQuest(q.def.id, q.def.xp, q.def.coins)
  }

  const openShop = () => {
    track('open_achievements')
    onOpen('shop')
  }
  const openTitles = () => onOpen('titles')
  // Плитка «Адвент» — к календарю ниже на этом же экране.
  const openAdvent = () => {
    track('open_advent')
    requestAdventFocus()
  }

  const openLeaderboard = () => { track('open_leaderboard'); setLeaderboardOpen(true) }

  // Титулы уровня: сколько получено и сколько можно забрать прямо сейчас. Условий
  // два — уровень и рекорд серии; раньше счётчик смотрел только на уровень и
  // обещал новичку «+1», который на экране титулов оказывался закрытым.
  const owned = useStore((s) => s.owned)
  const titlesOwned = LEVEL_REWARDS.filter((r) => owned.includes(r.id)).length
  const titlesReady = LEVEL_REWARDS.filter(
    (r) => !owned.includes(r.id) && lvl.level >= r.unlockLevel && streak.best >= (r.unlockDays ?? 0),
  ).length

  // Отсчёт до Нового года — до 31 декабря; в январе шапка просто поздравляет.
  const nyDays = sea.phase === 'teaser' || sea.phase === 'live' ? daysToNewYear(seaNow) : 0

  return (
    <div className="relative isolate pb-28">
      <RewardsWhenShown
        recheckSub={recheckSub}
        setReferral={setReferral}
        reconcileReferralRewards={reconcileReferralRewards}
        profile={{
          xp: lvl.xp,
          level: lvl.level,
          ops: txCount,
          coins,
          streakBest: streak.best,
          title: equipped.title,
          frame: equipped.frame,
          accent: equipped.accent,
        }}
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

      {/* Уровень. Монеты и серия отсюда ушли в строки ниже — там у них есть
          действие, а в герое они были третьим и четвёртым числом на плашке.
          В новогодний сезон по верхнему краю висит гирлянда. */}
      {/* Снегирь сидит на краю карты, у крючка гирлянды: у карты overflow
          hidden (обложки), поэтому он снаружи — в обёртке. */}
      <div className="relative">
      {fest && <Bullfinch className="hub-bullfinch" />}
      <div
        data-tour="level"
        className={`hero-surface mx-4 overflow-hidden rounded-4xl p-5 ${fest ? 'mt-5 pt-8' : 'mt-3'} ${skin}`}
      >
        {fest && <Garland />}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {/* Жетон цветной (как в 2.0 — «стеклянный» из первой сборки 2.1 читался
                как выключенный). При открытии «приземляется», при начислении опыта
                подпрыгивает, и по нему пробегает блик (перемонтаж по key). */}
            <div ref={badgeRef} className="badge-land shrink-0">
              <RewardBadge key={lvl.xp} level={lvl.level} size={44} shine />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-lg font-extrabold">{t('level.t' + lvl.level)}</div>
              <div className="caption mt-0.5 whitespace-nowrap text-white/60">
                {t('profile.level', { level: lvl.level, max: LEVELS.length })}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-baseline gap-1">
            <span className="text-[28px] font-extrabold leading-none tabular-nums max-[359px]:text-[24px]">
              <Odometer text={lvl.xp.toLocaleString('ru-RU')} />
            </span>
            <span className="caption text-white/60">XP</span>
          </div>
        </div>

        {/* Полоса — обычный div с CSS-переходом: число на ней — данные, и
            застрять на нулевой ширине из-за остановленного rAF она не должна. */}
        <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="grow-x h-full rounded-full bg-white transition-[width] duration-700"
            style={{ width: `${Math.round(lvl.ratio * 100)}%` }}
          />
        </div>
        <div className="caption mt-2 tabular-nums text-white/70">
          {lvl.isMax
            ? t('profile.max_level')
            : t('profile.xp_progress', { into: lvl.xpIntoLevel, need: lvl.xpForLevel, toNext: lvl.toNext })}
        </div>
      </div>
      </div>

      {/* Плитки 2×2: Магазин · Рейтинг · Серия · Титулы. В 2.0 их заменили
          строками, в 2.1 вернули — с живыми сценами и с данными на каждой. */}
      <div className="stagger mx-4 mt-4 grid grid-cols-2 gap-3">
        <Tile
          scene="coins"
          festive={fest}
          accent="amber"
          title={t('shop.title')}
          // Неразрывные пробелы: на 320 px «−30%» не отрывается от «Витрина дня».
          subtitle={t('shop.featured') + '\u00a0·\u00a0−' + DAILY_DISCOUNT_PCT + '%'}
          badge={
            <TileBadge>
              {/* Сюда прилетают монетки после «Забрать» (data-coin-target). */}
              <span data-coin-target className="inline-flex items-center gap-1">
                <Coins size={12} strokeWidth={2.6} />
                <Odometer text={coins.toLocaleString('ru-RU')} />
              </span>
            </TileBadge>
          }
          onClick={openShop}
        />
        <Tile
          scene="podium"
          festive={fest}
          accent="sky"
          title={t('profile.leaderboard')}
          subtitle={
            rank
              ? rank.total >= rank.rank
                ? t('progress.rank', { rank: rank.rank, total: rank.total })
                : t('progress.rank_only', { rank: rank.rank })
              : undefined
          }
          onClick={openLeaderboard}
        />
        {/* В декабре — окошко адвента: оно засчитывает и день серии. */}
        {sea.phase === 'live' ? <AdventTile onOpen={openAdvent} /> : <StreakTile festive={fest} />}
        <Tile
          scene="crown"
          festive={fest}
          accent="violet"
          title={t('lvlrew.title')}
          subtitle={t('progress.of', { n: titlesOwned, total: LEVEL_REWARDS.length })}
          badge={
            titlesReady > 0 ? (
              <TileBadge className="text-brand-600 dark:text-brand-300">+{titlesReady}</TileBadge>
            ) : undefined
          }
          onClick={openTitles}
        />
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

      <Group
        className="mx-4 mt-6"
        title={t('profile.quests')}
        action={
          manyReady ? (
            <button
              ref={claimAllRef}
              type="button"
              onClick={claimAll}
              className="press sheen -my-1 rounded-full bg-brand-500 px-3 py-1 text-[13px] font-bold text-white"
            >
              {t('quest.claim_all', { n: claimable + claimableSpecial })}
            </button>
          ) : claimable > 0 ? (
            <span className="font-semibold text-brand-600 dark:text-brand-300">
              {t('profile.claimable', { n: claimable })}
            </span>
          ) : mainLeft > BOARD_SIZE ? (
            t('quest.left', { n: Math.max(0, mainLeft - mainSlots.length) })
          ) : undefined
        }
      >
        <QuestRows slots={mainSlots} now={now} t={t} onClaim={onClaim} onAction={onSubscribe} quiet={manyReady} />
      </Group>

      {/* Друзья: задания за приглашения, ссылка и кто уже пришёл. Пустой борд
          приглашений не показываем — под заголовком «Друзья» фраза «все задания
          выполнены» читалась бы как ошибка. */}
      <ReferralBlock
        count={referral?.count ?? null}
        friends={referral?.friends ?? []}
        quests={specialSlots.length > 0 && <QuestRows slots={specialSlots} now={now} t={t} onClaim={onClaim} quiet={manyReady} />}
        t={t}
      />

      <Suspense fallback={null}>
        {seenLeaderboard.current && <LeaderboardSheet open={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />}
      </Suspense>
    </div>
  )
})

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

type ProfileStats = Parameters<typeof submitProfile>[0]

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
  profile,
  cooling,
  questClaims,
  setNow,
}: {
  recheckSub: () => void
  setReferral: Dispatch<SetStateAction<{ count: number; friends: ReferralFriend[] } | null>>
  reconcileReferralRewards: (count: number) => void
  profile: ProfileStats
  cooling: boolean
  questClaims: Record<string, number>
  setNow: Dispatch<SetStateAction<number>>
}) {
  const active = useContext(TabShownContext)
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
  const { xp, level, ops, coins, streakBest, title, frame, accent } = profile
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
