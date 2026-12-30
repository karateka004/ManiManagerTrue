import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { selectAllCategories, useStore, type Period } from '../../store/transactions'
import { selectFinds } from '../../store/analytics'
import type { Find } from '../../lib/insight-lab'
import type { Overview } from '../../lib/overview'
import { formatMoney } from '../../lib/format'
import { currencySymbol } from '../../lib/currencies'
import { categoryName } from '../../lib/categoryNames'
import { daysWord } from '../../lib/i18n'
import { MASK } from '../../lib/clarity'
import { hapticTap } from '../../lib/telegram'
import { useTabActive } from '../../lib/tabActive'
import { afterFrame } from '../../lib/afterFrame'
import { whenIdle } from '../../lib/idle'
import type { BlockActions, BlockProps } from './block'
import { says } from './say'
import { StoryCover } from './StoryCover'
import { monthIn, monthShort } from './text'
import { FindArt, playArt, thingOf, tones, type ArtProps } from './findArt'
import './finds.css'

const useSay = says({
  ru: { title: 'Находки', limit: 'Лимит' },
  en: { title: 'Did you notice?', limit: 'Set a limit' },
})

type Lang = 'ru' | 'en'
const NB = '\u00A0'

/** Склонение: [раз, раза, раз]. */
const few = (n: number, [one, two, many]: [string, string, string]) => {
  const d = n % 10
  const dd = n % 100
  return d === 1 && dd !== 11 ? one : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? two : many
}

/* ---------- Слова ---------- */

/** Короткие слова не висят в конце строки: «у метро», «с детьми». */
const glue = (s: string) => s.replace(/(^|\s)(\S{1,2})\s+/g, `$1$2${NB}`)

/** «в декабре», «за неделю», «за год»: предлог склеен со словом. */
function spanWord(lang: Lang, period: Period, o: Overview): string {
  const d = new Date(o.startKey)
  const ru = lang === 'ru'
  switch (period.mode) {
    case 'month':
      return `${ru ? 'в' : 'in'}${NB}${monthIn(lang, d.getMonth())}`
    case 'week':
      return ru ? `за${NB}неделю` : o.complete ? `that${NB}week` : `this${NB}week`
    case 'year':
      return ru ? (o.complete ? `за${NB}${d.getFullYear()}${NB}год` : `за${NB}год`) : o.complete ? `in${NB}${d.getFullYear()}` : `this${NB}year`
    case 'day':
      return ru ? `за${NB}день` : `that${NB}day`
    case 'all':
      return ru ? `за${NB}всё время` : `so${NB}far`
    default:
      return ru ? `за${NB}${o.daysTotal}${NB}${daysWord(lang, o.daysTotal)}` : `over${NB}${o.daysTotal}${NB}${daysWord(lang, o.daysTotal)}`
  }
}

const NUM_RU = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять']
const NUM_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const NTH_M = ['', 'первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой']
const NTH_F = ['', 'первую', 'вторую', 'третью', 'четвёртую', 'пятую', 'шестую']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Во сколько раз — словами, с точностью до половины: «почти три будня», «два с половиной будня». */
function daysOf(lang: Lang, ratio: number): string {
  if (ratio >= 10) return lang === 'ru' ? `${Math.round(ratio)}${NB}${few(Math.round(ratio), ['будень', 'будня', 'будней'])}` : `${Math.round(ratio)}${NB}weekdays`
  const low = Math.floor(ratio * 2 + 0.02) / 2
  const near = ratio - low <= 0.2 ? low : low + 0.5
  const almost = near > ratio + 0.06
  const n = Math.floor(near)
  const half = near !== n
  if (lang === 'en') return `${almost ? `nearly${NB}` : ''}${half ? `${NUM_EN[n]} and${NB}a${NB}half` : NUM_EN[n]} weekdays`
  const word = few(n, ['будень', 'будня', 'будней'])
  return `${almost ? `почти${NB}` : ''}${near === 1.5 ? `полтора${NB}будня` : half ? `${NUM_RU[n]} с${NB}половиной${NB}${word}` : `${NUM_RU[n]}${NB}${word}`}`
}

/** Встроенные категории: «Еда дорожает», «На еду ушло», «За едой ходишь». */
const CAT_RU: Record<string, { up: string; on: string; verb: string }> = {
  food: { up: 'Еда дорожает', on: 'На\u00A0еду', verb: 'За\u00A0продуктами ходишь' },
  cafe: { up: 'Кафе дорожает', on: 'На\u00A0кафе', verb: 'В\u00A0кафе ходишь' },
  transport: { up: 'Транспорт дорожает', on: 'На\u00A0транспорт', verb: 'Ездишь' },
  car: { up: 'Машина дорожает', on: 'На\u00A0машину', verb: 'На\u00A0машину тратишься' },
  home: { up: 'Жильё дорожает', on: 'На\u00A0жильё', verb: 'На\u00A0жильё тратишься' },
  health: { up: 'Здоровье дорожает', on: 'На\u00A0здоровье', verb: 'На\u00A0здоровье тратишься' },
  clothes: { up: 'Одежда дорожает', on: 'На\u00A0одежду', verb: 'Одежду покупаешь' },
  fun: { up: 'Развлечения дорожают', on: 'На\u00A0развлечения', verb: 'Отдыхаешь' },
  gift: { up: 'Подарки дорожают', on: 'На\u00A0подарки', verb: 'Подарки покупаешь' },
  sport: { up: 'Спорт дорожает', on: 'На\u00A0спорт', verb: 'На\u00A0спорт тратишься' },
  phone: { up: 'Связь дорожает', on: 'На\u00A0связь', verb: 'За\u00A0связь платишь' },
}
const CAT_EN: Record<string, { on: string; verb: string }> = {
  food: { on: 'groceries', verb: 'You buy groceries' },
  cafe: { on: 'cafes', verb: 'You eat out' },
  transport: { on: 'transport', verb: 'You travel' },
  car: { on: 'the car', verb: 'You pay for the car' },
  home: { on: 'your home', verb: 'You buy for the home' },
  health: { on: 'health', verb: 'You pay for health' },
  clothes: { on: 'clothes', verb: 'You buy clothes' },
  fun: { on: 'fun', verb: 'You go out for fun' },
  gift: { on: 'gifts', verb: 'You buy gifts' },
  sport: { on: 'sport', verb: 'You pay for sport' },
  phone: { on: 'your phone', verb: 'You top up your phone' },
}

const PARTS: [number, string, string][] = [
  [50, 'половину', 'half'],
  [33.3, 'треть', 'a\u00A0third'],
  [25, 'четверть', 'a\u00A0quarter'],
  [20, 'пятую часть', 'a\u00A0fifth'],
]

interface Ctx {
  lang: Lang
  span: string
  o: Overview
  period: Period
  money: (v: number) => string
  /** Название категории на языке человека. */
  name: (id: string) => string
}

/** Одна мысль карточки — одной фразой. */
function phrase(f: Find, { lang, span, o, period, money, name }: Ctx): string {
  const ru = lang === 'ru'
  switch (f.kind) {
    case 'habit': {
      const { title, count, total } = f.habit
      const times = `${count}${NB}${few(count, ['раз', 'раза', 'раз'])}`
      return ru ? `${cap(title)} ${span}:\n${times} на${NB}${money(total)}` : `${cap(title)} ${span}:\n${count}${NB}times, ${money(total)} in${NB}all`
    }
    case 'weekend':
      return ru ? `Один выходной стоит как ${daysOf(lang, f.ratio)}` : `A${NB}weekend day costs as${NB}much as${NB}${daysOf(lang, f.ratio)}`
    case 'trend': {
      // Сколько раз подряд выросло — считаем по самим суммам: три ступени — это два повышения.
      const n = f.values.reduce<number>((k, v, i) => (i > 0 && v > f.values[i - 1] ? k + 1 : 0), 0)
      const [ru1, week, en1] = { month: ['месяц', false, 'months'], week: ['неделю', true, 'weeks'], year: ['год', false, 'years'] }[period.mode as 'month'] ?? ['раз', false, 'times']
      if (!ru) return `${name(f.categoryId)}: up ${NUM_EN[n] ?? n}${NB}${en1} in${NB}a${NB}row`
      const nth = `${(week ? NTH_F : NTH_M)[n] ?? n + (week ? '-ю' : '-й')}${NB}${ru1} подряд`
      const c = CAT_RU[f.categoryId]
      return c ? `${c.up} ${nth}` : `${name(f.categoryId)}: дороже ${nth}`
    }
    case 'often': {
      const [was, now] = f.count
      const more = money(f.check[1] - f.check[0])
      const same = Math.abs(now - was) <= Math.max(1, was * 0.1)
      if (f.byCount > f.byPrice && now > was) {
        const times = `${now}${NB}${few(now, ['раз', 'раза', 'раз'])}`
        if (ru) return CAT_RU[f.categoryId] ? `${CAT_RU[f.categoryId].verb} чаще:\n${times} вместо${NB}${was}` : `${name(f.categoryId)}: ${now}${NB}${few(now, ['покупка', 'покупки', 'покупок'])} вместо${NB}${was}`
        return CAT_EN[f.categoryId] ? `${CAT_EN[f.categoryId].verb} more often:\n${now}${NB}times, up${NB}from${NB}${was}` : `${name(f.categoryId)}: ${now}${NB}purchases, up${NB}from${NB}${was}`
      }
      if (ru) {
        const c = CAT_RU[f.categoryId]
        if (!c) return `${name(f.categoryId)}: чек вырос на${NB}${more}`
        return same ? `${c.verb} так${NB}же часто, но${NB}чек вырос на${NB}${more}` : now < was ? `${c.verb} реже, но${NB}чек вырос на${NB}${more}` : `${c.verb} чаще, и${NB}чек вырос на${NB}${more}`
      }
      const c = CAT_EN[f.categoryId]
      if (!c) return `${name(f.categoryId)}: each purchase is${NB}up ${more}`
      const each = `each time costs ${more}${NB}more`
      return same ? `${c.verb} just as${NB}often, but${NB}${each}` : now < was ? `${c.verb} less often, but${NB}${each}` : `${c.verb} more often, and${NB}${each}`
    }
    case 'half':
      return ru
        ? `Половина денег на${NB}покупки ушла за${NB}${f.days === 1 ? `один${NB}день` : `${f.days}${NB}${daysWord(lang, f.days)}`}`
        : `Half of${NB}your shopping money went in${NB}${f.days === 1 ? `a${NB}single${NB}day` : `just ${f.days}${NB}days`}`
    case 'fixed_day':
      return ru ? `Столько стоит день\nдо${NB}первой покупки` : `What a${NB}day costs\nbefore any${NB}shopping`
    case 'one_off': {
      const part = PARTS.find(([v]) => Math.abs(f.share - v) <= 1.5)
      if (ru) return `Одна покупка откусила ${part ? part[1] : `${Math.round(f.share)}${NB}%`} всех трат`
      return `One purchase ate ${part ? part[2] : `${Math.round(f.share)}%`} of${NB}your spending`
    }
    case 'small':
      return ru
        ? `${f.count}${NB}${few(f.count, ['покупка', 'покупки', 'покупок'])} до${NB}${money(f.limit)},\nа${NB}вышло${NB}${money(f.total)}`
        : `${f.count}${NB}purchases under${NB}${money(f.limit)}\nadd up to${NB}${money(f.total)}`
    case 'no_spend': {
      const n = f.days
      if (ru) return `${o.complete ? '' : `Уже${NB}`}${o.complete ? cap(NUM_RU[n] ?? String(n)) : (NUM_RU[n] ?? n)}${NB}${daysWord(lang, n)} ни${NB}одной${NB}траты`
      return `${cap(NUM_EN[n] ?? String(n))}${NB}days without spending a${NB}thing`
    }
    case 'drop': {
      const less = money(f.usual - f.amount)
      const c = CAT_RU[f.categoryId]
      if (f.amount < f.usual * 0.01) {
        const usual = money(f.usual)
        if (ru) return c ? `${c.on} не${NB}ушло ничего, а${NB}обычно ${usual}` : `${name(f.categoryId)}: ${o.complete ? `не${NB}было${NB}трат` : `пока${NB}ничего`}, а${NB}обычно ${usual}`
        return CAT_EN[f.categoryId] ? `You spent nothing on${NB}${CAT_EN[f.categoryId].on}. Usually it’s${NB}${usual}` : `${name(f.categoryId)}: nothing ${o.complete ? span : 'yet'}, usually ${usual}`
      }
      if (ru) return c ? `${c.on} ушло на${NB}${less} меньше обычного` : `${name(f.categoryId)}: на${NB}${less} меньше обычного`
      return CAT_EN[f.categoryId] ? `You spent ${less} less than usual on${NB}${CAT_EN[f.categoryId].on}` : `${name(f.categoryId)}: ${less} less than usual`
    }
    case 'no_income':
      return ru ? `Запиши доход, и${NB}станет видно, сколько осталось` : `Add your income to${NB}see what’s${NB}left`
  }
}

/* ---------- Карточка ---------- */

/** Цвет карточки, у которой нет своей категории. */
const PLAIN: Partial<Record<Find['kind'], string>> = {
  weekend: '#6B4FD8',
  half: '#3B55B8',
  small: '#B0356F',
  no_spend: '#1E8E94',
  no_income: '#3CA37B',
}

const DAWN = 'linear-gradient(176deg, #3A2A7E 0%, #5B3391 34%, #A3437F 56%, #E27258 74%, #F6A95B 86%)'

function backdrop(kind: Find['kind'], t: ReturnType<typeof tones>): string {
  if (kind === 'fixed_day') return DAWN
  if (kind === 'half') return `radial-gradient(120% 70% at 30% 110%, ${t.ink}, transparent 75%), linear-gradient(170deg, ${t.deep} 20%, ${t.dark})`
  return `radial-gradient(88% 58% at 44% 80%, ${t.glow}, transparent 74%), linear-gradient(166deg, ${t.ink} 34%, ${t.deep})`
}

/** Плавно к блоку ленты; нет такого — false. */
function goTo(name: string): boolean {
  const el = document.querySelector(`.tab-panel:not([data-off]) [data-an="${name}"]`)
  if (el) {
    // По центру экрана; блок выше экрана — от заголовка, чтобы его не срезало.
    const r = el.getBoundingClientRect()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: window.scrollY + r.top - Math.max(88, (window.innerHeight - r.height) / 2), behavior: calm ? 'auto' : 'smooth' })
  }
  return !!el
}

/** Куда ведёт касание. false — вести некуда: рисунок просто повторит своё. */
function follow(f: Find, on: BlockActions, o: Overview): boolean {
  switch (f.kind) {
    case 'habit':
      on.category(f.habit.categoryId)
      return true
    case 'trend':
    case 'often':
    case 'drop':
      on.category(f.categoryId)
      return true
    case 'one_off':
      on.edit(f.tx)
      return true
    case 'half': {
      // Из горящих — самый дорогой.
      const sum = (k: number) => o.flex[Math.round((k - o.startKey) / 864e5)] ?? 0
      if (f.keys.length === 0) return false
      on.day(f.keys.reduce((a, b) => (sum(b) > sum(a) ? b : a)))
      return true
    }
    case 'fixed_day':
      return goTo('payments')
    case 'weekend':
    case 'no_spend':
      return goTo('when')
    case 'small':
      return goTo('swarm')
    case 'no_income':
      on.addIncome()
      return true
  }
}

/** Ключ для React. В разметку не выносить: в нём слова из заметок. */
const keyOf = (f: Find) =>
  f.kind === 'habit' ? 'habit:' + f.habit.key : f.kind === 'one_off' ? 'one_off:' + f.tx.id : f.kind + ('categoryId' in f ? ':' + f.categoryId : '')

/** В простое; на iOS простоя не сообщают — чуть погодя (400 мс из lib/idle на каждую карточку — долго). */
const soon = (fn: () => void) => {
  if ('requestIdleCallback' in window) return whenIdle(fn)
  const id = setTimeout(fn, 60)
  return () => clearTimeout(id)
}

/**
 * Рисунки — следом за карточками, по одному: в каждом до сотни кусков SVG, и все
 * разом занимали 100–150 мс (CPU ×4) одной задачей — на каждую смену периода.
 * Первые два видно сразу — по кадру на каждый, остальные ждут за краем ленты.
 */
function useDrawn(of: unknown, total: number): number {
  const [now, setNow] = useState({ of, n: 0 })
  const active = useTabActive()
  const n = now.of === of ? Math.min(now.n, total) : 0
  useEffect(() => {
    if (n >= total) return
    return (active && n < 2 ? afterFrame : soon)(() => setNow({ of, n: n + 1 }))
  }, [of, n, total, active])
  return n
}

interface Props extends BlockProps {
  /** Месяц, итоги которого зовём посмотреть: первой в ленте встаёт их обложка. */
  story?: number | null
  onStory?: (monthStart: number) => void
}

export const FindsBlock = memo(function FindsBlock({ o, data, period, on, story = null, onStory }: Props) {
  const say = useSay()
  const found = selectFinds(data)
  const finds = useMemo(
    // Пустой период (1 января): говорить о нём нечего, остаётся обложка прошлого.
    () => (o.spent === 0 && o.income === 0 ? [] : found),
    [found, o],
  )
  const row = useRef<HTMLDivElement>(null)
  const active = useTabActive()
  const cover = story !== null
  const only = finds.length + (cover ? 1 : 0) === 1
  const ids = finds.map(keyOf).join()
  const drawn = useDrawn(finds, finds.length)

  // Карточка встала на место — её рисунок один раз оживает. Первая — вместе с появлением блока
  // собирается с нуля; у остальных край уже был виден рядом, они оживают с места.
  const seen = useRef(new Set<Element>())
  useEffect(() => {
    const el = row.current
    if (!active || !el) return
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          if (e.intersectionRatio < 0.72 || seen.current.has(e.target)) continue
          playArt(e.target, seen.current.size === 0 && !cover ? 'in' : 'wake')
          seen.current.add(e.target)
        }
      },
      { threshold: 0.72 },
    )
    for (const c of [...el.querySelectorAll('[data-find]')].slice(0, drawn)) io.observe(c)
    return () => io.disconnect()
  }, [active, ids, cover, drawn])

  // Сменился период — лента с начала и рисунки заново.
  const span = o.startKey + ':' + o.endKey
  const was = useRef(span)
  useEffect(() => {
    if (was.current === span) return
    was.current = span
    seen.current.clear()
    row.current?.scrollTo({ left: 0 })
  }, [span])

  if (finds.length === 0 && !cover) return null
  return (
    <section className="an-block" data-an="finds">
      {finds.length > 0 && <h2 className="an-h">{say('title')}</h2>}
      <div ref={row} className="finds no-scrollbar" data-swipe-ignore>
        {cover && <StoryCover key={story} monthStart={story} onOpen={() => onStory?.(story)} className={'find-cover' + (only ? ' is-only' : '')} />}
        {finds.map((f, i) => (
          <Card key={keyOf(f)} f={f} i={i} draw={i < drawn} o={o} data={data} period={period} on={on} only={only} />
        ))}
      </div>
    </section>
  )
})

const Card = memo(function Card({ f, i, draw, o, data, period, on, only }: BlockProps & { f: Find; i: number; draw: boolean; only: boolean }) {
  const lang: Lang = useStore((s) => s.lang) === 'en' ? 'en' : 'ru'
  const id = 'fa' + useId().replace(/\W/g, '')
  const root = useRef<HTMLElement>(null)

  const view = useMemo(() => {
    const cats = selectAllCategories(data)
    const cat = (cid: string) => cats.find((c) => c.id === cid)
    const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
    const name = (cid: string) => glue(cut(categoryName(lang, cid, cat(cid)?.name ?? categoryName(lang, 'other', '')), 30))
    // Копейки в крупной фразе — шум: до сотен оставляем, дальше круглим.
    const money = (v: number) => formatMoney(Math.abs(v) < 100 ? Math.round(v * 100) / 100 : Math.round(v), o.currency)
    const short = (v: number) => formatMoney(Math.round(v), o.currency, { compact: true })
    const cid = f.kind === 'habit' ? f.habit.categoryId : f.kind === 'one_off' ? f.tx.categoryId : 'categoryId' in f ? f.categoryId : ''
    const color = 'color' in f ? f.color : f.kind === 'habit' ? (cat(cid)?.color ?? '#A8A8A8') : (PLAIN[f.kind] ?? '#6B4FD8')
    const note = f.kind === 'habit' ? f.habit.title : f.kind === 'one_off' ? (f.tx.note ?? '') : ''
    const text = phrase(f.kind === 'habit' ? { ...f, habit: { ...f.habit, title: glue(cut(f.habit.title.trim(), 30)) } } : f, { lang, span: spanWord(lang, period, o), o, period, money, name })
    const label: ArtProps['label'] = {}
    if (f.kind === 'trend') {
      const start = new Date(o.startKey)
      // Миллионам на ступени тесно — знак валюты уступает место.
      const tight = Math.max(...f.values.map((v) => short(v).length)) > 7
      const onStep = (v: number) => (tight ? short(v).replace(currencySymbol(o.currency), '').trim() : short(v))
      label.steps = f.values.slice(-3).map((v, i, all) => {
        const back = all.length - i
        const when =
          period.mode === 'month' ? monthShort(lang, (start.getMonth() - back + 12) % 12) : period.mode === 'year' ? String(start.getFullYear() - back) : ''
        return { sum: onStep(v), when }
      })
    } else if (f.kind === 'fixed_day') label.price = money(f.perDay < 100 ? f.perDay : Math.round(f.perDay))
    else if (f.kind === 'one_off') {
      label.tag = { name: note.trim() || name(cid), sum: money(f.tx.amount) }
      label.sign = currencySymbol(o.currency)
    } else if (f.kind === 'often') label.grow = '+' + short(f.check[1] - f.check[0])
    return { text, label, t: tones(color), thing: thingOf(cid, note, cat(cid)?.name) }
  }, [f, o, data, period, lang])

  const { t } = view
  // Одна находка — карточка во всю ширину, и рисунку просторнее.
  const W = only && matchMedia('(min-width: 372px)').matches ? 320 : 250
  const art = useMemo<ArtProps>(
    () => ({ f, t, id, W, thing: view.thing, label: view.label, days: { total: o.daysTotal, passed: o.daysPassed, start: o.startKey } }),
    [f, t, id, W, view, o],
  )
  // Очередь не дошла — на карточке прежний рисунок.
  const last = useRef<ArtProps | null>(null)
  if (draw) last.current = art

  return (
    <article
      ref={root}
      // Только вид и номер: атрибуты Clarity пишет как есть, а в ключе привычки — слова из заметки.
      data-find={`${f.kind}-${i}`}
      className={'find press-soft' + (only ? ' is-only' : '')}
      style={{ '--find-bg': backdrop(f.kind, t), '--art': W + 'px' } as CSSProperties}
      {...MASK}
    >
      {last.current && <Art a={last.current} />}
      <button
        type="button"
        className="find-hit"
        aria-labelledby={id + 't'}
        onClick={() => {
          hapticTap()
          if (!follow(f, on, o) && root.current) playArt(root.current, 'wake')
        }}
      />
      <div className="find-top">
        <p id={id + 't'} className={'find-say' + (view.text.length > 56 ? ' is-long' : '')}>
          {view.text}
        </p>
        {f.kind === 'fixed_day' && <span className="sr-only">{view.label.price}</span>}
        {(f.kind === 'trend' || (f.kind === 'often' && !(f.byCount > f.byPrice))) && <LimitButton categoryId={f.categoryId} onPress={() => on.plan('limits')} />}
      </div>
    </article>
  )
})

const Art = memo(({ a }: { a: ArtProps }) => <FindArt {...a} />)

/** «Лимит» — пока его на эту категорию нет. Подписан на стор сам: карточку лимит не перерисовывает. */
function LimitButton({ categoryId, onPress }: { categoryId: string; onPress: () => void }) {
  const say = useSay()
  const has = useStore((s) => (s.budgets[categoryId] ?? 0) > 0)
  if (has) return null
  return (
    <button
      type="button"
      className="find-limit press"
      onClick={() => {
        hapticTap()
        onPress()
      }}
    >
      {say('limit')}
    </button>
  )
}
