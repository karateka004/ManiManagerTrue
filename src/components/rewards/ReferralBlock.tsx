import { useState } from 'react'
import { Check, ChevronDown, Link2, Send } from 'lucide-react'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { copyText } from '../../lib/clipboard'
import { canOpenTitleCard, openTitleCard } from '../../lib/openTitleCard'
import { buildReferralLink, type ReferralFriend } from '../../lib/api'
import { REF_REWARD, useStore } from '../../store/transactions'
import { openTelegramLink, hapticTap, hapticSelect } from '../../lib/telegram'
import { useT } from '../../lib/i18n'
import '../../lib/dict/progress'
import { QUESTS, type QuestDef } from '../../lib/quests'
import { Row } from '../ui/Group'
import { showToast } from '../../lib/toast'
import { MASK } from '../../lib/clarity'
import { ReadyLine } from '../progress/bits'
import { friendsWord, useHubT } from '../progress/text'

// «2 дня назад» у друга — единственное место с fromNow: плагин едет с «Прогрессом»,
// а не в стартовом чанке (раньше расширялся в lib/format).
dayjs.extend(relativeTime)

/** Отметки 1 · 3 · 5 друзей — те же задания-приглашения, просто на одной линии. */
const MARKS = QUESTS.filter((q) => q.group === 'special').sort((a, b) => a.goal - b.goal)
const TOP = MARKS[MARKS.length - 1].goal

/** Доля нити: между отметками — пропорционально числу друзей. */
function threadOf(count: number): number {
  let i = MARKS.findIndex((m) => m.goal > count)
  if (i < 0) i = MARKS.length
  if (i === 0) return 0
  if (i === MARKS.length) return 1
  const a = MARKS[i - 1].goal
  return (i - 1 + (count - a) / (MARKS[i].goal - a)) / (MARKS.length - 1)
}

/**
 * Друзья: три отметки, одна кнопка и список пришедших складкой. Раньше это были
 * три отдельных задания, абзац и две кнопки — самый длинный блок экрана для
 * того, чем пользуются раз в месяц.
 */
export function ReferralBlock({
  count: loaded,
  friends,
  onClaim,
}: {
  /** Засчитанные друзья; null — ещё не знаем (нет сети, не в Telegram). */
  count: number | null
  friends: ReferralFriend[]
  onClaim: (list: QuestDef[], from: Element) => void
}) {
  const t = useT()
  const h = useHubT()
  const lang = useStore((s) => s.lang)
  const claimed = useStore((s) => s.claimedQuests)
  const [open, setOpen] = useState(false)
  // Забранная отметка — точно достигнутая, даже если ответа сервера ещё нет.
  const count = Math.max(loaded ?? 0, ...MARKS.filter((m) => claimed.includes(m.id)).map((m) => m.goal))
  const link = buildReferralLink()
  const ready = MARKS.filter((m) => !claimed.includes(m.id) && count >= m.goal)

  const share = () => {
    hapticTap()
    // С картинкой и титулом зовёт лучше, чем голая ссылка; записей ещё нет — ссылка.
    if (canOpenTitleCard()) return openTitleCard()
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('share.text'))}`)
  }
  const copy = async () => {
    hapticSelect()
    if (await copyText(link)) showToast({ icon: 'link', text: t('toast.link_copied'), sub: link.replace(/^https?:\/\//, '') })
    // Не вышло ни одним способом — говорим об этом и подсказываем выход.
    else showToast({ icon: 'link', text: t('toast.copy_failed'), sub: t('toast.copy_failed_sub') })
  }

  return (
    <section className="card mx-4 mt-4 overflow-hidden" data-friends>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pt-3.5">
        <h2 className="text-[16px] font-bold leading-tight text-ink">{h('fr.title')}</h2>
        <span className="caption tabular-nums text-ink-muted">
          {count > TOP ? h('fr.mark', { n: count, word: friendsWord(lang, count) }) : h('fr.of', { n: count, total: TOP })}
        </span>
      </div>

      <div className="relative px-4 pt-3">
        <div className="relative grid grid-cols-3">
          <span className="pgh-strap" aria-hidden>
            <i style={{ transform: `scaleX(${threadOf(count)})` }} />
          </span>
          {MARKS.map((m) => {
            const taken = claimed.includes(m.id)
            const now = ready.includes(m)
            return (
              <div key={m.id} className="flex min-w-0 flex-col items-center gap-1 text-center" data-friend-mark={taken ? 'taken' : now ? 'ready' : 'ahead'}>
                <span
                  className={`relative flex h-11 w-11 items-center justify-center rounded-full text-[15px] font-bold ${
                    taken ? 'bg-brand-600 text-white' : now ? 'pgh-node-ready bg-surface-raised text-ink' : 'pgh-node bg-surface-raised text-ink-muted'
                  }`}
                  aria-hidden
                >
                  {taken ? <Check size={18} strokeWidth={2.8} /> : m.goal}
                </span>
                <span className="caption-sm font-semibold text-ink">{h('fr.mark', { n: m.goal, word: friendsWord(lang, m.goal) })}</span>
                <span className={`caption-sm tabular-nums ${now ? 'pgh-thread font-semibold' : 'text-ink-muted'}`}>{taken ? h('fr.got') : `+${m.xp}\u00A0XP`}</span>
              </div>
            )
          })}
        </div>
        {ready.length > 0 && (
          <ReadyLine
            n={ready.length}
            xp={ready.reduce((n, m) => n + m.xp, 0)}
            coins={ready.reduce((n, m) => n + m.coins, 0)}
            onClaim={(from) => onClaim(ready, from)}
            className="mt-3 border-t border-hairline pt-3"
          />
        )}
        <p className="caption mt-3 leading-snug text-ink-muted [text-wrap:pretty]">{h('fr.each', { xp: REF_REWARD.xp, coins: REF_REWARD.coins })}</p>
        <div className="mb-3.5 mt-3 flex gap-2">
          <button
            type="button"
            onClick={share}
            className="press flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-surface-sunken min-h-[44px] px-4 text-[14px] font-bold text-ink"
          >
            <Send size={16} strokeWidth={2.2} aria-hidden />
            {h('fr.call')}
          </button>
          <button
            type="button"
            onClick={copy}
            aria-label={h('fr.copy')}
            className="press flex w-11 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink"
          >
            <Link2 size={18} strokeWidth={2.2} aria-hidden />
          </button>
        </div>
      </div>

      {friends.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              hapticTap()
              setOpen((v) => !v)
            }}
            className="press-soft flex w-full items-center justify-between gap-3 border-t border-hairline px-4 py-3 text-left text-[14px] font-semibold text-ink"
          >
            {h('fr.show', { n: friends.length })}
            <ChevronDown size={17} strokeWidth={2.4} className={`shrink-0 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {open && (
            <div className="grouped border-t border-hairline">
              {friends.map((f) => (
                <Row
                  key={f.id}
                  lead={
                    <span className="mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-[14px] font-bold text-ink-muted">
                      {(f.name?.[0] ?? '?').toUpperCase()}
                    </span>
                  }
                  title={<span {...MASK}>{f.name}</span>}
                  subtitle={f.username ? <span {...MASK}>@{f.username}</span> : undefined}
                  value={
                    f.pending ? (
                      <span className="text-[12px] text-ink-muted">{t('profile.friend_pending')}</span>
                    ) : (
                      <span className="text-ink-muted">+{REF_REWARD.xp} XP</span>
                    )
                  }
                  valueSub={dayjs(f.at).fromNow()}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}
