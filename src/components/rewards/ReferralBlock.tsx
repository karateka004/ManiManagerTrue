import { useState, type ReactNode } from 'react'
import { copyText } from '../../lib/clipboard'
import { Send } from 'lucide-react'
import { buildReferralLink, type ReferralFriend } from '../../lib/api'
import { REF_REWARD } from '../../store/transactions'
import { openTelegramLink, hapticTap, hapticSelect } from '../../lib/telegram'
import { dayjs } from '../../lib/format'
import relativeTime from 'dayjs/plugin/relativeTime'
import type { TFunc } from '../../lib/i18n'
import '../../lib/dict/progress'
import { Group, Row } from '../ui/Group'
import { showToast } from '../../lib/toast'
import { MASK } from '../../lib/clarity'

// «2 дня назад» у друга — единственное место с fromNow: плагин едет с «Прогрессом»,
// а не в стартовом чанке (раньше расширялся в lib/format).
dayjs.extend(relativeTime)

/**
 * Друзья: задания за приглашения, ссылка и список присоединившихся — одной
 * группой.
 *
 * 2.0: раньше это были два раздела подряд — «Спешел» с тремя карточками
 * заданий и «Пригласить друзей» с кнопками. По сути одно и то же действие,
 * разнесённое на два заголовка, причём «Спешел» не объяснял, что внутри.
 * Задания приходят сюда готовыми строками (`quests`), чтобы логика борда
 * осталась на странице.
 */
export function ReferralBlock({
  count,
  friends,
  quests,
  t,
}: {
  count: number | null
  friends: ReferralFriend[]
  quests: ReactNode
  t: TFunc
}) {
  const [copied, setCopied] = useState(false)
  const link = buildReferralLink()

  const share = () => {
    hapticTap()
    const text = t('share.text')
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`)
  }

  const copy = async () => {
    hapticSelect()
    if (await copyText(link)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      showToast({ icon: 'link', text: t('toast.link_copied'), sub: link.replace(/^https?:\/\//, '') })
    } else {
      // Не вышло ни одним способом — говорим об этом и подсказываем выход.
      showToast({ icon: 'link', text: t('toast.copy_failed'), sub: t('toast.copy_failed_sub') })
    }
  }

  return (
    <Group
      className="mx-4 mt-6"
      title={t('profile.invite_friends')}
      action={count !== null && count > 0 ? t('profile.invited', { n: count }) : undefined}
    >
      {quests}

      <div className="row">
        <div className="row-main flex-col items-stretch gap-3">
          <p className="caption leading-snug text-ink-muted">{t('profile.invite_text')}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={share}
              className="press flex flex-1 items-center justify-center gap-2 rounded-full bg-brand-500 px-4 py-2.5 text-[14px] font-bold text-white"
            >
              <Send size={16} strokeWidth={2.2} />
              {t('profile.share')}
            </button>
            <button
              type="button"
              onClick={copy}
              className="press rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-bold text-ink"
            >
              {copied ? t('profile.copied') : t('profile.copy')}
            </button>
          </div>
        </div>
      </div>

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
          value={f.pending ? <span className="text-[12px] text-ink-subtle">{t('profile.friend_pending')}</span> : <span className="text-ink-muted">+{REF_REWARD.xp} XP</span>}
          valueSub={dayjs(f.at).fromNow()}
        />
      ))}
    </Group>
  )
}
