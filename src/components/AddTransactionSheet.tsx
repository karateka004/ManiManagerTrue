import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useState, useMemo, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { Calendar, Plus, Delete, Check, X, Trash2, Hash, Keyboard, Shapes, RotateCcw, Repeat } from 'lucide-react'
import {
  useStore,
  selectCategoriesByKind,
  selectQuickCurrencies,
  selectFrequent,
  flushPersist,
  type FrequentEntry,
  type Transaction,
} from '../store/transactions'
import type { Category, CategoryKind } from '../store/categories'
import { formatMoney, dayjs } from '../lib/format'
import { useCatName, useT } from '../lib/i18n'
import '../lib/dict/entry'
import { hapticTap, hapticSelect, hapticNotify } from '../lib/telegram'
import { CategoryIcon } from './icons/CategoryIcon'
import { getCurrency, type Currency } from '../lib/currencies'
import { CurrencyFlag } from './ui/CurrencyFlag'
import { CURRENCY_ASKED_KEY } from '../lib/currencyAsked'
import { BottomSheet, SheetDragZone } from './ui/BottomSheet'
import { cardPaint, categoryUsage, orderCategories } from '../lib/categoryOrder'
import { centerOf, replay } from '../lib/fx'
import { showToast } from '../lib/toast'
import { showRecordToast } from '../lib/recordToast'
import { MOTION, speed } from '../lib/motion'
import { markTouched } from '../lib/touched'
import { playSaveEffect } from '../lib/saveEffect'
import { clarityEvent, clarityKeep } from '../lib/clarity'
// Клавиатура, знак суммы, перестановка категорий — CSS с чанком шторки, не в стартовом.
import { camp } from '../lib/introGate'
import { funnel } from '../lib/funnel'
import { applyRegion, regionCurrency, regionKnown } from './home/region'
import { SheetHint } from './add/SheetHint'
import '../styles/add-sheet.css'


// Редактор категорий — общий ленивый чанк (тот же, что в Settings).
const CategoryEditor = lazy(() => import('./CategoryEditor').then((m) => ({ default: m.CategoryEditor })))
// Выбор валюты с поиском — общий чанк с Настройками и быстрым стартом.
const CurrencyPicker = lazy(() => import('./CurrencyPicker').then((m) => ({ default: m.CurrencyPicker })))

interface Props {
  open: boolean
  kind: CategoryKind
  onClose: () => void
  /** Если задано — форма работает в режиме правки этой операции (а не создания новой). */
  editing?: Transaction | null
  /** Откуда открыли новую запись (addOrigin): метка события Clarity add_open:<from>. */
  from?: string
  /** Категория, выбранная до шторки (карточка первой траты). */
  preset?: string
}

/** Стабильная пустышка: у правки повтора частых операций нет. */
const NO_FREQUENT: FrequentEntry[] = []

const OPS = ['+', '−', '×', '÷'] as const

const isOp = (ch: string) => OPS.includes(ch as (typeof OPS)[number])

/** Безопасный калькулятор: + − × ÷ с приоритетом, запятая = десятичный. */
function evalExpr(expr: string): number {
  if (!expr) return 0
  const norm = expr.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  // токенизация
  const tokens: (number | string)[] = []
  let num = ''
  for (const ch of norm) {
    if ('+-*/'.includes(ch)) {
      if (num === '') {
        if (ch === '-') { num = '-'; continue } // ведущий минус
      } else {
        tokens.push(parseFloat(num))
        num = ''
      }
      tokens.push(ch)
    } else {
      num += ch
    }
  }
  if (num !== '' && num !== '-') tokens.push(parseFloat(num))
  if (tokens.length === 0) return 0
  // первый проход: * /
  const pass1: (number | string)[] = []
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === '*' || t === '/') {
      const a = pass1.pop() as number
      const b = tokens[++i] as number
      if (typeof a !== 'number' || typeof b !== 'number') return 0
      pass1.push(t === '*' ? a * b : b === 0 ? 0 : a / b)
    } else {
      pass1.push(t)
    }
  }
  // второй проход: + -
  let acc = (pass1[0] as number) ?? 0
  for (let i = 1; i < pass1.length; i += 2) {
    const op = pass1[i]
    const b = pass1[i + 1] as number
    if (typeof b !== 'number') break
    acc = op === '+' ? acc + b : acc - b
  }
  return Number.isFinite(acc) ? Math.max(0, Math.round(acc * 100) / 100) : 0
}

export function AddTransactionSheet({ open, kind: kindProp, onClose, editing, from, preset }: Props) {
  const tr = useT()
  // Шторка НОВОЙ записи (2.16): открыли — add_open, закрыли, ничего не записав, —
  // add_drop (счётчики в events → карточка админки; Clarity — без сумм). Правка
  // не в счёт. Счётчик — после выезда листа: запись в стор будит подписчиков.
  const saved = useRef(false)
  const fresh = useRef(false)
  useEffect(() => {
    const bump = (ev: string) => setTimeout(() => useStore.getState().track(ev), 500)
    if (open) {
      fresh.current = !editing
      if (editing) return
      saved.current = false
      if (!useStore.getState().transactions.length) funnel(2)
      clarityEvent('add_open:' + (from || 'other'))
      bump('add_open')
    } else if (fresh.current) {
      fresh.current = false
      if (saved.current) return
      clarityEvent('add_drop')
      bump('add_drop')
    }
    // Только смена open: editing и from заданы вместе с ним.
  }, [open])
  // Каждое открытие — свежая форма (key): начальные значения берутся при
  // монтировании, без эффекта-сброса и второй перерисовки до первого кадра.
  // Свежая и тогда, когда шторку открыли снова, пока прежняя ещё уезжала
  // (AnimatePresence вернул бы уходящую вместе с набранным).
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(open)
  // Вложенные шторки — вне листа: иначе они уезжали бы вместе с ним при свайпе.
  // Их состояние здесь, а форма говорит, что и с чем открыть.
  const [editor, setEditor] = useState<{ open: boolean; kind: CategoryKind }>({ open: false, kind: kindProp })
  const [picker, setPicker] = useState<{ open: boolean; value: Currency | null; main?: boolean }>({ open: false, value: null })
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setSession((n) => n + 1)
      setPicker((p) => (p.open ? { ...p, open: false } : p))
    }
  }
  const seenEditor = useRef(false)
  if (editor.open) seenEditor.current = true
  const seenPicker = useRef(false)
  if (picker.open) seenPicker.current = true
  const onPick = useRef<(code: Currency) => void>(() => {})

  const openEditor = useCallback((kind: CategoryKind) => setEditor({ open: true, kind }), [])
  const closeEditor = useCallback(() => setEditor((e) => ({ ...e, open: false })), [])
  const openPicker = useCallback((value: Currency, pick: (code: Currency) => void, main?: boolean) => {
    onPick.current = pick
    setPicker({ open: true, value, main })
  }, [])
  const closePicker = useCallback(() => setPicker((p) => ({ ...p, open: false })), [])

  return (
    <>
      {/* 2.1: шторка колонкой. Сумма сверху и клавиатура с «Записать» внизу
          закреплены, между ними прокручивается остальное. Раньше прокручивался
          весь лист, и на экране 390×844 кнопка «Записать» оказывалась за краем.
          Состояние формы живёт в AddForm, а не здесь: перерисовка того, кто
          рисует BottomSheet, — это перерисовка всей шторки,
          а клавиши жмут часто. */}
      <BottomSheet open={open} onClose={onClose} z={50} layout="flex" padBottom={null}>
        <AddForm
          key={session}
          kindProp={kindProp}
          editing={editing ?? null}
          preset={preset}
          saved={saved}
          onClose={onClose}
          openEditor={openEditor}
          openPicker={openPicker}
        />
      </BottomSheet>

      {/* Редактор категорий — своя шторка поверх этой (слой 60). */}
      {seenEditor.current && (
        <Suspense fallback={null}>
          <CategoryEditor open={editor.open} defaultKind={editor.kind} onClose={closeEditor} />
        </Suspense>
      )}

      {/* Выбор валюты с поиском — тоже своя шторка поверх этой (слой 60). */}
      {seenPicker.current && picker.value && (
        <Suspense fallback={null}>
          <CurrencyPicker
            open={picker.open}
            onClose={closePicker}
            value={picker.value}
            onPick={(code) => onPick.current(code)}
            title={tr(picker.main ? 'cur.title_main' : 'cur.title_tx')}
            z={60}
          />
        </Suspense>
      )}
    </>
  )
}

/**
 * Запись — после того как шторка поехала: её уход к этому времени уже у
 * композитора (transform, см. BottomSheet) и дальше идёт сам, а перерисовка
 * Главной под новую операцию его не держит. Раньше запись и закрытие шли одной
 * задачей, и лист стоял на месте ~100 мс под CPU ×4.
 *
 * Свёрнутый мини-апп кадров не рисует — запись их не ждёт: таймер на крайний
 * случай, а при сворачивании пишем сразу и сохраняем стор на диск.
 */
function afterSheetStarts(fn: () => void) {
  let done = false
  const run = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onHide)
    fn()
  }
  const onHide = () => {
    if (document.visibilityState !== 'hidden') return
    run()
    flushPersist()
  }
  const timer = window.setTimeout(run, 150)
  document.addEventListener('visibilitychange', onHide)
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(run, 0)))
}

/**
 * Пустое место шторки — всё, что не кнопка, не поле и не лента: промах мимо
 * клавиши, плитки категории или чипа — не просьба убрать клавиатуру.
 */
const TAP_KEEP = 'button, a, input, textarea, select, label, [role="button"], [data-tap-keep]'

/**
 * Второе касание двойного по пустому месту закрывает шторку. Ловим его на
 * document в фазе перехвата: после первого касания лист уже садится, и под
 * тем же пальцем может оказаться «Отмена», сегмент или ручка — их нажатие
 * не должно сработать вместо закрытия. Возвращает «снять ожидание».
 */
function armDoubleTap(x: number, y: number, close: () => void): () => void {
  const off = () => {
    clearTimeout(timer)
    document.removeEventListener('click', onClick, true)
  }
  const onClick = (e: MouseEvent) => {
    off()
    if (Math.hypot(e.clientX - x, e.clientY - y) > 48) return
    e.stopPropagation()
    e.preventDefault()
    close()
  }
  const timer = window.setTimeout(off, 380)
  document.addEventListener('click', onClick, true)
  return off
}

function AddForm({
  kindProp,
  editing,
  preset,
  saved,
  onClose,
  openEditor,
  openPicker,
}: {
  kindProp: CategoryKind
  editing: Transaction | null
  preset?: string
  /** Отметка «записали» для события add_drop шторки (см. AddTransactionSheet). */
  saved: { current: boolean }
  onClose: () => void
  openEditor: (kind: CategoryKind) => void
  /** main — выбор основной валюты (новичок без записей), иначе — валюты операции. */
  openPicker: (value: Currency, pick: (code: Currency) => void, main?: boolean) => void
}) {
  // Вид операции — состояние: сегмент в шапке переключает его прямо в открытой
  // шторке. В режиме правки стартует с типа правимой операции.
  const [kind, setKind] = useState<CategoryKind>(editing ? editing.type : kindProp)
  const commitTransaction = useStore((s) => s.commitTransaction)
  const track = useStore((s) => s.track)
  const removeTransaction = useStore((s) => s.removeTransaction)
  const restoreTransaction = useStore((s) => s.restoreTransaction)
  const categories = useStore((s) => selectCategoriesByKind(s, kind))
  // Быстрые валюты: настроенные в Settings либо подобранные по данным человека.
  const quickCurrencies = useStore(selectQuickCurrencies)
  const tr = useT()
  const catName = useCatName()

  const todayISO = dayjs().format('YYYY-MM-DD')
  // Начальные значения — один раз при открытии (форма монтируется заново).
  const [expr, setExpr] = useState(() => (editing ? String(editing.amount).replace('.', ',') : '0'))
  const replaceRef = useRef(!!editing)
  const [categoryId, setCategoryId] = useState<string>(editing?.categoryId ?? preset ?? '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [tags, setTags] = useState<string[]>(editing?.tags ?? [])
  const [tagDraft, setTagDraft] = useState('')
  const [date, setDate] = useState(() => (editing ? dayjs(editing.date).format('YYYY-MM-DD') : todayISO))
  const [txCurrency, setTxCurrency] = useState<Currency>(() => {
    const s = useStore.getState()
    return editing ? (editing.currency ?? s.currency) : (regionCurrency() ?? s.lastTxCurrency)
  })
  // Новичок — ни одной своей записи: выбор валюты здесь и есть выбор основной
  // валюты. Сохраняем сразу: закрыл шторку, ничего не записав, — на Главной
  // уже «0 ֏», а не прежний доллар. Регион узнали — валюта уже его (меняется в
  // карточке суммы); не узнали — строка валют раскрыта сразу.
  const [fresh] = useState(() => {
    const s = useStore.getState()
    return !editing && !s.demoMode && s.transactions.length === 0
  })
  useEffect(() => {
    // «+» нажали раньше, чем пришла карточка-костёр: валюту ставим здесь.
    if (fresh) applyRegion()
  }, [fresh])
  // Первая запись (и показ по просьбе из Настроек) — с подсказкой под суммой.
  const [hinted] = useState(() => !editing && (camp.replay || useStore.getState().transactions.length === 0))
  const setMainCurrency = useStore((s) => s.setCurrency)
  const pickCurrency = (code: Currency) => {
    setTxCurrency(code)
    if (!fresh) return
    setMainCurrency(code)
    try {
      localStorage.setItem(CURRENCY_ASKED_KEY, '1')
    } catch {
      /* приватный режим — подсказка на Главной просто спросит ещё раз */
    }
  }
  const [currencyOpen, setCurrencyOpen] = useState(() => fresh && !regionKnown())
  // Клавиатура суммы. Касание пустого места её сворачивает — лист садится по
  // содержимому, и видно всю форму; сумма разворачивает обратно. Двойное
  // касание закрывает шторку. Каждое открытие — снова с клавиатурой (форма
  // монтируется заново).
  const [keypadOpen, setKeypadOpen, panelRef] = useFold()
  const keypadRef = useRef<HTMLDivElement>(null)
  const disarm = useRef<(() => void) | null>(null)
  // Свёрнутые клавиши не берут фокус и не читаются диктором.
  useEffect(() => {
    if (keypadRef.current) keypadRef.current.inert = !keypadOpen
  }, [keypadOpen])
  // Подсказка первой записи сворачивает клавиатуру сама, когда сумма набрана, а
  // категориям на низком экране не хватает места (add/SheetHint).
  useEffect(() => {
    const pad = keypadRef.current
    if (!pad) return
    const fold = () => setKeypadOpen(false)
    pad.addEventListener('hint-fold', fold)
    return () => pad.removeEventListener('hint-fold', fold)
  }, [setKeypadOpen])
  useEffect(() => () => disarm.current?.(), [])
  const showKeypad = () => {
    hapticSelect()
    setKeypadOpen(true)
  }
  const onBlankTap = (e: ReactMouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest(TAP_KEEP)) return
    // Убираем обе клавиатуры сразу: системную (заметка, теги) и свою.
    const active = document.activeElement
    if (active instanceof HTMLInputElement && e.currentTarget.contains(active)) active.blur()
    if (keypadOpen) {
      hapticSelect()
      setKeypadOpen(false)
    }
    setOpsOpen(false)
    setDateOpen(false)
    disarm.current?.()
    disarm.current = armDoubleTap(e.clientX, e.clientY, () => {
      hapticTap()
      onClose()
    })
  }
  // Попытка сохранить без категории — подсказка над сеткой, пока не выберут.
  const [needCategory, setNeedCategory] = useState(false)
  const amountRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  // Уходящая шторка ещё на экране и нажимается: второй тап по «Записать» не
  // должен дать вторую запись.
  const done = useRef(false)

  const [dateOpen, setDateOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [opsOpen, setOpsOpen] = useState(false)
  // Перестановка категорий: «Готово» — в шапке, на месте «×». Под сеткой на низком
  // экране оно уходило за край прокрутки, и выйти из режима было нечем.
  const [arranging, setArranging] = useState(false)

  // Порядок плиток: свой (перетаскивали) или умный — частые за 90 дней. Частоту
  // считаем на момент открытия: пока шторка открыта, плитки не прыгают.
  const categoryOrder = useStore((s) => s.categoryOrder)
  const setCategoryOrder = useStore((s) => s.setCategoryOrder)
  const usage = useMemo(() => categoryUsage(useStore.getState().transactions, kind), [kind])
  const ordered = useMemo(() => orderCategories(categories, categoryOrder, usage), [categories, categoryOrder, usage])
  const reorder = useCallback((ids: string[]) => setCategoryOrder(ids), [setCategoryOrder])
  // Подсказку про перестановку видят те, кто уже пишет
  // и ещё ни разу не двигал плитки.
  const [showReorderHint] = useState(() => {
    const s = useStore.getState()
    return !editing && !s.demoMode && s.transactions.length >= 3 && s.categoryOrder.length === 0
  })

  const numeric = useMemo(() => evalExpr(expr), [expr])
  const hasOps = useMemo(() => [...expr].some(isOp), [expr])
  const canSubmit = numeric > 0 && categoryId !== ''

  // Привычные операции для повтора в один тап и недавние теги — по операциям
  // на момент открытия: пока шторка открыта, новых записей не появляется, а
  // подписка на все операции перерисовывала бы форму и на записи при уходе.
  const frequent = useMemo(
    () => (editing ? NO_FREQUENT : selectFrequent(useStore.getState(), kind)),
    [editing, kind],
  )
  const knownTags = useMemo(() => {
    const seen: string[] = []
    for (const t of useStore.getState().transactions) {
      for (const tag of t.tags ?? []) {
        if (!seen.includes(tag)) seen.push(tag)
        if (seen.length >= 8) break
      }
    }
    return seen
  }, [])
  const recentTags = useMemo(() => knownTags.filter((t) => !tags.includes(t)), [knownTags, tags])

  /**
   * Смена вида операции внутри шторки. Сумму, дату, заметку и теги сохраняем —
   * человек уже их ввёл, — а категорию сбрасываем: у расходов и доходов разные
   * списки, и старый id в новом списке не существует.
   */
  const switchKind = (next: CategoryKind) => {
    if (next === kind) return
    hapticSelect()
    setKind(next)
    setCategoryId('')
  }

  /**
   * Подставить частую операцию: сумма, категория и валюта разом. Намеренно НЕ
   * сохраняем сразу — человек должен увидеть, что подставилось, и подтвердить.
   * Случайный тап по чипу не должен создавать запись.
   */
  const applyFrequent = (f: FrequentEntry) => {
    hapticTap()
    track('use_repeat')
    setExpr(String(f.amount).replace('.', ','))
    setCategoryId(f.categoryId)
    setTxCurrency(f.currency)
  }

  // Стабильные обработчики — клавиатура и сетка категорий не перерисовываются
  // на каждую цифру (memo).
  const press = useCallback((key: string) => {
    hapticSelect()
    // Правка записи: первая цифра заменяет старую сумму, как выделенный текст
    // (3 130 → 2 500 — четыре касания, а не четыре ⌫ и четыре цифры).
    // ⌫ и знаки первым касанием — как обычно, дальше — тоже.
    const replace = replaceRef.current
    replaceRef.current = false
    setExpr((cur) => {
      if (replace && /^\d$/.test(key)) return key
      if (replace && key === ',') return '0,'
      if (key === '⌫') {
        if (cur.length <= 1) return '0'
        return cur.slice(0, -1)
      }
      const last = cur[cur.length - 1]
      if (isOp(key)) {
        if (cur === '0') return cur // нельзя начинать с оператора
        if (isOp(last)) return cur.slice(0, -1) + key // заменить оператор
        return cur + key
      }
      if (key === ',') {
        // запятая допустима только если в текущем числе её ещё нет
        const lastNum = cur.split(/[+\-−×÷]/).pop() ?? ''
        if (lastNum.includes(',')) return cur
        if (lastNum === '') return cur + '0,'
        return cur + ','
      }
      if (key === '000') {
        const lastNum = cur.split(/[+\-−×÷]/).pop() ?? ''
        if (cur === '0' || lastNum === '' || lastNum.includes(',')) return cur
        return cur + '000'
      }
      // цифра
      if (cur === '0') return key
      if (isOp(last)) return cur + key
      return cur + key
    })
  }, [])
  const pickCategory = useCallback((id: string) => {
    hapticSelect()
    setCategoryId(id)
    setNeedCategory(false)
  }, [])
  const createCategory = useCallback(() => {
    hapticTap()
    openEditor(kind)
  }, [openEditor, kind])

  const addTag = (raw: string) => {
    const t = raw.trim().replace(/^#/, '').slice(0, 16)
    if (!t || tags.includes(t)) return
    if (tags.length >= 6) return
    hapticSelect()
    setTags((arr) => [...arr, t])
  }

  const submit = () => {
    if (done.current) return
    // Сохранить пока нельзя — показываем, чего не хватает, а не молчим
    // серой кнопкой: трясётся сумма или сетка категорий.
    if (!canSubmit) {
      hapticNotify('error')
      if (numeric <= 0) {
        replay(amountRef.current, 'shake')
        // Сумму набирают клавиатурой — если её свернули, она возвращается.
        setKeypadOpen(true)
      } else {
        // Подсказка появляется (и трясётся при повторной попытке) над
        // категориями — трясти всю сетку из тринадцати плиток было шумно.
        setNeedCategory(true)
        replay(hintRef.current, 'shake')
      }
      return
    }
    done.current = true
    saved.current = true
    hapticNotify('success')
    // Дата: если день не меняли — сохраняем исходное время операции (не сдвигаем).
    // Иначе сегодня → текущее время, прошлый день → полдень выбранной даты.
    const sameDay = editing && dayjs(editing.date).format('YYYY-MM-DD') === date
    const iso = sameDay
      ? editing!.date
      : date === dayjs().format('YYYY-MM-DD')
      ? new Date().toISOString()
      : dayjs(date).hour(12).minute(0).second(0).toISOString()
    const payload = {
      type: kind,
      amount: numeric,
      currency: txCurrency,
      categoryId,
      note: note.trim() || undefined,
      tags: tags.length ? tags : undefined,
      date: iso,
    }
    const before = editing
    // Всплеск — от кнопки, где её нажали: к моменту записи лист уже едет вниз.
    const fxAt = centerOf(saveRef.current)
    onClose()
    afterSheetStarts(() => {
      // Одно изменение стора на всё сохранение: добавление/правка, запоминание
      // валюты и сдвиг периода для операции «задним числом» (см. commitTransaction).
      const { coins, coinDay, transactions: txBefore, demoMode: wasDemo } = useStore.getState()
      const id = commitTransaction(payload, before?.id ?? null)
      // Запись в демо выключила демо (commitTransaction) — экран сменился; почему,
      // говорит подстрока этого же тоста: отдельный тост затёр бы «Отменить».
      const demoOff = !before && wasDemo ? tr('demo.off') + ' · ' : ''
      if (!before) {
        clarityEvent('record_added')
        if (!txBefore.length) {
          clarityEvent('first_record')
          clarityKeep('first_record')
          funnel(3)
        }
        // Чья запись разожгла костёр — по id: пришедшее из облака за своё не примет.
        if (!txBefore.length || camp.replay) camp.saved = id
      }
      markTouched(payload.categoryId)

      // Тост с отменой: случайно записанное убирается одним нажатием, а не
      // поиском строки и крестиком. Правку «отменить» — вернуть прежние поля.
      const cat = categories.find((c) => c.id === payload.categoryId)
      const signed = (payload.type === 'expense' ? '−' : '+') + formatMoney(payload.amount, payload.currency).replace('−', '')
      const sub = `${cat ? catName(cat.id, cat.name) + ' · ' : ''}${signed}`
      if (!before) {
        // Новая запись — общий тост (lib/recordToast): день серии, монеты,
        // подарок за рубеж и «Отменить». Первая запись дня приносит монеты.
        const gained = showRecordToast(id, { coins, coinDay }, demoOff + sub)
        // Эффект из магазина — праздник привычки, а не трат: первая запись дня
        // (за неё и монеты) и доход. Каждый расход с конфетти — странный сигнал
        // для приложения про экономию.
        if (payload.type === 'income' || gained > 0) playSaveEffect(fxAt)
        return
      }
      showToast({
        icon: 'check',
        text: tr('toast.saved_edit'),
        sub,
        action: {
          label: tr('toast.undo'),
          run: () => {
            // Поля, которых в прежней версии не было (дописали заметку), тоже
            // откатываем: правка сливается с операцией, а не заменяет её.
            const { id: _id, ...prev } = before
            commitTransaction({ note: undefined, tags: undefined, currency: undefined, ...prev }, before.id)
          },
        },
      })
    })
  }

  // «Записать» в клавиатуре — стабильная ссылка: клавиатура memo.
  const submitRef = useRef(submit)
  submitRef.current = submit
  const onSave = useCallback(() => submitRef.current(), [])

  // Удаление операции прямо из формы правки — с возможностью вернуть. Тоже
  // после того, как шторка поехала.
  const removeEditing = () => {
    if (!editing || done.current) return
    done.current = true
    hapticNotify('warning')
    const removed = editing
    onClose()
    afterSheetStarts(() => {
      removeTransaction(removed.id)
      const cat = categories.find((c) => c.id === removed.categoryId)
      showToast({
        icon: 'undo',
        text: tr('toast.deleted'),
        sub: `${cat ? catName(cat.id, cat.name) + ' · ' : ''}${formatMoney(removed.amount, removed.currency ?? useStore.getState().currency)}`,
        duration: 6000,
        action: { label: tr('toast.restore'), run: () => restoreTransaction(removed) },
      })
    })
  }

  // Регулярный платёж вручную (2.16): трата, которую расчёт не узнал (первый
  // месяц, сумма гуляет), — каждый месяц в тот же день. Тот же платёж — та же
  // категория и сумма ±25 %, как у подорожавшего (RECUR_REPRICE_SHARE).
  const manualMatch = useStore((s) =>
    editing && editing.type === 'expense' && !s.demoMode
      ? s.recurringManual.find((m) => m.categoryId === editing.categoryId && Math.abs(m.amount - editing.amount) <= m.amount * 0.25) ?? null
      : null,
  )
  const toggleRepeat = () => {
    if (!editing) return
    hapticSelect()
    const st = useStore.getState()
    if (manualMatch) {
      const was = manualMatch
      st.removeManualRecurring(was.id)
      showToast({ icon: 'undo', text: tr('add.repeat_gone'), duration: 5000, action: { label: tr('toast.restore'), run: () => useStore.getState().restoreManualRecurring(was) } })
      return
    }
    const d = dayjs(editing.date).date()
    const made = st.addManualRecurring({
      categoryId: editing.categoryId,
      amount: editing.amount,
      day: d,
      ...(editing.currency ? { currency: editing.currency } : {}),
      ...(editing.note?.trim() ? { title: editing.note.trim().slice(0, 40) } : {}),
    })
    clarityEvent('recurring_manual')
    showToast({
      icon: 'check',
      text: tr('add.repeat_done'),
      sub: tr('add.repeat_day', { d }),
      duration: 5000,
      action: { label: tr('toast.undo'), run: () => useStore.getState().removeManualRecurring(made.id) },
    })
  }

  const todayKey = todayISO
  const yesterdayKey = dayjs().subtract(1, 'day').format('YYYY-MM-DD')
  const dateLabel = date === todayKey ? tr('add.today') : date === yesterdayKey ? tr('add.yesterday') : dayjs(date).format('D MMM')
  const cat = categories.find((c) => c.id === categoryId)
  const paint = cat ? cardPaint(cat.color) : null
  // Текст карточки сменился со светлого на тёмный (или обратно) — проявляется за
  // те же 300 мс, но прозрачностью: переход color наследуют все 33 узла карточки,
  // и каждый его кадр заново считал их стиль и рисовал шторку.
  const cardRef = useRef<HTMLDivElement>(null)
  const inkDark = paint ? paint.dark : !document.documentElement.classList.contains('dark')
  const inkWas = useRef(inkDark)
  useLayoutEffect(() => {
    if (inkWas.current === inkDark) return
    inkWas.current = inkDark
    for (const row of cardRef.current?.children ?? []) row.animate?.({ opacity: [0.45, 1] }, { duration: 300, easing: 'ease' })
  }, [inkDark])
  const saveLabel = editing ? tr('common.save') : kind === 'expense' ? tr('add.save_expense') : tr('add.save_income')
  const toggleOps = useCallback(() => { hapticSelect(); setOpsOpen((v) => !v) }, [])

  // Свайп вниз по клавиатуре сворачивает её (как касание пустого места). Нажатие
  // клавиши, с которого начался свайп, не засчитывается.
  const swipe = useRef<{ x: number; y: number; done: boolean } | null>(null)
  const onPadDown = (e: ReactPointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY, done: false } }
  const onPadMove = (e: ReactPointerEvent) => {
    const s = swipe.current
    if (!s || s.done) return
    const dy = e.clientY - s.y
    if (dy > 36 && dy > Math.abs(e.clientX - s.x) * 1.5) {
      s.done = true
      hapticSelect()
      setKeypadOpen(false)
      setOpsOpen(false)
    }
  }
  const onPadClickCapture = (e: ReactMouseEvent) => {
    if (swipe.current?.done) {
      e.stopPropagation()
      e.preventDefault()
    }
    swipe.current = null
  }

  return (
    // display: contents — раскладка листа та же, а касания пустого места
    // всплывают сюда.
    <div className="contents" onClick={onBlankTap}>
      {/* 2.14: шапка — вид операции вкладками (17 px, как заголовки шторок) и
          круглая «×»; в правке — ещё «удалить». */}
      <SheetDragZone className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-0.5">
        <div className="flex items-center gap-4" role="group">
          {(['expense', 'income'] as const).map((k) => (
            <button
              key={k}
              onClick={() => switchKind(k)}
              aria-pressed={kind === k}
              className={`border-b-2 py-0.5 text-[17px] font-extrabold transition-colors ${
                kind === k ? 'border-ink text-ink' : 'border-transparent text-ink-subtle'
              }`}
            >
              {tr(k === 'expense' ? 'common.expense_one' : 'common.income_one')}
            </button>
          ))}
        </div>
        {arranging ? (
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => { hapticSelect(); setArranging(false) }}
            className="press relative h-8 shrink-0 rounded-full bg-brand-500 px-4 text-[13px] font-bold text-white after:absolute after:-inset-1.5"
          >
            {tr('common.done')}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            {editing && editing.type === 'expense' && !editing.adjust && !useStore.getState().demoMode && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={toggleRepeat}
                aria-label={tr(manualMatch ? 'add.repeat_off' : 'add.repeat_on')}
                aria-pressed={!!manualMatch}
                data-repeat
                className={`press-icon relative flex h-8 w-8 items-center justify-center rounded-full after:absolute after:-inset-1 ${
                  manualMatch ? 'bg-brand-500 text-white' : 'bg-surface-sunken text-ink-muted'
                }`}
              >
                <Repeat size={15} strokeWidth={2.2} />
              </button>
            )}
            {editing && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={removeEditing}
                aria-label={tr('common.delete')}
                className="press-icon relative flex h-8 w-8 items-center justify-center rounded-full bg-surface-sunken text-expense-deep after:absolute after:-inset-1 dark:text-expense"
              >
                <Trash2 size={15} strokeWidth={2.2} />
              </button>
            )}
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onClose}
              aria-label={tr('common.close')}
              className="press-icon relative flex h-8 w-8 items-center justify-center rounded-full bg-surface-sunken text-ink-muted after:absolute after:-inset-1"
            >
              <X size={16} strokeWidth={2.4} />
            </button>
          </div>
        )}
      </SheetDragZone>

      {/* Карточка операции (2.14): та запись, что получится, — цвет и значок
          категории, сумма, день, валюта и заметка прямо в ней. Нажатие на сумму
          возвращает свёрнутую клавиатуру. */}
      <div data-tour="amount" data-value={numeric} className="shrink-0 px-4 pb-2">
        <div
          ref={cardRef}
          className={`rounded-[22px] px-4 pb-3 pt-3 [@media(max-height:700px)]:pb-2 [@media(max-height:700px)]:pt-2 transition-[background-color] duration-300 ${paint ? '' : 'bg-surface-sunken text-ink'}`}
          style={paint ? { background: paint.background, color: paint.color } : undefined}
        >
          {/* Имя категории — целиком: не влезли чипы (крупный шрифт, длинное имя) — уходят строкой ниже. */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <div className="flex min-w-0 flex-[1_1_auto] items-center gap-2">
              <span
                className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] ${paint ? '' : 'bg-surface-raised text-ink-subtle'}`}
                style={paint ? { background: paint.dark ? 'rgb(0 0 0 / .12)' : 'rgb(255 255 255 / .22)' } : undefined}
              >
                {cat ? <CategoryIcon id={cat.icon} size={16} /> : <Shapes size={16} strokeWidth={2} />}
              </span>
              <span
                className={`line-clamp-2 min-w-0 text-[14px] font-extrabold leading-tight ${
                  !cat && needCategory ? 'text-expense-deep dark:text-expense' : ''
                }`}
              >
                {cat ? soft(catName(cat.id, cat.name)) : needCategory ? tr('add.pick_short') : tr('add.category')}
              </span>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <button
                onClick={() => { hapticSelect(); setCurrencyOpen((v) => !v) }}
                aria-expanded={currencyOpen}
                aria-label={`${tr('cur.title_tx')}: ${txCurrency}`}
                className="press card-chip relative flex shrink-0 items-center gap-1 rounded-full py-1 pl-1 pr-1 text-[11.5px] font-bold after:absolute after:-inset-x-1 after:-inset-y-2.5 min-[360px]:pr-2"
                style={{ background: paint ? (paint.dark ? 'rgb(0 0 0 / .12)' : 'rgb(0 0 0 / .2)') : 'rgb(var(--c-surface-raised))' }}
              >
                <CurrencyFlag code={txCurrency} size={16} />
                <span className="hidden min-[360px]:inline">{currencyChip(txCurrency)}</span>
              </button>
              <button
                onClick={() => { hapticSelect(); setDateOpen((v) => !v) }}
                aria-expanded={dateOpen}
                aria-label={dateLabel}
                className="press card-chip relative flex min-h-6 shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-bold after:absolute after:-inset-x-1 after:-inset-y-2.5 min-[360px]:px-2.5"
                style={{ background: paint ? (paint.dark ? 'rgb(0 0 0 / .12)' : 'rgb(0 0 0 / .2)') : 'rgb(var(--c-surface-raised))' }}
              >
                <Calendar size={12} strokeWidth={2.4} />
                {/* Уже 360 px у «Сегодня» — только значок: место нужно имени категории. */}
                <span className={date === todayKey ? 'hidden min-[360px]:inline' : ''}>{dateLabel}</span>
              </button>
            </div>
          </div>
          <div
            ref={amountRef}
            data-amount
            data-tap-keep
            role={keypadOpen ? undefined : 'button'}
            tabIndex={keypadOpen ? undefined : 0}
            onClick={keypadOpen ? undefined : showKeypad}
            onKeyDown={keypadOpen ? undefined : (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showKeypad() } }}
            className={`mt-2 w-fit text-[44px] font-extrabold leading-none tracking-[-0.03em] [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:text-[34px] ${keypadOpen ? '' : 'cursor-pointer'}`}
          >
            <AmountChars value={numeric} currency={txCurrency} sign={kind === 'expense' ? '−' : '+'} />
            {!keypadOpen && <span className="sr-only">{tr('add.show_keypad')}</span>}
          </div>
          {hasOps && <div className="mt-1 text-[13px] font-semibold tabular opacity-70">{expr} =</div>}
          <div
            className="mt-2.5 flex items-center gap-2 border-t pt-1.5 [@media(max-height:700px)]:mt-1.5 [@media(max-height:700px)]:pt-0.5"
            style={{ borderColor: paint ? (paint.dark ? 'rgb(0 0 0 / .15)' : 'rgb(255 255 255 / .25)') : 'rgb(var(--c-ink) / .08)' }}
          >
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tr('add.note_card')}
              aria-label={tr('add.note_ph')}
              className="min-w-0 flex-1 bg-transparent py-1 text-[13.5px] font-medium text-inherit placeholder:text-current placeholder:opacity-90 focus:outline-none"
              maxLength={60}
            />
            <button
              onClick={() => { hapticSelect(); setTagsOpen((v) => !v) }}
              aria-expanded={tagsOpen || tags.length > 0}
              aria-label={tr('add.tag')}
              className="press-icon card-chip relative flex h-7 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[12px] font-bold opacity-90 after:absolute after:-inset-2"
            >
              <Hash size={14} strokeWidth={2.4} />
              {tags.length > 0 && tags.length}
            </button>
          </div>
        </div>
      </div>

      {hinted && <SheetHint amount={numeric} category={categoryId} kind={kind} keypad={keypadOpen} />}

      {/* Середина прокручивается: валюты, день, теги — по запросу из карточки;
          повтор и категории. */}
      <div data-tour="form" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-1">
        {currencyOpen && (
          <div data-tap-keep className="menu-in flex flex-wrap gap-1.5 px-4 pb-2" style={{ transformOrigin: 'top center' }}>
            {(quickCurrencies.includes(txCurrency) ? quickCurrencies : [txCurrency, ...quickCurrencies]).map((code) => (
              <button
                key={code}
                onClick={() => { hapticSelect(); pickCurrency(code); setCurrencyOpen(false) }}
                className={`press flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-xs font-semibold transition-colors ${
                  txCurrency === code ? 'bg-ink text-surface-raised' : 'bg-surface-sunken text-ink-muted'
                }`}
              >
                <CurrencyFlag code={code} size={18} />
                {currencyChip(code)}
              </button>
            ))}
            <button
              onClick={() => {
                hapticSelect()
                openPicker(txCurrency, (code) => {
                  pickCurrency(code)
                  setCurrencyOpen(false)
                }, fresh)
              }}
              className="press rounded-full bg-surface-sunken px-3 py-1 text-xs font-semibold text-ink-subtle"
            >
              {tr('cur.other')}
            </button>
          </div>
        )}

        {dateOpen && (
          <div data-tap-keep className="menu-in flex flex-wrap gap-1.5 px-4 pb-2" style={{ transformOrigin: 'top center' }}>
            {[
              { id: todayKey, label: tr('add.today') },
              { id: yesterdayKey, label: tr('add.yesterday') },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => { hapticSelect(); setDate(opt.id); setDateOpen(false) }}
                className={`press rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  date === opt.id ? 'bg-ink text-surface-raised' : 'bg-surface-sunken text-ink-muted'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <label
              className={`press relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                date !== todayKey && date !== yesterdayKey ? 'bg-ink text-surface-raised' : 'bg-surface-sunken text-ink-muted'
              }`}
            >
              <Calendar size={13} strokeWidth={2} />
              <span>{date !== todayKey && date !== yesterdayKey ? dayjs(date).format('D MMM') : tr('add.pick_date')}</span>
              <input
                type="date"
                max={todayKey}
                value={date}
                onChange={(e) => { if (e.target.value) { hapticSelect(); setDate(e.target.value); setDateOpen(false) } }}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label={tr('add.pick_date')}
              />
            </label>
          </div>
        )}

        {(tagsOpen || tags.length > 0) && (
          <div data-tap-keep className="px-5 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.map((t) => (
                <button
                  key={t}
                  onClick={() => { hapticSelect(); setTags((arr) => arr.filter((x) => x !== t)) }}
                  className="pop relative flex items-center gap-1 rounded-full bg-surface-sunken px-2.5 py-1 text-xs font-semibold text-ink after:absolute after:-inset-x-0.5 after:-inset-y-2"
                >
                  #{t}
                  <span className="text-ink-subtle">×</span>
                </button>
              ))}
              {tags.length < 6 && (
                <input
                  value={tagDraft}
                  autoFocus={tagsOpen && tags.length === 0}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault()
                      addTag(tagDraft)
                      setTagDraft('')
                    } else if (e.key === 'Backspace' && tagDraft === '' && tags.length) {
                      setTags((arr) => arr.slice(0, -1))
                    }
                  }}
                  placeholder={tags.length ? tr('add.tag_ph') : tr('add.tag_add')}
                  className="min-w-[80px] flex-1 bg-transparent px-1 py-1 text-xs text-ink placeholder:text-ink-subtle focus:outline-none"
                  maxLength={16}
                />
              )}
            </div>
            {recentTags.length > 0 && tags.length < 6 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {recentTags.slice(0, 6).map((t) => (
                  <button
                    key={t}
                    onClick={() => addTag(t)}
                    className="press rounded-full bg-surface-sunken px-2.5 py-1 text-[11px] font-medium text-ink-muted"
                  >
                    #{t}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Повтор частых операций — только при создании: в правке подставлять
            чужую сумму поверх редактируемой было бы неожиданно. Открыли знаки — считают
            сумму сами: ряд уступает им место, иначе внизу резался ряд «Создать». */}
        {!editing && !opsOpen && frequent.length > 0 && (
          <div data-tap-keep className="no-scrollbar stagger flex gap-2 overflow-x-auto px-4 pb-2">
            {frequent.map((f) => {
              const c = categories.find((x) => x.id === f.categoryId)
              if (!c) return null // категорию удалили — подсказку не показываем
              return (
                <button
                  key={`${f.categoryId}|${f.amount}|${f.currency}`}
                  onClick={() => applyFrequent(f)}
                  aria-label={`${tr('add.frequent')}: ${catName(c.id, c.name)} ${formatMoney(f.amount, f.currency)}`}
                  className="press flex shrink-0 items-center gap-2 rounded-full bg-surface-sunken py-1 pl-1 pr-3"
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full"
                    style={{ background: c.color + '22', color: c.color }}
                  >
                    <RotateCcw size={12} strokeWidth={2.4} />
                  </span>
                  <span className="text-xs font-semibold text-ink">{catName(c.id, c.name)}</span>
                  <span className="tabular text-xs font-bold text-ink-muted">{formatMoney(f.amount, f.currency)}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Категории — круглые значки с подписью, все сразу; зажатая плитка
            перетаскивается. Подсказка трясётся, если сохраняли без категории. */}
        <div data-tap-keep data-tour="categories" data-value={categoryId}>
          {needCategory && !categoryId && (
            <div ref={hintRef} className="caption px-5 pb-1 font-semibold text-expense-deep dark:text-expense">
              {tr('add.pick_category')}
            </div>
          )}
          <CategoryGrid
            categories={ordered}
            value={categoryId}
            onPick={pickCategory}
            onCreate={createCategory}
            onReorder={reorder}
            hint={showReorderHint && !opsOpen}
            edit={arranging}
            onEdit={setArranging}
          />
        </div>
      </div>

      {/* Низ закреплён: клавиатура с «Записать» внутри. Свайп вниз её сворачивает,
          тогда «Записать» — кнопкой во всю ширину. Промах между клавишами
          клавиатуру не сворачивает (data-tap-keep). */}
      <div
        ref={panelRef}
        data-tap-keep
        className="pad-panel shrink-0 border-t border-hairline bg-surface-raised px-3 pt-1.5"
        style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 10px)' }}
      >
        <div
          ref={keypadRef}
          data-tour="keypad"
          data-sheet-nodrag={keypadOpen || undefined}
          className={`keypad-fold ${keypadOpen ? '' : 'is-folded'}`}
          onPointerDown={onPadDown}
          onPointerMove={onPadMove}
          onClickCapture={onPadClickCapture}
          style={{ touchAction: 'pan-x' }}
        >
          <div>
            <Keypad
              onPress={press}
              onSave={onSave}
              onOps={toggleOps}
              opsOpen={opsOpen}
              ready={canSubmit}
              saveLabel={saveLabel}
              saveRef={keypadOpen ? saveRef : null}
            />
          </div>
        </div>
        {!keypadOpen && (
          <div className="pad-save flex gap-2 pt-1">
            <button
              onClick={showKeypad}
              aria-label={tr('add.show_keypad')}
              className="press flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"
            >
              <Keyboard size={22} strokeWidth={2} />
            </button>
            {/* Не disabled: нажатие на неготовую кнопку объясняет, чего не хватает. */}
            <button
              ref={saveRef}
              data-tour="save"
              onClick={submit}
              aria-disabled={!canSubmit}
              className={`press-soft flex-1 rounded-full bg-brand-500 text-base font-bold text-white transition-opacity duration-200 ${
                !canSubmit ? 'opacity-40' : ''
              }`}
            >
              {saveLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Клавиатура свёрнута или развёрнута — и плавный переход между ними. Раскладка
 * сразу конечная; лист и низ с клавишами стартуют с прежних мест и доезжают
 * сдвигом. `translate`, а не `transform`: тот у листа ведёт BottomSheet (выезд, уход, палец).
 * Прежнее место — по рамкам на экране, поэтому можно передумать на полпути.
 */
function useFold() {
  const [open, setOpen] = useState(true)
  const panel = useRef<HTMLDivElement>(null)
  const from = useRef<{ sheet: number; panel: number } | null>(null)
  const settle = useRef<(() => void) | null>(null)
  const places = () => {
    const el = panel.current
    const sheet = el?.closest('[role="dialog"]')
    return el && sheet ? { sheet: sheet.getBoundingClientRect().top, panel: el.getBoundingClientRect().top } : null
  }
  const toggle = useCallback((next: boolean) => {
    from.current = places()
    setOpen(next)
  }, [])
  useLayoutEffect(() => {
    const was = from.current
    const el = panel.current
    from.current = null
    if (!was || !el) return
    settle.current?.()
    const now = places()
    if (!now || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const sheet = was.sheet - now.sheet
    const inner = was.panel - now.panel - sheet
    const moves: Animation[] = []
    const slide = (node: Element | null | undefined, y: number) => {
      if (!node?.animate || Math.abs(y) < 0.5) return
      moves.push(node.animate({ translate: [`0 ${y}px`, '0 0'] }, { duration: MOTION.fold.ms / speed.rate, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }))
    }
    slide(el.closest('[role="dialog"]')?.parentElement, sheet)
    slide(el, inner)
    // Строка «Записать» стоит на своём месте внизу, пока лист и клавиши едут.
    slide(el.querySelector('.pad-save'), -(sheet + inner))
    if (!moves.length) return
    el.classList.add('is-moving')
    // Низкий экран: клавиши наезжают на категории, и форма уже стала короче —
    // держим её прежней высоты, пока низ её не накрыл, иначе под ним пустота.
    const form = el.previousElementSibling as HTMLElement | null
    if (form && inner > 0) form.style.marginBottom = `${-inner}px`
    settle.current = () => {
      settle.current = null
      moves.forEach((a) => a.cancel())
      el.classList.remove('is-moving')
      if (form) form.style.marginBottom = ''
    }
    moves[0].onfinish = settle.current
  }, [open])
  return [open, toggle, panel] as const
}

/**
 * Клавиатура 2.14: цифры без плашек, как калькулятор телефона; справа — стереть,
 * «±×» (знаки калькулятора строкой над цифрами) и высокая зелёная «Записать».
 * memo — от набора суммы зависит только готовность «Записать».
 */
const Keypad = memo(function Keypad({
  onPress,
  onSave,
  onOps,
  opsOpen,
  ready,
  saveLabel,
  saveRef,
}: {
  onPress: (key: string) => void
  onSave: () => void
  onOps: () => void
  opsOpen: boolean
  ready: boolean
  saveLabel: string
  saveRef: RefObject<HTMLButtonElement> | null
}) {
  const tr = useT()
  const digit = 'press flex items-center justify-center rounded-2xl text-[26px] font-semibold text-ink active:bg-surface-sunken'
  const key = (k: string) => (
    <button key={k} onClick={() => onPress(k)} aria-label={k} className={digit}>
      {k}
    </button>
  )
  return (
    <div className="pb-1">
      {opsOpen && (
        <div className="menu-in mb-1 grid grid-cols-4 gap-1.5" style={{ transformOrigin: 'bottom center' }}>
          {OPS.map((op) => (
            <button
              key={op}
              onClick={() => onPress(op)}
              aria-label={op}
              className="press h-9 rounded-xl bg-surface-sunken text-lg font-semibold text-ink"
            >
              {op}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 grid-rows-[repeat(4,46px)] gap-x-1.5 gap-y-0.5 [@media(max-height:640px)]:grid-rows-[repeat(4,42px)]">
        {key('7')}{key('8')}{key('9')}
        <button onClick={() => onPress('⌫')} aria-label={tr('common.delete')} className={`${digit} text-ink-muted`}>
          <Delete size={23} strokeWidth={2.1} />
        </button>
        {key('4')}{key('5')}{key('6')}
        <button
          onClick={onOps}
          aria-label={tr('add.calc')}
          aria-pressed={opsOpen}
          className={`press flex items-center justify-center rounded-2xl text-[15px] font-bold ${
            opsOpen ? 'bg-surface-sunken text-ink' : 'text-ink-muted active:bg-surface-sunken'
          }`}
        >
          ±×
        </button>
        {key('1')}{key('2')}{key('3')}
        {/* Не disabled: нажатие на неготовую объясняет, чего не хватает. */}
        <button
          ref={saveRef}
          data-tour={saveRef ? 'save' : undefined}
          onClick={onSave}
          aria-disabled={!ready}
          aria-label={saveLabel}
          className={`press-soft row-span-2 m-0.5 flex items-center justify-center rounded-[22px] bg-brand-500 text-white transition-opacity duration-200 ${
            ready ? '' : 'opacity-40'
          }`}
        >
          <Check size={30} strokeWidth={2.8} />
        </button>
        {key(',')}{key('0')}{key('000')}
      </div>
    </div>
  )
})

/**
 * Категории (2.14): круглые значки с подписью, все сразу. Долгое нажатие —
 * режим перестановки (плитки покачиваются), палец тащит плитку, «Готово» в
 * шапке шторки — выход. Порядок уходит в стор сразу по отпусканию (`categoryOrder`).
 * memo — от суммы не зависит.
 */
const CategoryGrid = memo(function CategoryGrid({
  categories,
  value,
  onPick,
  onCreate,
  onReorder,
  hint,
  edit,
  onEdit,
}: {
  categories: Category[]
  value: string
  onPick: (id: string) => void
  onCreate: () => void
  onReorder: (ids: string[]) => void
  hint: boolean
  edit: boolean
  onEdit: (on: boolean) => void
}) {
  const tr = useT()
  const catName = useCatName()
  const [live, setLive] = useState<Category[] | null>(null)
  const [lift, setLift] = useState<string | null>(null)
  const list = live ?? categories
  // Кого уже выбирали: их слой выбора остаётся — гаснет плавно, как и появился.
  const picked = useRef(new Set<string>())
  useEffect(() => { if (value) picked.current.add(value) }, [value])
  const ref = useRef<HTMLDivElement>(null)
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null)
  const drag = useRef<string | null>(null)
  const swallow = useRef(false)

  // Пока тащат плитку, страница и лист не прокручиваются.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const stop = (e: TouchEvent) => { if (drag.current) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [])
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current.timer) }, [])

  const startDrag = (id: string, pointer: number) => {
    drag.current = id
    setLift(id)
    setLive((l) => l ?? categories)
    try { ref.current?.setPointerCapture(pointer) } catch { /* палец уже отпущен */ }
  }
  const onDown = (e: ReactPointerEvent) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-cat]')
    if (!t?.dataset.cat) return
    const id = t.dataset.cat
    if (edit) { startDrag(id, e.pointerId); return }
    const pointer = e.pointerId
    hold.current = {
      x: e.clientX,
      y: e.clientY,
      timer: window.setTimeout(() => {
        hold.current = null
        hapticTap()
        swallow.current = true
        onEdit(true)
        startDrag(id, pointer)
      }, 450),
    }
  }
  const onMove = (e: ReactPointerEvent) => {
    const h = hold.current
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) { clearTimeout(h.timer); hold.current = null }
    const id = drag.current
    if (!id) return
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-cat]')
    const to = over?.dataset.cat
    if (!to || to === id || !ref.current?.contains(over)) return
    setLive((l) => {
      const arr = [...(l ?? categories)]
      const a = arr.findIndex((c) => c.id === id)
      const b = arr.findIndex((c) => c.id === to)
      if (a < 0 || b < 0) return l
      const [m] = arr.splice(a, 1)
      arr.splice(b, 0, m)
      return arr
    })
    hapticSelect()
  }
  const onUp = () => {
    if (hold.current) { clearTimeout(hold.current.timer); hold.current = null }
    if (!drag.current) return
    drag.current = null
    setLift(null)
    if (live) onReorder(live.map((c) => c.id))
    setLive(null)
  }

  return (
    <div className="pb-1">
      <div
        ref={ref}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          if (swallow.current) { swallow.current = false; e.stopPropagation(); e.preventDefault() }
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={`grid select-none grid-cols-5 gap-y-1.5 px-2 [@media(max-height:700px)]:gap-y-0.5 [-webkit-touch-callout:none] min-[360px]:grid-cols-6 ${edit ? 'cat-editing' : ''}`}
      >
        {list.map((c) => {
          const active = c.id === value
          return (
            <button
              key={c.id}
              data-cat={c.id}
              onClick={() => { if (!edit) onPick(c.id) }}
              aria-pressed={active}
              className={`cat-tile press flex min-w-0 flex-col items-center gap-1 rounded-2xl py-1 [@media(max-height:700px)]:gap-0.5 [@media(max-height:700px)]:py-0.5 ${lift === c.id ? 'is-lifted' : ''}`}
            >
              <span
                className={`relative flex h-11 w-11 items-center justify-center rounded-full [@media(max-height:700px)]:h-9 [@media(max-height:700px)]:w-9 ${active ? 'pop' : ''}`}
                style={{ background: c.color + '1c', color: c.color }}
              >
                {/* Выбор — слоем поверх (кольцо и фон до 23 %): прозрачность ведёт
                    композитор, а переход фона и тени рисовал главный поток. */}
                {(active || picked.current.has(c.id)) && (
                  <span
                    aria-hidden
                    className={`cat-on pointer-events-none absolute inset-0 rounded-full ${active ? '' : 'opacity-0'}`}
                    style={{ background: c.color + '22', boxShadow: `inset 0 0 0 2px ${c.color}` }}
                  />
                )}
                <CategoryIcon id={c.icon} size={20} />
              </span>
              {/* Слово не влезло — переносится по слогам, а не режется многоточием. */}
              <span className={`line-clamp-2 w-full break-words min-[360px]:w-[calc(100%+4px)] text-center text-[10.5px] font-semibold leading-tight tracking-[-0.02em] ${active ? 'text-ink' : 'text-ink-muted'}`}>
                {soft(catName(c.id, c.name))}
              </span>
            </button>
          )
        })}
        {/* «Создать» остаётся и в режиме перестановки (приглушённой): иначе ряд
            пропадал, лист садился, и сетка уезжала из-под пальца. */}
        {(
          <button
            onClick={() => { if (!edit) onCreate() }}
            aria-disabled={edit}
            className={`press flex min-w-0 flex-col items-center gap-1 rounded-2xl py-1 transition-opacity [@media(max-height:700px)]:gap-0.5 [@media(max-height:700px)]:py-0.5 ${edit ? 'opacity-30' : ''}`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-sunken text-ink-subtle [@media(max-height:700px)]:h-9 [@media(max-height:700px)]:w-9">
              <Plus size={20} strokeWidth={2} />
            </span>
            <span className="w-full truncate text-center text-[10.5px] font-semibold leading-tight text-ink-subtle">{tr('add.create')}</span>
          </button>
        )}
      </div>
      {/* Под сеткой и на том же месте в обоих режимах: появись строка вместе с режимом —
          лист подрос бы, и плитки уехали бы из-под пальца. */}
      {hint && (
        <div className={`caption flex min-h-8 items-center justify-center text-balance px-5 pt-1 text-center ${edit ? 'font-semibold text-brand-700 dark:text-brand-300' : 'text-ink-subtle'}`}>
          {tr(edit ? 'add.reorder' : 'add.reorder_hint')}
        </div>
      )}
    </div>
  )
})

/** Мягкие переносы по слогам в длинном имени категории: «Развле-чения», «Enter-tainment». */
const SYLLABLE = /[аеёиоуыэюяaeiouy][бвгджзйклмнпрстфхцчшщьъbcdfghjklmnpqrstvwxz]{0,2}(?=[бвгджзйклмнпрстфхцчшщbcdfghjklmnpqrstvwxz][аеёиоуыэюяaeiouy])/gi
function soft(name: string): string {
  return name.length < 7 ? name : name.replace(SYLLABLE, (m, at: number) => (at + m.length > 1 ? `${m}\u00AD` : m))
}

/** Разделитель, который formatMoney ставит между числом и символом валюты. */
const NBSP = String.fromCharCode(160)

/**
 * Сумма в шторке: тот же вид, что у `<Money>`, но каждый новый знак при вводе
 * въезжает снизу (.char-in) — как на табло калькулятора. Ключи знаков — слева:
 * уже набранное стоит на месте, анимируется только дописанное.
 */
function AmountChars({ value, currency, sign }: { value: number; currency: Currency; sign: string }) {
  const text = formatMoney(value, currency)
  const cut = text.lastIndexOf(NBSP)
  const num = cut >= 0 ? text.slice(0, cut) : text
  const symbol = cut >= 0 ? text.slice(cut + 1) : ''
  const frac = /[.,]\d{2}$/.exec(num)
  const whole = frac ? num.slice(0, frac.index) : num
  return (
    <span className="money">
      {sign}{' '}
      {[...whole].map((ch, i) => (
        <span key={i + ch} className="char-in">
          {ch}
        </span>
      ))}
      {frac && <span className="money-frac">{frac[0]}</span>}
      {symbol && <span className="money-sym">{symbol}</span>}
    </span>
  )
}

/** «₴ UAH» в чипе; у валют без своего знака — просто «AED». */
function currencyChip(code: Currency): string {
  const symbol = getCurrency(code).symbol
  return symbol === code ? code : `${symbol} ${code}`
}
