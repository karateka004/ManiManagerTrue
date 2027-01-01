/**
 * Гирлянда вдоль верхнего края карты — пиксельная, как сцены обложек (scripts/skins/festive/garland.mjs):
 * провод с погашенными лампочками и четыре слоя горящих, все плиткой по ширине (styles/advent.css).
 *
 * Мигают слои, а не каждый огонёк: конец каждого круга анимации будит главный поток.
 */
export function Garland({ className }: { className?: string }) {
  return (
    <div className={`garland ${className ?? ''}`} aria-hidden>
      {[0, 1, 2, 3].map((g) => (
        <span key={g} className={`bulbs b${g}`} />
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
 * Снегирь на краю карты уровня — с веточкой рябины, раз в ~11 с подпрыгивает и вертит
 * головой (одна анимация transform, styles/advent.css; рисунок — scripts/skins/festive/bullfinch.mjs).
 */
export function Bullfinch({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden>
      <i className="bullfinch" />
    </span>
  )
}
