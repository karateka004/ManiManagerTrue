import { useStore } from '../../store/transactions'
import type { QuestProgress, QuestSlot } from '../../lib/quests'
import { coinsWord, type TFunc } from '../../lib/i18n'
import '../../lib/dict/progress'
import { season } from '../../lib/season'
import { useAdventT } from '../advent/text'
import { ClaimButton } from '../ui/ClaimButton'
import { CoinsLine, Ring } from '../progress/bits'
import { useHubT } from '../progress/text'
import { QuestIcon } from './QuestIcon'

/**
 * Задания на «Прогрессе»: готовые — одной строкой с одной «Забрать», ниже
 * ближайшие с кольцом прогресса. Описание целиком, с переносом: обрезанное
 * многоточием не объясняло, что делать. Перезарядка — тихой подписью внизу.
 *
 * Без framer: забранная строка просто уходит, новая появляется с CSS-классом
 * `.tab-enter` (внутри данные, см. «Грабли» в CLAUDE.md).
 */
export function QuestRows({
  slots,
  now,
  t,
  onClaim,
  onAction,
  onAdd,
}: {
  slots: QuestSlot[]
  now: number
  t: TFunc
  /** `from` — кнопка, из которой летят монетки и всплывает «+XP». */
  onClaim: (q: QuestProgress[], from: Element) => void
  onAction: (q: QuestProgress) => void
  /** «Записать» у первого задания новичка. */
  onAdd?: () => void
}) {
  const h = useHubT()
  const quests = slots.flatMap((s) => (s.kind === 'quest' ? [s.quest] : []))
  const ready = quests.filter((q) => q.claimable)
  const cooling = slots.flatMap((s) => (s.kind === 'locked' ? [s.unlockAt] : []))
  return (
    <>
      {ready.length > 0 && <ReadyRow ready={ready} t={t} onClaim={(from) => onClaim(ready, from)} />}
      {quests.map((q) => !q.claimable && <QuestRow key={q.def.id} q={q} t={t} onAction={onAction} onAdd={onAdd} />)}
      {cooling.length > 0 && (
        <p className="caption border-t border-hairline px-4 py-3 text-ink-muted first:border-t-0" data-quest-cooling>
          {h('q.next', { time: formatLeft(Math.min(...cooling) - now, t) })}
        </p>
      )}
    </>
  )
}

/** Всё готовое — одной строкой: восемь зелёных «Забрать» подряд были стеной кнопок. */
function ReadyRow({ ready, t, onClaim }: { ready: QuestProgress[]; t: TFunc; onClaim: (from: Element) => void }) {
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const xp = ready.reduce((sum, q) => sum + q.def.xp, 0)
  const coins = ready.reduce((sum, q) => sum + q.def.coins, 0)
  const pile = ready.slice(0, 2)
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 px-4 py-3" data-quests-ready={ready.length}>
      <span className="flex shrink-0 max-[359px]:hidden" aria-hidden>
        {pile.map((q, i) => (
          <span
            key={q.def.id}
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white ring-2 ring-surface-raised ${i ? '-ml-4' : ''}`}
          >
            <QuestIcon id={q.def.id} size={17} />
          </span>
        ))}
      </span>
      <span className="min-w-[104px] flex-1">
        <span className="block text-[15px] font-semibold leading-snug text-ink">
          {ready.length === 1 ? t('quest.' + ready[0].def.id + '.title') : h('q.ready', { n: ready.length })}
        </span>
        <span className="caption mt-0.5 block tabular-nums leading-snug text-ink-muted">
          {h('q.reward', { xp, coins, word: coinsWord(lang, coins) })}
        </span>
      </span>
      <ClaimButton onClick={(e) => onClaim(e.currentTarget)} data-quests-claim>
        {h('claim')}
      </ClaimButton>
    </div>
  )
}

function QuestRow({ q, t, onAction, onAdd }: { q: QuestProgress; t: TFunc; onAction: (q: QuestProgress) => void; onAdd?: () => void }) {
  const at = useAdventT()
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const { def, current, ratio } = q
  // Подписка на канал: пока не подтверждена, нужна кнопка, ведущая в канал.
  const button = def.actionUrl
    ? { label: t('quest.subscribe'), run: () => onAction(q) }
    : def.id === 'first_tx' && onAdd
      ? { label: h('q.first'), run: onAdd }
      : null
  return (
    <div className="tab-enter flex items-center gap-3.5 border-t border-hairline px-4 py-3 first:border-t-0" data-quest={def.id}>
      <Ring ratio={ratio}>
        <QuestIcon id={def.id} size={18} />
      </Ring>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold leading-snug text-ink">{t('quest.' + def.id + '.title')}</div>
        <div className="caption mt-0.5 leading-snug text-ink-muted [text-wrap:balance]">
          {/* «Три дня подряд» в декабре: день серии засчитывает и окошко адвента. */}
          {def.id === 'streak_3' && season().phase === 'live' ? at('quest.streak3') : t('quest.' + def.id + '.desc')}
        </div>
        {(def.goal > 1 || button) && (
          <div className="caption mt-0.5 tabular-nums leading-snug text-ink-muted">
            {button ? h(def.coins > 0 ? 'q.reward' : 'q.reward_xp', { xp: def.xp, coins: def.coins, word: coinsWord(lang, def.coins) }) : h('q.have', { n: current, total: def.goal })}
          </div>
        )}
      </div>
      {button && def.id === 'first_tx' ? (
        <ClaimButton data-add-from="tile" onClick={button.run}>
          {button.label}
        </ClaimButton>
      ) : button ? (
        <button type="button" onClick={button.run} className="press -my-1 flex min-h-[44px] shrink-0 items-center text-ink">
          <span className="flex h-9 items-center rounded-full bg-surface-sunken px-3.5 text-[13px] font-bold">{button.label}</span>
        </button>
      ) : (
        <span className="shrink-0 text-right">
          <span className="block text-[14px] font-semibold tabular-nums text-ink">+{def.xp} XP</span>
          <CoinsLine n={def.coins} />
        </span>
      )}
    </div>
  )
}

/** Остаток времени словами: «6 д 23 ч» / «7 ч 42 мин» / «42 мин» / «меньше минуты». */
export function formatLeft(ms: number, t: TFunc): string {
  const minutes = Math.ceil(ms / 60_000)
  if (minutes <= 0) return t('time.soon')
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  return d > 0 ? t('time.dh', { d, h }) : h > 0 ? t(m > 0 ? 'time.hm' : 'time.h', { h, m }) : t('time.m', { m })
}
