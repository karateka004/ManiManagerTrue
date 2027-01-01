import { useStore, selectTotalsByCurrency, type PeriodMode } from '../store/transactions'
import { AnimatedMoney } from './ui/Odometer'
import { useHeroSkin } from '../lib/useHeroSkin'
import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { useT } from '../lib/i18n'
import { sumIn, useRates } from '../lib/rates'
import { formatMoney, formatShortDate } from '../lib/format'
import type { Currency } from '../lib/currencies'
import { hapticTap } from '../lib/telegram'
import { clarityEvent } from '../lib/clarity'
import { useShownCurrency } from '../lib/shownCurrency'
import { useTabActive } from '../lib/tabActive'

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

  // Голограмма: стайка рыб и искры плывут за пальцем по карте (--holo-x для слоя
  // ::after в styles/covers.css). На остальных обложках — ничего.
  const onHoloMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const k = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    e.currentTarget.style.setProperty('--holo-x', `${(k * 16 - 8).toFixed(1)}px`)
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
                className="press relative -mr-2 -mt-1 shrink-0 rounded-full bg-white/[.14] px-3 py-1 text-[12px] font-bold text-white after:absolute after:-inset-2.5"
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
              <BigBalance value={entries[0][1].balance} currency={entries[0][0]} />
              <Stats totals={entries[0][1]} currency={entries[0][0]} />
            </>
          ) : (
            /* Несколько валют — стопка строк */
            <div className="mt-2 flex flex-col gap-3">
              {entries.map(([cur, totals], i) => (
                <div key={cur}>
                  {i > 0 && <div className="mb-3 border-t border-white/10" />}
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="caption-sm text-white/60">{cur}</span>
                    <span className="tabular text-lg font-bold text-white">
                      <AnimatedMoney value={totals.balance} currency={cur} sign={totals.balance < 0} />
                    </span>
                  </div>
                  <Stats totals={totals} currency={cur} compact />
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

/**
 * Главная сумма. Длинная («−1 234 567,89 ₽»), узкий экран или крупный шрифт в системе —
 * кегль меньше ровно настолько, чтобы она встала в карточку: край карточки резал последние цифры.
 */
function BigBalance({ value, currency }: { value: number; currency: Currency }) {
  const box = useRef<HTMLDivElement>(null)
  // Скрытую вкладку не мерим: замер внутри неё форсирует её раскладку.
  const active = useTabActive()
  // Цифры одной ширины — при той же длине мерить заново незачем.
  const key = `${formatMoney(value, currency, { sign: value < 0 }).length} ${currency}`
  const fitted = useRef('')
  useLayoutEffect(() => {
    const el = box.current
    const line = el?.firstElementChild as HTMLElement | null
    if (!el || !line || !active) return
    let frame = 0
    const fit = () => {
      fitted.current = key
      if (line.style.fontSize) line.style.fontSize = ''
      const k = el.clientWidth / el.scrollWidth
      if (k < 1) line.style.fontSize = `${Math.floor(k * 100) / 100}em`
    }
    // Замер — в самом кадре, до отрисовки: раскладку он делает всё равно. Сразу после записи
    // операции замер считал страницу лишний раз (30 мс под CPU ×4).
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    }
    if (fitted.current !== key) later()
    window.addEventListener('resize', later)
    // Шрифт пришёл позже первого кадра — ширина цифр другая.
    document.fonts?.addEventListener?.('loadingdone', later)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', later)
      document.fonts?.removeEventListener?.('loadingdone', later)
    }
  }, [key, active])
  return (
    <div ref={box} className="mt-1 text-display-lg text-white">
      <div>
        {/* sign только для минуса: formatMoney без него печатает модуль,
            и перерасход за месяц выглядел как «плюс» той же суммы. */}
        <AnimatedMoney value={value} currency={currency} sign={value < 0} />
      </div>
    </div>
  )
}

/** Доходы и расходы рядом; не влезли — друг под другом. Черта — левый край столбца, у первого в строке её срезает край. */
function Stats({ totals, currency, compact }: { totals: { income: number; expense: number }; currency: Currency; compact?: boolean }) {
  const t = useT()
  return (
    <div className={`overflow-hidden ${compact ? 'mt-1.5' : 'mt-4'}`}>
      <div className={`flex flex-wrap gap-y-2.5 ${compact ? '-ml-[13px]' : '-ml-[17px]'}`}>
        <Stat label={t('common.income')} amount={totals.income} sign="+" currency={currency} compact={compact} />
        <Stat label={t('common.expense')} amount={totals.expense} sign="−" currency={currency} compact={compact} />
      </div>
    </div>
  )
}

function Stat({ label, amount, sign, currency, compact }: { label: string; amount: number; sign: string; currency: Currency; compact?: boolean }) {
  return (
    <div className={`border-l border-white/20 ${compact ? 'px-3' : 'px-4'}`}>
      <div className={`text-white/65 ${compact ? 'caption-sm' : 'caption'}`}>{label}</div>
      <div className={`tabular whitespace-nowrap font-bold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
        {/* Знак с суммой — одной строкой; у нуля знака нет. */}
        {amount !== 0 && `${sign}\u00A0`}
        <AnimatedMoney value={Math.abs(amount)} currency={currency} />
      </div>
    </div>
  )
}
