import { useEffect, useRef, useState } from 'react'
import { BottomSheet, useSheetDrag } from './ui/BottomSheet'
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Calendar,
  Lightbulb,
  LineChart,
  MessageCircle,
  PieChart,
  PiggyBank,
  Target,
  TrendingUp,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import { askAssistant, type AskCard, type AskError, type AskIcon, type AskTurn } from '../lib/api'
import { useT, type TFunc } from '../lib/i18n'
import '../lib/dict/profile'
import { hapticSelect, hapticNotify } from '../lib/telegram'
import { useStore } from '../store/transactions'
import { MASK, clarityEvent } from '../lib/clarity'

interface Props {
  open: boolean
  onClose: () => void
  /** Вопрос, с которым открыли (готовые вопросы Аналитики) — задаётся сразу. */
  initialQuestion?: string | null
}

interface Msg {
  id: number
  from: 'me' | 'ai'
  text: string
  /** Ответ карточкой (воркер 2.3+); нет — старый воркер, показываем текст. */
  card?: AskCard
  /** Ответ, а не ошибка: только такие реплики уходят в память разговора. */
  answered?: boolean
  /** Не дошло до сервера или ответ не разобран — можно спросить ещё раз. */
  again?: boolean
}

/** Иконки разделов ответа — линейные, как во всём приложении (цвет — только у категорий). */
const SECTION_ICON: Record<AskIcon, LucideIcon> = {
  money: Wallet,
  chart: LineChart,
  calendar: Calendar,
  budget: PiggyBank,
  category: PieChart,
  goal: Target,
  income: TrendingUp,
  warning: AlertTriangle,
  tip: Lightbulb,
  help: BookOpen,
}

/** Память разговора: три последних вопроса с ответами — «а в прошлом месяце?» понятно. */
function historyOf(messages: Msg[]): AskTurn[] {
  const turns: AskTurn[] = []
  for (let i = 1; i < messages.length; i++) {
    const q = messages[i - 1]
    const a = messages[i]
    if (q.from === 'me' && a.from === 'ai' && a.answered) turns.push({ q: q.text, a: a.text })
  }
  return turns.slice(-3)
}

/** Готовые вопросы на пустом экране: чистое поле ввода отвечать не помогает. */
const STARTERS = ['ai.q1', 'ai.q2', 'ai.q3', 'ai.q4', 'ai.q5'] as const
/** Без бюджета «на сегодня» и без цели «когда накоплю» отвечать нечем — не предлагаем. */
const NEEDS_BUDGET = 'ai.q3'
const NEEDS_GOAL = 'ai.q5'

const ERROR_KEY: Record<AskError, string> = {
  quota: 'ai.err_quota',
  unavailable: 'ai.err_unavailable',
  unclear: 'ai.err_unclear',
  looks_like_record: 'ai.err_record',
}

/**
 * Ассистент: вопросы про свои деньги прямо в приложении.
 *
 * Считает и отвечает воркер (POST /ask) по итогам этого пользователя — теми же
 * числами, что показывает приложение. Наружу уходит текст вопроса и выжимка по
 * суммам; список операций не отправляется, и на экране об этом сказано прямо.
 *
 * Переписка живёт только пока открыт экран. Хранить её в сторе значило бы
 * тащить чужие формулировки в синкаемый блоб и в облако — ради ленты, к которой
 * никто не возвращается. Пока экран открыт, три последних реплики уходят с
 * каждым вопросом: так «а в прошлом месяце?» продолжает прошлый.
 *
 * Ответ — карточка: заголовок, суть, разделы строк «параметр — значение» и
 * совет. Числа в ней воркер сверил с итогами человека.
 */
export function AssistantSheet({ open, onClose, initialQuestion }: Props) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)
  /**
   * Поколение разговора: растёт с каждым открытием. Ответ на вопрос прошлого
   * открытия, пришедший позже, — чужой: в новую ленту его не кладём и «думает…»
   * нового вопроса не снимаем. Раньше «Спроси Кошель» → закрыть → второй вопрос
   * давал под вторым вопросом ответ на первый.
   */
  const generation = useRef(0)

  // Каждое открытие — чистый лист: вопрос про деньги задают про «сейчас».
  // Открыли с готовым вопросом — задаём его сразу, без истории прошлого раза.
  useEffect(() => {
    if (!open) return
    generation.current += 1
    setMessages([])
    setDraft('')
    setBusy(false)
    if (initialQuestion) void ask(initialQuestion, [])
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // Последний вопрос — у верха листа: ответ читают с начала. Пустой экран не прокручиваем.
  useEffect(() => {
    const el = listRef.current
    const mine = el?.querySelectorAll<HTMLElement>('[data-mine]')
    const last = mine?.[mine.length - 1]
    if (el && last) el.scrollTop = last.offsetTop - 8
  }, [messages, busy])

  const ask = async (question: string, fresh?: AskTurn[]) => {
    const text = question.trim()
    if (!text || (busy && !fresh)) return
    hapticSelect()
    clarityEvent('assistant_ask')
    setDraft('')
    setBusy(true)
    const history = fresh ?? historyOf(messages)
    const gen = generation.current
    setMessages((prev) => [...prev, { id: nextId.current++, from: 'me', text }])

    const res = await askAssistant(text, history, lang === 'en' ? 'en' : 'ru')
    if (gen !== generation.current) return
    setBusy(false)
    if (res.ok) hapticNotify('success')
    setMessages((prev) => [
      ...prev,
      res.ok
        ? { id: nextId.current++, from: 'ai', text: res.answer, card: res.card, answered: true }
        : { id: nextId.current++, from: 'ai', text: t(ERROR_KEY[res.error]), again: res.error === 'unavailable' || res.error === 'unclear' },
    ])
  }

  // Продолжения показываем только под последним ответом: под старыми они уже
  // не к месту, а лента из чипов читалась бы хуже самих ответов.
  const last = messages[messages.length - 1]
  const followups = !busy && last?.from === 'ai' ? last.card?.followups ?? [] : []
  // Не ответил (сеть, сервер) — тот же вопрос одной кнопкой, а не набором заново.
  const failed = !busy && last?.again ? messages[messages.length - 2]?.text : undefined
  const retry = () => {
    const rest = messages.slice(0, -2)
    setMessages(rest)
    void ask(failed!, historyOf(rest))
  }

  return (
    <BottomSheet open={open} onClose={onClose} layout="flex" height="92vh" maxHeight="92vh" padBottom={null}>
      <Head t={t} onClose={onClose} />

      <div ref={listRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
        {messages.length === 0 ? (
          <Empty t={t} onPick={ask} busy={busy} />
        ) : (
          <div className="flex flex-col gap-3 py-2" {...MASK}>
            {messages.map((msg) =>
              msg.from === 'me' ? (
                <Mine key={msg.id} text={msg.text} />
              ) : msg.card ? (
                <CardBubble key={msg.id} card={msg.card} />
              ) : (
                <Theirs key={msg.id} text={msg.text} />
              ),
            )}
            {busy && <Thinking />}
            {followups.length > 0 && <Followups items={followups} onPick={ask} />}
            {failed && (
              <button type="button" onClick={retry} className="press self-start rounded-full bg-surface-sunken px-4 py-2.5 text-[14px] font-semibold text-ink">
                {t('ai.retry')}
              </button>
            )}
          </div>
        )}
      </div>

      <Composer t={t} value={draft} onChange={setDraft} onSend={() => ask(draft)} busy={busy} />
    </BottomSheet>
  )
}

function Head({ t, onClose }: { t: TFunc; onClose: () => void }) {
  // За шапку можно тянуть шторку вниз — как за ручку.
  const startDrag = useSheetDrag()
  return (
    <div onPointerDown={startDrag} className="flex shrink-0 touch-none items-center gap-3 px-5 pb-3 pt-0.5">
      <MessageCircle size={20} strokeWidth={2.2} className="text-ink-subtle" />
      <div className="min-w-0 flex-1 text-[17px] font-extrabold text-ink">{t('ai.title')}</div>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onClose}
        aria-label={t('common.close')}
        className="press flex h-9 w-9 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"
      >
        <X size={18} strokeWidth={2.4} />
      </button>
    </div>
  )
}

/** Пустой экран: что это такое, готовые вопросы и честная строчка про приватность. */
function Empty({ t, onPick, busy }: { t: TFunc; onPick: (q: string) => void; busy: boolean }) {
  const hasBudget = useStore((s) => s.monthlyBudget > 0)
  const hasGoal = useStore((s) => s.goals.length > 0)
  return (
    <div className="flex flex-col gap-4 py-6">
      <p className="text-pretty text-[15px] leading-relaxed text-ink-muted">{t('ai.intro')}</p>
      <div className="flex flex-col gap-2">
        {STARTERS.filter((key) => (key !== NEEDS_BUDGET || hasBudget) && (key !== NEEDS_GOAL || hasGoal)).map((key) => (
          <button
            key={key}
            disabled={busy}
            onClick={() => onPick(t(key))}
            className="press-soft rounded-2xl bg-surface-sunken px-4 py-3 text-left text-[15px] font-semibold text-ink disabled:opacity-50"
          >
            {t(key)}
          </button>
        ))}
      </div>
      <p className="text-pretty text-[12px] leading-relaxed text-ink-subtle">{t('ai.privacy')}</p>
    </div>
  )
}

/**
 * Ответ карточкой. Та же структура, что в чате с ботом: заголовок, суть,
 * разделы со строками «параметр — значение» (значение жирным и выровнено
 * вправо — суммы читаются столбиком) и совет. Разделы отбиты линией слева, а
 * не рамками: карточка в карточке — против правил оформления.
 */
function CardBubble({ card }: { card: AskCard }) {
  return (
    <div className="bubble-in-l flex justify-start">
      <div className="w-full max-w-[92%] rounded-3xl rounded-bl-lg bg-surface-sunken px-4 py-3 text-ink">
        {card.title && <div className="text-balance text-[16px] font-extrabold leading-snug">{card.title}</div>}
        {card.lead && <p className="mt-1 text-pretty text-[15px] leading-relaxed">{card.lead}</p>}
        {card.sections.map((s, i) => {
          const Icon = s.icon ? SECTION_ICON[s.icon] : null
          return (
            <div key={i} className="mt-3">
              <div className="flex items-start gap-1.5 text-[13px] font-bold leading-snug text-ink-muted">
                {Icon && <Icon size={15} strokeWidth={2.2} className="mt-[.15em] shrink-0 text-ink-subtle" />}
                <span className="min-w-0">{s.heading}</span>
              </div>
              <div className="mt-1.5 border-l-2 border-hairline pl-3">
                {s.rows.map((r, j) => (
                  <div key={j} className="flex items-baseline justify-between gap-3 py-0.5 text-[14px] leading-snug">
                    <span className="min-w-0 text-ink-muted">{r.label}</span>
                    <span className="shrink-0 text-right font-bold tabular-nums">{r.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
        {card.tip && (
          <div className="mt-3 flex gap-2 text-[14px] leading-snug text-ink-muted">
            <Lightbulb size={16} strokeWidth={2.2} className="mt-0.5 shrink-0 text-ink-subtle" />
            <span className="min-w-0 text-pretty">{card.tip}</span>
          </div>
        )}
      </div>
    </div>
  )
}

/** Вопросы-продолжения под последним ответом: нажал — спросил. */
function Followups({ items, onPick }: { items: string[]; onPick: (q: string) => void }) {
  return (
    <div className="stagger flex flex-wrap gap-2 pl-1">
      {items.map((q) => (
        <button
          key={q}
          onClick={() => onPick(q)}
          className="press-soft rounded-full bg-surface-raised px-3.5 py-2 text-left text-[14px] font-semibold text-ink shadow-soft"
        >
          {q}
        </button>
      ))}
    </div>
  )
}

function Mine({ text }: { text: string }) {
  return (
    <div className="bubble-in-r flex justify-end" data-mine>
      <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-brand-500 px-4 py-2.5 text-[15px] font-semibold text-white">
        {text}
      </div>
    </div>
  )
}

/**
 * Ответ текстом — ошибка или старый воркер без карточек. Главное число
 * выделяем сами: модель присылает обычный текст, разметку ей не доверяем.
 */
function Theirs({ text }: { text: string }) {
  return (
    <div className="bubble-in-l flex justify-start">
      <div className="max-w-[92%] rounded-3xl rounded-bl-lg bg-surface-sunken px-4 py-3 text-[15px] leading-relaxed text-ink">
        {text.split(/\n{2,}/).map((para, i) => (
          <p key={i} className={i > 0 ? 'mt-2.5' : undefined}>
            {i === 0 ? withAccent(para) : para}
          </p>
        ))}
      </div>
    </div>
  )
}

/**
 * Первое денежное значение в абзаце — жирным.
 *
 * Тот же приём, что в чате: модель пишет текст, а выделяет его наш код. Так
 * ответ везде выглядит одинаково, и доверять модели разметку не приходится.
 */
const MONEY = /\d+(?:[   ]\d{3})*(?:[.,]\d{1,2})?(?:[   ]?(?:[₴$€£¥₸₺₽₹]|zł|Br))?/u

function withAccent(text: string) {
  const m = text.match(MONEY)
  if (!m || m.index === undefined) return text
  return (
    <>
      {text.slice(0, m.index)}
      <b className="font-extrabold">{m[0]}</b>
      {text.slice(m.index + m[0].length)}
    </>
  )
}

/**
 * Ожидание ответа. Три точки на CSS-анимации, а не на framer: в свёрнутом
 * webview rAF приостановлен, и framer-анимация просто не стартует — точки
 * должны остаться видимыми в любом случае (см. «Грабли» в CLAUDE.md).
 */
function Thinking() {
  return (
    <div className="bubble-in-l flex justify-start">
      <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-lg bg-surface-sunken px-4 py-4">
        {[0, 160, 320].map((delay) => (
          <span
            key={delay}
            className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-subtle"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    </div>
  )
}

function Composer({
  t,
  value,
  onChange,
  onSend,
  busy,
}: {
  t: TFunc
  value: string
  onChange: (v: string) => void
  onSend: () => void
  busy: boolean
}) {
  return (
    <div
      className="flex items-end gap-2 border-t border-hairline px-4 pt-3"
      style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 12px)' }}
    >
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 300))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            onSend()
          }
        }}
        rows={1}
        placeholder={t('ai.placeholder')}
        className="max-h-28 min-h-[44px] flex-1 resize-none rounded-3xl bg-surface-sunken px-4 py-3 text-[15px] text-ink outline-none placeholder:text-ink-subtle"
      />
      <button
        onClick={onSend}
        disabled={busy || !value.trim()}
        aria-label={t('ai.send')}
        className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white transition-opacity disabled:opacity-40"
      >
        <ArrowUp size={20} strokeWidth={2.6} />
      </button>
    </div>
  )
}
