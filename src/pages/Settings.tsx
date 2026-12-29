import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Plus, BookOpen, ChevronDown, Check, Compass, SlidersHorizontal, Target } from 'lucide-react'
import { TOUR_EVENT } from '../lib/introKeys'
import {
  useStore,
  selectCategoriesByKind,
  selectAllCategories,
  selectQuickCurrencies,
} from '../store/transactions'
import type { Category } from '../store/categories'
import {
  addToHomeScreen,
  botCanWrite,
  homeScreenStatus,
  canRequestBotWrite,
  confirmAction,
  hapticNotify,
  hapticSelect,
  hapticTap,
  openTelegramLink,
  requestBotWrite,
  tg,
} from '../lib/telegram'
import { setReminders, exportTransactions, BOT_USERNAME } from '../lib/api'
import { setWeekly, setWeeklyMark, fetchReminders, hourMark, setHourMark, setReminderHour } from '../lib/remindersApi'
import { showToast } from '../lib/toast'
import { OWNER_ID, PREVIEW } from '../lib/owner'
import { markHomeNudgeDone } from '../lib/homeNudge'
import { weeklyMark } from '../lib/notifyNudge'
import { buildCsv } from '../lib/csv'
import type { ParsedRow } from '../lib/csvImport'
import { CategoryIcon } from '../components/icons/CategoryIcon'
import { SegTrack } from '../components/ui/SegTrack'
import { AmountInput } from '../components/planning/AmountInput'
import { Group, Row } from '../components/ui/Group'
import { ScreenHeader } from '../components/ui/ScreenHeader'
import { Toggle } from '../components/ui/Toggle'

// Разбор CSV (lib/csvImport + shared/csv, ~1,7 КБ gzip) — лениво: нужен только при загрузке
// файла, а чанк Настроек греется при каждом запуске.
const loadCsvImport = () => import('../lib/csvImport')

// Редактор категорий — отдельным чанком, грузится по первому открытию.
const CategoryEditor = lazy(() => import('../components/CategoryEditor').then((m) => ({ default: m.CategoryEditor })))
// Гайд по приложению — отдельным чанком, грузится по первому открытию.
const GuideSheet = lazy(() => import('../components/GuideSheet').then((m) => ({ default: m.GuideSheet })))
// Выбор валюты с поиском — тоже чанком: 92 валюты с названиями и словами поиска.
const CurrencyPicker = lazy(() => import('../components/CurrencyPicker').then((m) => ({ default: m.CurrencyPicker })))
import { dayjs, formatMoney } from '../lib/format'
import { parseDay } from '../lib/day'
import { getCurrency, type Currency } from '../lib/currencies'
import { currencyName } from '../lib/currencyInfo'
import { CurrencyFlag } from '../components/ui/CurrencyFlag'
import { RelabelPrompt, countInCurrency, countOthersInCurrency } from '../components/RelabelPrompt'
import { readPendingRelabel, writePendingRelabel, type PendingRelabel } from '../lib/relabelPending'
import { opsWord, useCatName, useT } from '../lib/i18n'
import type { Lang } from '../lib/i18n'
import '../lib/dict/settings'
import '../lib/dict/notify'
import { clarityAllowed, clarityAvailable, setClarityAllowed } from '../lib/clarity'

/**
 * Настройки.
 *
 * 2.0: каждый переключатель раньше заливал выбранный вариант брендом — на экране
 * было восемь ярких зелёных плашек, и самым громким местом приложения стали
 * настройки. Теперь выбранное — светлая плашка на сером треке (`.seg-*`), а
 * бренд остался у включённых тумблеров и действия «Добавить категорию».
 * Раскрывающиеся блоки больше не на framer (`initial: height 0, opacity 0`):
 * внутри поля ввода, и при остановленном rAF они остались бы невидимыми.
 */
export function SettingsPage({ onBack }: { onBack?: () => void }) {
  const t = useT()
  const catName = useCatName()
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const currency = useStore((s) => s.currency)
  const setCurrency = useStore((s) => s.setCurrency)
  const quickCurrencies = useStore(selectQuickCurrencies)
  const setQuickCurrency = useStore((s) => s.setQuickCurrency)
  const clearAll = useStore((s) => s.clearAll)
  const demoMode = useStore((s) => s.demoMode)
  const setDemoMode = useStore((s) => s.setDemoMode)
  const remindersEnabled = useStore((s) => s.remindersEnabled)
  const [clarityOn, setClarityOn] = useState(clarityAllowed)
  const setRemindersEnabled = useStore((s) => s.setRemindersEnabled)
  const count = useStore((s) => s.transactions.length)
  const budgets = useStore((s) => s.budgets)
  const setBudget = useStore((s) => s.setBudget)
  const allCats = useStore(selectAllCategories)
  const homeHeaderMode = useStore((s) => s.homeHeaderMode)
  const setHomeHeaderMode = useStore((s) => s.setHomeHeaderMode)
  const homeHeaderGoalId = useStore((s) => s.homeHeaderGoalId)
  const setHomeHeaderGoalId = useStore((s) => s.setHomeHeaderGoalId)
  const goals = useStore((s) => s.goals)

  const expenseCats = useStore((s) => selectCategoriesByKind(s, 'expense'))
  const customCats = allCats.filter((c) => c.custom)
  const [budgetsOpen, setBudgetsOpen] = useState(false)
  const [editor, setEditor] = useState<{ open: boolean; cat: Category | null }>({ open: false, cat: null })
  // Монтируем редактор только после первого открытия (держим смонтированным для анимации закрытия).
  const seenEditor = useRef(false)
  if (editor.open) seenEditor.current = true
  const [guideOpen, setGuideOpen] = useState(false)
  const seenGuide = useRef(false)
  if (guideOpen) seenGuide.current = true
  const budgetsCount = Object.values(budgets).filter((v) => v > 0).length

  // Выбор валюты: для основной ('main') или для слота быстрых валют (0..2).
  const [picker, setPicker] = useState<{ open: boolean; target: 'main' | number }>({ open: false, target: 'main' })
  const seenPicker = useRef(false)
  if (picker.open) seenPicker.current = true
  // После смены основной валюты — предложить перенести записи из прежней.
  // Вопрос переживает уход с экрана (см. relabelPending).
  const [relabel, setRelabel] = useState<PendingRelabel | null>(readPendingRelabel)
  const closeRelabel = () => {
    writePendingRelabel(null)
    setRelabel(null)
  }

  // Напоминания можно выключить и в боте — тумблер сверяем с сервером. Ответ,
  // пришедший ПОСЛЕ нажатия на тумблер, уже устарел: иначе на экране «вкл», а
  // на сервере осталось бы прежнее.
  const remindersTouched = useRef(false)
  // Итог недели (2.16) — свой выбор на сервере, отдельно от напоминаний; null —
  // выбора нет, итог идёт вместе с ними. До ответа — последний известный здесь.
  const [weekly, setWeeklyOn] = useState<boolean | null>(() => {
    const m = weeklyMark()
    return m === '1' ? true : m === '0' ? false : null
  })
  const weeklyTouched = useRef(false)
  // Час напоминаний (2.16): null — «вечером, 18–21». До ответа сервера — последний известный здесь.
  const [remHour, setRemHour] = useState<number | null>(hourMark)
  const hourTouched = useRef(false)
  useEffect(() => {
    let alive = true
    fetchReminders().then((r) => {
      if (!alive || r === null) return
      if (!remindersTouched.current && r.enabled !== useStore.getState().remindersEnabled) setRemindersEnabled(r.enabled)
      if (!hourTouched.current) {
        setRemHour(r.hour)
        setHourMark(r.hour)
      }
      if (weeklyTouched.current) return
      setWeeklyOn(r.weekly)
      if (r.weekly !== null) setWeeklyMark(r.weekly ? '1' : '0')
    })
    return () => {
      alive = false
    }
  }, [setRemindersEnabled])
  const [remindersBusy, setRemindersBusy] = useState(false)
  // Может ли бот написать (кто открыл приложение по ссылке и не нажимал Start —
  // не может). Состоянием: разрешение, выданное здесь, должно сразу убрать подсказку.
  const [botWrites, setBotWrites] = useState(botCanWrite)
  const askWrite = tg.isInTelegram && !botWrites && canRequestBotWrite()
  const toggleReminders = async () => {
    if (remindersBusy) return
    remindersTouched.current = true
    hapticSelect()
    // Включены, но бот писать не может — нажатие значит «почини», а не «выключи».
    const next = remindersEnabled && askWrite ? true : !remindersEnabled
    setRemindersEnabled(next)
    setRemindersBusy(true)
    // Включить мало — бот должен иметь право написать. Кто открыл приложение по
    // ссылке и не нажимал Start, без этого окна напоминаний не получит никогда.
    if (next && askWrite) {
      const granted = await requestBotWrite()
      setBotWrites(granted)
      if (!granted) {
        setRemindersBusy(false)
        setRemindersEnabled(false)
        hapticNotify('error')
        showToast({ text: t('remind.denied_settings'), sub: t('remind.denied_settings_sub') })
        return
      }
    }
    const ok = await setReminders(next)
    setRemindersBusy(false)
    if (ok && next && askWrite) showToast({ icon: 'check', text: t('remind.granted'), sub: t('remind.granted_sub') })
    if (!ok) {
      // Сервер не узнал — рассылка шла бы по-старому. Возвращаем тумблер.
      setRemindersEnabled(!next)
      hapticNotify('error')
      showToast({ text: t('settings.save_failed'), sub: t('settings.save_failed_sub') })
    }
  }

  // Тумблер итога недели — как у напоминаний: включён, а бот писать не может —
  // нажатие значит «почини»; сервер не принял — возвращаем как было.
  const weeklyShown = weekly ?? remindersEnabled
  const [weeklyBusy, setWeeklyBusy] = useState(false)
  const toggleWeekly = async () => {
    if (weeklyBusy) return
    weeklyTouched.current = true
    hapticSelect()
    const prev = weekly
    const next = weeklyShown && askWrite ? true : !weeklyShown
    setWeeklyOn(next)
    setWeeklyBusy(true)
    if (next && askWrite) {
      const granted = await requestBotWrite()
      setBotWrites(granted)
      if (!granted) {
        setWeeklyBusy(false)
        setWeeklyOn(false)
        hapticNotify('error')
        showToast({ text: lang === 'en' ? 'Weekly summary is off' : 'Итог недели не включён', sub: t('remind.denied_settings_sub') })
        return
      }
    }
    const ok = await setWeekly(next)
    setWeeklyBusy(false)
    if (ok) setWeeklyMark(next ? '1' : '0')
    else {
      setWeeklyOn(prev)
      hapticNotify('error')
      showToast({ text: t('settings.save_failed'), sub: t('settings.save_failed_sub') })
    }
  }

  const pickCurrency = (code: Currency) => {
    if (picker.target === 'main') {
      if (code === currency) return
      const prev = currency
      // Считаем ДО смены: setCurrency закрепит прежнюю валюту за записями без
      // своей, и счёт после неё был бы тем же — но понятнее считать по факту.
      const before = useStore.getState()
      const inPrev = countInCurrency(before, prev) + countOthersInCurrency(before, prev)
      setCurrency(code)
      const next = inPrev > 0 ? { from: prev, to: code } : null
      writePendingRelabel(next)
      setRelabel(next)
    } else {
      setQuickCurrency(picker.target, code)
    }
  }

  const handleClear = async () => {
    if (!(await confirmAction(t('settings.clear_confirm')))) return
    hapticNotify('warning')
    clearAll()
  }

  const LANGS: { id: Lang; label: string }[] = [
    { id: 'ru', label: 'Русский' },
    { id: 'en', label: 'English' },
  ]

  return (
    <div className="pb-28">
      <ScreenHeader kicker={t('settings.kicker')} title={t('settings.title')} onBack={onBack} />

      <Group className="mx-4 mt-5">
        <Row
          icon={<BookOpen size={18} strokeWidth={2} />}
          title={t('settings.guide')}
          chevron
          onClick={() => { hapticTap(); setGuideOpen(true) }}
        />
        {/* Обучение заново: после «Пропустить» тост обещает, что оно здесь. */}
        <Row
          icon={<Compass size={18} strokeWidth={2} />}
          title={t('settings.tour')}
          chevron
          onClick={() => { hapticTap(); dispatchEvent(new Event(TOUR_EVENT)) }}
        />
      </Group>

      <Segment
        title={t('settings.language')}
        options={LANGS}
        value={lang}
        onChange={(id) => { hapticSelect(); setLang(id) }}
      />

      <ThemeSegment />

      {/* Валюта: основная — строкой с флагом, выбор — шторкой с поиском по 92
          валютам. Раньше тут были плитки USD/EUR/UAH и «Ещё валюты» на десяток,
          и половина людей так и оставалась на долларе по умолчанию. */}
      <Group className="mx-4 mt-6" title={t('settings.currency')} footer={t('cur.main_hint')}>
        <Row
          lead={<CurrencyFlag code={currency} size={30} className="mr-3" />}
          title={currencyName(currency, lang)}
          value={<span className="text-[13px] font-semibold text-ink-subtle">{currencyTag(currency)}</span>}
          chevron
          onClick={() => {
            hapticTap()
            setPicker({ open: true, target: 'main' })
          }}
        />
      </Group>
      {relabel && relabel.to === currency && (
        <RelabelPrompt reveal className="mx-4 mt-3" from={relabel.from} to={currency} onDone={closeRelabel} />
      )}

      {/*
        Быстрый выбор валют в форме операции. Раньше там были зашиты USD/EUR/UAH,
        и человеку с рублём приходилось каждый раз лезть в «Ещё».
      */}
      <section className="mx-4 mt-6">
        <SectionHead title={t('settings.quick_cur')} />
        {/* Три ячейки одной карточки, а не три «выбранные» плашки: каждую можно заменить. */}
        <div className="card grid grid-cols-3 overflow-hidden">
          {quickCurrencies.map((code, i) => (
            <button
              key={i}
              onClick={() => {
                hapticSelect()
                setPicker({ open: true, target: i })
              }}
              aria-label={`${currencyName(code, lang)} (${code})`}
              className="flex flex-col items-center gap-1.5 border-l border-hairline py-3 first:border-l-0 active:bg-surface-sunken"
            >
              <CurrencyFlag code={code} size={24} />
              <span className="text-[13px] font-semibold leading-none text-ink">{currencyTag(code)}</span>
            </button>
          ))}
        </div>
        <p className="caption mt-2 text-pretty px-1 leading-snug text-ink-subtle">{t('settings.quick_cur_hint')}</p>
      </section>

      {/* Шапка Главной: дата или цель, и какая цель */}
      <Segment
        title={t('settings.home_header')}
        options={[
          { id: 'date', label: t('settings.hh_date') },
          { id: 'goal', label: t('settings.hh_goal') },
        ]}
        value={homeHeaderMode}
        onChange={(id) => { hapticSelect(); setHomeHeaderMode(id) }}
      >
        {homeHeaderMode === 'goal' &&
          (goals.length === 0 ? (
            <p className="caption mt-2 text-pretty px-1 text-ink-subtle">{t('settings.hh_no_goals')}</p>
          ) : (
            <>
            <p className="caption mb-2 mt-3 px-1 text-ink-subtle">{t('settings.hh_pick_goal')}</p>
            <Group>
              {goals.map((g) => {
                const active = (homeHeaderGoalId ?? goals[0]?.id) === g.id
                return (
                  <Row
                    key={g.id}
                    icon={<Target size={18} strokeWidth={2} />}
                    title={g.title}
                    trailing={
                      active ? <Check size={18} strokeWidth={2.6} className="shrink-0 text-brand-500" aria-hidden /> : undefined
                    }
                    onClick={() => { hapticSelect(); setHomeHeaderGoalId(g.id) }}
                  />
                )
              })}
            </Group>
            </>
          ))}
      </Segment>

      {/* Лимиты по категориям — свёрнуты: список длинный, а нужен редко */}
      <section className="mx-4 mt-6">
        <Group>
          <Row
            title={t('settings.budgets')}
            value={
              <span className="text-ink-muted">
                {budgetsCount > 0 ? budgetsCount : t('settings.budgets_none')}
              </span>
            }
            trailing={
              <ChevronDown
                size={18}
                strokeWidth={2.2}
                className={`-mr-1 shrink-0 text-ink-subtle transition-transform ${budgetsOpen ? 'rotate-180' : ''}`}
              />
            }
            onClick={() => { hapticSelect(); setBudgetsOpen((v) => !v) }}
          />
          {budgetsOpen &&
            expenseCats.map((c) => (
              <BudgetRow
                key={c.id}
                icon={c.icon}
                name={catName(c.id, c.name)}
                color={c.color}
                value={budgets[c.id] ?? 0}
                onChange={(v) => setBudget(c.id, v)}
                currencySymbol={getCurrency(currency).symbol}
              />
            ))}
        </Group>
        {budgetsOpen && <p className="caption mt-2 text-pretty px-1 leading-snug text-ink-subtle">{t('settings.budget_hint')}</p>}
        {budgetsCount > 0 && (
          <p className="caption mt-2 px-1 text-ink-subtle">
            {t('settings.active_limits_sum')}{' '}
            <span className="font-semibold tabular-nums text-ink">
              {formatMoney(Object.values(budgets).reduce((s, v) => s + v, 0), currency)}
            </span>
          </p>
        )}
      </section>

      {/* Свои категории */}
      <Group
        className="mx-4 mt-6"
        title={t('settings.custom_categories')}
        action={customCats.length > 0 ? customCats.length : undefined}
      >
        {customCats.map((c) => (
          <Row
            key={c.id}
            lead={<CatBadge icon={c.icon} color={c.color} />}
            title={c.name}
            value={
              <span className="caption font-medium text-ink-subtle">
                {c.kind === 'income' ? t('settings.income_cats') : t('settings.expense_cats')}
              </span>
            }
            chevron
            onClick={() => { hapticSelect(); setEditor({ open: true, cat: c }) }}
          />
        ))}
        <Row
          icon={<Plus size={18} strokeWidth={2.4} className="text-brand-600 dark:text-brand-300" />}
          title={<span className="text-brand-600 dark:text-brand-300">{t('settings.add_category')}</span>}
          onClick={() => { hapticTap(); setEditor({ open: true, cat: null }) }}
        />
      </Group>

      {/* Данные */}
      <Group className="mx-4 mt-6" title={t('settings.data')}>
        <Row title={t('settings.total_ops')} value={<span className="text-ink-muted">{count.toLocaleString(lang === 'en' ? 'en' : 'ru')}</span>} />
        <Row
          title={t('settings.demo')}
          subtitle={t('settings.demo_hint')}
          wrap
          trailing={<Toggle on={demoMode} />}
          checked={demoMode}
          onClick={() => { hapticSelect(); setDemoMode(!demoMode) }}
        />
        <ExportRow />
        <ImportRow />
        {/* Выбор файла в окне мини-аппа на телефоне работает через раз, а
            «Поделиться → Telegram» из почты или «Файлов» есть всегда. */}
        <ActionRow
          label={t('settings.import_chat')}
          result={t('settings.import_chat_hint')}
          onClick={() => openTelegramLink(`https://t.me/${BOT_USERNAME}`)}
        />
        <Row
          title={<span className="text-expense-deep dark:text-expense">{t('settings.clear_all')}</span>}
          onClick={handleClear}
        />
      </Group>

      {/* Уведомления */}
      <Group className="mx-4 mt-6" title={t('settings.notifications')}>
        <Row
          title={t('settings.reminders')}
          subtitle={remindersEnabled && askWrite ? t('settings.reminders_no_access') : t('settings.reminders_hint')}
          wrap
          trailing={<Toggle on={remindersEnabled} />}
          checked={remindersEnabled}
          onClick={toggleReminders}
        />
        {/* Час напоминаний (2.16) — в него же по воскресеньям итог недели. Нативный
            список: в Telegram открывается системным выбором. */}
        {tg.isInTelegram && remindersEnabled && (
          <label className="row cursor-pointer" data-reminder-hour>
            {/* Заголовок и выбор — строкой (тесно — выбор уходит под заголовок), пояснение — во всю ширину под ними. */}
            <span className="row-main flex-wrap justify-between gap-y-1.5">
            <span className="text-[15px] font-semibold leading-snug text-ink">{lang === 'en' ? 'Reminder time' : 'Время напоминаний'}</span>
            <select
              value={remHour === null ? '' : String(remHour)}
              onChange={async (e) => {
                const next = e.target.value === '' ? null : Number(e.target.value)
                const prev = remHour
                hourTouched.current = true
                setRemHour(next)
                const ok = await setReminderHour(next)
                if (ok) setHourMark(next)
                else {
                  setRemHour(prev)
                  showToast({ text: t('settings.save_failed'), sub: t('settings.save_failed_sub') })
                }
              }}
              className="max-w-full rounded-xl bg-surface-sunken px-3 py-2 text-[14px] font-semibold text-ink"
            >
              <option value="">{lang === 'en' ? 'Evening, 6–9 pm' : 'Вечером, 18–21'}</option>
              {[7, 8, 9, 10, 12, 14, 17, 18, 19, 20, 21, 22, 23].map((h) => (
                <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>
              ))}
            </select>
            <span className="caption w-full text-pretty leading-snug text-ink-subtle">
              {lang === 'en' ? 'The weekly summary comes at the same hour on Sundays' : 'В этот же час по воскресеньям\u00A0— итог недели'}
            </span>
            </span>
          </label>
        )}
        {/* Итог недели (2.16) — и при выключенных напоминаниях. Пишет бот, поэтому
            только в Telegram. Тексты — здесь: общий словарь целиком в стартовом чанке. */}
        {tg.isInTelegram && (
          <Row
            title={lang === 'en' ? 'Weekly summary' : 'Итог недели'}
            subtitle={
              weeklyShown && askWrite
                ? t('settings.reminders_no_access')
                : lang === 'en'
                  ? 'On Sundays: how much you logged and where most of it went'
                  : 'По воскресеньям: сколько записей и на что ушло больше всего'
            }
            wrap
            trailing={<Toggle on={weeklyShown} />}
            checked={weeklyShown}
            onClick={toggleWeekly}
          />
        )}
        <HomeIconRow en={lang === 'en'} />
      </Group>

      {/* О приложении */}
      <Group className="mx-4 mt-6" title={t('settings.about')}>
        <div className="row">
          <p className="row-main text-pretty text-[14px] leading-relaxed text-ink-muted">
            {t('settings.about_text')}
            {clarityAvailable() && ' ' + t('settings.about_clarity')}
          </p>
        </div>
        {clarityAvailable() && (
          <Row
            title={t('settings.clarity')}
            subtitle={t('settings.clarity_hint')}
            wrap
            trailing={<Toggle on={clarityOn} />}
            checked={clarityOn}
            onClick={() => {
              hapticSelect()
              setClarityOn(!clarityOn)
              setClarityAllowed(!clarityOn)
            }}
          />
        )}
        <Row
          title={t('settings.in_telegram').replace(/:\s*$/, '')}
          value={
            <span className={tg.isInTelegram ? 'text-income-deep dark:text-income-light' : 'text-ink-subtle'}>
              {tg.isInTelegram ? t('common.yes') : t('common.no')}
            </span>
          }
        />
      </Group>

      {/* Пульт плавности: только владелец и сборка предпросмотра. */}
      {(PREVIEW || tg.user?.id === OWNER_ID) && (
        <Group className="mx-4 mt-6">
          <Row
            icon={<SlidersHorizontal size={18} strokeWidth={2} />}
            title="Мастерская движения"
            chevron
            onClick={() => { hapticTap(); void import('../components/motion/Lab').then((m) => m.openLab()).catch(() => {}) }}
          />
        </Group>
      )}

      {seenEditor.current && (
        <Suspense fallback={null}>
          <CategoryEditor
            open={editor.open}
            editing={editor.cat}
            onClose={() => setEditor({ open: false, cat: null })}
          />
        </Suspense>
      )}

      {seenGuide.current && (
        <Suspense fallback={null}>
          <GuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />
        </Suspense>
      )}

      {seenPicker.current && (
        <Suspense fallback={null}>
          <CurrencyPicker
            open={picker.open}
            onClose={() => setPicker((p) => ({ ...p, open: false }))}
            value={picker.target === 'main' ? currency : quickCurrencies[picker.target] ?? null}
            onPick={pickCurrency}
            title={picker.target === 'main' ? t('cur.title_main') : t('cur.title_quick')}
          />
        </Suspense>
      )}
    </div>
  )
}

/** Заголовок раздела с тихим значением справа. */
function SectionHead({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
      <h2 className="section-title">{title}</h2>
      {action && <span className="caption shrink-0 text-ink-subtle">{action}</span>}
    </div>
  )
}

/**
 * Тема — отдельно со своей подпиской: нажатие перерисовывает три кнопки, а не все
 * Настройки, и перетекание экрана начинается сразу.
 */
function ThemeSegment() {
  const t = useT()
  const themeMode = useStore((s) => s.themeMode)
  const setThemeMode = useStore((s) => s.setThemeMode)
  return (
    <Segment
      title={t('settings.theme')}
      options={[
        { id: 'dark', label: t('settings.theme_dark') },
        { id: 'light', label: t('settings.theme_light') },
        { id: 'system', label: t('settings.theme_auto') },
      ]}
      value={themeMode}
      onChange={(id) => { hapticSelect(); setThemeMode(id) }}
    />
  )
}

/** Раздел-переключатель: заголовок и сегмент из 2–3 вариантов. */
function Segment<T extends string>({
  title,
  options,
  value,
  onChange,
  children,
}: {
  title: string
  options: readonly { id: T; label: string }[]
  value: T
  onChange: (id: T) => void
  children?: ReactNode
}) {
  return (
    <section className="mx-4 mt-6">
      <SectionHead title={title} />
      <SegTrack active={value} role="radiogroup" aria-label={title}>
        {options.map((opt) => (
          <button
            key={opt.id}
            role="radio"
            aria-checked={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={`seg-item ${value === opt.id ? 'seg-on' : ''}`}
          >
            {opt.label}
          </button>
        ))}
      </SegTrack>
      {children}
    </section>
  )
}

/** «₴ · UAH», а у валют без своего знака — просто «AED». */
function currencyTag(code: Currency): string {
  const symbol = getCurrency(code).symbol
  return symbol === code ? code : `${symbol} · ${code}`
}

/** Значок категории — цвет здесь информация: по нему категорию узнают везде. */
function CatBadge({ icon, color }: { icon: string; color: string }) {
  return (
    <span
      className="mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
      style={{ background: color + '22', color }}
      aria-hidden
    >
      <CategoryIcon id={icon} size={18} />
    </span>
  )
}

interface BudgetRowProps {
  icon: string
  name: string
  color: string
  value: number
  onChange: (v: number) => void
  currencySymbol: string
}

function BudgetRow({ icon, name, color, value, onChange, currencySymbol }: BudgetRowProps) {
  const [draft, setDraft] = useState(value > 0 ? String(value) : '')

  return (
    <div className="row tab-enter">
      <CatBadge icon={icon} color={color} />
      <div className="row-main flex-wrap justify-between gap-x-2 gap-y-1">
        <span className="max-w-full break-words text-[15px] font-medium leading-snug text-ink">{name}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-surface-sunken px-3 py-1.5">
          <AmountInput
            placeholder="—"
            value={draft}
            onChange={setDraft}
            onBlur={() => {
              const n = parseFloat(draft.replace(',', '.'))
              const safe = Number.isFinite(n) && n > 0 ? n : 0
              onChange(safe)
              setDraft(safe > 0 ? String(safe) : '')
            }}
            className="w-20 bg-transparent text-right text-[15px] max-[359px]:w-[72px] font-semibold tabular-nums text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <span className="caption text-ink-subtle">{currencySymbol}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Строка-действие раздела «Данные»; чем кончилось («Отправлено в чат»,
 * «Добавлено: 12») — подписью под названием: справа на 320 px не помещалось.
 */
function ActionRow({ label, result, onClick }: { label: string; result?: string; onClick?: () => void }) {
  return (
    <Row
      title={label}
      subtitle={result}
      wrap
      chevron={!!onClick}
      onClick={onClick}
    />
  )
}

/**
 * Выгрузка операций в CSV.
 *
 * В Telegram файл присылает бот: скачивание прямо из webview работает не везде.
 * В обычном браузере (и в разработке) — привычная ссылка на скачивание.
 */
function ExportRow() {
  const transactions = useStore((s) => s.transactions)
  const currency = useStore((s) => s.currency)
  const categories = useStore(selectAllCategories)
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'blocked' | 'failed'>('idle')
  const t = useT()
  const catName = useCatName()

  const result =
    state === 'busy'
      ? '…'
      : state === 'ok'
        ? t('settings.export_done')
        : state === 'blocked'
          ? t('settings.export_blocked')
          : state === 'failed'
            ? t('settings.export_failed')
            : undefined

  const run = async () => {
    if (state === 'busy' || transactions.length === 0) return
    hapticTap()
    setState('busy')

    const csv = buildCsv(transactions, {
      headers: [
        t('settings.csv_date'),
        t('settings.csv_type'),
        t('settings.csv_category'),
        t('settings.csv_amount'),
        t('settings.csv_currency'),
        t('settings.csv_note'),
        t('settings.csv_tags'),
      ],
      incomeLabel: t('common.income'),
      expenseLabel: t('common.expense'),
      categoryName: (id) => catName(id, categories.find((c) => c.id === id)?.name ?? id),
      fallbackCurrency: currency,
    })
    const filename = `koshel-${new Date().toISOString().slice(0, 10)}.csv`

    if (!tg.isInTelegram) {
      // BOM здесь дописываем сами: в Telegram это делает воркер.
      const blob = new Blob([String.fromCharCode(0xfeff) + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      // Ссылку обязательно вставить в документ: по отсоединённому элементу
      // скачивание не запускается в части браузеров.
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setState('ok')
      hapticNotify('success')
      return
    }

    const res = await exportTransactions(csv, filename, t('settings.export_caption', { n: transactions.length }))
    setState(res === 'ok' ? 'ok' : res === 'blocked' ? 'blocked' : 'failed')
    hapticNotify(res === 'ok' ? 'success' : 'error')
  }

  return (
    <ActionRow
      label={t('settings.export')}
      result={result}
      onClick={transactions.length > 0 ? run : undefined}
    />
  )
}

/**
 * Загрузка операций из CSV.
 *
 * В два касания, без отдельного окна подтверждения: сначала файл разбирается и
 * строка становится зелёным «Добавить 12 операций», второе касание добавляет. Молча
 * вливать чужой файл в историю нельзя, а полноценная шторка предпросмотра здесь
 * была бы тяжелее самой задачи.
 */
/** С какого по какое число записи в файле: «12 янв. – 14 янв. 2027». */
function fileDates(rows: ParsedRow[]): string {
  const at = rows.map((r) => +parseDay(r.date)).sort((a, b) => a - b)
  const [from, to] = [dayjs(at[0]), dayjs(at[at.length - 1])]
  return from.isSame(to, 'day') ? to.format('D MMM YYYY') : `${from.format(from.isSame(to, 'year') ? 'D MMM' : 'D MMM YYYY')} – ${to.format('D MMM YYYY')}`
}

function ImportRow() {
  const categories = useStore(selectAllCategories)
  const currency = useStore((s) => s.currency)
  const importTransactions = useStore((s) => s.importTransactions)
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ rows: ParsedRow[]; skipped: number } | null>(null)
  const [done, setDone] = useState<{ added: number; duplicates: number } | null>(null)
  // Чанк разбора не загрузился (сеть пропала после открытия Настроек).
  const [failed, setFailed] = useState(false)
  const t = useT()
  const lang = useStore((s) => s.lang)
  const catName = useCatName()

  const pick = () => {
    hapticTap()
    setDone(null)
    setFailed(false)
    // Разбор качается, пока человек выбирает файл.
    void loadCsvImport().catch(() => {})
    inputRef.current?.click()
  }

  const read = async (file: File) => {
    let loaded: [string, typeof import('../lib/csvImport')]
    try {
      loaded = await Promise.all([file.text(), loadCsvImport()])
    } catch {
      setPending(null)
      setFailed(true)
      hapticNotify('error')
      return
    }
    const [text, { parseTransactionsCsv }] = loaded
    const res = parseTransactionsCsv(text, {
      categories,
      categoryName: (c) => catName(c.id, c.name),
      fallbackCurrency: currency,
    })
    if (res.rows.length === 0) {
      setPending(null)
      setDone({ added: 0, duplicates: 0 })
      hapticNotify('error')
      return
    }
    setPending(res)
    hapticNotify('warning')
  }

  const commit = () => {
    if (!pending) return
    hapticNotify('success')
    setDone(importTransactions(pending.rows))
    setPending(null)
  }

  const result = failed
    ? t('settings.export_failed')
    : done
      ? done.added > 0
        ? t('settings.import_added', { n: done.added })
        : t('settings.import_none')
      : undefined

  return (
    <>
      {pending ? (
        <Row
          icon={<Check size={18} strokeWidth={2.6} className="text-brand-600 dark:text-brand-300" />}
          title={
            <span className="text-brand-600 dark:text-brand-300">
              {t('settings.import_confirm', {
                n: pending.rows.length,
                word: opsWord(lang, pending.rows.length),
              })}
            </span>
          }
          subtitle={[
            fileDates(pending.rows),
            pending.skipped > 0 && t('settings.import_skipped', { n: pending.skipped }),
          ].filter(Boolean).join(' · ')}
          wrap
          onClick={commit}
        />
      ) : (
        <ActionRow label={t('settings.import')} result={result} onClick={pick} />
      )}
      {pending && <Row title={t('common.cancel')} onClick={() => { hapticTap(); setPending(null) }} />}
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          // Сбрасываем значение: иначе повторный выбор того же файла не сработает.
          e.target.value = ''
          if (f) void read(f)
        }}
      />
    </>
  )
}

/**
 * «Иконка на главный экран» (Bot API 8.0): строка есть, только если телефон
 * умеет и ярлыка ещё нет. Тексты здесь — общий словарь целиком в стартовом чанке.
 */
function HomeIconRow({ en }: { en: boolean }) {
  const [can, setCan] = useState(false)
  useEffect(() => {
    let live = true
    void homeScreenStatus().then((st) => {
      if (live) setCan(st === 'missed' || st === 'unknown')
    })
    return () => {
      live = false
    }
  }, [])
  if (!can) return null
  return (
    <Row
      title={en ? 'Home screen icon' : 'Иконка на главный экран'}
      subtitle={en ? 'Open Koshel in one tap, like a regular app' : 'Открывать Кошель в одно касание, как обычное приложение'}
      wrap
      chevron
      onClick={() => {
        hapticSelect()
        addToHomeScreen(() => {
          markHomeNudgeDone()
          setCan(false)
          showToast({ icon: 'check', text: en ? 'Icon added' : 'Иконка добавлена' })
        })
      }}
    />
  )
}
