import { memo, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { BottomSheet, SheetDragZone } from '../ui/BottomSheet'
import { Money } from '../ui/Money'
import { CategoryIcon } from '../icons/CategoryIcon'
import { useStore, selectAllCategories, selectTransactionsByCategory, type Transaction } from '../../store/transactions'
import { selectBridge, selectCategoryMonths, selectOverview, selectRace, type CategoryMonth } from '../../store/analytics'
import { dayjs, formatDay, formatMoney, type Currency } from '../../lib/format'
import { useCatName, useT } from '../../lib/i18n'
import '../../lib/dict/entry'
import { same as alike } from '../../lib/insight-lab'
import { cardPaint } from '../../lib/categoryOrder'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { MASK, UNMASK } from '../../lib/clarity'
import type { PlanTab } from '../home/BudgetBlock'
import { monthIn, monthShort } from './text'
import { says } from './say'
import './sheets.css'

const useSay = says({
  ru: {
    more: 'на {sum} больше, чем {when}',
    less: 'на {sum} меньше, чем {when}',
    same: 'почти столько же, сколько {when}',
    fresh: '{when} трат не было',
    by: 'к\u00A0{day}',
    last: 'в\u00A0прошлый раз',
    waits: 'платёж ещё впереди',
    in_month: 'в\u00A0{month}',
    limit: 'Поставить лимит',
    left: 'По лимиту осталось {sum}',
    over: 'Лимит превышен на {sum}',
  },
  en: {
    more: '{sum} more than {when}',
    less: '{sum} less than {when}',
    same: 'about the same as {when}',
    fresh: 'nothing {when}',
    by: 'by\u00A0{day}',
    last: 'last time',
    waits: 'the payment is still to come',
    in_month: 'in\u00A0{month}',
    limit: 'Set a limit',
    left: '{sum} left within the limit',
    over: '{sum} over the limit',
  },
})

interface Props {
  /** Открытая категория; null — шторка закрыта. */
  categoryId: string | null
  onClose: () => void
  onEditTx: (t: Transaction) => void
  onPlan: (tab: PlanTab) => void
}

/** Сколько записей сразу и сколько добавляет «Показать ещё». */
const PAGE = 40

/**
 * Карточка одной категории: сколько ушло и лучше это прошлого раза или хуже,
 * полгода столбиков (палец показывает месяц крупным числом), лимит и записи
 * периода. Отвечает на «много это для меня?» и «из чего сложилось?».
 */
export function CategorySheet({ categoryId, onClose, onEditTx, onPlan }: Props) {
  // Без min-h: при паре операций лист не должен занимать три четверти экрана
  return (
    <BottomSheet open={categoryId !== null} onClose={onClose}>
      {categoryId !== null && <Body categoryId={categoryId} onClose={onClose} onEditTx={onEditTx} onPlan={onPlan} />}
    </BottomSheet>
  )
}

function Body({ categoryId, onClose, onEditTx, onPlan }: Props & { categoryId: string }) {
  const [shown, setShown] = useState(PAGE)
  const [at, setAt] = useState(-1)
  const months = useStore((s) => selectCategoryMonths(s, categoryId))
  const rows = useStore((s) => selectTransactionsByCategory(s, categoryId))
  const categories = useStore(selectAllCategories)
  const o = useStore(selectOverview)
  const step = useStore((s) => selectBridge(s)?.steps.find((x) => x.categoryId === categoryId))
  const limit = useStore((s) => s.budgets[categoryId] ?? 0)
  const main = useStore((s) => s.currency)
  const lang = useStore((s) => s.lang)
  const t = useT()
  const say = useSay()
  const catName = useCatName()

  const cat = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId])
  const color = cat?.color ?? '#8A968F'
  // Категория дохода («Зарплата») — из доходов периода: раньше карточка искала
  // её только среди расходов и показывала «0 ₽» над списком с авансом.
  const spent = o.categories.find((c) => c.categoryId === categoryId)
  const amount = spent?.amount ?? o.incomeCategories.find((c) => c.categoryId === categoryId)?.amount ?? rows.reduce((a, x) => a + x.amount, 0)

  // Разница — та же, что в строке категории: по существу, без сдвига платежа по дням.
  const delta = step ? step.delta - (step.shift ?? 0) : 0
  const same = !step || alike(step.was + delta, step.was)
  const sum = (v: number) => formatMoney(Math.round(Math.abs(v)), o.currency)
  const month = months[at]

  // С чем сравниваем: идущий период — к тому же дню («к 22 ноября»), прошедший месяц — с месяцем.
  const since = useStore((s) => selectRace(s)?.prevStart ?? 0)
  const mode = useStore((s) => s.period.mode)
  const when = () => {
    if (!since || mode === 'day') return say('last')
    const first = dayjs(since)
    if (o.complete || o.whole) return mode === 'month' ? say('in_month', { month: monthIn(lang, first.month()) }) : say('last')
    const d = first.add(o.daysPassed - 1, 'day')
    const day = mode === 'month' && d.month() !== first.month() ? first.endOf('month') : d
    return say('by', { day: formatDay(day).replace(' ', '\u00A0') })
  }

  // Лимит — на текущий месяц и в основной валюте: про прошлый период он ничего не говорит.
  const limitable = spent !== undefined && o.currency === main && mode === 'month' && !o.complete
  const left = limit - amount

  const open = (tx: Transaction) => {
    hapticTap()
    onClose()
    onEditTx(tx)
  }

  return (
    <div className="px-5 pb-2" style={{ '--c': color, '--on': cardPaint(color)?.color } as CSSProperties}>
      <SheetDragZone className="flex items-center gap-3">
        <span className="cs-ico">
          <CategoryIcon id={cat?.icon ?? 'other'} size={20} />
        </span>
        <div className="min-w-0 flex-1 line-clamp-2 text-[17px] font-extrabold leading-tight text-ink" {...MASK}>
          {catName(categoryId, cat?.name ?? categoryId)}
        </div>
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

      <div className="mt-4 text-[40px] font-extrabold leading-none tracking-[-0.04em] text-ink" {...MASK}>
        <Money value={month ? month.amount : amount} currency={o.currency} />
      </div>
      {(month || step) && (
        <div className="mt-2 text-[15px] font-semibold leading-snug" {...MASK}>
          {month ? (
            say('in_month', { month: monthIn(lang, new Date(month.start).getMonth()) })
          ) : step!.waiting && same ? (
            say('waits')
          ) : same ? (
            say('same', { when: when() })
          ) : step!.was === 0 ? (
            say('fresh', { when: when() }).replace(/^./, (c) => c.toUpperCase())
          ) : (
            <span className={delta > 0 ? 'an-t-up' : 'an-t-ok'}>{say(delta > 0 ? 'more' : 'less', { sum: sum(delta), when: when() })}</span>
          )}
        </div>
      )}

      <Months months={months} at={at} onAt={setAt} limit={limitable ? limit : 0} lang={lang} currency={o.currency} />

      {limitable && (
        <button
          type="button"
          onClick={() => {
            hapticTap()
            onClose()
            onPlan('limits')
          }}
          className="press-soft mt-4 flex w-full items-center justify-between gap-3 rounded-full bg-surface-sunken px-5 py-3.5 text-left text-[15px] font-bold text-ink"
        >
          <span className={limit > 0 && left < 0 ? 'an-t-up' : ''} {...(limit > 0 ? MASK : UNMASK)}>
            {limit > 0 ? say(left < 0 ? 'over' : 'left', { sum: sum(left) }) : say('limit')}
          </span>
          <ChevronRight aria-hidden size={18} strokeWidth={2.4} className="shrink-0 text-ink-subtle" />
        </button>
      )}

      {rows.length === 0 ? (
        <div className="py-8 text-center text-[15px] text-ink-subtle">{t('cat.empty')}</div>
      ) : (
        <div className="mt-4">
          {rows.slice(0, shown).map((tx) => (
            <Entry key={tx.id} tx={tx} currency={o.currency} onOpen={open} />
          ))}
          {rows.length > shown && (
            <button
              onClick={() => setShown((n) => n + PAGE)}
              className="w-full border-t border-hairline py-3.5 text-center text-[15px] font-semibold text-brand-600 active:opacity-70 dark:text-brand-300"
            >
              {t('cat.more', { n: rows.length - shown })}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Entry({ tx, currency, onOpen }: { tx: Transaction; currency: Currency; onOpen: (t: Transaction) => void }) {
  const note = tx.note?.trim()
  const day = formatDay(+dayjs(tx.date))
  return (
    <button onClick={() => onOpen(tx)} className="flex w-full items-center gap-3 border-t border-hairline py-3 text-left first:border-t-0 active:opacity-70">
      <span className="min-w-0 flex-1" {...MASK}>
        <span className="note-full text-[15px] font-semibold leading-snug text-ink">{note || day}</span>
        {note && <span className="block text-[13px] text-ink-subtle">{day}</span>}
      </span>
      <span className="tabular shrink-0 text-[15px] font-extrabold text-ink" {...MASK}>
        {formatMoney(tx.amount, tx.currency ?? currency)}
      </span>
    </button>
  )
}

/**
 * Полгода столбиков. Палец ведёт по ним — крупное число сверху становится
 * суммой месяца, отпустил — снова сумма периода. Пунктир — лимит.
 */
const Months = memo(function Months({
  months,
  at,
  onAt,
  limit,
  lang,
  currency,
}: {
  months: CategoryMonth[]
  at: number
  onAt: (i: number) => void
  limit: number
  lang: string
  currency: Currency
}) {
  const box = useRef<HTMLDivElement>(null)
  const rect = useRef<DOMRect | null>(null)
  const max = Math.max(...months.map((m) => m.amount), limit * 1.08, 1)
  const pick = (e: PointerEvent) => {
    const r = rect.current
    if (!r) return
    const i = Math.min(months.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * months.length)))
    if (i === at) return
    hapticSelect()
    onAt(i)
  }
  const drop = () => {
    rect.current = null
    onAt(-1)
  }
  return (
    <div
      ref={box}
      className="cs-months"
      data-tap-keep
      data-swipe-ignore
      onPointerDown={(e) => {
        rect.current = box.current!.getBoundingClientRect()
        pick(e)
      }}
      onPointerMove={pick}
      onPointerUp={drop}
      onPointerCancel={drop}
      onPointerLeave={drop}
    >
      {limit > 0 && <i aria-hidden className="cs-limit" style={{ bottom: `calc(20px + (100% - 20px) * ${limit / max})` }} />}
      {months.map((m, i) => (
        <span key={m.start} className="cs-month" data-on={at === i ? '' : undefined} data-off={at >= 0 && at !== i ? '' : undefined} data-now={at < 0 && i === months.length - 1 ? '' : undefined}>
          <span className="sr-only" {...MASK}>
            {formatMoney(m.amount, currency)}
          </span>
          <span aria-hidden className="cs-track">
            <i className="grow-y-d" style={{ height: `${Math.max(2.5, (m.amount / max) * 100)}%`, animationDelay: `${60 + i * 40}ms` }} />
          </span>
          <span className="cs-name">{monthShort(lang, new Date(m.start).getMonth())}</span>
        </span>
      ))}
    </div>
  )
})
