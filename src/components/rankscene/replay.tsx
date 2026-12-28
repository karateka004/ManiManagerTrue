import { createRoot } from 'react-dom/client'
import { Play } from 'lucide-react'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import { hapticTap } from '../../lib/telegram'
import { RANKS, rankOf } from '../../lib/ranks'
import { useSceneT } from './text'

let open = false

/** Показать катсцену входа в ранг ещё раз: без вручения, поверх всего. Любой уровень ранга, выше прежних десяти. */
export async function replayRankScene(level: number): Promise<void> {
  const rank = rankOf(level)
  if (open || rank.index < 2) return
  open = true
  const host = document.createElement('div')
  try {
    const { RankEntry } = await import('./RankEntry')
    document.body.append(host)
    const root = createRoot(host)
    const close = () => {
      if (!open) return
      open = false
      // После нажатия: размонтировать корень изнутри его же обработчика нельзя.
      setTimeout(() => {
        root.unmount()
        host.remove()
      }, 0)
    }
    root.render(<RankEntry level={rank.from} actions={<Close onClick={close} />} onClose={close} />)
  } catch {
    // Нет сети — просто не показали.
    open = false
  }
}

function Close({ onClick }: { onClick: () => void }) {
  const st = useSceneT()
  return (
    <button type="button" className="press-soft mt-5 w-full rounded-full bg-white py-3.5 text-[15px] font-bold text-[#14181c]" onClick={onClick}>
      {st('close')}
    </button>
  )
}

/** Тихая кнопка у пройденного ранга на «Пути». `level` — уровень входа: 11, 16, 21, 26. */
export function ReplayRank({ level, className = '' }: { level: number; className?: string }) {
  const t = useT()
  const st = useSceneT()
  const rank = RANKS.find((r) => r.from === level)
  if (!rank || rank.index < 2) return null
  return (
    <button
      type="button"
      className={`press inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-semibold text-white/75 ${className}`}
      aria-label={st('again_label', { rank: t('rank.' + rank.id) })}
      onClick={() => {
        hapticTap()
        void replayRankScene(level)
      }}
    >
      <Play size={13} strokeWidth={2.6} fill="currentColor" aria-hidden />
      {st('again')}
    </button>
  )
}
