import { Lock } from 'lucide-react'
import { useStore } from '../../store/transactions'
import type { QuestProgress, QuestSlot } from '../../lib/quests'
import { coinsWord, type TFunc } from '../../lib/i18n'
import '../../lib/dict/progress'
import { Row } from '../ui/Group'
import { season } from '../../lib/season'
import { useAdventT } from '../advent/text'
import { QuestIcon } from './QuestIcon'

/**
 * Строки заданий для группы на «Прогрессе»: задания и перезаряжающиеся слоты.
 *
 * 2.0: раньше каждое задание было отдельной карточкой с цветной иконкой, двумя
 * пилюлями наград и полосой прогресса — шесть одинаковых коробок, в которых
 * готовое к получению ничем не отличалось от несделанного. Теперь это строки
 * одной группы: награда — текстом, прогресс — числом справа, а кнопка есть
 * только у того, что можно забрать прямо сейчас.
 *
 * Без framer: забранная строка просто уходит, новая появляется с CSS-классом
 * `.tab-enter`. Внутри данные, а entrance-анимация framer при приостановленном
 * rAF оставила бы строку невидимой (см. «Грабли» в CLAUDE.md).
 */
export function QuestRows({
  slots,
  now,
  t,
  onClaim,
  onAction,
  quiet,
}: {
  slots: QuestSlot[]
  now: number
  t: TFunc
  /** `from` — кнопка, из которой летят монетки и всплывает «+XP». */
  onClaim: (q: QuestProgress, from: Element | null) => void
  onAction?: (q: QuestProgress) => void
  /** Кнопки «Забрать» — нейтральные: брендовая одна, «Забрать всё» в заголовке. */
  quiet?: boolean
}) {
  if (slots.length === 0) {
    return (
      <div className="row">
        <div className="row-main caption text-ink-subtle">{t('quest.empty')}</div>
      </div>
    )
  }

  // Перезаряжающиеся слоты — одной строкой: после «Забрать всё» иначе
  // стояли три одинаковых «Следующее задание · через 8 ч».
  const cooling = slots.filter((s): s is Extract<QuestSlot, { kind: 'locked' }> => s.kind !== 'quest')
  const soonest = cooling.length ? Math.min(...cooling.map((s) => s.unlockAt)) : 0
  const firstCooling = slots.findIndex((s) => s.kind !== 'quest')

  return (
    <>
      {slots.map((slot, i) =>
        slot.kind === 'quest' ? (
          <QuestRow
            key={slot.quest.def.id}
            q={slot.quest}
            t={t}
            quiet={quiet}
            onClaim={(from) => onClaim(slot.quest, from)}
            onAction={onAction ? () => onAction(slot.quest) : undefined}
          />
        ) : i === firstCooling ? (
          <Row
            // «Забрать всё» забирает несколько заданий в одну миллисекунду —
            // у их перезарядок одинаковое время, поэтому в ключе и номер слота.
            key={`locked-${slot.unlockAt}-${i}`}
            className="tab-enter"
            icon={<Lock size={18} strokeWidth={2} />}
            title={
              <span className="text-ink-muted">
                {cooling.length > 1 ? t('quest.locked_many', { n: cooling.length }) : t('quest.locked_title')}
              </span>
            }
            subtitle={t(cooling.length > 1 ? 'quest.locked_many_desc' : 'quest.locked_desc', {
              time: formatLeft(soonest - now, t),
            })}
          />
        ) : null,
      )}
    </>
  )
}

function QuestRow({
  q,
  t,
  onClaim,
  onAction,
  quiet,
}: {
  q: QuestProgress
  t: TFunc
  onClaim: (from: Element | null) => void
  onAction?: () => void
  quiet?: boolean
}) {
  const lang = useStore((s) => s.lang)
  const at = useAdventT()
  const { def, current, claimable, done } = q
  // Подписка на канал: пока не подтверждена, нужна кнопка, ведущая в канал.
  const showAction = !!def.actionUrl && !done && !!onAction

  return (
    <Row
      className="tab-enter"
      icon={<QuestIcon id={def.id} size={18} />}
      title={t('quest.' + def.id + '.title')}
      // «Три дня подряд» в декабре: день серии засчитывает и окошко адвента.
      subtitle={def.id === 'streak_3' && season().phase === 'live' ? at('quest.streak3') : t('quest.' + def.id + '.desc')}
      value={
        claimable || showAction ? undefined : (
          <span className="text-ink-muted">
            {current}/{def.goal}
          </span>
        )
      }
      trailing={
        claimable ? (
          <button
            type="button"
            onClick={(e) => onClaim(e.currentTarget)}
            className={`press shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold ${
              quiet ? 'bg-surface-sunken text-ink' : 'sheen bg-brand-500 text-white'
            }`}
          >
            {t('quest.claim')}
          </button>
        ) : showAction ? (
          <button
            type="button"
            onClick={onAction}
            className="press shrink-0 rounded-full bg-surface-sunken px-3.5 py-1.5 text-[13px] font-bold text-ink"
          >
            {t('quest.subscribe')}
          </button>
        ) : undefined
      }
    >
      <span className="caption-sm mt-1 block tabular-nums text-ink-muted">
        +{def.xp} XP · {def.coins} {coinsWord(lang, def.coins)}
      </span>
    </Row>
  )
}

/** Остаток времени словами: «6 д 23 ч» / «7 ч 42 мин» / «42 мин» / «меньше минуты». */
export function formatLeft(ms: number, t: TFunc): string {
  const minutes = Math.ceil(ms / 60_000)
  if (minutes <= 0) return t('time.soon')
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  return d > 0 ? t('time.dh', { d, h }) : h > 0 ? t('time.hm', { h, m }) : t('time.m', { m })
}
