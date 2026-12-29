import { memo } from 'react'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import { useStore } from '../store/transactions'
import { useT } from '../lib/i18n'
import '../lib/dict/profile'
import { RELEASES, APP_VERSION, type ReleaseNote } from '../lib/whatsnew'
import { cmpVersion } from '../lib/releaseVersions'
import { AFTER_SHEET, useGrow } from '../lib/useGrow'

interface Props {
  open: boolean
  onClose: () => void
  /**
   * Версия, до которой пользователь уже видел изменения. Всё, что новее,
   * помечается плашкой «новое».
   */
  seenVersion: string
}

/**
 * История обновлений отдельным разделом в Профиле. Заменила всплывающую на
 * весь экран шторку «Что нового» при запуске: человек читает изменения сам,
 * когда захочет, а о новых узнаёт по счётчику на строке в Профиле.
 */
export function ChangelogSheet({ open, onClose, seenVersion }: Props) {
  const t = useT()

  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" maxHeight="92vh" padBottom={0}>
      <SheetHeader title={t('changelog.title')} subtitle={t('changelog.current', { v: APP_VERSION })} onClose={onClose} />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        <ReleaseList seenVersion={seenVersion} />
      </div>
    </BottomSheet>
  )
}

/** Сколько релизов закрывают лист целиком даже на высоком экране: от 14 пунктов, ~70 px каждый. */
const FIRST = (() => {
  let items = 0
  return RELEASES.findIndex((r) => (items += r.items.length) >= 14) + 1 || RELEASES.length
})()

/**
 * Список живёт отдельно и монтируется вместе с листом: сначала релизы первого
 * экрана, остальные восемьдесят — по четыре в простое, когда шторка уже встала (по
 * одному быстрая прокрутка догоняла конец списка и упиралась в него).
 */
function ReleaseList({ seenVersion }: { seenVersion: string }) {
  const shown = useGrow(RELEASES.length, FIRST, 4, { delay: AFTER_SHEET })
  return (
    <div className="flex flex-col gap-3">
      {RELEASES.slice(0, shown).map((r) => (
        <Release key={r.version} r={r} isNew={cmpVersion(r.version, seenVersion) > 0} />
      ))}
    </div>
  )
}

/** memo — новая порция не перерисовывает уже показанные релизы. */
const Release = memo(function Release({ r, isNew }: { r: ReleaseNote; isNew: boolean }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  return (
    <div className="rounded-3xl bg-surface-sunken/60 p-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-balance text-[15px] font-bold leading-snug text-ink">{r.title[lang]}</span>
          {isNew && (
            <span className="shrink-0 rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {t('changelog.new')}
            </span>
          )}
        </div>
        <span className="mt-0.5 shrink-0 text-[12px] tabular text-ink-subtle">v{r.version}</span>
      </div>
      <div className="flex flex-col gap-2">
        {r.items.map((it, i) => (
          <div key={i} className="flex items-start gap-2.5">
            {/* Точка вместо эмодзи у каждого пункта: 150 разных пиктограмм
                в одном списке читались как рябь, а не как перечень. */}
            <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-ink-subtle" aria-hidden />
            <span className="min-w-0 text-pretty text-[14px] leading-snug text-ink-muted">{it.text[lang]}</span>
          </div>
        ))}
      </div>
    </div>
  )
})
