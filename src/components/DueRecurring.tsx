import { Repeat } from 'lucide-react'
import { useStore, selectRecurring, takeStreakCredit } from '../store/transactions'
import { localDayKey, daysBetween } from '../lib/day'
import { formatMoney, dayjs } from '../lib/format'
import { useCatName, useT } from '../lib/i18n'
import { hapticNotify, hapticTap } from '../lib/telegram'
import { CategoryIcon } from './icons/CategoryIcon'

/** Сколько дней после ожидаемой даты подсказка ещё уместна. */
const FRESH_DAYS = 7
/** Больше двух строк на Главной — это уже не подсказка, а список дел. */
const MAX_ROWS = 2

/**
 * «Пора записать» — постоянные траты, срок которых подошёл, а записи нет.
 *
 * Замыкает цикл, ради которого искались регулярные платежи: приложение само
 * заметило повтор, само поняло, что очередной платёж не записан, и предлагает
 * внести его одним касанием. Для приложения с ручным вводом трение записи —
 * главная причина, по которой его забрасывают.
 *
 * Показываем только свежие: если срок прошёл больше недели назад, платёж,
 * скорее всего, просто закончился, и напоминать о нём месяцами незачем.
 * В Аналитике такие строки всё равно видны — там панель, а не подсказка.
 */
export function DueRecurring() {
  const all = useStore(selectRecurring)
  const commitTransaction = useStore((s) => s.commitTransaction)
  const t = useT()
  const catName = useCatName()

  const today = localDayKey(Date.now())
  const rows = all.filter((r) => r.due && daysBetween(r.nextDay, today) <= FRESH_DAYS).slice(0, MAX_ROWS)
  if (rows.length === 0) return null

  const record = (r: (typeof rows)[number]) => {
    hapticNotify('success')
    const { coins, coinDay } = useStore.getState()
    const id = commitTransaction(
      {
        type: 'expense',
        amount: r.amount,
        categoryId: r.categoryId,
        currency: r.currency,
        note: r.title || undefined,
        date: dayjs().format('YYYY-MM-DD'),
      },
      null,
    )
    // Тот же тост, что у шторки: день серии, монеты и «Отменить» — раньше
    // запись одним касанием шла молча, и случайное касание было не вернуть.
    // Итог засчёта забираем сразу, тост — ленивым модулем.
    const credit = takeStreakCredit()
    const sub = `${r.title || catName(r.categoryId, r.name)} · −${formatMoney(r.amount, r.currency).replace('−', '')}`
    void import('../lib/recordToast').then((m) => m.showRecordToast(id, { coins, coinDay }, sub, credit)).catch(() => {})
  }

  return (
    <div className="card mx-4 mb-3 px-4 py-3">
      <div className="mb-1 flex items-center gap-2">
        <Repeat size={14} strokeWidth={2.4} className="text-ink-subtle" />
        <span className="caption text-ink-subtle">{t('due.title')}</span>
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ background: r.color + '28', color: r.color }}
          >
            <CategoryIcon id={r.icon} size={18} />
          </span>
          <div className="min-w-min max-w-full flex-1">
            <div className="line-clamp-2 break-words text-[14px] font-semibold leading-snug text-ink">
              {r.title || catName(r.categoryId, r.name)}
            </div>
            <div className="tabular text-[12px] text-ink-subtle">{formatMoney(r.amount, r.currency)}</div>
          </div>
          <button
            onClick={() => {
              hapticTap()
              record(r)
            }}
            className="press relative ml-auto shrink-0 rounded-full bg-brand-500 px-3 py-1.5 min-[360px]:px-3.5 text-[12px] font-bold text-white after:absolute after:-inset-2"
          >
            {t('due.record')}
          </button>
        </div>
      ))}
    </div>
  )
}
