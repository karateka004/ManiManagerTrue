import { useEffect, useRef } from 'react'
import type { RankId } from '../../lib/ranks'

/**
 * Места «Пути» — пиксельные миры тем же языком, что плитки «Прогресса»: городок, тропа
 * с мельницей, вершина, море облаков под луной, ладья у солнца, обсерватория, купол у планеты.
 * Картинки печёт `scripts/skins/px.mjs path/<место>` (сцены — scripts/skins/path), адреса и
 * движение — `.pa-*` в styles/pg-path.css. Точка рисунка — 1,5 px (`--px`).
 *
 * Ближний слой каждого места залит цветом неба следующего: места сходятся по силуэту, без швов.
 * Слои: основа, `pa-a` — вторая фаза огней (проявляется), `pa-b` — то, что плывёт; за краем экрана всё стоит.
 */
const LIT: RankId[] = ['moon', 'sun', 'stars', 'galaxy']
const STARRY: RankId[] = ['moon', 'stars', 'galaxy']

const Layers = ({ b = false }: { b?: boolean }) => (
  <>
    <i className="pth-l" />
    <i className="pth-l pa-a" />
    {b && <i className="pth-l pa-b" />}
  </>
)

/** Задник одного ранга. */
export function Sky({ rank }: { rank: RankId }) {
  const ref = useOnScreen<HTMLDivElement>()
  return (
    <div ref={ref} className={`pth-back pa-${rank}`} aria-hidden>
      <i className="pth-sky" />
      {STARRY.includes(rank) && (
        <>
          <i className="pth-stars" />
          <i className="pth-stars pth-blink" />
        </>
      )}
      {LIT.includes(rank) && (
        <span className="pth-lum">
          <Layers />
        </span>
      )}
      <span className="pth-land">
        <Layers b />
      </span>
    </div>
  )
}

/** `data-on`, пока рисунок на экране: за краем его движение на паузе и кадров не просит. */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return el?.setAttribute('data-on', '')
    const io = new IntersectionObserver((e) => el.toggleAttribute('data-on', e[e.length - 1].isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

/** Откуда всё началось: городок под холмами, дорога приходит к коньку крыши. */
export function Roofs() {
  const ref = useOnScreen<HTMLDivElement>()
  return (
    <div ref={ref} className="pth-back pth-town pa-town" aria-hidden>
      <span className="pth-land">
        <Layers b />
      </span>
    </div>
  )
}

/** Подброшенная монета — это ты: стоит на дороге, кольцо вокруг — доля пути до следующего уровня. */
export function Coin({ ratio }: { ratio: number }) {
  return (
    <svg className="pth-coin" width={52} height={52} viewBox="0 0 52 52" fill="none" strokeLinecap="round" aria-hidden>
      <g strokeWidth="3.5">
        <circle cx="26" cy="26" r="24" className="pth-coin-off" />
        {ratio > 0.01 && <circle cx="26" cy="26" r="24" className="pth-coin-on" pathLength="100" strokeDasharray={`${Math.round(ratio * 100)} 100`} transform="rotate(-90 26 26)" />}
      </g>
      <circle cx="26" cy="26" r="18" fill="#FFD27A" />
      <path d="M33 9.6A18 18 0 0 1 17 41.6A22 22 0 0 0 33 9.6z" fill="#E09A33" />
      <circle cx="26" cy="26" r="13" fill="#F0B24A" />
      <path d="M21.5 19.5v13M31 19.5l-9 7.3 9.5 5.7" stroke="#7A4704" strokeWidth="3.2" strokeLinejoin="round" />
    </svg>
  )
}
