import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, Plus, Trash2, Undo2 } from 'lucide-react'
import { useStore, selectAnalyticsCurrency, type Debt } from '../store/transactions'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import { CurrencyChips, useCurrencyOptions } from './planning/InvestmentsTab'
import { AmountInput } from './planning/AmountInput'
import { formatMoney, dayjs } from '../lib/format'
import { type Currency } from '../lib/currencies'
import { hapticNotify, hapticSelect, hapticTap } from '../lib/telegram'
import { showToast } from '../lib/toast'
import { clarityEvent, MASK } from '../lib/clarity'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Долги',
    hint: 'Запиши, кому дал в долг или у кого взял,\u00A0— Кошель покажет остаток, а бот напомнит в день срока. На баланс и аналитику долги не влияют.',
    lent: 'Мне должны',
    borrowed: 'Я должен',
    add: 'Добавить долг',
    iLent: 'Я дал в долг',
    iBorrowed: 'Я взял в долг',
    person: 'Кому',
    personFrom: 'У кого',
    personPh: 'Имя',
    amount: 'Сумма',
    due: 'Срок возврата',
    dueNone: 'без срока',
    note: 'Заметка',
    notePh: 'Необязательно',
    save: 'Сохранить',
    cancel: 'Отмена',
    of: 'из {sum}',
    repaidSum: 'возвращено {sum}',
    until: 'вернуть до {date}',
    overdue: 'просрочено с {date}',
    today: 'срок сегодня',
    repay: 'Вернули часть',
    repayMine: 'Вернул часть',
    repayPh: 'Сумма',
    close: 'Вернули всё',
    closeMine: 'Вернул всё',
    closed: 'Закрытые',
    closedOn: 'закрыт {date}',
    reopen: 'Открыть снова',
    remove: 'Удалить',
    removed: 'Долг удалён',
    undo: 'Отменить',
    done: 'Долг закрыт',
  },
  en: {
    title: 'Debts',
    hint: 'Note who you lent to or borrowed from\u00A0— Koshel shows what’s left, and the bot reminds you on the due date. Debts don’t affect your balance or analytics.',
    lent: 'Owed to me',
    borrowed: 'I owe',
    add: 'Add a debt',
    iLent: 'I lent',
    iBorrowed: 'I borrowed',
    person: 'To',
    personFrom: 'From',
    personPh: 'Name',
    amount: 'Amount',
    due: 'Due date',
    dueNone: 'no due date',
    note: 'Note',
    notePh: 'Optional',
    save: 'Save',
    cancel: 'Cancel',
    of: 'of {sum}',
    repaidSum: '{sum} repaid',
    until: 'due {date}',
    overdue: 'overdue since {date}',
    today: 'due today',
    repay: 'Partly repaid',
    repayMine: 'I repaid part',
    repayPh: 'Amount',
    close: 'Fully repaid',
    closeMine: 'I repaid it all',
    closed: 'Closed',
    closedOn: 'closed {date}',
    reopen: 'Reopen',
    remove: 'Delete',
    removed: 'Debt deleted',
    undo: 'Undo',
    done: 'Debt closed',
  },
}
type T = (typeof TEXT)['ru']

const parseAmount = (raw: string): number => {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : NaN
}
const todayKey = () => dayjs().format('YYYY-MM-DD')

/**
 * Долги (2.15): «мне должны» и «я должен» с остатком, частичными возвратами и
 * сроком. Список живёт отдельно от операций, как активы: это памятка, а не
 * трата. Напоминание в день срока шлёт бот (worker/src/debts.ts).
 */
export default function DebtsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lang = useStore((s) => s.lang)
  const t = TEXT[lang === 'en' ? 'en' : 'ru']
  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" maxHeight="92vh" padBottom={0}>
      <SheetHeader title={t.title} onClose={onClose} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-1">
        <DebtsBody t={t} />
      </div>
    </BottomSheet>
  )
}

function DebtsBody({ t }: { t: T }) {
  const debts = useStore((s) => s.debts)
  const [adding, setAdding] = useState(false)
  const open = debts.filter((d) => !d.closedAt)
  const closed = debts.filter((d) => d.closedAt)

  // Остатки по направлениям и валютам: разные валюты не складываем.
  const totals = useMemo(() => {
    const out: Record<Debt['dir'], Record<string, number>> = { lent: {}, borrowed: {} }
    for (const d of debts) {
      if (d.closedAt) continue
      out[d.dir][d.currency] = (out[d.dir][d.currency] ?? 0) + (d.amount - d.repaid)
    }
    return out
  }, [debts])
  const sums = (dir: Debt['dir']) =>
    (Object.entries(totals[dir]) as [Currency, number][]).map(([cur, v]) => formatMoney(v, cur)).join(' · ') ||
    <span className="text-ink-subtle">—</span>

  return (
    <div data-debts>
      {open.length > 0 && (
        <div className="card mb-3 grid grid-cols-2 max-[359px]:grid-cols-1">
          <div className="p-3">
            <div className="caption-sm text-ink-subtle">{t.lent}</div>
            <div className="tabular mt-0.5 text-[17px] font-extrabold text-income-deep dark:text-income-light" {...MASK}>{sums('lent')}</div>
          </div>
          <div className="border-l border-hairline p-3 max-[359px]:border-l-0 max-[359px]:border-t">
            <div className="caption-sm text-ink-subtle">{t.borrowed}</div>
            <div className="tabular mt-0.5 text-[17px] font-extrabold text-expense-deep dark:text-expense" {...MASK}>{sums('borrowed')}</div>
          </div>
        </div>
      )}

      {debts.length === 0 && !adding && <p className="mb-3 px-1 text-[13px] leading-relaxed text-ink-muted [text-wrap:pretty]">{t.hint}</p>}

      <div className="flex flex-col gap-2">
        {open.map((d) => (
          <DebtCard key={d.id} d={d} t={t} />
        ))}
      </div>

      {adding ? (
        <AddDebtForm t={t} onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          onClick={() => { hapticTap(); setAdding(true) }}
          className="press-soft mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3 text-[15px] font-bold text-white"
        >
          <Plus size={18} strokeWidth={2.4} /> {t.add}
        </button>
      )}

      {closed.length > 0 && (
        <>
          <div className="caption mb-2 mt-6 px-1 text-ink-subtle">{t.closed}</div>
          <div className="flex flex-col gap-2">
            {closed.map((d) => (
              <DebtCard key={d.id} d={d} t={t} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function DebtCard({ d, t }: { d: Debt; t: T }) {
  const repayDebt = useStore((s) => s.repayDebt)
  const setDebtClosed = useStore((s) => s.setDebtClosed)
  const removeDebt = useStore((s) => s.removeDebt)
  const restoreDebt = useStore((s) => s.restoreDebt)
  const [openActions, setOpenActions] = useState(false)
  const [part, setPart] = useState('')
  const lent = d.dir === 'lent'
  const left = Math.max(0, d.amount - d.repaid)
  const isClosed = !!d.closedAt
  const today = todayKey()
  const overdue = !isClosed && !!d.due && d.due < today
  const dueToday = !isClosed && d.due === today
  const lang = useStore((s) => s.lang)
  const day = (v: string | number) => dayjs(v).format(lang === 'en' ? 'MMM\u00A0D' : 'D\u00A0MMM')
  const pct = d.amount > 0 ? Math.min(100, Math.round((d.repaid / d.amount) * 100)) : 0

  const remove = () => {
    hapticTap()
    removeDebt(d.id)
    showToast({ text: t.removed, action: { label: t.undo, run: () => restoreDebt(d) } })
  }
  const closeAll = () => {
    hapticNotify('success')
    setDebtClosed(d.id, true)
    clarityEvent('debt_closed')
    showToast({ icon: 'check', text: t.done })
  }
  const repayPart = () => {
    const v = parseAmount(part)
    if (!Number.isFinite(v)) return
    hapticNotify('success')
    repayDebt(d.id, v)
    setPart('')
    setOpenActions(false)
  }

  return (
    <div className={`card p-3 ${isClosed ? 'opacity-70' : ''}`} data-debt={d.dir}>
      <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => { hapticSelect(); setOpenActions((v) => !v) }} aria-expanded={openActions}>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            lent ? 'bg-income/[.16] text-income-deep dark:text-income-light' : 'bg-expense/[.16] text-expense-deep dark:text-expense'
          }`}
        >
          {lent ? <ArrowUpRight size={19} strokeWidth={2.3} aria-hidden /> : <ArrowDownLeft size={19} strokeWidth={2.3} aria-hidden />}
        </span>
        {/* На узком экране имени и сумме рядом тесно — сумма уходит под имя. */}
        <span className="flex min-w-0 flex-1 justify-between gap-x-3 gap-y-1 max-[359px]:flex-wrap">
        <span className="min-w-0 flex-1 max-[359px]:max-w-full max-[359px]:flex-initial">
          <span className="line-clamp-3 break-words text-[15px] font-bold leading-snug text-ink" {...MASK}>{d.person}</span>
          <span className={`block text-balance text-[12px] leading-snug ${overdue ? 'font-semibold text-expense-deep dark:text-expense' : dueToday ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-ink-subtle'}`}>
            {isClosed
              ? t.closedOn.replace('{date}', day(d.closedAt!))
              : d.due
                ? dueToday
                  ? t.today
                  : (overdue ? t.overdue : t.until).replace('{date}', day(d.due))
                : (lent ? t.lent : t.borrowed).toLowerCase()}
          </span>
          {/* Заметка — своей строкой; раскрыл карточку — целиком. */}
          {d.note && <span className={`${openActions ? 'block' : 'line-clamp-2'} text-pretty text-[12px] leading-snug text-ink-subtle`} {...MASK}>{d.note}</span>}
        </span>
        <span className="ml-auto shrink-0 text-right">
          <span className="tabular block text-[15px] font-extrabold leading-snug text-ink" {...MASK}>{formatMoney(isClosed ? d.amount : left, d.currency)}</span>
          {!isClosed && d.repaid > 0 && (
            <span className="tabular block text-[12px] leading-snug text-ink-subtle" {...MASK}>{t.of.replace('{sum}', formatMoney(d.amount, d.currency))}</span>
          )}
        </span>
        </span>
      </button>

      {!isClosed && d.repaid > 0 && (
        <>
          {/* Крупно — остаток, полоса — возвращённая доля: подпись под ней,
              иначе «3 000 из 5 000» и полоса на 40 % читались наоборот. */}
          <span className="mt-2.5 block h-1 w-full overflow-hidden rounded-full bg-surface-sunken">
            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
          </span>
          <span className="tabular mt-1 block text-[11px] text-ink-subtle" {...MASK}>
            {t.repaidSum.replace('{sum}', formatMoney(d.repaid, d.currency))}
          </span>
        </>
      )}

      {openActions && (
        <div className="mt-3 border-t border-hairline pt-3">
          {isClosed ? (
            <div className="flex gap-2">
              <ActionButton onClick={() => { hapticSelect(); setDebtClosed(d.id, false) }}>
                <Undo2 size={15} strokeWidth={2.3} /> {t.reopen}
              </ActionButton>
              <ActionButton danger onClick={remove}>
                <Trash2 size={15} strokeWidth={2.3} /> {t.remove}
              </ActionButton>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <AmountInput
                  value={part}
                  onChange={setPart}
                  onKeyDown={(e) => { if (e.key === 'Enter') repayPart() }}
                  placeholder={t.repayPh}
                  aria-label={lent ? t.repay : t.repayMine}
                  className="tabular min-w-0 flex-1 rounded-full bg-surface-sunken px-4 py-2 text-[14px] font-semibold text-ink placeholder:font-normal placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand-400"
                />
                <button
                  type="button"
                  onClick={repayPart}
                  aria-disabled={!Number.isFinite(parseAmount(part))}
                  className={`press shrink-0 rounded-full bg-surface-sunken px-3.5 py-2 text-[13px] font-bold text-ink ${Number.isFinite(parseAmount(part)) ? '' : 'opacity-40'}`}
                >
                  {lent ? t.repay : t.repayMine}
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <ActionButton primary onClick={closeAll}>
                  <Check size={15} strokeWidth={2.6} /> {lent ? t.close : t.closeMine}
                </ActionButton>
                <ActionButton danger onClick={remove}>
                  <Trash2 size={15} strokeWidth={2.3} /> {t.remove}
                </ActionButton>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function ActionButton({ children, onClick, primary, danger }: { children: React.ReactNode; onClick: () => void; primary?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-bold max-[359px]:[&>svg]:hidden ${
        primary ? 'bg-brand-500 text-white' : danger ? 'bg-surface-sunken text-expense-deep dark:text-expense' : 'bg-surface-sunken text-ink'
      }`}
    >
      {children}
    </button>
  )
}

function AddDebtForm({ t, onDone }: { t: T; onDone: () => void }) {
  const addDebt = useStore((s) => s.addDebt)
  const defaultCurrency = useStore(selectAnalyticsCurrency)
  const options = useCurrencyOptions(defaultCurrency)
  const [dir, setDir] = useState<Debt['dir']>('lent')
  const [person, setPerson] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<Currency>(defaultCurrency)
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const value = parseAmount(amount)
  const ready = Number.isFinite(value) && person.trim().length > 0

  const save = () => {
    if (!ready) return
    addDebt({ dir, person, amount: value, currency, due: due || undefined, note })
    hapticNotify('success')
    clarityEvent('debt_added')
    onDone()
  }
  const field = 'w-full rounded-2xl bg-surface-sunken px-4 py-3 text-[15px] font-semibold text-ink placeholder:font-normal placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand-400'

  return (
    <div className="card mt-3 p-3" data-debt-form>
      <div className="flex gap-1.5 rounded-full bg-surface-sunken p-1">
        {(['lent', 'borrowed'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => { hapticSelect(); setDir(k) }}
            aria-pressed={dir === k}
            className={`flex-1 rounded-full py-2 text-[13px] font-bold transition-colors ${dir === k ? 'seg-on' : 'text-ink-muted'}`}
          >
            {k === 'lent' ? t.iLent : t.iBorrowed}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="caption-sm mb-1 block px-1 text-ink-subtle">{dir === 'lent' ? t.person : t.personFrom}</span>
        <input value={person} onChange={(e) => setPerson(e.target.value)} maxLength={40} placeholder={t.personPh} autoComplete="off" className={field} />
      </label>
      <label className="mt-2.5 block">
        <span className="caption-sm mb-1 block px-1 text-ink-subtle">{t.amount}</span>
        <AmountInput value={amount} onChange={setAmount} placeholder="0" className={`${field} tabular`} />
      </label>
      {options.length > 1 && (
        <div className="mt-2">
          <CurrencyChips options={options} value={currency} onChange={setCurrency} />
        </div>
      )}
      <label className="mt-2.5 block">
        <span className="caption-sm mb-1 block px-1 text-ink-subtle">{t.due}</span>
        <input type="date" value={due} min={todayKey()} onChange={(e) => setDue(e.target.value)} className={`${field} ${due ? '' : 'text-ink-subtle'}`} />
      </label>
      <label className="mt-2.5 block">
        <span className="caption-sm mb-1 block px-1 text-ink-subtle">{t.note}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder={t.notePh} autoComplete="off" className={field} />
      </label>
      <div className="mt-3.5 flex gap-2">
        <button type="button" onClick={() => { hapticTap(); onDone() }} className="press flex-1 rounded-full bg-surface-sunken py-3 text-[15px] font-semibold text-ink">
          {t.cancel}
        </button>
        <button type="button" onClick={save} aria-disabled={!ready} className={`press flex-1 rounded-full bg-brand-500 py-3 text-[15px] font-bold text-white ${ready ? '' : 'opacity-40'}`}>
          {t.save}
        </button>
      </div>
    </div>
  )
}
