import { useMemo, useRef, type CSSProperties } from 'react'
import { BottomSheet } from '../ui/BottomSheet'
import { CategoryIcon } from '../icons/CategoryIcon'
import { useStore, selectAllCategories, selectAnalyticsCurrency, type Transaction } from '../../store/transactions'
import { selectDayTransactions } from '../../store/analytics'
import { dayjs, formatMoney } from '../../lib/format'
import { useCatName } from '../../lib/i18n'
import { cardPaint } from '../../lib/categoryOrder'
import { hapticTap } from '../../lib/telegram'
import { MASK } from '../../lib/clarity'
import { Money } from '../ui/Money'
import { says } from './say'
import './sheets.css'

const useSay = says({
  ru: { empty: 'В этот день записей нет', income: 'Пришло {sum}' },
  en: { empty: 'No entries on this day', income: '{sum} received' },
})

/**
 * Шторка дня из календаря: сколько ушло и пришло, и все записи дня. Запись
 * открывается на правку — календарь из картинки становится инструментом.
 */
export function DaySheet({ dayKey, onClose, onEditTx }: { dayKey: number | null; onClose: () => void; onEditTx: (t: Transaction) => void }) {
  // Пока шторка уезжает, день уже сброшен — держим последний, чтобы заголовок не пропал.
  const shown = useRef<number | null>(null)
  if (dayKey !== null) shown.current = dayKey
  const key = shown.current
  const lang = useStore((s) => s.lang)
  // Дата — заголовком, день недели — под ней: одной строкой «Понедельник, 18 января» не помещалось.
  const d = dayjs(key ?? undefined)
  const year = d.isSame(dayjs(), 'year') ? '' : lang === 'en' ? ', YYYY' : ' YYYY'
  const weekday = d.format('dddd')
  return (
    <BottomSheet
      open={dayKey !== null}
      onClose={onClose}
      title={d.format((lang === 'en' ? 'MMMM D' : 'D MMMM') + year)}
      subtitle={weekday.charAt(0).toUpperCase() + weekday.slice(1)}
      maxHeight="80vh"
    >
      {key !== null && <Body dayKey={key} onClose={onClose} onEditTx={onEditTx} />}
    </BottomSheet>
  )
}

function Body({ dayKey, onClose, onEditTx }: { dayKey: number; onClose: () => void; onEditTx: (t: Transaction) => void }) {
  const rows = useStore((s) => selectDayTransactions(s, dayKey))
  const categories = useStore(selectAllCategories)
  const currency = useStore(selectAnalyticsCurrency)
  const catName = useCatName()
  const say = useSay()
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const spent = rows.reduce((a, x) => (x.type === 'expense' && !x.adjust ? a + x.amount : a), 0)
  const income = rows.reduce((a, x) => (x.type === 'income' && !x.adjust ? a + x.amount : a), 0)

  if (rows.length === 0) return <div className="px-5 py-10 text-center text-[15px] text-ink-subtle">{say('empty')}</div>

  // «Сверить баланс» — в списке, но не в сумме: это не трата.
  // Главное число — траты дня; день без трат — его доход.
  const hero = spent > 0 ? spent : income
  return (
    <div className="px-5 pb-2">
      {hero > 0 && (
        <div className={`text-[40px] font-extrabold leading-none tracking-[-0.04em] ${spent > 0 ? 'text-ink' : 'an-t-ok'}`} {...MASK}>
          {spent > 0 ? '' : '+'}
          <Money value={hero} currency={currency} />
        </div>
      )}
      {spent > 0 && income > 0 && (
        <div className="an-t-ok mt-2 text-[15px] font-semibold" {...MASK}>
          {say('income', { sum: formatMoney(income, currency) })}
        </div>
      )}
      <div className="mt-4">
        {rows.map((x) => {
          const c = byId.get(x.categoryId)
          const color = c?.color ?? '#8A968F'
          const name = catName(x.categoryId, c?.name ?? x.categoryId)
          const note = x.note?.trim()
          return (
            <button
              key={x.id}
              type="button"
              onClick={() => {
                hapticTap()
                onClose()
                onEditTx(x)
              }}
              className="flex w-full items-center gap-3 border-t border-hairline py-3 text-left first:border-t-0 active:opacity-70"
            >
              <span className="cs-ico" style={{ '--c': color, '--on': cardPaint(color)?.color } as CSSProperties}>
                <CategoryIcon id={c?.icon ?? 'other'} size={19} />
              </span>
              <span className="min-w-0 flex-1" {...MASK}>
                <span className="note-full text-[15px] font-semibold leading-snug text-ink">{note || name}</span>
                <span className="block text-[13px] text-ink-subtle">{note ? name : dayjs(x.date).format('HH:mm')}</span>
              </span>
              <span
                className={`shrink-0 text-[15px] font-extrabold tabular ${x.type === 'income' ? 'an-t-ok' : 'text-ink'}`}
                {...MASK}
              >
                {(x.type === 'income' ? '+' : '') + formatMoney(x.amount, x.currency ?? currency)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
