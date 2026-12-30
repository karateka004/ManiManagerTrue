import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import type { CatDelta } from '../../lib/overview'
import { same as alike, type BridgeStep } from '../../lib/insight-lab'
import { MASK } from '../../lib/clarity'
import { getCurrency, type Currency } from '../../lib/currencies'
import { formatMoney } from '../../lib/format'
import { useCatName } from '../../lib/i18n'
import { afterFrame } from '../../lib/afterFrame'
import { whenIdle } from '../../lib/idle'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'
import { useTabActive } from '../../lib/tabActive'
import { hapticSelect, hapticTap, tg } from '../../lib/telegram'
import { selectBridge } from '../../store/analytics'
import { useStore } from '../../store/transactions'
import { CategoryIcon } from '../icons/CategoryIcon'
import { isEarly, type BlockProps } from './block'
import { says } from './say'
import * as P from './orbsPhysics'
import './orbs.css'

const useSay = says({
  ru: {
    out: 'Куда ушло',
    in: 'Откуда пришло',
    more: 'Ещё {n}',
    less: 'Свернуть',
    fresh: 'новое',
    waits: 'ждёт',
    over: 'сверх лимита {sum}',
    near: 'до лимита {sum}',
    up: 'больше на {sum}',
    down: 'меньше на {sum}',
  },
  en: {
    out: 'Where it went',
    in: 'Where it came from',
    more: '{n} more',
    less: 'Show less',
    fresh: 'new',
    waits: 'due',
    over: '{sum} over limit',
    near: '{sum} to limit',
    up: 'up by {sum}',
    down: 'down by {sum}',
  },
})

/** Строк сразу; остальные — под «Ещё N». */
const ROWS = 5
/** Шаров всего: больше — хвост собран в один, последний. */
const ORBS = 9
const REST = '~rest'
const REST_COLOR = '#7F8780'
/** Лимит «почти»: столько от него уже потрачено. */
const NEAR = 0.85

type Kind = 'expense' | 'income'

/** «Куда ушло»: категории — шары, площадь — сумма; под ними строки с изменением в деньгах. */
export const OrbsBlock = memo(function OrbsBlock({ o, data, period, on }: BlockProps) {
  const say = useSay()
  const catName = useCatName()
  const [want, setWant] = useState<Kind>('expense')
  const [all, setAll] = useState(false)
  const budgets = useStore((s) => s.budgets)

  const both = o.categories.length > 0 && o.incomeCategories.length > 0
  const kind: Kind = both ? want : o.categories.length ? 'expense' : 'income'
  const list = kind === 'expense' ? o.categories : o.incomeCategories

  // Мост считается по периоду ленты, а не стора: блок может отставать от шапки на ступень.
  const bridge = useMemo(() => selectBridge(data.period === period ? data : { ...data, period }), [data, period])
  const steps = useMemo(() => (kind === 'expense' && bridge ? new Map(bridge.steps.map((s) => [s.categoryId, s])) : null), [kind, bridge])
  const monthly = kind === 'expense' && period.mode === 'month' && !o.complete

  const items = useMemo<Item[]>(() => {
    const cut = list.length > ORBS ? ORBS - 1 : list.length
    const out: Item[] = list.slice(0, cut).map((c) => ({ id: c.categoryId, amount: c.amount, color: c.color, icon: c.icon, name: catName(c.categoryId, c.name) }))
    const tail = list.slice(cut)
    if (tail.length) out.push({ id: REST, amount: tail.reduce((s, c) => s + c.amount, 0), color: REST_COLOR, icon: '', name: `+${tail.length}` })
    return out.filter((x) => x.amount > 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- say и catName меняются только с языком
  }, [list, say('out')])

  const pick = useRef((_id: string) => {})
  pick.current = (id) => {
    if (id === REST) {
      hapticSelect()
      setAll(true)
    } else {
      hapticTap()
      on.category(id)
    }
  }

  if (!list.length) return null
  const rows = all ? list : list.slice(0, ROWS)
  const hidden = list.length - ROWS

  const swap = (k: Kind) => {
    if (k === kind) return
    hapticSelect()
    setWant(k)
    setAll(false)
  }

  return (
    <section className="an-block" data-an="orbs">
      <h2 className="an-h orbs-h" style={both ? { fontSize: `min(22px, calc((100vw - 58px) / ${((ems(say('out')) + ems(say('in'))) * 0.9).toFixed(2)}))` } : undefined}>
        {both ? (
          (['expense', 'income'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={k === kind} onClick={() => swap(k)}>
              {say(k === 'expense' ? 'out' : 'in')}
            </button>
          ))
        ) : (
          <span>{say(kind === 'expense' ? 'out' : 'in')}</span>
        )}
      </h2>
      <Field items={items} pick={pick} />
      <div className="px-5 pt-3">
        {rows.map((c) => (
          <Row
            key={c.categoryId}
            c={c}
            name={catName(c.categoryId, c.name)}
            currency={o.currency}
            step={steps?.get(c.categoryId)}
            compared={steps !== null && period.mode !== 'day' && !isEarly(o)}
            limit={monthly ? (budgets[c.categoryId] ?? 0) : 0}
            onPick={pick}
          />
        ))}
        {hidden > 0 && (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => {
              hapticSelect()
              setAll((v) => !v)
            }}
            className="orbs-more press-soft"
          >
            <ChevronDown size={16} strokeWidth={2.8} aria-hidden className={all ? 'rotate-180' : ''} />
            {all ? say('less') : say('more', { n: hidden })}
          </button>
        )}
      </div>
    </section>
  )
})

/** До сотни — с копейками, если они есть: «0,60 €» не должно стать «1 €». */
const whole = (v: number) => (Math.abs(v) < 100 ? Math.round(v * 100) / 100 : Math.round(v))
/** Сумма без знака валюты: в столбце она и так одна. */
function bare(v: number, currency: Currency, compact = false) {
  const { symbol } = getCurrency(currency)
  return formatMoney(v, currency, { compact }).replace(symbol, '').trim()
}

interface RowProps {
  c: CatDelta
  name: string
  currency: Currency
  step: BridgeStep | undefined
  compared: boolean
  limit: number
  onPick: React.MutableRefObject<(id: string) => void>
}

const Row = memo(function Row({ c, name, currency, step, compared, limit, onPick }: RowProps) {
  const say = useSay()
  // По существу: платёж, сдвинувшийся на другие дни, — не подорожание и не экономия.
  const d = step ? step.delta - (step.shift ?? 0) : 0
  // «То же самое» — место остаётся пустым.
  const same = !step || alike(step.was + d, step.was) || whole(d) === 0
  const left = limit - c.amount
  const near = limit > 0 && c.amount >= limit * NEAR
  return (
    <button type="button" className="orbs-row" onClick={() => onPick.current(c.categoryId)}>
      <Mini color={c.color} icon={c.icon} />
      <span className="orbs-name" {...MASK}>
        {name}
        {near && (
          <small className={left < 0 ? 'an-t-up' : ''}>{say(left < 0 ? 'over' : 'near', { sum: formatMoney(whole(Math.abs(left)), currency) })}</small>
        )}
      </span>
      <b {...MASK}>{formatMoney(whole(c.amount), currency)}</b>
      {compared && (
        <span className="orbs-d" {...MASK}>
          {same ? (
            step?.waiting && say('waits')
          ) : step.fresh ? (
            say('fresh')
          ) : (
            <>
              <span aria-hidden className={d > 0 ? 'an-t-up' : 'an-t-ok'}>
                {(d > 0 ? '+' : '−') + bare(whole(Math.abs(d)), currency, Math.abs(d) >= 1e6)}
              </span>
              <span className="sr-only">{say(d > 0 ? 'up' : 'down', { sum: formatMoney(whole(Math.abs(d)), currency) })}</span>
            </>
          )}
        </span>
      )}
    </button>
  )
})

/** Тот же шар в строке: связь с кучей видна без слов. Один неподвижный рисунок. */
const Mini = memo(function Mini({ color, icon }: { color: string; icon: string }) {
  const paint = useMemo(() => P.paintOf(color), [color])
  const light = useLight(color, paint, P.TEXEL_ROW)
  return (
    <span className="orbs-mini" style={{ background: color, color: paint.mark }} aria-hidden>
      {light && <img src={light} alt="" decoding="sync" />}
      <CategoryIcon id={icon} size={16} strokeWidth={2.3} />
    </span>
  )
})

/* ---------- Поле ---------- */

interface Item {
  id: string
  amount: number
  color: string
  icon: string
  name: string
}
interface Orb extends Item {
  r: number
}

/** Поля страницы вокруг шаров и предел ширины (планшет, Telegram Desktop). */
const SIDE = 16
const WIDEST = 460
/** Воздух над кучей. */
const AIR = 4
/** Насколько куча может подняться над полем, пока её двигают: иначе шарам некуда расступиться. */
const ROOF = 84

const pageWidth = () => Math.min(WIDEST, document.documentElement.clientWidth - 2 * SIDE)

function Field({ items, pick }: { items: Item[]; pick: React.MutableRefObject<(id: string) => void> }) {
  const active = useTabActive()
  const [w, setW] = useState(pageWidth)
  const orbs = useMemo<Orb[]>(() => {
    const r = new Map(P.sizes(items, w).map((x) => [x.id, x.r]))
    return items.map((x) => ({ ...x, r: r.get(x.id)! }))
  }, [items, w])

  // Исчезнувшие категории остаются в разметке, пока сжимаются до нуля.
  const [view, setView] = useState<{ orbs: Orb[]; gone: Orb[] }>({ orbs, gone: [] })
  if (view.orbs !== orbs) {
    const ids = new Set(orbs.map((x) => x.id))
    setView({ orbs, gone: [...view.orbs, ...view.gone].filter((x) => !ids.has(x.id)) })
  }

  const field = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Stage | null>(null)
  const stage = (stageRef.current ??= new Stage(pick, () => setView((v) => (v.gone.length ? { ...v, gone: [] } : v))))

  useLayoutEffect(() => {
    stage.sync(field.current!, view.orbs, w)
  }, [stage, view.orbs, w])

  useEffect(() => stage.attach(field.current!, setW), [stage])
  useLayoutEffect(() => stage.setActive(active), [stage, active])

  return (
    <div className="orbs-wrap">
      <div ref={field} className="orbs" aria-hidden data-swipe-ignore data-clarity-mask="true" {...stage.touch}>
        {[...view.orbs, ...view.gone].map((x) => (
          <i key={x.id} className="orb-floor" data-floor={x.id} style={{ width: x.r * 1.9, '--c': x.color } as CSSProperties} />
        ))}
        {[...view.orbs, ...view.gone].map((x) => (
          <Ball key={x.id} orb={x} />
        ))}
      </div>
    </div>
  )
}

/** Один шар: картинка света, тень соседей, значок и имя. Место ему задаёт Stage. */
const Ball = memo(function Ball({ orb }: { orb: Orb }) {
  const { color, r, icon, name } = orb
  const paint = useMemo(() => P.paintOf(color), [color])
  const light = useLight(color, paint, P.TEXEL)
  const label = useMemo(() => fit(r, icon ? name : ''), [r, name, icon])

  return (
    <div className="orb" data-orb={orb.id} style={{ width: r * 2, height: r * 2, '--shade': paint.shade } as CSSProperties}>
      <div className="orb-body" style={{ background: color }}>
        {light && <img src={light} alt="" decoding="sync" />}
        <i className="orb-near" />
        <span className="orb-tag" style={{ color: paint.mark, '--lip': paint.lip } as CSSProperties}>
          {icon ? <CategoryIcon id={icon} size={label.mark} strokeWidth={label.stroke} /> : <b style={{ fontSize: r * 0.62 }}>{name}</b>}
          {label.name && (
            <span style={{ fontSize: label.name, color: paint.ink }}>{name}</span>
          )}
        </span>
      </div>
    </div>
  )
})

/** Готовые картинки: тот же цвет в другом периоде — та же картинка. */
const LIGHTS = new Map<string, string>()
let pen: CanvasRenderingContext2D | null = null

function lightOf(key: string, paint: P.Paint, n: number): string {
  let url = LIGHTS.get(key)
  if (url) return url
  pen ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const img = new ImageData(n, n)
  P.paint(img.data, paint, n)
  pen.canvas.width = pen.canvas.height = n
  pen.putImageData(img, 0, 0)
  url = pen.canvas.toDataURL()
  if (LIGHTS.size >= 80) LIGHTS.delete(LIGHTS.keys().next().value!)
  LIGHTS.set(key, url)
  return url
}

/** Кому ещё нарисовать свет: по нескольку за кадр. */
const queue = new Set<() => void>()
const paintNext = () => {
  const t = performance.now()
  for (const job of queue) {
    queue.delete(job)
    job()
    if (performance.now() - t > THINK) break
  }
  if (queue.size) afterFrame(paintNext)
}

/**
 * Свет на шаре — картинкой, не холстом: у браузера каждый холст — свой слой, и всё, что
 * поверх, — тоже. Пятнадцать шаров давали четыре десятка слоёв, и каждый кадр прокрутки
 * стоил втрое дороже. Рисуем следом за кадром: пока её нет, шар ровного цвета.
 */
function useLight(color: string, paint: P.Paint, n: number): string | undefined {
  const key = color + n
  const [made, setMade] = useState({ key, url: LIGHTS.get(key) })
  const url = LIGHTS.get(key) ?? (made.key === key ? made.url : undefined)
  useEffect(() => {
    if (url) return
    const job = () => setMade({ key, url: lightOf(key, paint, n) })
    if (!queue.size) afterFrame(paintNext)
    queue.add(job)
    return () => void queue.delete(job)
  }, [key, url, paint, n])
  return url
}

/** Ширина строки в долях кегля (Manrope 800): точнее не нужно, мерить DOM — дорого. */
function ems(s: string) {
  let w = 0
  for (const ch of s) w += /[\s.,’'·:ilIj1]/.test(ch) ? 0.3 : /[мшщжфюыМШЩЖФЮЫmwMW@]/.test(ch) ? 0.86 : /\p{Lu}/u.test(ch) ? 0.7 : 0.59
  return w
}

interface Label {
  mark: number
  stroke: number
  /** Кегль имени; нет — не поместилось, остаётся один значок. */
  name?: number
}

/** Значок растёт с шаром; имя — под ним, если входит целиком: длинному кегль чуть меньше, но не мельче 12. */
function fit(r: number, name: string): Label {
  const own = Math.min(17, Math.max(12, r * 0.2))
  for (let f = own; name && r >= 36 && f >= Math.max(12, own * 0.8); f -= 0.5) {
    const bottom = Math.max(P.NAME_AT.bottom * r, f * 1.7)
    const room = 2 * Math.min(P.NAME_AT.x * r, Math.sqrt(Math.max(0, (r * 0.86) ** 2 - bottom * bottom)))
    if (ems(name) * 0.95 * f <= room) return { mark: Math.round(r * 0.7), stroke: 2, name: f }
  }
  return { mark: Math.round(r * 0.98), stroke: r > 34 ? 2 : 2.2 }
}

/* ---------- Сцена ---------- */

/** think — куча нового периода считается, шары пока стоят, где стояли. */
type Mode = 'wait' | 'rest' | 'think' | 'play' | 'live'

interface Accel {
  x?: number
  y?: number
  z?: number
  start?: (p: { refresh_rate: number }, cb?: (ok: boolean) => void) => void
  stop?: (cb?: () => void) => void
}

/** Наклон слабее этого кучу не будит, px/с² (≈ 5° от прежнего). */
const WAKE = 230
/** Сколько считать за раз — кучу, свет на шарах, — мс. */
const THINK = 2
/** Дрожь руки: цель тяжести меняем только шагами. */
const STEADY = 45

interface Press {
  pointer: number
  id: string
  x: number
  y: number
  at: number
  touch: boolean
  left: number
  top: number
  /** Схвачен: ведём живую симуляцию. */
  grab: boolean
  trail: { x: number; y: number; t: number }[]
}

/**
 * Поле шаров вне React: считает укладку, проигрывает её готовыми кадрами
 * (Element.animate — едет композитор) и ведёт живую физику, пока палец держит шар
 * или телефон наклоняют. В покое не делает ничего.
 */
class Stage {
  private el: HTMLElement | null = null
  private nodes = new Map<string, { orb: HTMLElement; floor: HTMLElement; r: number }>()
  private orbs: Orb[] = []
  private w = 0
  private h = 0
  private balls: P.Ball[] = []
  /** Как куча лежала в последний раз: сюда вернём, если после руки не уложится. */
  private home: P.Ball[] = []
  private pile: P.Pile | null = null
  /** Начатый расчёт кучи: по попытке в простое. */
  private making: P.Making | null = null
  /** Период сменился, пока поле было за экраном: шары спрятаны, места досчитываются. */
  private stale = false
  private mode: Mode = 'wait'
  private anims: Animation[] = []
  private lead: Animation | null = null
  private raf = 0
  private world: P.World | null = null
  private press: Press | null = null
  private hold = 0
  private active = false
  private seen = false
  private near = false
  private stopIdle = () => {}
  /** Тяжесть: к чему идёт (наклон) и с какой куча улеглась. */
  private pull = { x: 0, y: P.GRAVITY }
  private laid = { x: 0, y: P.GRAVITY }
  private sign = 0
  private soft = { x: 0, y: 0, n: 0 }
  private sensing = false

  constructor(
    private pick: { current: (id: string) => void },
    private onSettled: () => void,
  ) {}

  private get calm() {
    return reducedMotion() || isLowEnd() || !this.el?.animate
  }

  /* ---- Данные ---- */

  sync(el: HTMLElement, orbs: Orb[], w: number) {
    const first = !this.el
    this.el = el
    const wide = this.w !== w
    if (!first && !wide && orbs === this.orbs) return
    this.orbs = orbs
    this.w = w
    this.collect()
    if (this.mode === 'wait') {
      // Ещё не показывали: место держим сразу, саму кучу складываем в простое.
      this.forget()
      this.onSettled()
      this.setHeight(P.guessHeight(orbs, w) + AIR)
      if (this.calm) return this.place()
      el.dataset.wait = ''
      this.make()
      return
    }
    if (wide || this.calm || !this.near || !this.active || !this.balls.length) {
      this.halt()
      this.forget()
      if (wide || this.calm || this.near) return this.place()
      // За экраном спешить некуда: укладываем в простое, а подъедет раньше — досчитает place().
      this.stale = true
      el.dataset.wait = ''
      this.make(() => this.place())
      return
    }
    // Смена периода: от того, что на экране сейчас, — к новой куче. Попытки — по кадрам,
    // шары в это время стоят на первом кадре будущего движения.
    const from = this.now()
    this.halt()
    this.balls = from
    this.mode = 'think'
    this.contacts(false)
    for (const [id, node] of this.nodes) {
      const b = from.find((x) => x.id === id)
      if (b) this.put(node, b.x, b.y, b.r)
      node.orb.style.visibility = node.floor.style.visibility = b ? '' : 'hidden'
    }
    const make = P.changing(from, orbs, w)
    const frame = () => {
      const t = performance.now()
      let pile = make()
      while (!pile && performance.now() - t < THINK) pile = make()
      if (!pile) return void (this.raf = requestAnimationFrame(frame))
      const old = this.h
      this.laid = { x: 0, y: P.GRAVITY }
      this.setHeight(Math.max(pile.height, P.guessHeight(orbs, w)) + AIR)
      // Высота поля другая, а шары на экране остаются, где были: сдвигаем их относительно пола.
      if (this.h !== old) for (let i = 0; i < pile.take.n; i++) shift(pile.take, i, old - this.h)
      this.play(pile)
    }
    this.raf = requestAnimationFrame(frame)
  }

  /** Прежняя куча и начатый расчёт больше не нужны. */
  private forget() {
    this.stopIdle()
    this.pile = this.making = null
  }

  /** Складывать кучу в простое, по нескольку попыток за раз. */
  private make(then?: () => void) {
    const making = (this.making = P.dropping(this.orbs, this.w))
    const go = () => {
      this.stopIdle = whenIdle(() => {
        const t = performance.now()
        let pile = making()
        while (!pile && performance.now() - t < THINK) pile = making()
        if (!pile) return go()
        this.accept(pile)
        then?.()
      })
    }
    go()
  }

  private accept(pile: P.Pile) {
    this.making = null
    this.pile = pile
    this.setHeight(pile.height + AIR)
  }

  private collect() {
    const el = this.el!
    this.nodes.clear()
    for (const orb of el.querySelectorAll<HTMLElement>('[data-orb]')) {
      const id = orb.dataset.orb!
      const floor = el.querySelector<HTMLElement>(`[data-floor="${CSS.escape(id)}"]`)!
      this.nodes.set(id, { orb, floor, r: parseFloat(orb.style.width) / 2 })
    }
  }

  private prepare() {
    this.stopIdle()
    if (!this.pile) this.accept(P.finish(this.making ?? P.dropping(this.orbs, this.w)))
    return this.pile!
  }

  /** Потолок: чуть выше поля, до самого заголовка, — иначе при наклоне куче некуда катиться. */
  private get lid() {
    return -this.h - 12
  }

  private setHeight(h: number) {
    this.h = Math.round(h)
    this.el!.style.height = this.h + 'px'
  }

  /** Сразу уложенные. */
  private place() {
    const pile = this.prepare()
    this.pile = null
    this.stale = false
    this.balls = pile.balls
    this.laid = { x: 0, y: P.GRAVITY }
    delete this.el!.dataset.wait
    this.rest()
  }

  /* ---- Движение ---- */

  /** Где шары на экране в этот миг. */
  private now(): P.Ball[] {
    const { pile, lead } = this
    if (this.mode !== 'play' || !pile || !lead) return this.balls.map((b) => ({ ...b }))
    const t = Number(lead.currentTime ?? 0) / 1000
    return pile.balls.map((b, i) => ({ ...b, ...P.at(pile.take, i, t), at: 0, in: true })).filter((b) => b.to > 0 || b.r > 1)
  }

  private halt() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    for (const a of this.anims) a.cancel()
    this.anims = []
    this.lead = null
    this.world = null
    this.el!.removeAttribute('data-live')
    // Новые шары прятались, пока считалась куча.
    for (const { orb, floor } of this.nodes.values()) orb.style.visibility = floor.style.visibility = ''
  }

  private play(pile: P.Pile) {
    this.halt()
    this.pile = pile
    this.balls = pile.balls.filter((b) => b.to > 0)
    this.home = this.balls.map((b) => ({ ...b }))
    this.mode = 'play'
    this.contacts(false)
    const { take } = pile
    const ms = ((take.frames - 1) / P.FPS) * 1000
    pile.balls.forEach((b, i) => {
      const node = this.nodes.get(b.id)
      if (!node) return
      this.put(node, b.x, b.y, b.to || 0)
      const keys: Keyframe[] = []
      const under: Keyframe[] = []
      for (const f of P.keep(take, i)) {
        const o = (f * take.n + i) * 3
        const [x, y, r] = [take.data[o], take.data[o + 1], take.data[o + 2]]
        const offset = f / (take.frames - 1)
        keys.push({ offset, transform: this.at(node, x, y, r) })
        under.push({ offset, ...this.under(node, x, y, r) })
      }
      const a = node.orb.animate(keys, { duration: ms, easing: 'linear', fill: 'backwards' })
      this.lead ??= a
      this.anims.push(a, node.floor.animate(under, { duration: ms, easing: 'linear', fill: 'backwards' }))
      if (b.at > 0) this.anims.push(node.orb.animate([{ opacity: 0 }, { opacity: 1 }], { delay: b.at * 1000, duration: 130, fill: 'backwards' }))
    })
    const lead = this.lead
    if (!lead) return this.rest()
    lead.onfinish = () => {
      if (this.lead !== lead) return
      this.halt()
      this.rest()
      this.lean()
    }
  }

  /** Покой: места — в стилях, тени соседей — на месте, ни одного кадра. */
  private rest() {
    this.mode = 'rest'
    this.home = this.balls.map((b) => ({ ...b }))
    for (const b of this.balls) {
      // Полпикселя: подписи после остановки резкие.
      b.x = Math.round(b.x * 2) / 2
      b.y = Math.round(b.y * 2) / 2
      const node = this.nodes.get(b.id)
      if (node) this.put(node, b.x, b.y, b.r)
    }
    this.contacts(true)
    this.onSettled()
  }

  private at(node: { r: number }, x: number, y: number, r: number) {
    const k = r / node.r
    return `translate(${(x - node.r).toFixed(2)}px,${(this.h + y - node.r).toFixed(2)}px)${Math.abs(k - 1) < 0.002 ? '' : ` scale(${Math.max(0.001, k).toFixed(3)})`}`
  }

  /** Тень на полу: чем выше шар, тем она шире и бледнее. */
  private under(node: { r: number }, x: number, y: number, r: number) {
    const up = Math.max(0, -y - r) / (r + 60)
    return {
      transform: `translate(${(x - node.r * 0.95).toFixed(1)}px,0) scale(${((r / node.r) * (0.8 + 0.5 * Math.min(1, up))).toFixed(3)})`,
      opacity: +Math.max(0, 1 - up * 1.35).toFixed(3),
    }
  }

  private put(node: { orb: HTMLElement; floor: HTMLElement; r: number }, x: number, y: number, r: number) {
    node.orb.style.transform = this.at(node, x, y, r)
    const u = this.under(node, x, y, r)
    node.floor.style.transform = u.transform
    node.floor.style.opacity = String(u.opacity)
  }

  /**
   * Тень соседа и его отсвет в точке касания: лёгкое потемнение у самого контакта и
   * капля чужого цвета вокруг. Сосед со стороны света заслоняет его — от него тень
   * гуще. Рисуются один раз, когда куча улеглась.
   */
  private contacts(on: boolean) {
    this.el!.toggleAttribute('data-still', on)
    if (!on) return
    const { balls } = this
    for (const b of balls) {
      const near = this.nodes.get(b.id)?.orb.querySelector<HTMLElement>('.orb-near')
      if (!near) continue
      const bg: string[] = []
      const spot = (nx: number, ny: number, size: number, tint: string | null, k: number) => {
        const p = `${(50 + 50 * nx).toFixed(1)}% ${(50 + 50 * ny).toFixed(1)}%`
        const a = (v: number) => (v * k).toFixed(3)
        bg.push(`radial-gradient(circle ${(size * 0.9).toFixed(0)}px at ${p}, rgb(var(--shade) / ${a(0.36)}), rgb(var(--shade) / ${a(0.17)}) 26%, rgb(var(--shade) / ${a(0.055)}) 60%, rgb(var(--shade) / 0))`)
        if (tint) bg.push(`radial-gradient(circle ${(size * 0.6).toFixed(0)}px at ${p}, ${tint}2b, ${tint}00)`)
      }
      for (const q of balls) {
        if (q === b) continue
        const dx = q.x - b.x
        const dy = q.y - b.y
        const d = Math.hypot(dx, dy)
        if (d - b.r - q.r > 5) continue
        const color = this.orbs.find((x) => x.id === q.id)?.color
        spot(dx / d, dy / d, Math.min(b.r, q.r), color && /^#[0-9a-f]{6}$/i.test(color) ? color : null, 0.7 + 0.45 * Math.max(0, (-dx * 0.55 - dy * 0.83) / d))
      }
      if (-b.y - b.r < 3) spot(0, 1, b.r * 0.9, null, 0.8)
      near.style.background = bg.join(',')
    }
  }

  /* ---- Живая физика ---- */

  private wake() {
    if (this.mode === 'live') return
    const balls = this.now().filter((b) => b.to > 0)
    this.halt()
    this.onSettled()
    this.balls = balls
    this.mode = 'live'
    // Слои — только пока шары ведут живьём: в покое два десятка слоёв замедляли бы прокрутку страницы.
    this.el!.setAttribute('data-live', '')
    this.contacts(false)
    this.world = { balls, w: this.w, gx: this.laid.x, gy: this.laid.y, held: null, top: Math.min(this.lid, ...balls.map((b) => b.y - b.r)), lid: this.lid, t: 0 }
    let last = 0
    let rest = 0
    let calm = 0
    const frame = (time: number) => {
      const world = this.world
      if (!world) return
      this.raf = requestAnimationFrame(frame)
      rest += last ? Math.min(0.04, (time - last) / 1000) : 1 / P.FPS
      last = time
      const subs = Math.floor(rest / P.H)
      if (subs < 1) return
      rest -= subs * P.H
      const soft = Math.min(1, subs * 0.05)
      world.gx += (this.pull.x - world.gx) * soft
      world.gy += (this.pull.y - world.gy) * soft
      const v = P.step(world, 0, subs)
      for (const b of balls) {
        const node = this.nodes.get(b.id)
        if (node) this.put(node, b.x, b.y, b.r)
      }
      calm = !world.held && v < 9 && world.top === world.lid && Math.abs(this.pull.x - world.gx) < STEADY ? calm + subs : 0
      if (calm > 60) this.sleep()
    }
    this.raf = requestAnimationFrame(frame)
  }

  /** Всё улеглось: кадры останавливаем до следующего пальца или наклона. */
  private sleep() {
    const world = this.world
    if (!world) return
    this.laid = { x: world.gx, y: world.gy }
    // Ушли с экрана с шаром в руке: куча ещё выше поля — укладываем без показа.
    if (world.top !== this.lid) this.balls = P.release(world, -this.lid, this.home).balls
    else P.calmDown(world)
    this.halt()
    this.rest()
  }

  /** Отпустили: остаток пути считаем вперёд и отдаём композитору. */
  private release() {
    const world = this.world
    if (!world) return
    world.held = null
    this.laid = { ...this.pull }
    world.gx = this.pull.x
    world.gy = this.pull.y
    this.play(P.release(world, -this.lid, this.home))
  }

  /* ---- Палец ---- */

  touch = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (this.press || e.button > 0 || this.mode === 'wait' || this.mode === 'think') return
      const box = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - box.left
      const y = e.clientY - box.top - this.h
      // Ближайший под пальцем; мелкому прощаем промах на 6 px.
      let hit: P.Ball | null = null
      let best = 6
      for (const b of this.now()) {
        const d = Math.hypot(b.x - x, b.y - y) - b.r
        if (d < best) [best, hit] = [d, b]
      }
      if (!hit) return
      this.press = { pointer: e.pointerId, id: hit.id, x: e.clientX, y: e.clientY, at: e.timeStamp, touch: e.pointerType === 'touch', left: box.left, top: box.top, grab: false, trail: [] }
      this.nodes.get(hit.id)?.orb.setAttribute('data-on', '')
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* старый движок без захвата — ведём как есть */
      }
      // Подержал — шар в руке, дальше его ведут и вверх: страница уже не прокрутится.
      clearTimeout(this.hold)
      this.hold = window.setTimeout(() => this.grab(), 240)
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const p = this.press
      if (!p || e.pointerId !== p.pointer) return
      const dx = e.clientX - p.x
      const dy = e.clientY - p.y
      if (!p.grab) {
        // Вверх-вниз — это прокрутка страницы, вбок — наш шар.
        if (p.touch && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) return clearTimeout(this.hold)
        if (Math.abs(dx) < 6 && (p.touch || Math.abs(dy) < 6)) return
        this.grab()
      }
      p.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp })
      if (p.trail.length > 8) p.trail.shift()
      this.steer(p, e.clientX, e.clientY)
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const p = this.press
      if (!p || e.pointerId !== p.pointer) return
      this.drop()
      if (!p.grab) {
        if (e.timeStamp - p.at < 500 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10) this.pick.current(p.id)
        return
      }
      // Бросок: скорость последних 80 мс.
      const from = p.trail.find((q) => e.timeStamp - q.t < 80)
      const ball = this.world?.balls.find((b) => b.id === p.id)
      if (ball && from && e.timeStamp - from.t > 8) {
        const s = 1000 / (e.timeStamp - from.t)
        ball.vx = (e.clientX - from.x) * s
        ball.vy = (e.clientY - from.y) * s
      } else if (ball) ball.vx = ball.vy = 0
      this.release()
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
      const p = this.press
      if (!p || e.pointerId !== p.pointer) return
      this.drop()
      if (p.grab) this.release()
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }

  private grab() {
    const p = this.press
    if (!p || p.grab) return
    clearTimeout(this.hold)
    p.grab = true
    hapticSelect()
    this.nodes.get(p.id)?.orb.setAttribute('data-on', 'grab')
    this.wake()
    const last = p.trail[p.trail.length - 1]
    this.steer(p, last?.x ?? p.x, last?.y ?? p.y)
  }

  private steer(p: Press, cx: number, cy: number) {
    const world = this.world
    const r = this.nodes.get(p.id)?.r ?? 0
    if (!world) return
    const x = Math.min(this.w - r, Math.max(r, cx - p.left))
    const y = Math.min(-r, Math.max(-this.h - 20 + r, cy - p.top - this.h))
    world.held = { id: p.id, x, y }
    world.lid = -this.h - ROOF
  }

  private drop() {
    clearTimeout(this.hold)
    if (this.press) this.nodes.get(this.press.id)?.orb.removeAttribute('data-on')
    this.press = null
  }

  /* ---- Показ, наклон ---- */

  attach(el: HTMLElement, setW: (w: number) => void) {
    const io =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (list) => {
              const e = list[list.length - 1]
              this.near = e.isIntersecting
              this.seen = e.intersectionRatio >= 0.35 || e.intersectionRect.height > innerHeight * 0.5
              this.update()
            },
            { threshold: [0, 0.35, 0.7] },
          )
    if (io) io.observe(el)
    else {
      this.near = this.seen = true
      this.update()
    }
    // Ширину меряем только наблюдателем: первая — по ширине окна, она почти всегда верна.
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(([e]) => e.contentRect.width > 0 && setW(Math.round(e.contentRect.width)))
    ro?.observe(el)
    // Схваченный шар ведут и вверх: пока он в руке, страница стоит.
    const stay = (e: TouchEvent) => this.press?.grab && e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', stay, { passive: false })
    const update = () => this.update()
    document.addEventListener('visibilitychange', update)
    return () => {
      io?.disconnect()
      ro?.disconnect()
      el.removeEventListener('touchmove', stay)
      document.removeEventListener('visibilitychange', update)
      this.stopIdle()
      clearTimeout(this.hold)
      this.active = false
      this.sense(false)
      this.halt()
    }
  }

  setActive(active: boolean) {
    // Вкладку открыли: где прокрутка, поле ещё не знает — к первому кадру шары на местах.
    if (active && !this.active && this.stale) this.place()
    this.active = active
    this.update()
  }

  private update() {
    const on = this.active && this.near && !document.hidden
    if (on && this.stale) this.place()
    if (on && this.seen && this.mode === 'wait') {
      const pile = this.prepare()
      delete this.el!.dataset.wait
      this.play(pile)
    }
    if (!on && this.mode === 'live') {
      this.drop()
      this.sleep()
    }
    this.sense(on && this.mode !== 'wait' && !this.calm)
  }

  private get accel(): Accel | undefined {
    return (tg.webApp as unknown as { Accelerometer?: Accel } | null)?.Accelerometer
  }

  private sense(on: boolean) {
    if (on === this.sensing) return
    const wa = tg.webApp
    const a = this.accel
    if (!wa || !a?.start || !wa.isVersionAtLeast?.('8.0')) return
    this.sensing = on
    try {
      if (on) {
        this.sign = 0
        this.soft = { x: 0, y: 0, n: 0 }
        wa.onEvent('accelerometerChanged', this.onAccel)
        a.start({ refresh_rate: 40 })
      } else {
        wa.offEvent('accelerometerChanged', this.onAccel)
        a.stop?.()
      }
    } catch {
      /* датчика нет — шары просто лежат */
    }
  }

  private onAccel = () => {
    const a = this.accel
    const x = Number(a?.x)
    const y = Number(a?.y)
    const z = Number(a?.z)
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const { soft } = this
    const k = soft.n < 4 ? 1 / (soft.n + 1) : 0.28
    soft.x += (x - soft.x) * k
    soft.y += (y - soft.y) * k
    soft.n++
    if (soft.n < 4) return
    // iOS отдаёт саму тяжесть, Android — опору, противоположную ей. Телефон держат
    // экраном к себе, верхом вверх: по первым отсчётам видно, где у датчика низ.
    if (!this.sign) {
      const down = Math.abs(soft.y) > 2.5 ? soft.y : Number.isFinite(z) && Math.abs(z) > 6 ? z : 0
      if (!down) return
      this.sign = down < 0 ? 1 : -1
    }
    const side = Math.max(-0.75, Math.min(0.75, ((this.sign * soft.x) / 9.81) * 1.25))
    const gx = side * P.GRAVITY
    if (Math.abs(gx - this.pull.x) < STEADY) return
    // Телефон лежит плашмя — вниз по экрану всё равно тянет: куча не разлетается.
    this.pull = { x: gx, y: P.GRAVITY * Math.max(0.62, Math.sqrt(1 - side * side)) }
    this.lean()
  }

  /** Наклонили заметно — куча просыпается. */
  private lean() {
    if (this.mode === 'rest' && this.sensing && Math.abs(this.pull.x - this.laid.x) > WAKE) this.wake()
  }
}

/** Начало записи движения сдвинуть по высоте, к концу сойдясь с нею. */
function shift(take: P.Take, i: number, dy: number) {
  const n = Math.min(take.frames, 14)
  for (let f = 0; f < n; f++) take.data[(f * take.n + i) * 3 + 1] += dy * (1 - f / n) ** 2
}
