import type { CSSProperties } from 'react'

/** Огоньки гирлянды: четыре цвета, перемигиваются по очереди (styles/advent.css). */
const COLORS = ['#EE5B4F', '#FFD27A', '#3FB39B', '#5FA8D3']
const SEGMENTS = 4
const PER_SEGMENT = 4
/** Провисание провода между креплениями, px (в координатах высоты 28). */
const SAG = 9

/**
 * Гирлянда вдоль верхнего края карты: провод провисает между четырьмя
 * креплениями, на нём шестнадцать огоньков. Провод — SVG, растянутый по
 * ширине; огоньки — элементы постоянного размера в тех же точках (y провода
 * при параметре t: 2 + 4·SAG·t·(1−t), как у квадратичной кривой).
 *
 * Мигают четыре группы (по одному цвету), а не каждый огонёк: конец каждого
 * круга анимации будит главный поток, и шестнадцать огоньков со своими кругами
 * будили его ~6 раз в секунду (круг группы — 10,4 с, styles/advent.css).
 */
export function Garland({ className }: { className?: string }) {
  let wire = ''
  const bulbs: { x: number; y: number; c: string; g: number }[] = []
  for (let seg = 0; seg < SEGMENTS; seg++) {
    const x0 = (seg / SEGMENTS) * 100
    const x1 = ((seg + 1) / SEGMENTS) * 100
    wire += `M${x0} 2 Q${(x0 + x1) / 2} ${2 + 2 * SAG} ${x1} 2 `
    for (let k = 0; k < PER_SEGMENT; k++) {
      const t = (k + 0.5) / PER_SEGMENT
      const i = seg * PER_SEGMENT + k
      bulbs.push({ x: x0 + (x1 - x0) * t, y: 2 + 4 * SAG * t * (1 - t), c: COLORS[i % COLORS.length], g: i % 4 })
    }
  }
  return (
    <div className={`garland ${className ?? ''}`} aria-hidden>
      <svg viewBox="0 0 100 28" preserveAspectRatio="none">
        <path d={wire} fill="none" stroke="#2f4d3c" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
      </svg>
      {[0, 1, 2, 3].map((g) => (
        <span key={g} className={`bulbs b${g}`}>
          {bulbs
            .filter((b) => b.g === g)
            .map((b, i) => (
              <span
                key={i}
                className="bulb"
                style={{ left: `${b.x}%`, top: `${b.y + 1.5}px`, '--c': b.c } as CSSProperties}
              />
            ))}
        </span>
      ))}
    </div>
  )
}

/** Небо над «Прогрессом»: два слоя снега (ближний и дальний). */
export function FestiveSky() {
  return (
    <div className="festive-sky" aria-hidden>
      <i className="festive-snow far" />
      <i className="festive-snow" />
    </div>
  )
}

/** Снег внутри карточки (герой адвента, карточка на хабе). */
export function CardSnow() {
  return <i className="festive-snow" aria-hidden />
}

/**
 * Снегирь на краю карты уровня — сидит у крючка гирлянды и раз в ~11 с
 * подпрыгивает и вертит головой (одна анимация transform, styles/advent.css).
 */
export function Bullfinch({ className }: { className?: string }) {
  return (
    <span className={`bullfinch ${className ?? ''}`} aria-hidden>
      <svg viewBox="0 0 32 26" width="100%" height="100%">
        <path d="M20 12L31.5 9L30.5 16z" fill="#23262D" />
        <path d="M5 13C8 6 23 6 25 13.5C26 19.5 20.5 22.5 14.5 22.5C8 22.5 4 18.5 5 13z" fill="#E4472B" />
        <path d="M17 22.4C22 22 25.5 18.5 25 13.5C24.5 11 22.5 9.2 20 8.3C21 13.5 20.5 18.5 17 22.4z" fill="#A9301F" />
        <path d="M13 9.5C19 7 26 9.5 25.5 15C20.5 16.5 15.5 14 13 9.5z" fill="#4C5666" />
        <path d="M16.5 11.2C19.5 10.8 22.7 11.9 24.3 14L22.5 14.5C21 13 18.8 12.3 16.5 11.2z" fill="#F3EEE4" />
        <path d="M2.2 9.5C2.2 3.5 7 2 10.5 3.3C14 4.7 15 8 13.5 11.5C10 15.5 3.5 14.5 2.2 9.5z" fill="#E4472B" />
        <path d="M2.2 9C2 3.5 7 2 10.5 3.3C13 4.3 14.3 6.3 14.2 8.7C10.5 7 6 7 2.2 9z" fill="#23262D" />
        <path d="M3 8.7L0 10.7L3.2 12z" fill="#23262D" />
        <circle cx="6.5" cy="9.5" r="1.2" fill="#23262D" />
        <path d="M12 22h1.5v3H12zM16 22h1.5v3H16z" fill="#4C5666" />
      </svg>
    </span>
  )
}
