import { useStore, selectTotalsByCurrency, type PeriodMode } from '../store/transactions'
import { AnimatedMoney } from './ui/Odometer'
import { useHeroSkin } from '../lib/useHeroSkin'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useT } from '../lib/i18n'
import { sumIn, useRates } from '../lib/rates'
import { formatShortDate } from '../lib/format'
import type { Currency } from '../lib/currencies'
import { hapticTap } from '../lib/telegram'
import { clarityEvent } from '../lib/clarity'
import { useShownCurrency } from '../lib/shownCurrency'

/** Подпись баланса под выбранный период (значение и так считается по периоду). */
export const BALANCE_LABEL: Record<PeriodMode, string> = {
  day: 'balance.day',
  week: 'balance.week',
  month: 'balance.month',
  year: 'balance.year',
  all: 'balance.all',
  range: 'balance.custom',
}

/**
 * Баланс за период. Тап по карточке — новая операция (та же шторка, что у «+»):
 * новичок, закрывший быстрый старт, первым делом жмёт на баланс, и там его
 * должна ждать запись с выбором валюты, а не пустое место.
 */
export function BalanceCard({ onTap, onReconcile }: { onTap?: () => void; onReconcile?: (currency: Currency) => void }) {
  const byCurrency = useStore(selectTotalsByCurrency)
  const periodMode = useStore((s) => s.period.mode)
  const account = useStore((s) => s.account)
  const currency = useStore((s) => s.currency)
  // Валюта региона, пока новичок не ответил на предложение обучения (в стор нельзя).
  const shown = useShownCurrency()
  const t = useT()
  const skin = useHeroSkin()

  // Голограмма: перелив идёт за пальцем по карте (переменная --holo-x для
  // слоя ::before в styles/skins.css). На остальных обложках — ничего.
  const onHoloMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    e.currentTarget.style.setProperty('--holo-x', `${(-18 + k * 32).toFixed(1)}%`)
  }

  const allEntries = Object.entries(byCurrency) as [Currency, { income: number; expense: number; balance: number }][]
  // Выбран счёт (валюта) — показываем только его (одновалютный вид). Если по этой
  // валюте нет операций за период — пустые нули в той же валюте. Операций нет
  // совсем — нули в основной валюте: голый «0» не говорил, в чём считаем.
  const zero = { income: 0, expense: 0, balance: 0 }
  const entries: [Currency, { income: number; expense: number; balance: number }][] = account
    ? [[account, byCurrency[account] ?? zero]]
    : allEntries.length > 0
      ? allEntries
      : [[shown ?? currency, zero]]
  const tap = onTap
    ? () => {
        hapticTap()
        clarityEvent('balance_tap')
        onTap()
      }
    : undefined

  return (
    <div className="px-4 pb-3">
      {/* Обычный div, а не m.div с initial: opacity 0. Это главное число в
          приложении, а framer крутит появление через requestAnimationFrame: в
          свёрнутом Telegram он стоит, и карточка оставалась бы невидимой
          (см. «Грабли» в CLAUDE.md). Появление и так даёт .tab-enter вкладки. */}
      <div
        className={`hero-surface relative overflow-hidden rounded-4xl px-6 py-5 ${tap ? 'press-soft cursor-pointer' : ''} ${skin}`}
        role={tap ? 'button' : undefined}
        data-tour="balance"
        tabIndex={tap ? 0 : undefined}
        onClick={tap}
        onKeyDown={tap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap() } } : undefined}
        onPointerMove={skin === 'skin-holo' ? onHoloMove : undefined}
        // Голограмма идёт за пальцем — водить по ней не значит листать экран.
        data-swipe-ignore={skin === 'skin-holo' || undefined}
        // Вертикаль — прокрутке, горизонталь — пальцу на голограмме: без этого
        // браузер забирал жест через ~10 px, и блик почти не двигался.
        style={skin === 'skin-holo' ? { touchAction: 'pan-y' } : undefined}
      >

        <div className="relative">
          <div className="flex items-start justify-between gap-2">
            <div className="caption text-white/70">{t(BALANCE_LABEL[periodMode])}</div>
            {/* «За всё время» — это остаток: его можно сверить с реальным. */}
            {onReconcile && periodMode === 'all' && entries.length === 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onReconcile(entries[0][0])
                }}
                onKeyDown={(e) => e.stopPropagation()}
                className="press -mr-2 -mt-1 rounded-full bg-white/[.14] px-3 py-1 text-[12px] font-bold text-white"
              >
                {t('balance.reconcile')}
              </button>
            )}
          </div>

          {entries.length === 1 ? (
            /* Одна валюта — классический вид */
            <>
              {/* Цифры-барабаны: добавил операцию или пролистал месяц — сумма
                  прокручивается к новой. */}
              <div className="mt-1 text-display-lg text-white">
                {/* sign только для минуса: formatMoney без него печатает модуль,
                    и перерасход за месяц выглядел как «плюс» той же суммы. */}
                <AnimatedMoney value={entries[0][1].balance} currency={entries[0][0]} sign={entries[0][1].balance < 0} />
              </div>
              <div className="mt-4 flex items-center gap-4">
                <Stat label={t('common.income')} amount={entries[0][1].income} currency={entries[0][0]} positive />
                <div className="h-8 w-px bg-white/20" />
                <Stat label={t('common.expense')} amount={entries[0][1].expense} currency={entries[0][0]} />
              </div>
            </>
          ) : (
            /* Несколько валют — стопка строк */
            <div className="mt-2 flex flex-col gap-3">
              {entries.map(([cur, totals], i) => (
                <div key={cur}>
                  {i > 0 && <div className="mb-3 border-t border-white/10" />}
                  <div className="flex items-baseline justify-between">
                    <span className="caption-sm text-white/60">{cur}</span>
                    <span className="tabular text-lg font-bold text-white">
                      <AnimatedMoney value={totals.balance} currency={cur} sign={totals.balance < 0} />
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <Stat label={t('common.income')} amount={totals.income} currency={cur} positive compact />
                    <div className="h-6 w-px bg-white/20" />
                    <Stat label={t('common.expense')} amount={totals.expense} currency={cur} compact />
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* Валют несколько, а на карточке одна (выбранный счёт): ниже — всё вместе по курсу. */}
          {allEntries.length > 1 && <TotalInMain entries={allEntries} currency={currency} />}
          {/* Подпись действия для экранного диктора — после суммы, а не вместо
              неё (aria-label заглушил бы сам баланс). */}
          {tap && <span className="sr-only">{t('balance.tap')}</span>}
        </div>
      </div>
    </div>
  )
}

/**
 * «Все валюты ≈» в основной валюте — когда валют несколько (на карточке — один счёт). Курсы справочные (воркер,
 * раз в сутки): итог помечен «≈» и датой курса. Курсов нет — строки нет.
 */
function TotalInMain({
  entries,
  currency,
}: {
  entries: [Currency, { income: number; expense: number; balance: number }][]
  currency: Currency
}) {
  const t = useT()
  const rates = useRates()
  if (!rates) return null
  const total = sumIn(entries.map(([cur, v]) => [cur, v.balance]), currency, rates)
  if (total === null) return null
  return (
    <div data-total-main className="mt-3.5 flex items-baseline justify-between gap-3 border-t border-white/[.14] pt-3">
      <span className="caption-sm min-w-0 text-white/60">{t('balance.total_rate', { date: formatShortDate(new Date(rates.at).toISOString()) })}</span>
      <span className="tabular shrink-0 text-[15px] font-bold text-white">
        <span className="mr-1 text-white/60">≈</span>
        <AnimatedMoney value={Math.round(total)} currency={currency} sign={total < 0} />
      </span>
    </div>
  )
}

function Stat({
  label,
  amount,
  currency,
  positive,
  compact,
}: {
  label: string
  amount: number
  currency: Currency
  positive?: boolean
  compact?: boolean
}) {
  return (
    <div>
      <div className={`text-white/65 ${compact ? 'caption-sm' : 'caption'}`}>{label}</div>
      <div className={`tabular font-bold ${compact ? 'text-xs' : 'text-sm'} ${positive ? 'text-white' : 'text-white/95'}`}>
        {positive ? '+ ' : '− '}
        <AnimatedMoney value={Math.abs(amount)} currency={currency} />
      </div>
    </div>
  )
}
