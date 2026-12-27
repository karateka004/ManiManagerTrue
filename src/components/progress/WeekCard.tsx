import { memo } from 'react'
import { Check, ChevronRight, Flame, MessageCircle, Palette, PenLine, type LucideIcon } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { coinsWord, daysWord, weekdaysShort } from '../../lib/i18n'
import { useWeek, type ChallengeId, type WeekDay, type WeekPrize } from '../../lib/usePrizes'
import { BOT_USERNAME } from '../../lib/api'
import { hapticTap, openTelegramLink } from '../../lib/telegram'
import { useHubT } from './text'
import { CoinsLine, Ring, claim } from './bits'

const ICON: Record<ChallengeId, LucideIcon> = { fresh: Flame, cats: Palette, notes: PenLine, bot: MessageCircle }

/**
 * «Неделя»: семь дней, отметки 3/5/7 и испытание (правила — lib/prizes). Дни не
 * обязаны идти подряд, несобранное не сгорает: ни таймера, ни красного, пустой
 * день — просто контур. День серии, взятый касанием без записи, показан точкой и
 * в отметки не идёт. До начала «Недели» карточки нет.
 */
export const WeekCard = memo(function WeekCard({ onAdd }: { onAdd?: () => void }) {
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const w = useWeek()
  if (!w) return null
  const names = weekdaysShort(lang)
  const { past } = w
  return (
    <section className="card mx-4 mt-4 overflow-hidden" data-week>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-3.5">
        <h2 className="text-[16px] font-bold leading-tight text-ink">{h('week.title')}</h2>
        <span className="caption text-ink-muted">
          {w.recorded > 0 ? h('week.days', { n: w.recorded, word: daysWord(lang, w.recorded) }) : h('week.none')}
        </span>
      </div>

      <ol className="flex justify-between px-4 pt-3">
        {w.days.map((d, i) => (
          <Day key={d.day} d={d} name={names[i]} linked={d.state === 'record' && w.days[i + 1]?.state === 'record'} last={i === 6} />
        ))}
      </ol>
      {w.days.some((d) => d.state === 'tap') && (
        <p className="caption-sm flex items-center gap-2 px-4 pt-2.5 leading-snug text-ink-subtle">
          <i className="pgh-dot pgh-dot-tap pgh-dot-mini" aria-hidden />
          {h('week.tap')}
        </p>
      )}

      {w.closed ? (
        <div className="mt-3.5 flex items-center gap-3 border-t border-hairline px-4 py-3.5" data-week-closed>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
            <Check size={18} strokeWidth={2.8} aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold leading-snug text-ink">{h('week.closed')}</span>
            <span className="caption block leading-snug text-ink-muted">{h('week.closed_x')}</span>
          </span>
        </div>
      ) : (
        <>
          <div className="mt-3.5 grid grid-cols-3 border-t border-hairline">
            {w.marks.map((m) => (
              <Mark key={m.key} m={m} label={m.need === 7 ? h('week.all') : h('week.mark', { n: m.need, word: daysWord(lang, m.need) })} />
            ))}
          </div>
          <Challenge c={w.challenge} onAdd={onAdd} />
        </>
      )}

      {past.keys.length > 0 && (
        <div className="flex items-center gap-3 border-t border-hairline px-4 py-3" data-week-past>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-snug text-ink">{h('week.past')}</span>
            <span className="caption block leading-snug text-ink-muted">
              {h('week.past_x', { xp: past.xp, coins: past.coins, word: coinsWord(lang, past.coins) })}
            </span>
          </span>
          <Claim keys={past.keys} />
        </div>
      )}
    </section>
  )
})

/** «Забрать» недели: монеты летят из кнопки. */
function Claim({ keys, small }: { keys: string[]; small?: boolean }) {
  const h = useHubT()
  return (
    <button
      type="button"
      data-week-claim
      onClick={(e) => claim(keys, e.currentTarget, h)}
      className={`press sheen shrink-0 rounded-full bg-brand-600 font-bold text-white ${small ? 'px-3 py-1.5 text-[13px]' : 'px-4 py-2 text-[14px]'}`}
    >
      {h('claim')}
    </button>
  )
}

function Day({ d, name, linked, last }: { d: WeekDay; name: string; linked: boolean; last: boolean }) {
  const h = useHubT()
  const kind = d.state === 'record' ? 'record' : d.state === 'tap' ? 'tap' : d.today ? 'today' : 'empty'
  return (
    <li className={`pgh-day ${last ? '' : linked ? 'pgh-sewn' : 'pgh-holes'}`}>
      <i className={`pgh-dot pgh-dot-${kind}`} data-day-state={d.state} aria-hidden>
        {d.state === 'record' && <Check size={15} strokeWidth={3} />}
      </i>
      <span className={`caption-sm ${d.today ? 'font-bold text-ink' : 'text-ink-subtle'}`}>
        {name}
        <span className="sr-only">
          {d.today ? `, ${h('week.d_today')}` : ''}, {h(`week.d_${d.state}`)}
        </span>
      </span>
    </li>
  )
}

function Mark({ m, label }: { m: WeekPrize; label: string }) {
  const h = useHubT()
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1.5 border-l border-hairline px-1.5 py-3 text-center first:border-l-0">
      <span className={`text-[14px] font-bold leading-tight ${m.taken ? 'text-ink-muted' : 'text-ink'}`}>{label}</span>
      {m.ready ? (
        <Claim keys={[m.key]} small />
      ) : m.taken ? (
        <span className="pgh-thread caption flex items-center gap-1 font-semibold">
          <Check size={13} strokeWidth={3} aria-hidden />
          {h('week.got')}
        </span>
      ) : (
        <span className="flex flex-wrap items-center justify-center gap-x-2">
          <span className="text-[13px] font-semibold tabular-nums text-ink-muted">+{m.xp} XP</span>
          <CoinsLine n={m.coins} />
        </span>
      )}
    </div>
  )
}

/** Испытание недели: что сделать — словами, и кнопка, которая к этому ведёт. */
function Challenge({ c, onAdd }: { c: WeekPrize & { id: ChallengeId }; onAdd?: () => void }) {
  const h = useHubT()
  const Icon = ICON[c.id]
  const bot = c.id === 'bot'
  const go = () => {
    hapticTap()
    if (bot) openTelegramLink(`https://t.me/${BOT_USERNAME}`)
    else onAdd?.()
  }
  return (
    <div className="flex items-center gap-3.5 border-t border-hairline px-4 py-3" data-week-challenge={c.id}>
      <Ring ratio={c.done ? 1 : c.have / c.need}>
        {c.taken ? <Check size={18} strokeWidth={2.6} className="pgh-thread" /> : <Icon size={18} strokeWidth={2} />}
      </Ring>
      <div className="min-w-0 flex-1">
        <div className="caption-sm text-ink-subtle">{h('ch.kicker')}</div>
        <div className="mt-0.5 text-[15px] font-semibold leading-snug text-ink">{h(`ch.${c.id}`)}</div>
        {!c.done && (
          <>
            <div className="caption mt-0.5 leading-snug text-ink-muted">{h(`ch.${c.id}_x`, { need: c.need, have: c.have })}</div>
            {bot && <div className="caption mt-0.5 leading-snug text-ink-subtle">{h('ch.bot_hint')}</div>}
            <button
              type="button"
              data-add-from={bot ? undefined : 'tile'}
              onClick={go}
              className="press pgh-thread -mb-2 -ml-2 mt-0.5 flex items-center gap-0.5 px-2 py-2 text-[13px] font-bold leading-tight"
            >
              {h(bot ? 'ch.open_bot' : 'ch.add')}
              <ChevronRight size={14} strokeWidth={2.6} aria-hidden />
            </button>
          </>
        )}
      </div>
      {c.ready ? (
        <Claim keys={[c.key]} />
      ) : c.taken ? (
        <span className="pgh-thread caption shrink-0 font-semibold">{h('week.got')}</span>
      ) : (
        <span className="shrink-0 text-right">
          <span className="block text-[14px] font-semibold tabular-nums text-ink">+{c.xp} XP</span>
          <CoinsLine n={c.coins} />
        </span>
      )}
    </div>
  )
}
