import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowUpToLine, ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { BottomSheet } from '../ui/BottomSheet'
import { Odometer } from '../ui/Odometer'
import { Reveal } from '../ui/Reveal'
import { SegTrack } from '../ui/SegTrack'
import { MOTION, pressIn, reducedMotion, speed, spring, type Move, type MoveId } from '../../lib/motion'
import { canBounce } from '../../lib/motionCss'
import { BASE, IDS, LIMITS, PRESETS, REACH, apply, onSaveMotion, patch, read, save, type Saved, type Table } from '../../lib/motionLab'
import { PREVIEW } from '../../lib/owner'
import { replay } from '../../lib/replay'
import { showToast } from '../../lib/toast'
import '../../styles/motion-lab.css'

/**
 * «Мастерская движения» — пульт плавности: крутишь ползунок, и живое приложение
 * сразу двигается по-новому. Видят владелец (Настройки → внизу) и все в сборке
 * для предпросмотра (кнопка слева над панелью вкладок). Только по-русски.
 *
 * Меняет таблицу lib/motion на ходу (lib/motionLab). «Сохранить» кладёт её в
 * localStorage и шлёт событие окна `koshel:motion-save`; кто-то снаружи может
 * ответить `koshel:motion-saved` { ok }. Перенести накрученное в приложение —
 * scripts/motion-css.mjs --bake.
 */
export { onSaveMotion }

const NAMES: Record<MoveId, string> = {
  sheetIn: 'Шторка: вход',
  sheetOut: 'Шторка: уход',
  sheetBack: 'Шторка: возврат',
  tab: 'Вкладки',
  deep: 'Экран вглубь',
  back: 'Экран назад',
  swipe: 'Листание',
  capsule: 'Капля панели',
  press: 'Нажатие',
  rise: 'Каскад',
  toast: 'Тост',
  odo: 'Цифры',
  fold: 'Складки',
  pill: 'Переключатель',
}
/** Чего на экране может не быть — показываем сценкой. */
const STAGED: MoveId[] = ['press', 'rise', 'odo', 'fold', 'pill']
const RATES = [1, 4, 10]
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms))

let host: HTMLElement | null = null
let show: ((open: boolean) => void) | null = null
/** Какой набор сейчас стоит в приложении. */
let current = 'Как было'

/** Поднять мастерскую: сохранённые настройки — сразу, кнопка — в предпросмотре. */
export function startLab() {
  if (host) return
  const saved = read()
  if (saved) {
    apply(saved.moves)
    current = saved.preset
  }
  host = document.body.appendChild(document.createElement('div'))
  createRoot(host).render(<Lab />)
}

export function openLab() {
  startLab()
  // Первый раз корень ещё не отрисован — открываем следующей задачей.
  setTimeout(() => show?.(true), show ? 0 : 60)
}

function Lab() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    show = setOpen
    return () => { show = null }
  }, [])
  return (
    <>
      {PREVIEW && !open && (
        <button className="mlab-open press" onClick={() => setOpen(true)} aria-label="Мастерская движения">
          <SlidersHorizontal size={20} />
        </button>
      )}
      {open && <Panel onClose={() => setOpen(false)} />}
    </>
  )
}

function Panel({ onClose }: { onClose: () => void }) {
  const [mine, setMine] = useState<Table>(() => structuredClone(MOTION))
  const [preset, setPreset] = useState(current)
  const [was, setWas] = useState(false)
  const [id, setId] = useState<MoveId>('sheetIn')
  const [rate, setRate] = useState(1)
  const [top, setTop] = useState(false)
  const [small, setSmall] = useState(false)
  const [away, setAway] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [note, setNote] = useState('')
  const [json, setJson] = useState('')
  const [beat, setBeat] = useState(0)
  const [low] = useState(reducedMotion)
  const run = useRef(0)
  const fps = useFps()

  const m = (was ? BASE : mine)[id]
  const put = (t: Table, name: string, hush = false) => {
    setMine(t)
    setPreset(name)
    current = name
    setWas(false)
    apply(t, 1 / rate)
    if (!hush) setNote('')
  }
  const turn = (p: Partial<Move>) => put({ ...mine, [id]: patch(id, mine[id], p) }, 'Своё')

  /** Показать движение на живом приложении. */
  const play = async (what = id) => {
    const me = ++run.current
    const stale = () => me !== run.current
    const k = 1 / speed.rate
    const len = MOTION[what].ms * k
    fps.reset()
    setAway(true)
    if (sheet && !what.startsWith('sheet')) setSheet(false)
    const page = () => document.querySelector<HTMLElement>('.tab-panel:not([data-off])')
    try {
      if (what === 'sheetIn' || what === 'sheetOut' || what === 'sheetBack') {
        if (what === 'sheetIn' && sheet) {
          setSheet(false)
          await nap(MOTION.sheetOut.ms * k + 80)
          if (stale()) return
        }
        if (!sheet || what === 'sheetIn') {
          setSheet(true)
          await nap(MOTION.sheetIn.ms * k + (what === 'sheetIn' ? 700 : 250))
        }
        if (stale()) return
        if (what === 'sheetBack') await tug()
        if (stale()) return
        if (what === 'sheetBack') await nap(len + 600)
        if (stale()) return
        setSheet(false)
        await nap(MOTION.sheetOut.ms * k + 100)
      } else if (what === 'tab' || what === 'capsule') {
        const to = document.querySelector('[data-tab-key="analytics"][aria-current]') ? 'home' : 'analytics'
        document.querySelector<HTMLElement>(`[data-tour="tab-${to}"]`)?.click()
        await nap(Math.max(len, 700 * k))
      } else if (what === 'deep' || what === 'back') {
        const el = page()
        const cls = what === 'deep' ? 'tab-in-deep' : 'tab-in-back'
        if (el) {
          replay(el, cls)
          await nap(len + 80)
          el.classList.remove(cls)
        }
      } else if (what === 'swipe') {
        await flick(page())
        await nap(len + 120)
      } else if (what === 'toast') {
        showToast({ icon: 'check', text: 'Так появляется тост', duration: len + 1200 })
        await nap(len + 500)
      } else {
        setBeat((b) => b + 1)
        await nap(len + 350)
      }
    } finally {
      if (!stale()) setAway(false)
    }
  }
  const playRef = useRef(play)
  playRef.current = play
  useEffect(() => () => { run.current++ }, [])

  const pick = (next: MoveId) => {
    setId(next)
    setTimeout(() => void playRef.current(next), 30)
  }
  // Закрыли — замедление и «Было» снимаем, накрученное остаётся.
  const shut = () => {
    apply(mine, 1)
    onClose()
  }
  const again = () => setTimeout(() => void playRef.current(), 30)

  const out = (): Saved => ({ v: 1, preset, moves: mine })
  const text = () => JSON.stringify(out())
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text())
      setNote('Скопировано')
      setJson('')
    } catch {
      // Во встроенном окне буфер закрыт — отдаём текст, его можно выделить.
      setNote('Буфер закрыт: выдели текст и скопируй')
      setJson(text())
    }
  }
  useEffect(() => {
    const on = (e: Event) => {
      const ok = (e as CustomEvent<{ ok?: boolean }>).detail?.ok === true
      setNote(ok ? 'Отправлено' : 'Не отправилось. Скопируй настройки')
    }
    addEventListener('koshel:motion-saved', on)
    return () => removeEventListener('koshel:motion-saved', on)
  }, [])

  const slider = (f: 'ms' | 'k' | 'b' | 's' | 'd', label: string, value: number, show: string, max: number, min: number, step: number) => (
    <label className="mlab-slider" key={f}>
      <span>
        {label}
        <b>{show}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        data-lab={f}
        onChange={(e) => turn({ [f]: Number(e.target.value) })}
        onPointerUp={again}
        onKeyUp={again}
      />
    </label>
  )
  const reach = REACH[id]
  const pct = (v: number) => `${Math.round(v * 100)} %`
  const side = top ? 'at-top' : 'at-bottom'

  return (
    <>
      <BottomSheet open={sheet} onClose={() => setSheet(false)} z={70} title="Проверка шторки">
        <DemoSheet />
      </BottomSheet>
      {STAGED.includes(id) && <Stage id={id} beat={beat} side={side} />}
      <div className={`mlab ${side} ${away ? 'is-away' : ''}`} role="region" aria-label="Мастерская движения" data-motion-lab onPointerDown={() => setAway(false)}>
        <div className="mlab-head">
          <div className="mlab-title">
            Мастерская движения
            <span className="mlab-fps" ref={fps.ref}>считаю кадры</span>
          </div>
          <button className="mlab-round" onClick={() => setTop(!top)} aria-label={top ? 'Панель вниз' : 'Панель вверх'}>
            {top ? <ArrowDownToLine size={17} /> : <ArrowUpToLine size={17} />}
          </button>
          <button className="mlab-round" onClick={() => setSmall(!small)} aria-label={small ? 'Развернуть' : 'Свернуть'}>
            {small !== top ? <ChevronUp size={19} /> : <ChevronDown size={19} />}
          </button>
          <button className="mlab-round" onClick={shut} aria-label="Закрыть мастерскую">
            <X size={18} />
          </button>
        </div>
        {low && <p className="mlab-note">На телефоне включено «Уменьшение движения»: анимации приложения выключены.</p>}

        {!small && (
          <>
            <div className="mlab-row" role="group" aria-label="Что настраиваем">
              {IDS.map((x) => (
                <button key={x} className={`mlab-chip ${x === id ? 'on' : ''}`} data-move={x} onClick={() => pick(x)}>
                  {NAMES[x]}
                </button>
              ))}
            </div>
            <div className="mlab-grid">
              {slider('ms', 'Длительность', m.ms, `${m.ms} мс`, LIMITS.ms[1], LIMITS.ms[0], 10)}
              {slider('k', 'Упругость', m.k, String(m.k).replace('.', ','), LIMITS.k[1], LIMITS.k[0], 0.25)}
              {canBounce(id) && slider('b', 'Перелёт', m.b ?? 0, pct(m.b ?? 0), LIMITS.b[1], LIMITS.b[0], 0.01)}
              {slider('s', 'Резкость старта', m.s ?? 0, pct(m.s ?? 0), LIMITS.s[1], LIMITS.s[0], 0.05)}
              {reach && slider('d', reach.label, m.d ?? 0, reach.show(m.d ?? 0), reach.max, 0, reach.step)}
              <Curve now={m} base={BASE[id]}>
                <button className="mlab-round" onClick={() => { put({ ...mine, [id]: { ...BASE[id] } }, 'Своё'); again() }} aria-label="Вернуть это движение">
                  <RotateCcw size={16} />
                </button>
              </Curve>
            </div>
          </>
        )}

        <div className="mlab-actions">
          <button className="mlab-go" onClick={() => void play()}>Повторить</button>
          <div className="mlab-seg" role="group" aria-label="Сравнить">
            {[true, false].map((v) => (
              <button key={String(v)} className={was === v ? 'on' : ''} aria-pressed={was === v} onClick={() => { setWas(v); apply(v ? BASE : mine, 1 / rate); again() }}>
                {v ? 'Было' : 'Стало'}
              </button>
            ))}
          </div>
          <div className="mlab-seg" role="group" aria-label="Замедлить">
            {RATES.map((r) => (
              <button key={r} className={rate === r ? 'on' : ''} aria-pressed={rate === r} aria-label={r === 1 ? 'Обычная скорость' : `Медленнее в ${r} раз${r === 4 ? 'а' : ''}`} onClick={() => { setRate(r); apply(was ? BASE : mine, 1 / r); again() }}>
                {r === 1 ? '×1' : `÷${r}`}
              </button>
            ))}
          </div>
        </div>

        {!small && (
          <>
            <div className="mlab-row" role="group" aria-label="Готовые наборы">
              {[{ name: 'Как было', make: () => structuredClone(BASE) }, ...PRESETS].map((p) => (
                <button key={p.name} className={`mlab-chip ${preset === p.name ? 'on' : ''}`} onClick={() => { put(p.make(), p.name); again() }}>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="mlab-actions">
              <button className="mlab-chip" style={{ flex: 1 }} onClick={() => void copy()}>Скопировать</button>
              <button className="mlab-go" onClick={() => { setJson(''); setNote('Сохранено на этом телефоне'); if (!save(out())) setNote('Память закрыта. Скопируй настройки') }}>
                Сохранить
              </button>
            </div>
            {note && <p className="mlab-note" role="status">{note}</p>}
            {json && <textarea className="mlab-json" readOnly value={json} aria-label="Настройки движения" onFocus={(e) => e.target.select()} />}
          </>
        )}
      </div>
    </>
  )
}

/** Кривая хода: было — бледная, стало — белая. */
function Curve({ now, base, children }: { now: Move; base: Move; children: ReactNode }) {
  const [a, b] = useMemo(() => {
    const max = Math.max(now.ms, base.ms)
    const line = (m: Move) => {
      const at = spring(m)
      return Array.from({ length: 41 }, (_, i) => {
        const u = (i / 40) * (m.ms / max)
        return `${i ? 'L' : 'M'}${(u * 92).toFixed(1)} ${(44 - at(i / 40) * 34).toFixed(1)}`
      }).join('')
    }
    return [line(base), line(now)]
  }, [now, base])
  return (
    <div className="mlab-curve">
      <svg viewBox="0 0 92 48" fill="none" aria-hidden>
        <path d="M0 10H92" stroke="rgb(255 255 255 / .16)" strokeDasharray="2 3" />
        <path d={a} stroke="rgb(255 255 255 / .34)" strokeWidth="1.5" />
        <path d={b} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {children}
    </div>
  )
}

function DemoSheet() {
  return (
    <div className="px-5 pb-4">
      <p className="text-[15px] leading-relaxed text-ink-subtle">Потяни лист за любое место, брось вниз или поймай на лету.</p>
      {['Кофе с собой', 'Продукты', 'Такси до работы', 'Кино', 'Обед', 'Аптека'].map((s, i) => (
        <div key={s} className="flex justify-between border-t border-hairline py-3.5 text-[15px] font-semibold text-ink first-of-type:border-t-0">
          <span>{s}</span>
          <span className="tabular-nums text-ink-muted">−{(i + 2) * 130}</span>
        </div>
      ))}
    </div>
  )
}

function Stage({ id, beat, side }: { id: MoveId; beat: number; side: string }) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (id !== 'press' || !beat || !btn.current) return
    const up = pressIn(btn.current)
    const t = setTimeout(up, 110 / speed.rate)
    return () => clearTimeout(t)
  }, [beat, id])
  const odd = beat % 2 === 1
  return (
    <div className={`mlab-stage ${side} rounded-3xl bg-surface-raised p-4 shadow-raised dark:shadow-raised-dark`} data-lab-stage={id}>
      {id === 'press' && (
        <button ref={btn} className="press h-14 w-full rounded-full bg-brand-500 text-base font-bold text-white">Нажми и ты</button>
      )}
      {id === 'rise' && (
        <div key={beat} className="stagger flex flex-col gap-2">
          {[78, 60, 70, 52, 64].map((w) => (
            <div key={w} className="h-9 rounded-2xl bg-surface-sunken" style={{ width: `${w + 22}%` }} />
          ))}
        </div>
      )}
      {id === 'odo' && (
        <div className="text-center text-[34px] font-extrabold tabular-nums text-ink">
          <Odometer text={odd ? '48 230' : '12 965'} />
        </div>
      )}
      {id === 'fold' && (
        <>
          <div className="text-[15px] font-bold text-ink">Лимиты</div>
          <Reveal open={odd}>
            <p className="pt-2 text-[14px] leading-relaxed text-ink-subtle">Складка раскрывается по высоте, а то, что ниже, уезжает вместе с ней.</p>
          </Reveal>
        </>
      )}
      {id === 'pill' && (
        <SegTrack active={odd} className="grid grid-cols-2">
          {['Расходы', 'Доходы'].map((s, i) => (
            <span key={s} className={`seg-item py-2 text-center text-[14px] font-bold ${odd === (i === 1) ? 'seg-on' : ''}`}>{s}</span>
          ))}
        </SegTrack>
      )}
    </div>
  )
}

/** Потянуть демо-шторку вниз и отпустить: тем же путём, что и палец. */
async function tug() {
  const grip = [...document.querySelectorAll<HTMLElement>('[role="dialog"] .cursor-grab')].pop()
  if (!grip) return
  const r = grip.getBoundingClientRect()
  const x = r.left + r.width / 2
  const y = r.top + 12
  const fire = (type: string, dy: number, on: EventTarget) =>
    on.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, isPrimary: true, pointerType: 'touch', clientX: x, clientY: y + dy }))
  fire('pointerdown', 0, grip)
  for (let i = 1; i <= 16; i++) {
    await nap(16)
    fire('pointermove', 96 * Math.sin((i / 16) * (Math.PI / 2)), window)
  }
  await nap(130)
  fire('pointerup', 96, window)
}

/** Листнуть вкладку «пальцем»: туда, а с последней — обратно. */
async function flick(el: HTMLElement | null) {
  if (!el || typeof Touch === 'undefined') return showToast({ text: 'Листни экран пальцем' })
  const w = innerWidth
  const last = !!document.querySelector('[data-tour="tab-profile"][aria-current]')
  const x0 = last ? w * 0.3 : w * 0.8
  const way = (last ? 1 : -1) * w * 0.32
  // На ленте с прокруткой вбок жест не начинается — берём точку у заголовка.
  const target = el.querySelector('header, h1') ?? el
  const fire = (type: string, x: number) => {
    const t = new Touch({ identifier: 77, target, clientX: x, clientY: 200 })
    const now = type === 'touchend' ? [] : [t]
    target.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: now, targetTouches: now, changedTouches: [t] }))
  }
  fire('touchstart', x0)
  for (let i = 1; i <= 9; i++) {
    await nap(14)
    fire('touchmove', x0 + (way * i) / 9)
  }
  fire('touchend', x0 + way)
}

/**
 * Счётчик кадров: настоящие промежутки между кадрами страницы, пока пульт открыт.
 * Пишет текст сам, без React, четыре раза в секунду. «Пропуск» — кадр, которого
 * не дождались: промежуток в два и больше обычных.
 */
function useFps() {
  const ref = useRef<HTMLSpanElement>(null)
  const lost = useRef(0)
  useEffect(() => {
    let raf = 0
    let last = 0
    let shown = 0
    let worst = 0
    const gaps: number[] = []
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick)
      if (last && t - last < 1000) {
        const gap = t - last
        gaps.push(gap)
        if (gaps.length > 90) gaps.shift()
        const usual = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]
        if (gaps.length > 20) lost.current += Math.max(0, Math.round(gap / usual) - 1)
        worst = Math.max(worst, gap)
        if (t - shown > 250 && ref.current) {
          shown = t
          const fps = (1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)
          ref.current.textContent = `${Math.round(fps)} к/с · пропуски ${lost.current} · худший ${Math.round(worst)} мс`
          worst = 0
        }
      }
      last = t
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return { ref, reset: () => { lost.current = 0 } }
}
