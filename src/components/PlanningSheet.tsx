import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Target, Plus, Trash2, Link2, Wand2, Pencil, Check, Repeat } from 'lucide-react'
import { CurrencyChips, InvestmentsTab, useCurrencyOptions } from './planning/InvestmentsTab'
import { AmountInput } from './planning/AmountInput'
import { BottomSheet, SheetHeader } from './ui/BottomSheet'
import { SegTrack } from './ui/SegTrack'
import {
  useStore,
  selectCategoriesByKind,
  selectCurrentMonthExpense,
  selectCurrentMonthExpenseByCategory,
  selectAvgMonthlyExpenseByCategory,
  selectNetBalanceByCurrency,
  selectAnalyticsCurrency,
  selectDailyAllowance,
  type Goal,
  selectTypicalMonthSpend,
  selectTypicalMonthIncome,
  selectFixedMonth,
  effectiveBudget,
} from '../store/transactions'
import type { FixedMonth } from '../../shared/recurring'
import { showToast } from '../lib/toast'
import { selectMonthOverview, selectBudgetLastMonth } from '../store/analytics'
import { roundUp2 } from '../lib/overview'
import { roundNice } from './home/BudgetBlock'
import { getCurrency, type Currency } from '../lib/currencies'
import { formatMoney, dayjs } from '../lib/format'
import { CategoryIcon } from '../components/icons/CategoryIcon'
import { hapticSelect, hapticTap, hapticNotify, confirmAction } from '../lib/telegram'
import { useCatName, useT, type TFunc } from '../lib/i18n'
import '../lib/dict/planning'
import { MASK } from '../lib/clarity'

interface Props {
  open: boolean
  onClose: () => void
  /** С какой вкладки открыть. Нужен для быстрых входов с Главной. */
  initialTab?: PlanTab
}

export type PlanTab = 'limits' | 'budget' | 'goals' | 'invest'
type Tab = PlanTab

export function PlanningSheet({ open, onClose, initialTab }: Props) {
  const t = useT()
  // Вкладка, на которой закрыли: без initialTab шторка откроется на ней же.
  // Лимиты — главный инструмент планирования, поэтому они первые.
  const last = useRef<Tab>(initialTab ?? 'limits')
  // Номер открытия: успели закрыть и открыть, пока лист уезжал, — содержимое то
  // же самое, и нужную вкладку ему надо назвать заново.
  const [seen, setSeen] = useState({ open, n: 0 })
  if (seen.open !== open) setSeen({ open, n: seen.n + (open ? 1 : 0) })

  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" maxHeight="92vh" padBottom={0}>
      {/* 2.0: без значка в зелёном квадрате и подзаголовка-перечисления —
          вкладки ниже и так называют разделы. */}
      <SheetHeader title={t('plan.title')} onClose={onClose} />
      <PlanningBody session={seen.n} initialTab={initialTab} last={last} />
    </BottomSheet>
  )
}

/**
 * Вкладки и их содержимое — отдельно от того, кто рисует BottomSheet: нажатие на
 * вкладку перерисовывало сам лист, и framer заново мерил его (раскладка посреди
 * нажатия, ~20 мс под CPU ×4). Лист монтирует содержимое при открытии — нужная
 * вкладка видна с первого кадра.
 *
 * Плашка и подпись отвечают сразу, содержимое вкладки — следом, своим кадром.
 */
function PlanningBody({ session, initialTab, last }: { session: number; initialTab?: Tab; last: MutableRefObject<Tab> }) {
  const t = useT()
  const [tab, setTab] = useState<Tab>(initialTab ?? last.current)
  // Прямо при отрисовке, а не эффектом: эффект сначала показал бы прежнюю вкладку.
  const [shownFor, setShownFor] = useState({ session, initialTab })
  if (shownFor.session !== session || shownFor.initialTab !== initialTab) {
    setShownFor({ session, initialTab })
    if (initialTab) setTab(initialTab)
  }
  useEffect(() => {
    last.current = tab
  }, [tab, last])
  const shown = useDeferredValue(tab)
  const pick = (next: Tab) => {
    setTab(next)
    hapticSelect()
  }

  return (
    <>
      {/* Вкладки: лимиты → бюджет → цели → активы (порядок = приоритет).
          Без иконок: четыре подписи с иконками на 320 px не помещались. */}
      <div className="shrink-0 px-4 pb-3">
        <SegTrack active={tab}>
          <TabButton active={tab === 'limits'} onClick={() => pick('limits')}>
            {t('plan.tab_limits')}
          </TabButton>
          <TabButton active={tab === 'budget'} onClick={() => pick('budget')}>
            {t('plan.tab_budget')}
          </TabButton>
          <TabButton active={tab === 'goals'} onClick={() => pick('goals')}>
            {t('plan.tab_goals')}
          </TabButton>
          <TabButton active={tab === 'invest'} onClick={() => pick('invest')}>
            {t('plan.tab_invest')}
          </TabButton>
        </SegTrack>
      </div>

      <TabContent key={shown} tab={shown} onTab={setTab} />
    </>
  )
}

/** memo — срочный кадр нажатия (плашка) не перерисовывает уходящую вкладку. */
const TabContent = memo(function TabContent({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  const t = useT()
  return (
    <div className="tab-enter min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-1">
      {tab === 'limits' && <LimitsTab t={t} />}
      {tab === 'budget' && <BudgetTab t={t} onTab={onTab} />}
      {tab === 'goals' && <GoalsTab t={t} />}
      {tab === 'invest' && <InvestmentsTab t={t} />}
    </div>
  )
})

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`seg-item min-w-0 px-1 py-1.5 text-[13px] max-[359px]:px-0 max-[359px]:text-[12px] ${active ? 'seg-on' : ''}`}
    >
      {children}
    </button>
  )
}

/**
 * Сколько дней в текущем месяце ещё осталось, включая сегодня (минимум 1).
 * Основа подсказок «можно тратить в день» и прогноза до конца месяца.
 */
function daysLeftInMonth(): number {
  const now = dayjs()
  return Math.max(1, now.daysInMonth() - now.date() + 1)
}

/** Круглая цифра вниз: 81 730 → 81 000 (бюджет от дохода не выше дохода). */
function floorNice(v: number): number {
  if (!(v > 0)) return 0
  const step = v >= 10_000 ? 1000 : v >= 1000 ? 100 : 10
  return Math.floor(v / step) * step
}

/*
 * Тексты честного бюджета и сводки лимитов — здесь, а не в общем словаре:
 * тот целиком едет в стартовом чанке, а шторка ленивая.
 */
const PT = {
  ru: {
    over_label: 'Сверх бюджета',
    over_hint: 'До конца месяца\u00A0— только необходимое',
    raise: 'Поднять бюджет до {sum}',
    no_forecast: 'появится после трёх дней учёта',
    no_forecast_early: 'появится с\u00A03-го числа',
    limits_over: 'Превышен: {names}',
    limits_over_two: 'Превышены: {names}',
    limits_over_n: 'Превышено: {n} из {total}',
    left_month: 'Осталось на {month}',
    spent_of: 'Потрачено {spent} из {budget}',
    pace_fast: 'Быстрее плана на {sum}\u00A0— притормози',
    pace_saved: 'С запасом: на {sum} меньше плана',
    pace_ok: 'Идёшь ровно по плану',
    pace_ok_over: 'Пока по плану, но до\u00A0конца месяца может не\u00A0хватить',
    per_day_hint: 'чтобы уложиться до конца месяца',
    forecast_over_by: 'выйдешь за бюджет на {sum}',
    forecast_fits: 'уложишься, запас {sum}',
    where_title: 'Куда уходит',
    to_limits: 'Лимиты',
    share: '{n}% бюджета',
    limit_of: 'лимит {sum}',
    limit_over: 'лимит {sum} превышен',
    save: 'Сохранить',
    cancel: 'Отмена',
    remove: 'Убрать бюджет',
    preset_typical: 'Как обычный месяц',
    preset_save: 'Сэкономить {n}%',
    typical_hint: 'Обычно за месяц уходит около {sum}.',
    spent_now: 'В этом месяце уже потрачено {sum}.',
    free_label: 'Свободно на траты',
    free_short: 'Не хватает до платежей',
    free_hint: 'Осталось {left}, из них {fixed}\u00A0— платежи впереди',
    carry_in: '+{sum} перенесено с прошлого месяца',
    per_day_fixed: 'уже без платежей впереди',
    fixed_title: 'Регулярные платежи',
    fixed_empty: 'Аренда, связь, подписки: при правке траты нажми\u00A0{icon}\u00A0— бюджет вычтет платёж заранее, и\u00A0«можно в\u00A0день» станет честнее.',
    fixed_paid: 'оплачено',
    fixed_today: 'сегодня',
    fixed_late: 'ждали {date}',
    result_title: 'Итог: {month}',
    result_fit: 'Бюджет выдержан, осталось {sum}',
    result_over: 'Сверх бюджета на {sum}',
    carry_btn: 'Перенести остаток на {month}',
    carry_done: '{sum} добавлено к бюджету на {month}',
    goal_btn: 'Отложить в «{goal}»',
    goal_done: '{sum} отложено в «{goal}»',
    result_skip: 'Не нужно',
    result_ok: 'Понятно',
    preset_income: 'От дохода, 10% в\u00A0копилку',
    income_hint: 'Приходит обычно около {sum}.',
    fixed_hint: 'Регулярные платежи\u00A0— {sum} в месяц.',
  },
  en: {
    over_label: 'Over budget',
    over_hint: 'Stick to essentials until the month ends',
    raise: 'Raise the budget to {sum}',
    no_forecast: 'shows up after three days of tracking',
    no_forecast_early: 'shows up from the 3rd',
    limits_over: 'Over: {names}',
    limits_over_two: 'Over: {names}',
    limits_over_n: 'Over: {n} of {total}',
    left_month: 'Left for {month}',
    spent_of: 'Spent {spent} of {budget}',
    pace_fast: 'Ahead of plan by {sum}\u00A0— slow down',
    pace_saved: 'On track: {sum} under plan',
    pace_ok: 'Right on plan',
    pace_ok_over: 'On plan so far, but it may not last the month',
    per_day_hint: 'to stay within the month',
    forecast_over_by: 'you’ll overshoot by {sum}',
    forecast_fits: 'you’ll fit, {sum} to spare',
    where_title: 'Where it goes',
    to_limits: 'Limits',
    share: '{n}% of budget',
    limit_of: 'limit {sum}',
    limit_over: 'limit {sum} exceeded',
    save: 'Save',
    cancel: 'Cancel',
    remove: 'Remove budget',
    preset_typical: 'A typical month',
    preset_save: 'Save {n}%',
    typical_hint: 'You usually spend about {sum} a month.',
    spent_now: 'Spent so far this month: {sum}.',
    free_label: 'Free to spend',
    free_short: 'Short of payments ahead',
    free_hint: '{left} left, {fixed} of it\u00A0— payments ahead',
    carry_in: '+{sum} carried over from last month',
    per_day_fixed: 'payments ahead already set aside',
    fixed_title: 'Regular payments',
    fixed_empty: 'Rent, phone, subscriptions: open an expense and tap\u00A0{icon}\u00A0— the budget will set the payment aside, and the daily allowance gets honest.',
    fixed_paid: 'paid',
    fixed_today: 'today',
    fixed_late: 'due {date}',
    result_title: '{month} result',
    result_fit: 'On budget, {sum} left',
    result_over: 'Over budget by {sum}',
    carry_btn: 'Carry it over to {month}',
    carry_done: '{sum} added to the {month} budget',
    goal_btn: 'Put it into “{goal}”',
    goal_done: '{sum} put into “{goal}”',
    result_skip: 'No, thanks',
    result_ok: 'Got it',
    preset_income: 'From income, 10% saved',
    income_hint: 'Income is usually about {sum}.',
    fixed_hint: 'Regular payments\u00A0— {sum} a month.',
  },
}
type PtKey = keyof typeof PT.ru

function usePt() {
  const lang = useStore((s) => s.lang)
  const dict: Record<PtKey, string> = lang === 'en' ? PT.en : PT.ru
  return (key: PtKey, vars?: Record<string, string | number>) =>
    dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''))
}

/* ---------- Бюджет ---------- */

function BudgetTab({ t, onTab }: { t: TFunc; onTab: (tab: Tab) => void }) {
  const pt = usePt()
  const currency = useStore(selectAnalyticsCurrency)
  const base = useStore((s) => s.monthlyBudget)
  // С перенесённым остатком прошлого месяца (2.18).
  const budget = useStore((s) => effectiveBudget(s))
  const carry = useStore((s) => s.budgetMeta.carry)
  const setBudget = useStore((s) => s.setMonthlyBudget)
  const spent = useStore(selectCurrentMonthExpense)
  const limits = useStore((s) => s.budgets)
  const allowance = useStore(selectDailyAllowance)
  const fixed = useStore(selectFixedMonth)
  const spentByCat = useStore(selectCurrentMonthExpenseByCategory)
  const cats = useStore((s) => selectCategoriesByKind(s, 'expense'))
  const catName = useCatName()
  // Прогноз — тот же расчёт, что в Аналитике (темп по дням недели, регулярные
  // платежи в свой день), а не «средний день × дней в месяце».
  const month = useStore(selectMonthOverview)
  const typical = roundNice(useStore(selectTypicalMonthSpend))
  const income = useStore(selectTypicalMonthIncome)
  // Редактор суммы: открыт, пока бюджета нет, или по «Изменить».
  const [editing, setEditing] = useState(false)

  const limitsTotal = useMemo(() => Object.values(limits).reduce((sum, v) => sum + (v > 0 ? v : 0), 0), [limits])
  const money = (v: number) => formatMoney(Math.round(v), currency)
  const fixedTotal = fixed.paid + fixed.pending

  const save = (v: number) => {
    hapticNotify('success')
    setBudget(v)
    setEditing(false)
  }

  if (!(base > 0) || editing) {
    return (
      <BudgetEditor
        t={t}
        pt={pt}
        currency={currency}
        current={base}
        typical={typical}
        income={income}
        fixedTotal={fixedTotal}
        spent={spent}
        onSave={save}
        onCancel={base > 0 ? () => setEditing(false) : undefined}
        onRemove={
          base > 0
            ? () => {
                hapticSelect()
                setBudget(0)
                setEditing(false)
              }
            : undefined
        }
      />
    )
  }

  const over = spent > budget
  const left = budget - spent
  // Свободно на гибкие траты: остаток минус обязательные платежи, что ещё спишутся.
  const free = left - fixed.pending
  const showFree = fixed.pending > 0
  const ratio = Math.min(1, spent / budget)
  const pendingRatio = Math.max(0, Math.min(1 - ratio, fixed.pending / budget))
  // Темп — по гибким тратам: аренда 1-го числа не значит «быстрее плана».
  const pace = month.daysTotal > 0 ? Math.min(1, month.daysPassed / month.daysTotal) : 0
  const flexBudget = Math.max(0, budget - fixedTotal)
  const flexSpent = Math.max(0, spent - fixed.paid)
  const ahead = flexSpent - flexBudget * pace
  // Засечка на полосе — той же меркой, что и текст темпа: оплаченные обязательные
  // платежи плюс гибкие траты по плану на сегодня. От края полосы до неё — ровно ahead.
  const planned = Math.min(1, (fixed.paid + flexBudget * pace) / budget)
  const daysLeft = allowance?.daysLeft ?? daysLeftInMonth()
  const perDay = allowance?.perDay ?? 0
  const lastDay = month.daysPassed >= month.daysTotal
  const projected = month.forecast.length > 0 ? Math.round(month.projected) : lastDay ? Math.round(spent) : 0
  const forecastOver = projected > budget
  const noForecast = month.daysTracked < month.daysPassed ? pt('no_forecast') : pt('no_forecast_early')
  // Перерасход: «трать до 0 в день» — не совет. Говорим, на сколько вышли, и
  // предлагаем бюджет, в который месяц на самом деле влезает.
  const suggest = roundUp2(Math.max(projected, spent, spent + fixed.pending))
  const tight = over || free < 0
  const fastPace = flexBudget > 0 && ahead > flexBudget * 0.05
  const tone = tight ? 'bad' : forecastOver || fastPace ? 'warn' : 'good'
  const barColor = tone === 'bad' ? 'bg-expense' : tone === 'warn' ? 'bg-amber-400' : 'bg-income'
  const monthName = dayjs().format('MMMM')

  // Куда уходит бюджет: крупнейшие категории месяца долей бюджета.
  const byId = new Map(cats.map((c) => [c.id, c]))
  const top = Object.entries(spentByCat)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  return (
    <div data-budget-tab>
      <MonthResult pt={pt} currency={currency} />

      {/* Главное — одной карточкой: сколько свободно, темп и сам бюджет. */}
      <div className="card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="caption text-ink-subtle">
            {over ? pt('over_label') : showFree ? (free < 0 ? pt('free_short') : pt('free_label')) : pt('left_month', { month: monthName })}
          </span>
          <button
            type="button"
            onClick={() => { hapticSelect(); setEditing(true) }}
            data-budget-edit
            className="press caption-sm relative flex shrink-0 items-center gap-1 rounded-full bg-surface-sunken px-2.5 py-1 font-semibold text-ink-muted after:absolute after:-inset-2.5"
          >
            <Pencil size={12} strokeWidth={2.4} aria-hidden />
            <span {...MASK}>{money(base)}</span>
          </button>
        </div>
        <div
          className={`mt-1 text-[34px] font-bold leading-none tracking-tight tabular ${tight ? 'text-expense-deep dark:text-expense' : 'text-ink'}`}
          data-budget-left
          {...MASK}
        >
          {money(Math.abs(over ? left : showFree ? free : left))}
        </div>
        {over && <div className="caption mt-1.5 text-ink-subtle">{pt('over_hint')}</div>}
        {showFree && !over && (
          <div className="caption mt-1.5 text-balance tabular text-ink-subtle" data-budget-free-hint {...MASK}>
            {pt('free_hint', { left: money(left), fixed: money(fixed.pending) })}
          </div>
        )}
        {carry && budget > base && (
          <div className="caption-sm mt-1.5 font-semibold text-income-deep dark:text-income-light" data-budget-carry {...MASK}>
            {pt('carry_in', { sum: money(budget - base) })}
          </div>
        )}

        <div className="relative mt-4">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div className={`grow-x h-full transition-[width] duration-500 ${barColor}`} style={{ width: `${ratio * 100}%` }} />
            {/* Обязательные платежи впереди — уже «заняты», полоса их показывает. */}
            {pendingRatio > 0 && <div className="budget-fixed-stripe h-full" style={{ width: `${pendingRatio * 100}%` }} aria-hidden />}
          </div>
          {/* Засечка «план на сегодня»: полоса до неё не дошла — запас, перешла — быстрее плана. */}
          {!lastDay && !over && flexBudget > 0 && (
            <span
              className="absolute -top-1 h-[18px] w-0.5 -translate-x-1/2 rounded-full bg-ink/60"
              style={{ left: `${planned * 100}%` }}
              aria-hidden
            />
          )}
        </div>
        <div className="caption-sm mt-2 flex flex-wrap justify-between gap-x-3 gap-y-0.5 tabular text-ink-subtle">
          <span {...MASK}>{pt('spent_of', { spent: money(spent), budget: money(budget) })}</span>
          <span className="shrink-0">{t('plan.days_left', { n: daysLeft })}</span>
        </div>
        {!over && !lastDay && month.daysPassed > 1 && flexBudget > 0 && (
          <div className={`mt-2 text-balance text-[13px] font-semibold leading-snug ${fastPace || forecastOver ? 'text-amber-600 dark:text-amber-300' : 'text-income-deep dark:text-income-light'}`} data-budget-pace>
            {fastPace
              ? pt('pace_fast', { sum: money(ahead) })
              : ahead < -flexBudget * 0.05
                ? pt('pace_saved', { sum: money(-ahead) })
                : pt(forecastOver ? 'pace_ok_over' : 'pace_ok')}
          </div>
        )}
      </div>

      {/* Вышел за бюджет — «в день» уже не считаем: остаётся прогноз, во всю ширину. */}
      <div className={`mt-2 grid gap-2 ${over ? '' : 'grid-cols-2'}`}>
        {!over && <InfoBox label={t('plan.per_day')} value={money(perDay)} hint={showFree ? pt('per_day_fixed') : pt('per_day_hint')} tone="good" />}
        <InfoBox
          label={t('plan.forecast')}
          value={projected > 0 ? money(projected) : '—'}
          hint={projected > 0 ? (forecastOver ? pt('forecast_over_by', { sum: money(projected - budget) }) : pt('forecast_fits', { sum: money(budget - projected) })) : noForecast}
          tone={forecastOver ? 'bad' : 'good'}
        />
      </div>
      {(tight || forecastOver) && suggest > budget && (
        <button
          type="button"
          onClick={() => save(Math.max(1, suggest - (budget - base)))}
          className="press mt-2 w-full rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-semibold text-ink"
        >
          {pt('raise', { sum: money(suggest) })}
        </button>
      )}

      <FixedList pt={pt} currency={currency} fixed={fixed} />

      {top.length > 0 && (
        <>
          <div className="mb-1 mt-5 flex items-baseline justify-between px-1">
            <span className="section-title">{pt('where_title')}</span>
            <button type="button" onClick={() => { hapticSelect(); onTab('limits') }} className="press caption relative font-semibold text-brand-600 after:absolute after:-inset-x-3 after:-inset-y-3 dark:text-brand-300">
              {pt('to_limits')}
            </button>
          </div>
          <div className="card grouped overflow-hidden">
            {top.map(([id, v]) => {
              const c = byId.get(id)
              const lim = limits[id] ?? 0
              const share = Math.round((v / budget) * 100)
              const limOver = lim > 0 && v > lim
              return (
                <div key={id} className="row" data-budget-cat={id}>
                  <span
                    className="mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: (c?.color ?? '#8A968F') + '22', color: c?.color ?? '#8A968F' }}
                    aria-hidden
                  >
                    <CategoryIcon id={c?.icon ?? 'other'} size={18} />
                  </span>
                  <div className="row-main flex-col items-stretch gap-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="max-w-full break-words text-[14px] font-semibold text-ink">{catName(id, c?.name ?? id)}</span>
                      <span className="ml-auto shrink-0 text-[14px] font-bold tabular text-ink" {...MASK}>{money(v)}</span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-surface-sunken">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, share)}%`, background: c?.color ?? '#8A968F' }} />
                    </div>
                    <div className={`caption-sm tabular ${limOver ? 'font-semibold text-expense-deep dark:text-expense' : 'text-ink-subtle'}`}>
                      {pt('share', { n: share })}
                      {lim > 0 && <span {...MASK}> · {pt(limOver ? 'limit_over' : 'limit_of', { sum: money(lim) })}</span>}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Связь с лимитами: сколько бюджета уже расписано по категориям. */}
      {limitsTotal > 0 && (
        <div className="mt-2 rounded-3xl bg-surface-sunken/60 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12px]">
            <span className="font-semibold text-ink">{t('plan.allocated')}</span>
            <span className="tabular font-bold text-ink" {...MASK}>
              {money(limitsTotal)} / {money(budget)}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={`grow-x h-full rounded-full ${limitsTotal > budget ? 'bg-amber-400' : 'bg-income'}`}
              style={{ width: `${Math.min(100, (limitsTotal / budget) * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-ink-subtle">
            {limitsTotal > budget
              ? t('plan.allocated_over', { sum: money(limitsTotal - budget) })
              : t('plan.allocated_free', { sum: money(budget - limitsTotal) })}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Обязательные платежи месяца (аренда, подписки, связь): что оплачено, что
 * впереди. Их сумма заранее вычтена из «свободно» и «можно в день» — как
 * «bills» в Simplifi и Fixed в Monarch. Пусто — подсказка, как отметить.
 */
function FixedList({ pt, currency, fixed }: { pt: ReturnType<typeof usePt>; currency: Currency; fixed: FixedMonth }) {
  const money = (v: number) => formatMoney(Math.round(v), currency)
  const today = +dayjs().startOf('day')
  const lang = useStore((s) => s.lang)
  const day = (key: number) => dayjs(key).format(lang === 'en' ? 'MMMM\u00A0D' : 'D\u00A0MMMM')
  const empty = pt('fixed_empty', { icon: '|' }).split('|')
  return (
    <>
      <div className="mb-1 mt-5 flex items-baseline justify-between px-1">
        <span className="section-title">{pt('fixed_title')}</span>
        {fixed.items.length > 0 && (
          <span className="caption tabular text-ink-subtle" {...MASK}>{money(fixed.paid + fixed.pending)}</span>
        )}
      </div>
      {fixed.items.length === 0 ? (
        <p className="card text-pretty px-4 py-3 text-[13px] leading-relaxed text-ink-muted" data-budget-fixed-empty>
          {empty[0]}
          {/* Тот же знак, что на кнопке в правке траты. */}
          <Repeat size={14} strokeWidth={2.2} aria-hidden className="inline align-[-2px]" />
          {empty[1]}
        </p>
      ) : (
        <div className="card grouped overflow-hidden" data-budget-fixed>
          {fixed.items.map(({ r, paid, pending }) => {
            const late = !!pending && r.nextDay < today
            const status = paid
              ? pt('fixed_paid')
              : late
                ? pt('fixed_late', { date: day(r.nextDay) })
                : r.nextDay === today
                  ? pt('fixed_today')
                  : day(r.nextDay)
            return (
              <div key={r.id} className="row" data-fixed-item={paid ? 'paid' : 'pending'}>
                <span
                  className="mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: r.color + '22', color: r.color }}
                  aria-hidden
                >
                  <CategoryIcon id={r.icon} size={18} />
                </span>
                <div className="row-main">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink" {...MASK}>{r.title || r.name}</span>
                    <span className={`caption-sm flex items-center gap-1 ${paid ? 'text-income-deep dark:text-income-light' : late ? 'text-expense-deep dark:text-expense' : 'text-ink-subtle'}`}>
                      {paid && <Check size={12} strokeWidth={3} aria-hidden />}
                      {status}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[14px] font-bold tabular ${paid ? 'text-ink-subtle' : 'text-ink'}`} {...MASK}>
                    {money(paid ?? pending ?? r.amount)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

/**
 * Итог прошлого месяца — первые две недели нового (2.18). Остаток можно
 * перенести на этот месяц (как rollover в Copilot и Monarch) или отложить в
 * цель (как в Дзен-мани и EveryDollar). Перерасход — честно, без переноса долга.
 */
function MonthResult({ pt, currency }: { pt: ReturnType<typeof usePt>; currency: Currency }) {
  const res = useStore(selectBudgetLastMonth)
  const goals = useStore((s) => s.goals)
  const close = useStore((s) => s.closeBudgetMonth)
  if (!res) return null
  const money = (v: number) => formatMoney(Math.round(v), currency)
  const left = Math.round(res.budget - res.spent)
  const name = dayjs(res.m + '-01').format('MMMM')
  const next = dayjs(res.m + '-01').add(1, 'month').format('MMMM')
  // Цели, куда остаток можно положить: ручные (не «по балансу»), той же валюты, не закрытые.
  const fit = goals.filter((g) => !g.syncBalance && (g.currency ?? currency) === currency && g.saved < g.target).slice(0, 2)
  const done = (how: Parameters<typeof close>[1], msg?: string) => {
    hapticNotify('success')
    close(res.m, how)
    if (msg) showToast({ icon: 'check', text: msg })
  }
  return (
    <div className="card mb-3 p-4" data-budget-result>
      <div className="caption text-ink-subtle">{pt('result_title', { month: name })}</div>
      <div className={`mt-1 text-[20px] font-bold leading-tight ${left >= 0 ? 'text-ink' : 'text-expense-deep dark:text-expense'}`} {...MASK}>
        {left >= 0 ? pt('result_fit', { sum: money(left) }) : pt('result_over', { sum: money(-left) })}
      </div>
      <div className="caption-sm mt-1 tabular text-ink-subtle" {...MASK}>
        {pt('spent_of', { spent: money(res.spent), budget: money(res.budget) })}
      </div>
      <div className="mt-3 grid gap-2">
        {left > 0 && (
          <button
            type="button"
            data-close-carry
            onClick={() => done({ carry: left }, pt('carry_done', { sum: money(left), month: next }))}
            className="press rounded-full bg-brand-500 px-4 py-2.5 text-[14px] font-bold text-white"
          >
            {pt('carry_btn', { month: next })}
          </button>
        )}
        {left > 0 &&
          fit.map((g) => (
            <button
              key={g.id}
              type="button"
              data-close-goal={g.id}
              onClick={() => done({ goalId: g.id, amount: left }, pt('goal_done', { sum: money(left), goal: g.title }))}
              className="press rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-semibold text-ink"
            >
              <span {...MASK}>{pt('goal_btn', { goal: g.title })}</span>
            </button>
          ))}
        <button
          type="button"
          data-close-skip
          onClick={() => done({})}
          className="press rounded-full px-4 py-2 text-[13px] font-semibold text-ink-muted"
        >
          {left > 0 ? pt('result_skip') : pt('result_ok')}
        </button>
      </div>
    </div>
  )
}

/**
 * Ввод суммы бюджета. Готовые варианты — кнопками (обычный месяц, −10 %, −20 %):
 * «какую цифру вписать» — главный барьер. Своя сумма — полем с явным «Сохранить»
 * (раньше бюджет сохранялся только при уходе из поля, и было непонятно, принят ли он).
 */
function BudgetEditor({
  t,
  pt,
  currency,
  current,
  typical,
  income,
  fixedTotal,
  spent,
  onSave,
  onCancel,
  onRemove,
}: {
  t: TFunc
  pt: ReturnType<typeof usePt>
  currency: Currency
  current: number
  typical: number
  /** Обычный доход за месяц (0 — не знаем). */
  income: number
  /** Обязательные платежи этого месяца. */
  fixedTotal: number
  spent: number
  onSave: (v: number) => void
  onCancel?: () => void
  onRemove?: () => void
}) {
  const [draft, setDraft] = useState(current > 0 ? String(current) : '')
  const sym = getCurrency(currency).symbol
  const money = (v: number) => formatMoney(Math.round(v), currency)
  const n = parseFloat(draft.replace(',', '.'))
  const valid = Number.isFinite(n) && n > 0
  const presets: { v: number; label: string }[] = typical > 0
    ? [
        { v: typical, label: pt('preset_typical') },
        { v: roundNice(typical * 0.9), label: pt('preset_save', { n: 10 }) },
        { v: roundNice(typical * 0.8), label: pt('preset_save', { n: 20 }) },
      ]
    : []
  // От дохода (как Spending Plan в Simplifi): доход минус десятая часть в копилку.
  // Округляем вниз — бюджет от дохода не должен его превышать.
  const fromIncome = floorNice(income * 0.9)
  if (fromIncome > 0 && !presets.some((p) => Math.abs(p.v - fromIncome) < fromIncome * 0.03)) {
    presets.push({ v: fromIncome, label: pt('preset_income') })
  }

  return (
    <div data-budget-editor>
      <div className="mb-1 px-1 section-title">{t('plan.budget_title')}</div>
      <div className="card p-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) onSave(Math.round(n * 100) / 100)
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-surface-sunken px-3 py-2.5">
            <AmountInput
              enterKeyHint="done"
              placeholder={t('plan.budget_placeholder')}
              value={draft}
              onChange={setDraft}
              aria-label={t('plan.budget_placeholder')}
              className="min-w-0 flex-1 bg-transparent text-[17px] font-bold text-ink placeholder:text-sm placeholder:font-normal placeholder:text-ink-subtle focus:outline-none tabular"
              {...MASK}
            />
            <span className="text-sm text-ink-subtle">{sym}</span>
          </div>
          <button
            type="submit"
            disabled={!valid}
            data-budget-save
            className="press shrink-0 rounded-2xl bg-brand-500 px-4 py-3 text-[14px] font-bold text-white disabled:opacity-40"
          >
            {pt('save')}
          </button>
        </form>

        {presets.length > 0 && (
          <div className="mt-3 grid gap-2">
            {presets.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onSave(p.v)}
                data-budget-preset={i}
                className="press flex items-center justify-between gap-3 rounded-xl bg-surface-sunken px-3 py-2.5 text-left"
              >
                <span className="text-[13px] text-ink-muted">{p.label}</span>
                <span className="shrink-0 text-[14px] font-bold tabular text-ink" {...MASK}>{money(p.v)}</span>
              </button>
            ))}
          </div>
        )}
        <p className="mt-3 px-1 text-[11px] leading-relaxed text-ink-subtle">
          {typical > 0 ? pt('typical_hint', { sum: money(typical) }) : t('plan.budget_hint')}
          {income > 0 && <span {...MASK}> {pt('income_hint', { sum: money(income) })}</span>}
          {fixedTotal > 0 && <span {...MASK}> {pt('fixed_hint', { sum: money(fixedTotal) })}</span>}
          {spent > 0 && <span {...MASK}> {pt('spent_now', { sum: money(spent) })}</span>}
        </p>
      </div>
      {(onCancel || onRemove) && (
        <div className="mt-2 flex gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="press flex-1 rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-semibold text-ink">
              {pt('cancel')}
            </button>
          )}
          {onRemove && (
            <button type="button" onClick={onRemove} data-budget-remove className="press flex-1 rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-semibold text-expense-deep dark:text-expense">
              {pt('remove')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Маленькая карточка-показатель (темп трат, прогноз). */
function InfoBox({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone: 'good' | 'bad'
}) {
  return (
    <div className="card p-3">
      <div className="caption-sm text-ink-subtle">{label}</div>
      <div className={`tabular mt-0.5 text-base font-bold max-[359px]:text-[14px] ${tone === 'bad' ? 'text-expense-deep dark:text-expense' : 'text-ink'}`}>{value}</div>
      <div className="mt-0.5 text-pretty text-[11px] leading-snug text-ink-subtle">{hint}</div>
    </div>
  )
}

/* ---------- Лимиты по категориям ---------- */

function LimitsTab({ t }: { t: TFunc }) {
  const pt = usePt()
  const currency = useStore(selectAnalyticsCurrency)
  const budgets = useStore((s) => s.budgets)
  const setBudget = useStore((s) => s.setBudget)
  const monthlyBudget = useStore((s) => s.monthlyBudget)
  const expenseCats = useStore((s) => selectCategoriesByKind(s, 'expense'))
  const spentByCat = useStore(selectCurrentMonthExpenseByCategory)
  const avgByCat = useStore(selectAvgMonthlyExpenseByCategory)
  const catName = useCatName()
  const sym = getCurrency(currency).symbol

  // Порядок: сначала категории с лимитом (самые «горячие» сверху), затем без
  // лимита по величине среднего расхода — крупные траты просятся настроиться первыми.
  const ordered = useMemo(() => {
    const withLimit = expenseCats.filter((c) => (budgets[c.id] ?? 0) > 0)
    const without = expenseCats.filter((c) => !((budgets[c.id] ?? 0) > 0))
    withLimit.sort(
      (a, b) => (spentByCat[b.id] ?? 0) / budgets[b.id] - (spentByCat[a.id] ?? 0) / budgets[a.id],
    )
    without.sort((a, b) => (avgByCat[b.id] ?? 0) - (avgByCat[a.id] ?? 0))
    return [...withLimit, ...without]
  }, [expenseCats, budgets, spentByCat, avgByCat])

  const limitsTotal = useMemo(
    () => Object.values(budgets).reduce((sum, v) => sum + (v > 0 ? v : 0), 0),
    [budgets],
  )
  const spentUnderLimits = useMemo(
    () =>
      Object.entries(budgets).reduce(
        (sum, [id, limit]) => (limit > 0 ? sum + (spentByCat[id] ?? 0) : sum),
        0,
      ),
    [budgets, spentByCat],
  )
  const withLimitCount = Object.values(budgets).filter((v) => v > 0).length
  // Названия категорий, вышедших за лимит, — самые «горячие» первыми (как в списке ниже).
  const overLimits = ordered
    .filter((c) => (budgets[c.id] ?? 0) > 0 && (spentByCat[c.id] ?? 0) > budgets[c.id])
    .map((c) => catName(c.id, c.name))

  // Категории, которым можно поставить лимит автоматически (есть история трат).
  const autoCandidates = useMemo(
    () => expenseCats.filter((c) => !((budgets[c.id] ?? 0) > 0) && (avgByCat[c.id] ?? 0) > 0),
    [expenseCats, budgets, avgByCat],
  )

  const applyAll = () => {
    hapticNotify('success')
    for (const c of autoCandidates) setBudget(c.id, avgByCat[c.id])
  }

  return (
    <div>
      {/* Первый шаг для новичка: одна кнопка вместо десяти полей ввода */}
      {withLimitCount === 0 && autoCandidates.length > 0 && (
        <div className="card mb-3 p-4">
          <div className="text-[15px] font-semibold text-ink">{t('plan.limits_auto_title')}</div>
          <div className="caption mt-1 leading-relaxed text-ink-subtle">{t('plan.limits_auto_hint')}</div>
          <button
            onClick={applyAll}
            className="mt-3 w-full rounded-full bg-brand-500 px-4 py-3 text-[15px] font-bold text-white active:scale-[0.99]"
          >
            {t('plan.limits_auto_apply', { n: autoCandidates.length })}
          </button>
        </div>
      )}

      {/* Сводка: статус — по худшему лимиту. Сумма по всем лимитам прятала
          перерасход: 0 % «Развлечений» и 128 % «Кафе» давали зелёное «Под контролем». */}
      {withLimitCount > 0 && (
        <div className="mb-2 rounded-3xl bg-surface-sunken/60 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span
              className={`text-[12px] font-semibold ${
                overLimits.length > 0 ? 'text-expense-deep dark:text-expense' : 'text-ink'
              }`}
            >
              {overLimits.length === 0
                ? t('plan.limits_covered', { n: withLimitCount })
                : overLimits.length <= 2
                  ? pt(overLimits.length === 1 ? 'limits_over' : 'limits_over_two', { names: overLimits.join(', ') })
                  : pt('limits_over_n', { n: overLimits.length, total: withLimitCount })}
            </span>
            <span className="tabular shrink-0 text-[12px] font-bold text-ink">
              {formatMoney(Math.round(spentUnderLimits), currency)} / {formatMoney(limitsTotal, currency)}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={`grow-x h-full rounded-full ${
                overLimits.length > 0 || spentUnderLimits > limitsTotal ? 'bg-expense' : 'bg-income'
              }`}
              style={{ width: `${Math.min(100, limitsTotal > 0 ? (spentUnderLimits / limitsTotal) * 100 : 0)}%` }}
            />
          </div>
          {monthlyBudget > 0 && limitsTotal > monthlyBudget && (
            <div className="mt-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-300">
              {t('plan.allocated_over', { sum: formatMoney(limitsTotal - monthlyBudget, currency) })}
            </div>
          )}
        </div>
      )}

      <p className="mb-2 px-1 text-[11px] leading-relaxed text-ink-subtle">{t('plan.limits_hint')}</p>

      {expenseCats.length === 0 ? (
        <div className="py-10 text-center text-sm text-ink-subtle">{t('plan.limits_empty')}</div>
      ) : (
        <div className="card grouped overflow-hidden">
          {ordered.map((c) => (
            <LimitRow
              key={c.id}
              icon={c.icon}
              name={catName(c.id, c.name)}
              color={c.color}
              value={budgets[c.id] ?? 0}
              spent={spentByCat[c.id] ?? 0}
              avg={avgByCat[c.id] ?? 0}
              currency={currency}
              onChange={(v) => setBudget(c.id, v)}
              sym={sym}
              t={t}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Карточка лимита категории. Когда лимит задан — показывает прогресс расхода,
 * остаток и сколько можно тратить в день до конца месяца. Когда не задан —
 * предлагает поставить лимит из среднего расхода за прошлые месяцы (в один тап),
 * потому что «какую цифру писать?» и есть главный барьер настройки лимитов.
 */
function LimitRow({
  icon,
  name,
  color,
  value,
  spent,
  avg,
  currency,
  onChange,
  sym,
  t,
}: {
  icon: string
  name: string
  color: string
  value: number
  spent: number
  avg: number
  currency: Currency
  onChange: (v: number) => void
  sym: string
  t: TFunc
}) {
  const [draft, setDraft] = useState(value > 0 ? String(value) : '')

  const commit = (raw: string) => {
    const n = parseFloat(raw.replace(',', '.'))
    const safe = Number.isFinite(n) && n > 0 ? n : 0
    onChange(safe)
    setDraft(safe > 0 ? String(safe) : '')
  }

  const applyAvg = () => {
    hapticNotify('success')
    onChange(avg)
    setDraft(String(avg))
  }

  const ratio = value > 0 ? spent / value : 0
  const over = value > 0 && spent > value
  const left = Math.max(0, value - spent)
  const perDay = left / daysLeftInMonth()
  const barColor = over ? 'bg-expense' : ratio >= 0.8 ? 'bg-amber-400' : 'bg-income'

  // 2.0: строка группы, а не отдельная карточка — десять одинаковых коробок
  // подряд превращали вкладку в стопку. Значок в цвете категории остался:
  // по этому цвету её узнают на Главной и в Аналитике.
  return (
    <div className="row items-start">
      <div
        className="mr-3 mt-2.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ background: color + '22', color }}
        aria-hidden
      >
        <CategoryIcon id={icon} size={18} />
      </div>
      <div className="row-main flex-col items-stretch gap-0">
      {/* Длинное имя рядом с полем не поместилось — поле уходит под него. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="max-w-full break-words text-[15px] font-medium leading-snug text-ink">{name}</span>
        <div className="ml-auto flex items-center gap-1 rounded-full bg-surface-sunken px-3 py-1.5">
          <AmountInput
            aria-label={t('plan.goal_contribute_ph')}
            placeholder="—"
            value={draft}
            onChange={setDraft}
            onBlur={() => commit(draft)}
            className="w-20 bg-transparent text-right text-sm max-[359px]:w-[72px] font-semibold text-ink placeholder:text-ink-subtle focus:outline-none tabular"
          />
          <span className="text-xs text-ink-subtle">{sym}</span>
        </div>
      </div>

      {value > 0 ? (
        <div className="mt-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
            <div
              className={`grow-x h-full rounded-full transition-[width,background-color] duration-500 ${barColor}`}
              style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[11px]">
            <span className="text-ink-subtle">
              {formatMoney(Math.round(spent), currency)} {t('plan.goal_of')} {formatMoney(value, currency)}
            </span>
            {over ? (
              <span className="font-semibold text-expense-deep dark:text-expense">
                {t('plan.limit_over', { sum: formatMoney(Math.round(spent - value), currency) })}
              </span>
            ) : (
              <span className="font-semibold text-income-deep dark:text-income-light">
                {t('plan.limit_per_day', { sum: formatMoney(Math.round(perDay), currency) })}
              </span>
            )}
          </div>
        </div>
      ) : (
        avg > 0 && (
          /* Подсказка со средним расходом — ставится в один тап */
          <button
            onClick={applyAvg}
            className="mt-2 flex w-full items-center gap-2 rounded-2xl bg-surface-sunken px-3 py-2 text-left active:scale-[0.99]"
          >
            <Wand2 size={15} strokeWidth={2.4} className="shrink-0 text-ink-subtle" />
            <span className="caption-sm min-w-0 flex-1 text-ink-subtle">
              {t('plan.limit_avg', { sum: formatMoney(avg, currency) })}
            </span>
            <span className="caption-sm shrink-0 font-bold text-brand-600 dark:text-brand-300">
              {t('plan.limit_apply')}
            </span>
          </button>
        )
      )}
      </div>
    </div>
  )
}

/* ---------- Цели ---------- */

function GoalsTab({ t }: { t: TFunc }) {
  const goals = useStore((s) => s.goals)
  const addGoal = useStore((s) => s.addGoal)
  const defaultCur = useStore(selectAnalyticsCurrency)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('')
  const [sync, setSync] = useState(false)
  const [cur, setCur] = useState<Currency>(defaultCur)

  // Валюты для выбора: текущая по умолчанию + быстрые + уже встречающиеся в данных.
  const curOptions = useCurrencyOptions(defaultCur)

  const startAdding = () => { setCur(defaultCur); setAdding(true); hapticTap() }

  const submit = () => {
    const n = parseFloat(target.replace(',', '.'))
    if (!title.trim() || !Number.isFinite(n) || n <= 0) return
    hapticNotify('success')
    addGoal({ title: title.trim(), target: n, syncBalance: sync, currency: cur })
    setTitle('')
    setTarget('')
    setSync(false)
    setAdding(false)
  }

  return (
    <div>
      <p className="mb-2 px-1 text-[11px] leading-relaxed text-ink-subtle">{t('plan.goals_hint')}</p>

      {goals.length === 0 && !adding && (
        <div className="py-8 text-center text-sm text-ink-subtle">{t('plan.goals_empty')}</div>
      )}

      {goals.length > 0 && (
        <div className="card grouped overflow-hidden">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} t={t} />
          ))}
        </div>
      )}

      {adding ? (
        <div className="card mt-2 p-3">
          <div className="mb-2 section-title">{t('plan.goal_new')}</div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('plan.goal_name_ph')}
            maxLength={40}
            className="mb-2 w-full rounded-2xl bg-surface-sunken px-3 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
          <AmountInput
            value={target}
            onChange={setTarget}
            placeholder={t('plan.goal_target')}
            className="mb-2 w-full rounded-2xl bg-surface-sunken px-3 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-brand-300 tabular"
          />

          {/* Валюта цели */}
          <div className="mb-2">
            <CurrencyChips options={curOptions} value={cur} onChange={setCur} />
          </div>

          {/* Синхронизация с общим балансом */}
          <button
            onClick={() => { setSync((v) => !v); hapticSelect() }}
            className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-surface-sunken px-3 py-2.5 text-left"
          >
            <Link2 size={16} strokeWidth={2.4} className="shrink-0 text-ink-subtle" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-ink">{t('plan.goal_sync')}</span>
              <span className="block text-pretty text-[11px] leading-snug text-ink-subtle">{t('plan.goal_sync_hint')}</span>
            </span>
            <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${sync ? 'bg-brand-500' : 'bg-ink-subtle/30'}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${sync ? 'left-[18px]' : 'left-0.5'}`} />
            </span>
          </button>

          <div className="flex gap-2">
            <button
              onClick={() => { setAdding(false); hapticSelect() }}
              className="press flex-1 rounded-full bg-surface-sunken px-3 py-3 text-[15px] font-semibold text-ink"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={submit}
              disabled={!title.trim() || !(parseFloat(target.replace(',', '.')) > 0)}
              className="press flex-1 rounded-full bg-brand-500 px-3 py-3 text-[15px] font-bold text-white disabled:opacity-40"
            >
              {t('plan.goal_add')}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={startAdding}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-surface-sunken py-3 text-[15px] font-semibold text-ink active:scale-[0.99]"
        >
          <Plus size={18} strokeWidth={2.4} /> {t('plan.goal_new')}
        </button>
      )}
    </div>
  )
}

function GoalCard({ goal, t }: { goal: Goal; t: TFunc }) {
  const globalCurrency = useStore((s) => s.currency)
  const contribute = useStore((s) => s.contributeGoal)
  const removeGoal = useStore((s) => s.removeGoal)
  const netByCur = useStore(selectNetBalanceByCurrency)
  const [add, setAdd] = useState('')
  const cur = goal.currency ?? globalCurrency
  const sym = getCurrency(cur).symbol

  // Для синхронизированной цели «накоплено» = баланс по валюте цели (не уходит в минус).
  const saved = goal.syncBalance ? Math.max(0, netByCur[cur] ?? 0) : goal.saved
  const ratio = goal.target > 0 ? Math.min(1, saved / goal.target) : 0
  const done = goal.target > 0 && saved >= goal.target

  const onContribute = () => {
    const n = parseFloat(add.replace(',', '.'))
    if (!Number.isFinite(n) || n === 0) return
    hapticSelect()
    contribute(goal.id, n)
    setAdd('')
  }

  const onDelete = async () => {
    if (!(await confirmAction(t('plan.goal_delete_confirm')))) return
    hapticNotify('warning')
    removeGoal(goal.id)
  }

  // 2.0: цель — строка общей группы. Иконка нейтральная (цвет цели ничего не
  // значит), полоса — обычный div: накопленное это данные, и прятать их за
  // framer-анимацией, которая может не стартовать, нельзя.
  return (
    <div className="row items-start">
      {/* Иконка вместо эмодзи из данных (см. GoalHeader на Главной). */}
      <span className="mr-3 mt-3.5 flex w-5 shrink-0 justify-center text-ink-subtle">
        <Target size={18} strokeWidth={2} aria-hidden />
      </span>
      <div className="row-main flex-col items-stretch gap-0">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink" {...MASK}>{goal.title}</div>
          <div className="caption mt-0.5 tabular-nums text-ink-subtle">
            {formatMoney(saved, cur)} {t('plan.goal_of')} {formatMoney(goal.target, cur)}
          </div>
        </div>
        <button onClick={onDelete} className="relative shrink-0 text-ink-subtle after:absolute after:-inset-3 active:text-expense-deep dark:active:text-expense" aria-label={t('common.delete')}>
          <Trash2 size={18} />
        </button>
      </div>

      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div
          className="grow-x h-full rounded-full bg-brand-500 transition-[width] duration-500"
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>

      {goal.syncBalance ? (
        <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-brand-600 dark:text-brand-300">
          <Link2 size={13} strokeWidth={2.4} />
          {done ? t('plan.goal_done') : t('plan.goal_synced')}
        </div>
      ) : done ? (
        <div className="mt-2 text-center text-[12px] font-semibold text-income-deep dark:text-income-light">{t('plan.goal_done')}</div>
      ) : (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full bg-surface-sunken px-3 py-2">
            <AmountInput
              value={add}
              onChange={setAdd}
              aria-label={t('plan.goal_contribute')}
              placeholder={t('plan.goal_contribute_ph')}
              className="w-full bg-transparent text-sm font-semibold text-ink placeholder:font-normal placeholder:text-ink-subtle focus:outline-none tabular"
            />
            <span className="text-xs text-ink-subtle">{sym}</span>
          </div>
          <button
            onClick={onContribute}
            className="shrink-0 rounded-full bg-surface-sunken px-4 py-2 text-sm font-bold text-ink active:scale-95"
          >
            {t('plan.goal_contribute')}
          </button>
        </div>
      )}
      </div>
    </div>
  )
}
