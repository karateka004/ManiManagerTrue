/*
 * Нижняя панель «жидкое стекло».
 * Основа — liquid-glass-nav (react/LiquidGlassBottomNav.tsx) © 2026 Okazawa, лицензия MIT:
 * https://github.com/dev-okazawa/liquid-glass-nav · текст — public/licenses/liquid-glass-nav.txt
 */
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type PointerEvent } from 'react'
import { ChartPie, House, Plus, Rocket, UserRound, type LucideProps } from 'lucide-react'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { useT } from '../../lib/i18n'
import { UNMASK } from '../../lib/clarity'
import { useStore } from '../../store/transactions'
import { todayDoorWaiting } from '../../lib/season'
import { whenIdle } from '../../lib/idle'
import { afterFrame } from '../../lib/afterFrame'
import { MOTION, speed } from '../../lib/motion'
import './liquid-bottom-bar.css'

// 'settings' остаётся валидным значением вкладки (рендерится в App), но в нижней
// панели его НЕТ — Настройки открываются из шапки Профиля (иконка-шестерёнка).
// Графики объединены в Аналитику (сегмент «Динамика») — отдельной вкладки нет.
export type Tab = 'home' | 'analytics' | 'rewards' | 'profile' | 'settings'

interface Props {
  value: Tab
  onChange: (t: Tab) => void
  /** Круглая кнопка справа от панели: добавить операцию с любой вкладки. */
  onAdd: () => void
}

const ITEMS: { id: Tab; labelKey: string; icon: ComponentType<LucideProps> }[] = [
  { id: 'home', labelKey: 'nav.home', icon: House },
  { id: 'analytics', labelKey: 'nav.analytics', icon: ChartPie },
  // Ракета, а не подарок: вкладка теперь про прогресс (уровень, серия, задания),
  // а награды — лишь одна из её частей.
  { id: 'rewards', labelKey: 'nav.rewards', icon: Rocket },
  { id: 'profile', labelKey: 'nav.profile', icon: UserRound },
]

/**
 * Где стекло гнёт страницу у краёв (glassLens): Chromium, кроме слабых и средних Android — фильтр
 * считается на каждом кадре прокрутки (класс устройства Telegram пишет в User-Agent).
 */
const LENS = /Chrome\/\d/.test(navigator.userAgent) && !/;\s*(LOW|AVERAGE)\)/i.test(navigator.userAgent)

/** Место капли под вкладкой с этим номером; `--tab-swipe` — ход жеста. */
const placeOf = (i: number) => `translateX(calc((${i} + var(--tab-swipe, 0)) * 100%))`

/**
 * Плавающая панель: стеклянная капсула с вкладками и отдельная круглая «+».
 *
 * Из оригинала — устройство стекла (слои effect → tint → shine, стеклянный
 * индикатор отдельным элементом внутри скользящей обёртки, SVG-линза внутри
 * backdrop-filter) и отклик на касание от pointer-событий: `:active` на iOS без
 * слушателя touchstart ненадёжен, а расцвести должны разом капсула и индикатор.
 *
 * Отличие от оригинала — место индикатора: вкладки равные, поэтому оно считается
 * в CSS (доля ширины), без замеров раскладки. `--tab-swipe` ставит жест листания
 * экранов (App, `.tab-capsule`): индикатор едет за пальцем.
 */
export function LiquidBottomBar({ value, onChange, onAdd }: Props) {
  const t = useT()
  const activeIndex = ITEMS.findIndex((i) => i.id === value)
  // Декабрь: окошко адвента ждёт — точка на «Прогрессе», пока его не открыли.
  const adventDot = useStore((s) => !s.demoMode && s.transactions.length > 0 && todayDoorWaiting(s.advent))
  // Что сейчас под пальцем: id вкладки или 'plus'.
  const [pressed, setPressed] = useState<string | null>(null)
  const barRef = useRef<HTMLElement>(null)
  const glassRef = useRef<HTMLDivElement>(null)
  const stretching = useRef<Animation | null>(null)
  const capsuleRef = useRef<HTMLDivElement>(null)
  // Капля уже едет, а вкладку переключим следующим кадром (go). Возвращает отмену.
  const pending = useRef<(() => void) | null>(null)
  // Когда капля тронулась или её нажали: доезжает и отпружинивает она не дольше 0,75 с.
  const moved = useRef({ value, at: 0 })
  if (moved.current.value !== value) moved.current = { value, at: performance.now() }

  useEffect(() => {
    if (!LENS) return
    let off: (() => void) | undefined
    let gone = false
    const cancel = whenIdle(() => {
      // Не загрузился чанк — останется стекло без изгиба.
      import('./glassLens').then((m) => !gone && barRef.current && (off = m.mountLens(barRef.current))).catch(() => {})
    })
    return () => {
      gone = true
      cancel()
      off?.()
    }
  }, [])

  useEffect(() => () => pending.current?.(), [])

  const onPointerDown = (e: PointerEvent) => {
    const key = (e.target as HTMLElement).closest<HTMLElement>('[data-tab-key]')?.dataset.tabKey ?? null
    if (key === value) moved.current.at = performance.now()
    setPressed(key)
  }
  const clearPressed = () => setPressed(null)

  // Нажатие на другую вкладку. Сначала трогается капля — одна, лёгким кадром: дальше её ведёт
  // композитор. Экран переключаем сразу за этим кадром: монтаж и раскладка вкладки занимают
  // главный поток, и раньше капля ждала их конца.
  const go = (id: Tab, i: number) => {
    // Передумал раньше, чем вкладка переключилась, — прежний переход отменяется.
    pending.current?.()
    pending.current = null
    const box = capsuleRef.current
    if (!box) return onChange(id)
    stretch(i)
    // React запишет то же самое, когда переключится вкладка, — переход это не перебьёт.
    box.style.transform = placeOf(i)
    if (id === value) return onChange(id)
    moved.current.at = performance.now()
    pending.current = afterFrame(() => {
      pending.current = null
      onChange(id)
    })
  }

  // Переезд по нажатию: хвост капли отстаёт и догоняет, в конце она проскакивает на полтора
  // процента пути (через всю капсулу — 4 px, край не задевает) и садится. Начинаем с того, что на экране
  // (цель могли сменить на полпути), и тянем по остатку пути. Места индикатора анимация
  // не трогает; при листании пальцем её нет: там капля уже едет под пальцем.
  const stretch = (to: number) => {
    const glass = glassRef.current
    if (!glass?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = glass.parentElement!
    const m = MOTION.capsule
    const tempo = m.ms / 360 / speed.rate
    // Замер — только если капля ещё едет или тянется: он заставляет браузер считать стили
    // посреди нажатия. В покое она стоит ровно под своей вкладкой.
    const moving = performance.now() - moved.current.at < 750 * tempo
    const way = to - (moving ? new DOMMatrix(getComputedStyle(box).transform).m41 / box.offsetWidth : activeIndex)
    if (Math.abs(way) < 0.1) return
    const from = moving ? getComputedStyle(glass).transform : 'none'
    stretching.current?.cancel()
    const far = m.d ?? 1
    const k = (0.1 + 0.06 * Math.abs(way)) * far
    const run = glass.animate(
      [
        { transform: from === 'none' ? 'translateX(0%) scale(1)' : from, easing: 'cubic-bezier(0.3, 0, 0.4, 1)' },
        {
          transform: `translateX(${-Math.sign(way) * k * 50}%) scale(${1 + k}, ${1 - k * 0.45})`,
          offset: 0.26,
          easing: 'cubic-bezier(0.4, 0, 0.3, 1)',
        },
        { transform: `translateX(${way * 1.7 * far}%) scale(${1 - k * 0.22}, ${1 + k * 0.16})`, offset: 0.62, easing: 'ease-in-out' },
        { transform: 'translateX(0%) scale(1)' },
      ],
      { duration: 620 * tempo },
    )
    stretching.current = run
    // Доигравшую снимаем: пока она числится за элементом, переход нажатия идёт главным потоком.
    run.onfinish = () => {
      run.cancel()
      if (stretching.current === run) stretching.current = null
    }
  }

  const cls = (base: string, key: string) =>
    base + (value === key ? ' active' : '') + (pressed === key ? ' pressed' : '')

  return (
    <div
      // pointer-events-none на обёртке: клики проходят сквозь пустое место
      // по бокам от панели, иначе невидимая полоса перехватывала бы тапы.
      className="liquid-bar pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center"
      style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 10px)' }}
      {...UNMASK}
    >
      <div
        className="bottom-tabbar-row"
        onPointerDown={onPointerDown}
        onPointerUp={clearPressed}
        onPointerCancel={clearPressed}
        onPointerLeave={clearPressed}
      >
        <nav ref={barRef} className={`bottom-tabbar pointer-events-auto min-w-0 flex-1 ${pressed && pressed !== 'plus' ? 'pressed' : ''}`}>
          <svg aria-hidden focusable="false" className="bottom-tabbar-liquid-defs">
            <filter id="bottom-tab-liquid-lens" colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency="0.018 0.026" numOctaves="1" seed="11" result="lensNoise" />
              <feDisplacementMap in="SourceGraphic" in2="lensNoise" scale="40" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          <div className="bottom-tabbar-glass-effect" />
          <div className="bottom-tabbar-glass-tint" />
          <div className="bottom-tabbar-glass-shine" />
          <div className="bottom-tabbar-content">
            {activeIndex >= 0 && (
              <div
                ref={capsuleRef}
                aria-hidden
                className="bottom-tab-indicator tab-capsule"
                style={
                  {
                    transform: placeOf(activeIndex),
                    // Ход жеста обнуляется той же записью, что и номер вкладки («0», «0.0», «0.00» —
                    // чтобы React увидел смену). Иначе после листания индикатор на миг получал цель
                    // «номер + 1» и пружина на середине пути начиналась заново — заметный рывок.
                    '--tab-swipe': (0).toFixed(activeIndex),
                  } as CSSProperties
                }
              >
                <div
                  ref={glassRef}
                  className={`bottom-tab-indicator-glass ${pressed === value ? 'pressed' : ''}`}
                />
              </div>
            )}

            {ITEMS.map((item, i) => {
              const active = value === item.id
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  data-tab-key={item.id}
                  onClick={() => {
                    hapticSelect()
                    go(item.id, i)
                  }}
                  aria-current={active ? 'page' : undefined}
                  data-tour={`tab-${item.id}`}
                  className={cls('bottom-tab', item.id)}
                >
                  <span className="bottom-tab-icon">
                    <Icon size={22} strokeWidth={active ? 2.3 : 2} />
                    {item.id === 'rewards' && adventDot && (
                      <span data-advent-dot aria-hidden className="bottom-tab-dot" />
                    )}
                  </span>
                  <span className="bottom-tab-label max-w-full truncate">{t(item.labelKey)}</span>
                </button>
              )
            })}
          </div>
        </nav>

        <button
          data-tab-key="plus"
          onClick={() => {
            hapticTap('medium')
            onAdd()
          }}
          aria-label={t('nav.add')}
          data-tour="plus"
          className={`${cls('bottom-tab-fab-circle', 'plus')} pointer-events-auto`}
        >
          <Plus size={27} strokeWidth={2.6} />
        </button>
      </div>
    </div>
  )
}
