import { useMemo, useState } from 'react'
import { DeltaChip } from '../ui/DeltaChip'
import { X } from 'lucide-react'
import { BottomSheet, SheetDragZone } from '../ui/BottomSheet'
import { CategoryIcon } from '../icons/CategoryIcon'
import { useStore, selectAllCategories, selectTransactionsByCategory, type Transaction } from '../../store/transactions'
import { selectCategoryMonths, selectOverview } from '../../store/analytics'
import { formatMoney, dayjs } from '../../lib/format'
import { useCatName, useT } from '../../lib/i18n'
import '../../lib/dict/entry'
import { hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { monthShort } from './text'

interface Props {
  /** Открытая категория; null — шторка закрыта. */
  categoryId: string | null
  onClose: () => void
  onEditTx: (t: Transaction) => void
}

/** Сколько записей сразу и сколько добавляет «Показать ещё». */
const PAGE = 40

/**
 * Карточка одной категории: помесячный след за полгода и операции периода.
 *
 * Открывается из «Потока денег». До неё разбивка по категориям была тупиком:
 * видно, что «Машина — 455 €», но не видно, много это для неё или нет и из
 * чего сумма сложилась. Полгода столбиков отвечают на первый вопрос, список
 * операций — на второй.
 */
export function CategorySheet({ categoryId, onClose, onEditTx }: Props) {
  // Без min-h: при паре операций лист не должен занимать три четверти экрана
  return (
    <BottomSheet open={categoryId !== null} onClose={onClose}>
      {categoryId !== null && <Body categoryId={categoryId} onClose={onClose} onEditTx={onEditTx} />}
    </BottomSheet>
  )
}

function Body({ categoryId, onClose, onEditTx }: { categoryId: string; onClose: () => void; onEditTx: (t: Transaction) => void }) {
  const [shown, setShown] = useState(PAGE)
  const months = useStore((s) => selectCategoryMonths(s, categoryId))
  const rows = useStore((s) => selectTransactionsByCategory(s, categoryId))
  const categories = useStore(selectAllCategories)
  const o = useStore(selectOverview)
  const lang = useStore((s) => s.lang)
  const t = useT()
  const catName = useCatName()
  const day = (iso: string) => dayjs(iso).format(lang === 'en' ? 'MMMM D' : 'D MMMM')

  const cat = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId])
  const color = cat?.color ?? '#8A968F'
  // Категория дохода («Зарплата») — из доходов периода: раньше карточка искала
  // её только среди расходов и показывала «0 ₽» над списком с авансом.
  const inPeriod = o.categories.find((c) => c.categoryId === categoryId) ?? o.incomeCategories.find((c) => c.categoryId === categoryId)
  const amount = inPeriod?.amount ?? rows.reduce((a, x) => a + x.amount, 0)
  const delta = inPeriod?.deltaPct === null || inPeriod === undefined ? null : Math.round(inPeriod.deltaPct)
  const max = Math.max(...months.map((m) => m.amount), 1)

  const open = (tx: Transaction) => {
    hapticTap()
    onClose()
    onEditTx(tx)
  }

  return (
    <div className="px-5 pb-2">
      <SheetDragZone className="flex items-center gap-3">
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          style={{ background: color + '28', color }}
        >
          <CategoryIcon id={cat?.icon ?? 'other'} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[17px] font-extrabold leading-tight text-ink">{catName(categoryId, cat?.name ?? categoryId)}</div>
          <div className="mt-0.5 tabular text-[13px] text-ink-subtle" {...MASK}>
            {formatMoney(amount, o.currency)}
          </div>
        </div>
        {delta !== null && delta !== 0 && (
          <DeltaChip delta={delta} />
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onClose}
          aria-label={t('common.close')}
          className="press relative flex h-9 w-9 after:absolute after:-inset-1 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"
        >
          <X size={18} strokeWidth={2.4} />
        </button>
      </SheetDragZone>

      {/* Полгода столбиков: столбик обязан считаться от родителя с высотой */}
      <div className="mt-5 section-title">
        {t('cat.half_year')}
      </div>
      <div className="mt-2 flex h-24 items-stretch gap-2">
        {months.map((m, i) => {
          const last = i === months.length - 1
          return (
            <div key={m.start} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
              <div className="flex w-full flex-1 items-end">
                <span
                  aria-hidden
                  className="grow-y-d block w-full rounded-t-lg rounded-b"
                  style={
                    {
                      height: `${Math.max(3, (m.amount / max) * 100)}%`,
                      background: color,
                      opacity: last ? 1 : 0.4,
                      '--d': 60 + i * 50,
                    } as React.CSSProperties
                  }
                />
              </div>
              <span className={`truncate text-[10px] font-bold ${last ? 'text-ink' : 'text-ink-subtle'}`}>
                {monthShort(lang, new Date(m.start).getMonth())}
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt-5 section-title">
        {t('cat.in_period')}
      </div>
      {rows.length === 0 ? (
        <div className="py-6 text-center text-[13px] text-ink-subtle">{t('cat.empty')}</div>
      ) : (
        <div className="mt-1">
          {rows.slice(0, shown).map((tx) => (
            <button
              key={tx.id}
              onClick={() => open(tx)}
              className="flex w-full items-center gap-3 border-t border-hairline py-2.5 text-left first:border-t-0 active:opacity-70"
            >
              <div className="min-w-0 flex-1" {...MASK}>
                <div className="note-full text-[14px] font-semibold leading-snug text-ink">
                  {tx.note?.trim() || day(tx.date)}
                </div>
                {tx.note?.trim() && (
                  <div className="text-[12px] text-ink-subtle">{day(tx.date)}</div>
                )}
              </div>
              <span className="tabular shrink-0 text-[14px] font-extrabold text-ink">
                {formatMoney(tx.amount, tx.currency ?? o.currency)}
              </span>
            </button>
          ))}
          {rows.length > shown && (
            <button
              onClick={() => setShown((n) => n + PAGE)}
              className="w-full border-t border-hairline py-3.5 text-center text-[14px] font-semibold text-brand-600 active:opacity-70 dark:text-brand-300"
            >
              {t('cat.more', { n: rows.length - shown })}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
