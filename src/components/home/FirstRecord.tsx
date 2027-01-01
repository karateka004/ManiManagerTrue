import { useEffect, useRef, useState } from 'react'
import { MoreHorizontal, X } from 'lucide-react'
import { selectAllCategories, useStore } from '../../store/transactions'
import { BOT_USERNAME } from '../../lib/api'
import { botCanWrite, hapticSelect, hapticTap, openTelegramLink, tg } from '../../lib/telegram'
import { MASK, UNMASK, clarityEvent, clarityKeep, clarityTag } from '../../lib/clarity'
import { CLOUD_EVENT, camp, cloudAnswered, keepNewcomer, markOnboarded, newcomer, notNewcomer } from '../../lib/introGate'
import { funnel } from '../../lib/funnel'
import { remindAsked } from '../../lib/remindAsked'
import { setShownCurrency } from '../../lib/shownCurrency'
import { burst } from '../../lib/fx'
import { useCatName, useT } from '../../lib/i18n'
import { BOT_ID_PREFIX } from '../../../shared/stamp'
import { CategoryIcon } from '../icons/CategoryIcon'
import { TileScene } from '../rewards/TileScene'
import { InviteHello } from './InviteHello'
import { applyRegion, regionCurrency } from './region'
import { useRemind } from './useRemind'
import '../../lib/dict/notify'
import '../../styles/first-record.css'

/** Тексты — здесь, а не в общем словаре: тот целиком в стартовом чанке. */
const TEXT = {
  ru: {
    ask: 'Какая была последняя\u00A0трата?',
    why: 'Запиши её\u00A0— и\u00A0увидишь, куда\u00A0уходят\u00A0деньги',
    more: 'Ещё',
    bot: 'Написать боту',
    demo: 'Посмотреть пример',
    lit: 'Костёр горит!',
    keep: 'Запись в\u00A0день\u00A0— и\u00A0он\u00A0не\u00A0погаснет',
    remind: 'Напомнить вечером, если за\u00A0день не\u00A0будет записей?',
    say: 'Можно и\u00A0фразой боту: «Ушло\u00A0300 на\u00A0кофе»',
    next: 'Следующую запишешь через\u00A0«+»',
    close: 'Закрыть',
  },
  en: {
    ask: 'What did you last spend\u00A0on?',
    why: 'Log it and see where your\u00A0money\u00A0goes',
    more: 'More',
    bot: 'Message the bot',
    demo: 'See an example',
    lit: 'The campfire is lit!',
    keep: 'One entry a\u00A0day keeps it\u00A0burning',
    remind: 'Remind you in the evening if there are no entries that\u00A0day?',
    say: 'You can also text the bot: “Spent\u00A0300 on\u00A0coffee”',
    next: 'Next time, just tap\u00A0“+”',
    close: 'Close',
  },
}

/** Частые первые траты. Остальные — за «Ещё», в самой шторке. */
const FIRST = ['food', 'cafe', 'transport', 'home', 'health']

interface Props {
  /** Открыть шторку записи, если задано — сразу с категорией. */
  onAdd: (categoryId?: string) => void
  /** Карточка больше не нужна: записи есть, и сделаны они не здесь (облако, файл). */
  onGone: () => void
}

/**
 * Первая трата (3.6) — вместо обучения с окнами и подсветкой. 18 из 42 новичков
 * уходили с окна «Привет! Я Кошель», не увидев приложения, хотя под ним лежала
 * эта же карточка. Теперь человек сразу на Главной: кот у потухшего костра
 * спрашивает про последнюю трату, касание категории открывает настоящую шторку
 * записи (там же короткая подсказка — add/SheetHint). Записал — костёр в этой же
 * карточке разгорается. Костёр — тот самый, что «Серия дня» в «Прогрессе»: есть
 * запись за день — горит.
 *
 * Состояние — из данных, а не из номера шага: записей нет — вопрос, своя первая
 * есть — огонь, отменил — снова вопрос. Поэтому нечего «пропускать» и не с чего
 * «продолжать». В стор до касания ничего не пишем: сохранённый стор значит «уже
 * пользовался».
 */
export default function FirstRecord({ onAdd, onGone }: Props) {
  const lang = useStore((s) => (s.lang === 'en' ? 'en' : 'ru'))
  const count = useStore((s) => s.transactions.length)
  const t = TEXT[lang]

  // Облако вернувшегося на новый телефон приносит записи через секунду-другую:
  // ждём его ответа (не дольше полутора секунд), чтобы не спрашивать зря.
  const [ready, setReady] = useState(() => camp.replay || cloudAnswered())
  useEffect(() => {
    if (ready) return
    const go = () => setReady(true)
    addEventListener(CLOUD_EVENT, go)
    const id = window.setTimeout(go, 1500)
    return () => {
      removeEventListener(CLOUD_EVENT, go)
      clearTimeout(id)
    }
  }, [ready])

  // Своя запись: из шторки (camp.saved) или фразой боту — за день она и правда есть.
  const mine = useStore((s) =>
    camp.saved
      ? s.transactions.some((x) => x.id === camp.saved)
      : !camp.replay && s.transactions.length > 0 && s.transactions.every((x) => x.id.startsWith(BOT_ID_PREFIX)),
  )
  const asked = useRef(false)
  const burning = useRef(false)
  // Загоревшись, горит, пока записи есть: вторая запись или правка первой его не тушат.
  const lit = mine ? asked.current || !!camp.saved : burning.current && count > 0 && !camp.replay
  const ask = !mine && !lit && (camp.replay || count === 0)
  // Ни то ни другое — записи приехали из облака, файла или были при запуске.
  const over = !lit && !ask
  useEffect(() => {
    burning.current = lit
    if (ask && ready) asked.current = true
    if (!over) return
    markOnboarded()
    notNewcomer()
    onGone()
  })

  if (over || (!ready && !lit)) return null
  return <Card lang={lang} t={t} lit={lit} replay={camp.replay && count > 0} onAdd={onAdd} onGone={onGone} />
}

function Card({ lang, t, lit, replay, onAdd, onGone }: Props & { lang: 'ru' | 'en'; t: (typeof TEXT)['ru']; lit: boolean; replay: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  // Огонь — когда шторка уже уезжает: разгорается на глазах, а не под ней.
  const [fire, setFire] = useState(false)
  useEffect(() => {
    if (!lit) return setFire(false)
    const id = window.setTimeout(() => {
      setFire(true)
      burst(root.current?.querySelector('.fr-spark'), { colors: ['#FFE08A', '#FFB347', '#FF7A1A'], count: 14, spread: 46 })
      // Низкий экран: вопрос под огнём не должен прятаться за тостом и панелью вкладок.
      const b = root.current?.getBoundingClientRect()
      const over = b ? b.bottom - (innerHeight - 168) : 0
      if (b && over > 0) window.scrollBy({ top: Math.min(over, b.top - 12), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }, 420)
    return () => clearTimeout(id)
  }, [lit])

  useEffect(() => {
    if (lit) {
      markOnboarded()
      clarityEvent('camp_lit')
      // Запись пережила тост с «Отменить» — первый шаг и правда сделан.
      const id = window.setTimeout(() => funnel(4), 6000)
      return () => clearTimeout(id)
    }
    if (replay) return
    clarityTag('onboarding', 'camp')
    clarityKeep('onboarding')
    clarityEvent('camp_ask')
    // Мелькнула и ушла (облако, закрыл сразу) — не «увидел».
    const id = window.setTimeout(() => funnel(0), 3000)
    return () => clearTimeout(id)
  }, [lit])

  // Валюта региона: до ответа — только на экране, первое же касание приложения —
  // в стор (раньше любого другого изменения: стор с этого момента сохраняется).
  useEffect(() => {
    if (lit || replay) return
    setShownCurrency(regionCurrency())
    const touch = () => {
      off()
      keepNewcomer()
      applyRegion()
      setShownCurrency(null)
    }
    const off = () => {
      document.removeEventListener('pointerdown', touch, true)
      document.removeEventListener('keydown', touch, true)
    }
    document.addEventListener('pointerdown', touch, true)
    document.addEventListener('keydown', touch, true)
    // Шторка — заранее: первое касание не должно ждать сеть.
    void import('../AddTransactionSheet').catch(() => {})
    return () => {
      off()
      setShownCurrency(null)
    }
  }, [lit, replay])

  return (
    <section ref={root} className="card tab-enter fr" data-first-record={lit ? 'lit' : 'ask'} {...UNMASK}>
      {!lit && newcomer() && <InviteHello lang={lang} />}
      <div className="fr-scene" data-ask={lit ? undefined : ""}>
        <TileScene scene="flame" unlit={!fire} />
        <span className="fr-spark" aria-hidden />
        <div className="fr-words" aria-live="polite">
          <h3>{lit ? t.lit : t.ask}</h3>
          <p>{lit ? t.keep : t.why}</p>
        </div>
        {replay && (
          <button type="button" onClick={() => { hapticSelect(); onGone() }} aria-label={t.close} className="press-icon fr-close">
            <X size={16} strokeWidth={2.4} aria-hidden />
          </button>
        )}
      </div>
      {lit ? <Lit t={t} replay={replay} /> : <Ask t={t} replay={replay} onAdd={onAdd} />}
    </section>
  )
}

/** Вопрос: категории — те же значки, что в шторке записи. */
function Ask({ t, replay, onAdd }: { t: (typeof TEXT)['ru']; replay: boolean; onAdd: Props['onAdd'] }) {
  const all = useStore(selectAllCategories)
  const setDemoMode = useStore((s) => s.setDemoMode)
  const catName = useCatName()
  const cats = FIRST.flatMap((id) => all.find((c) => c.id === id) ?? [])
  const pick = (id?: string) => {
    hapticTap()
    clarityEvent(id ? 'camp_cat' : 'camp_more')
    onAdd(id)
  }
  return (
    <>
      <div className="fr-cats">
        {cats.map((c) => (
          <button key={c.id} type="button" data-add-from="empty" data-first-cat={c.id} onClick={() => pick(c.id)} className="press">
            <span style={{ background: c.color + '24', color: c.color }}>
              <CategoryIcon id={c.icon} size={22} />
            </span>
            {catName(c.id, c.name)}
          </button>
        ))}
        <button type="button" data-add-from="empty" data-first-cat="" onClick={() => pick()} className="press">
          <span className="bg-surface-sunken text-ink-muted">
            <MoreHorizontal size={22} strokeWidth={2.2} aria-hidden />
          </span>
          {t.more}
        </button>
      </div>
      {!replay && (
        <div className="fr-links">
          {tg.isInTelegram && (
            <button
              type="button"
              onClick={() => {
                hapticTap()
                clarityEvent('empty_bot')
                openTelegramLink(`https://t.me/${BOT_USERNAME}`)
              }}
              className="press"
            >
              {t.bot}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              hapticTap()
              clarityEvent('empty_demo')
              setDemoMode(true)
              scrollTo({ top: 0 })
            }}
            className="press"
          >
            {t.demo}
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Костёр горит: одна просьба, не больше. Бот писать не может — про напоминание
 * (без разрешения он не напишет ни разу, а спрашивали раньше только дошедших до
 * конца обучения); может — про запись фразой. Ответил — подсказка про «+».
 */
function Lit({ t, replay }: { t: (typeof TEXT)['ru']; replay: boolean }) {
  const tr = useT()
  const { done, yes, no } = useRemind()
  const [ask] = useState<'remind' | 'bot' | null>(() =>
    replay || !tg.isInTelegram ? null : !botCanWrite() && !remindAsked() && useStore.getState().remindersEnabled ? 'remind' : 'bot',
  )
  if (ask === 'remind' && !done)
    return (
      <div className="fr-body">
        <p>{t.remind}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { clarityEvent('onboarding_notify_remind'); yes() }} className="press fr-main">{tr('remind.nudge_yes')}</button>
          <button type="button" onClick={() => { clarityEvent('onboarding_notify_off'); no() }} className="press fr-side">{tr('remind.nudge_no')}</button>
        </div>
      </div>
    )
  if (ask === 'bot')
    return (
      <div className="fr-body">
        <p {...MASK}>{t.say}</p>
        <button
          type="button"
          onClick={() => {
            hapticTap()
            clarityEvent('onboarding_tip_bot')
            openTelegramLink(`https://t.me/${BOT_USERNAME}`)
          }}
          className="press fr-side"
        >
          {t.bot}
        </button>
      </div>
    )
  return <p className="fr-body tab-enter">{t.next}</p>
}
