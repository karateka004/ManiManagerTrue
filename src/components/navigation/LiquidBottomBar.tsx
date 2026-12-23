/*
 * Нижняя панель «жидкое стекло».
 * Основа — liquid-glass-nav (react/LiquidGlassBottomNav.tsx) © 2026 Okazawa, лицензия MIT:
 * https://github.com/dev-okazawa/liquid-glass-nav · текст — public/licenses/liquid-glass-nav.txt
 */
import { useRef, useState, type ComponentType, type CSSProperties, type PointerEvent } from 'react'
import { ChartPie, House, Plus, Rocket, UserRound, type LucideProps } from 'lucide-react'
import { hapticSelect, hapticTap } from '../../lib/telegram'
import { useT } from '../../lib/i18n'
import { UNMASK } from '../../lib/clarity'
import { useStore } from '../../store/transactions'
import { todayDoorWaiting } from '../../lib/season'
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
  const glassRef = useRef<HTMLDivElement>(null)

  const onPointerDown = (e: PointerEvent) =>
    setPressed((e.target as HTMLElement).closest<HTMLElement>('[data-tab-key]')?.dataset.tabKey ?? null)
  const clearPressed = () => setPressed(null)

  // Переезд по нажатию: капля вытягивается по ходу и собирается обратно. Одна
  // анимация transform на внутреннем стекле — место индикатора она не трогает.
  // При листании пальцем её нет: там капля уже едет под пальцем.
  const stretch = (steps: number) => {
    if (!steps || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const k = 0.1 + 0.06 * steps
    glassRef.current?.animate?.(
      [
        { transform: 'scale(1)', easing: 'cubic-bezier(0.3, 0, 0.4, 1)' },
        { transform: `scale(${1 + k}, ${1 - k * 0.45})`, offset: 0.26, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
        { transform: `scale(${1 - k * 0.22}, ${1 + k * 0.16})`, offset: 0.62, easing: 'ease-in-out' },
        { transform: 'scale(1)' },
      ],
      { duration: 620 },
    )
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
        <nav className={`bottom-tabbar pointer-events-auto min-w-0 flex-1 ${pressed && pressed !== 'plus' ? 'pressed' : ''}`}>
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
                aria-hidden
                className="bottom-tab-indicator tab-capsule"
                style={
                  {
                    transform: `translateX(calc((${activeIndex} + var(--tab-swipe, 0)) * 100%))`,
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
                    stretch(Math.abs(i - activeIndex))
                    onChange(item.id)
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
                  <span className="max-w-full truncate">{t(item.labelKey)}</span>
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
