import { useMemo, useState } from 'react'
import { Scale } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { BottomSheet } from '../ui/BottomSheet'
import { formatMoney } from '../../lib/format'
import { currencyMark, type Currency } from '../../lib/currencies'
import { hapticNotify, hapticSelect } from '../../lib/telegram'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    title: 'Сверить баланс',
    lead: 'Сколько у тебя сейчас денег на самом деле\u00A0— на картах и наличными вместе? Разницу запишем одной корректировкой.',
    byRecords: 'По записям',
    actual: 'Сейчас у меня',
    willExpense: 'Запишем корректировку −{sum} в «Прочее»',
    willIncome: 'Запишем корректировку +{sum} в «Прочее»',
    same: 'Совпадает\u00A0— сверять нечего',
    note: 'Аналитика, бюджет, лимиты и итоги месяца корректировку не учитывают: это не трата и не доход.',
    invest: 'Вложения (крипта, вклады) сюда не входят\u00A0— их стоимость меняй в «Планирование → Активы».',
    go: 'Сверить',
    adjNote: 'Сверка баланса',
    done: 'Баланс сверен',
    undo: 'Отменить',
  },
  en: {
    title: 'Reconcile balance',
    lead: 'How much money do you really have right now\u00A0— cards and cash together? We’ll record the difference as one adjustment.',
    byRecords: 'By your records',
    actual: 'I actually have',
    willExpense: 'We’ll record an adjustment of −{sum} in “Other”',
    willIncome: 'We’ll record an adjustment of +{sum} in “Other”',
    same: 'It matches\u00A0— nothing to reconcile',
    note: 'Analytics, budget, limits and monthly recaps ignore adjustments: it’s neither spending nor income.',
    invest: 'Investments (crypto, deposits) aren’t included\u00A0— update their value in Planning → Assets.',
    go: 'Reconcile',
    adjNote: 'Balance reconciliation',
    done: 'Balance reconciled',
    undo: 'Undo',
  },
}

/** «1 234,5» / «1.234,50» / «-20» → число; не число — NaN. */
function parseAmount(raw: string): number {
  let v = raw.replace(/[\s  ]/g, '').replace(/[^\d.,-]/g, '')
  if (!v || v === '-') return NaN
  const neg = v.startsWith('-')
  v = v.replace(/-/g, '')
  const lastSep = Math.max(v.lastIndexOf(','), v.lastIndexOf('.'))
  // Последний разделитель с 1–2 цифрами после — дробная часть, остальные — разряды.
  if (lastSep >= 0 && v.length - lastSep - 1 <= 2) {
    v = v.slice(0, lastSep).replace(/[.,]/g, '') + '.' + v.slice(lastSep + 1)
  } else {
    v = v.replace(/[.,]/g, '')
  }
  const n = Number(v)
  return Number.isFinite(n) ? (neg ? -n : n) : NaN
}

/**
 * «Сверить баланс» (2.15): человек вводит реальный остаток, приложение пишет
 * одну корректировку на разницу (`reconcileBalance`, флаг `adjust`). Баланс за
 * всё время в валюте счёта становится равным введённому; Аналитика её не видит.
 */
export default function ReconcileSheet({ open, onClose, currency }: { open: boolean; onClose: () => void; currency: Currency }) {
  const lang = useStore((s) => s.lang)
  const t = TEXT[lang === 'en' ? 'en' : 'ru']
  const balance = useStore((s) => {
    let b = 0
    for (const x of s.transactions) if ((x.currency ?? s.currency) === currency) b += x.type === 'income' ? x.amount : -x.amount
    return Math.round(b * 100) / 100
  })
  const reconcile = useStore((s) => s.reconcileBalance)
  const undo = useStore((s) => s.undoCommit)
  const [raw, setRaw] = useState('')
  const target = parseAmount(raw)
  const delta = useMemo(() => (Number.isFinite(target) ? Math.round((target - balance) * 100) / 100 : NaN), [target, balance])
  const ready = Number.isFinite(delta) && Math.abs(delta) >= 0.01

  const go = () => {
    if (!ready) return
    const r = reconcile(target, currency, t.adjNote)
    if (!r) return
    hapticNotify('success')
    clarityEvent('balance_reconcile')
    setRaw('')
    onClose()
    showToast({
      icon: 'check',
      text: t.done,
      sub: `${r.delta < 0 ? '−' : '+'}${formatMoney(Math.abs(r.delta), currency)}`,
      action: { label: t.undo, run: () => undo(r.id, null) },
    })
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={t.title}>
      <div className="px-5 pb-2">
        <p className="text-[14px] leading-snug text-ink-muted [text-wrap:pretty]">{t.lead}</p>

        <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface-sunken px-4 py-3">
          <span className="text-[14px] text-ink-muted">{t.byRecords}</span>
          <span className="tabular text-[16px] font-bold text-ink">
            {balance < 0 ? '−' : ''}
            {formatMoney(Math.abs(balance), currency)}
          </span>
        </div>

        <label className="mt-3 block">
          <span className="caption text-ink-subtle">{t.actual}</span>
          <div className="mt-1 flex items-center gap-2 rounded-2xl bg-surface-sunken px-4 focus-within:ring-2 focus-within:ring-brand-400">
            <input
              id="reconcile-amount"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') go() }}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              className="min-w-0 flex-1 bg-transparent py-3 text-[22px] font-extrabold tabular text-ink placeholder:text-ink-subtle focus:outline-none"
            />
            <span className="text-[18px] font-bold text-ink-subtle">{currencyMark(currency)}</span>
          </div>
        </label>

        <div className="mt-3 flex min-h-[20px] items-start gap-2 text-[13px] font-semibold">
          {Number.isFinite(delta) && (
            <>
              <Scale size={15} strokeWidth={2.2} className="mt-0.5 shrink-0 text-ink-subtle" aria-hidden />
              <span className={ready ? (delta < 0 ? 'text-expense-deep dark:text-expense-soft' : 'text-income') : 'text-ink-muted'}>
                {!ready
                  ? t.same
                  : (delta < 0 ? t.willExpense : t.willIncome).replace('{sum}', formatMoney(Math.abs(delta), currency))}
              </span>
            </>
          )}
        </div>

        <p className="mt-3 text-[12.5px] leading-snug text-ink-subtle">{t.note}</p>
        <p className="mt-1.5 text-[12.5px] leading-snug text-ink-subtle">{t.invest}</p>

        <button
          type="button"
          onClick={() => { hapticSelect(); go() }}
          aria-disabled={!ready}
          className={`press-soft mt-5 w-full rounded-full bg-brand-500 py-3.5 text-base font-bold text-white transition-opacity ${ready ? '' : 'opacity-40'}`}
        >
          {t.go}
        </button>
      </div>
    </BottomSheet>
  )
}
