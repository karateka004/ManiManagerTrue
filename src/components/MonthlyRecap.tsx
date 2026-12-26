import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { DeltaChip } from './ui/DeltaChip'
import { useStore, selectMonthlySummary, selectAnalyticsCurrency } from '../store/transactions'
import { daysIntoMonth, monthKey } from '../lib/monthly'
import { dayjs, formatMoney } from '../lib/format'
import { Money } from './ui/Money'
import { useCatName, useT } from '../lib/i18n'
import { hapticTap } from '../lib/telegram'
import { CategoryIcon } from './icons/CategoryIcon'
import { MASK } from '../lib/clarity'
import { StoryShare } from './StoryShare'

/** Ключ последнего месяца, за который итоги уже посмотрели. */
const SEEN_KEY = 'koshel:recap'
/** Сколько дней нового месяца итоги ещё уместны. Позже это уже не новость. */
const SHOW_DAYS = 10

/**
 * Итоги прошедшего месяца — карточка на Главной в первые дни нового месяца.
 *
 * Не модальное окно: раз в месяц перегораживать вход в приложение неуважительно,
 * а карточку человек видит сам и закрывает, когда прочитал. Закрытая не
 * возвращается — отметка о просмотре лежит рядом с флагом онбординга.
 */
export function MonthlyRecap() {
  // Итоги живут только в начале месяца: в двадцатых числах это уже история —
  // тогда и считать их на каждую запись незачем.
  const summary = useStore((s) => (daysIntoMonth(Date.now()) > SHOW_DAYS ? null : selectMonthlySummary(s)))
  const currency = useStore(selectAnalyticsCurrency)
  const t = useT()
  const catName = useCatName()

  const key = summary ? monthKey(summary.monthStart) : ''
  const [dismissed, setDismissed] = useState(false)

  // Отметку читаем на каждом рендере, а не один раз в начальном состоянии:
  // на первом рендере итогов может ещё не быть (стор поднимается из хранилища),
  // и тогда сравнивать было бы не с чем — карточка показалась бы повторно.
  const seen = useMemo(() => {
    if (!key) return false
    try {
      return localStorage.getItem(SEEN_KEY) === key
    } catch {
      return false
    }
  }, [key])

  if (!summary || dismissed || seen) return null

  const close = () => {
    hapticTap()
    try {
      localStorage.setItem(SEEN_KEY, key)
    } catch {
      /* приватный режим — просто закроем до перезагрузки */
    }
    setDismissed(true)
  }

  const delta = summary.deltaPct === null ? null : Math.round(summary.deltaPct)

  return (
    <div className="card mx-4 mb-3 overflow-hidden">
      <div className="flex items-start justify-between gap-2 px-4 pt-3.5">
        <div>
          <div className="caption text-ink-subtle">
            {t('recap.title', { month: dayjs(summary.monthStart).format('MMMM') })}
          </div>
          <div className="mt-1 text-[26px] font-extrabold leading-none tracking-tight text-ink">
            <Money value={summary.spent} currency={currency} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {delta !== null && delta !== 0 && (
            <DeltaChip delta={delta} />
          )}
          <button
            onClick={close}
            aria-label={t('common.close')}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-sunken text-ink-subtle active:scale-95"
          >
            <X size={15} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      <div className="mt-3 border-t border-hairline">
        {summary.topCategory && (
          <Row
            label={t('recap.top')}
            icon={<CategoryIcon id={summary.topCategory.icon} size={16} />}
            color={summary.topCategory.color}
            name={catName(summary.topCategory.id, summary.topCategory.name)}
            value={formatMoney(summary.topCategory.amount, currency)}
          />
        )}
        {summary.biggest && (
          <Row
            label={t('recap.biggest')}
            name={summary.biggest.note?.trim() || dayjs(summary.biggest.date).format('D MMMM')}
            value={formatMoney(summary.biggest.amount, summary.biggest.currency ?? currency)}
          />
        )}
        <Row label={t('recap.free_days')} value={String(summary.freeDays)} />
        <Row label={t('recap.count')} value={String(summary.count)} />
      </div>
      <StoryShare monthStart={summary.monthStart} className="mx-4 mb-3.5 mt-3 !w-auto" />
    </div>
  )
}

function Row({
  label,
  icon,
  color,
  name,
  value,
}: {
  label: string
  icon?: React.ReactNode
  color?: string
  name?: string
  value: string
}) {
  return (
    <div className="flex items-center gap-2 border-t border-hairline px-4 py-2.5 first:border-t-0">
      <span className="shrink-0 text-[12px] text-ink-subtle">{label}</span>
      <span className="min-w-0 flex flex-1 items-center justify-end gap-1.5">
        {icon && (
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md"
            style={{ background: (color ?? '#8A968F') + '28', color: color ?? '#8A968F' }}
          >
            {icon}
          </span>
        )}
        {name && <span className="truncate text-[13px] font-semibold text-ink" {...MASK}>{name}</span>}
        <span className="tabular shrink-0 text-[13px] font-extrabold text-ink">{value}</span>
      </span>
    </div>
  )
}
