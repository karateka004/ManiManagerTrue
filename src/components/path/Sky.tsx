import { useEffect, useRef, type ReactNode } from 'react'
import type { RankId } from '../../lib/ranks'

/**
 * Небо «Пути» — шесть мест одно над другим, нарисованных кодом, как плитки
 * «Прогресса»: город, холмы, горы, Луна над облаками, Солнце, ночь с созвездием,
 * планета. Ровные плоскости в два-три тона, свет слева сверху.
 *
 * У каждого места своё светило у правого края и свой нижний край: его ближний
 * слой закрашен цветом следующего неба, поэтому места сходятся по силуэту — дюнам,
 * облакам, хребту — без швов. Цвета — переменными темы, движение — отдельными
 * слоями (styles/pg-path.css); место за краем экрана стоит.
 */

/** Слой рисунка в пикселях; `c` — место и движение. Рисунок может выходить за поле. */
function L({ c = '', w = 390, h = 120, children }: { c?: string; w?: number; h?: number; children: ReactNode }) {
  return (
    <svg className={`pth-l ${c}`} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {children}
    </svg>
  )
}

/** Гряда облаков от края до края: круглые верхушки по очереди. */
function puffs(y: number, tops: number[]): string {
  let d = `M-700 190V${y}`
  for (let x = -700, i = 0; x < 760; i++) {
    const r = tops[i % tops.length]
    d += `a${r} ${r * 0.8} 0 0 1 ${2 * r} 0`
    x += 2 * r
  }
  return d + 'V190z'
}
/** Облако-полоса с круглыми концами. */
const bar = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}a${h / 2} ${h / 2} 0 0 1 0 ${h}h${-w}a${h / 2} ${h / 2} 0 0 1 0 ${-h}z`
/** Ёлка: светлая и тёмная половины. */
const fir = (x: number, y: number, k: number) =>
  [
    `M${x} ${y - 30 * k}L${x - 8 * k} ${y - 14 * k}h${3 * k}L${x - 11 * k} ${y}H${x}z`,
    `M${x} ${y - 30 * k}L${x + 8 * k} ${y - 14 * k}h${-3 * k}L${x + 11 * k} ${y}H${x}z`,
  ] as const
const FIRS = [fir(348, 98, 1.05), fir(371, 104, 1.35), fir(330, 102, 0.8), fir(12, 110, 0.85), fir(164, 102, 0.6)]

/** Лучи Солнца: 14 клиньев. */
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const p = (r: number, turn: number) => `${(90 + r * Math.sin(turn * 2 * Math.PI)).toFixed(1)} ${(90 - r * Math.cos(turn * 2 * Math.PI)).toFixed(1)}`
  return `M${p(84, i / 14)}L${p(56, (i + 0.42) / 14)}L${p(56, (i - 0.42) / 14)}z`
}).join('')

/** Созвездие-кошелёк — то же, что в катсцене ранга. */
const NODES = [[11, 33], [36, 11], [57, 28], [79, 10], [105, 30], [85, 51], [36, 54]]

/** Дорога: от городка к холмам; тёмная сторона — справа. */
const ROAD = (
  <>
    <path d="M286 62C300 66 304 72 288 78C262 87 214 88 206 98C200 107 232 114 236 126C240 138 214 150 200 190L176 300H252L262 190C270 160 300 142 292 124C286 111 246 108 248 100C250 93 300 90 312 77C318 68 304 62 286 62z" fill="var(--w1)" />
    <path d="M312 77C318 68 304 62 286 62C302 65 308 72 298 79C284 88 230 90 226 100C223 109 264 114 266 128C268 142 240 156 230 190L212 300H252L262 190C270 160 300 142 292 124C286 111 246 108 248 100C250 93 300 90 312 77z" fill="var(--w2)" />
  </>
)

const LUM: Record<RankId, ReactNode> = {
  trail: null,
  summit: <L c="pth-drift" h={60}><path d={bar(262, 30, 70, 11) + bar(300, 45, 110, 9)} fill="var(--p1)" /></L>,
  moon: (
    <L c="pth-moon" w={190} h={190}>
      <circle cx="95" cy="95" r="94" fill="var(--halo)" fillOpacity=".08" />
      <circle cx="95" cy="95" r="64" fill="#E9EEF2" />
      <path d="M70 58a11 11 0 1 0 .1 0zM98 44a6 6 0 1 0 .1 0zM52 98a6.5 6.5 0 1 0 .1 0zM76 122a12 12 0 1 0 .1 0zM112 134a5 5 0 1 0 .1 0zM104 82a8 8 0 1 0 .1 0z" fill="#C7D1DA" />
      <path d="M70 58a11 11 0 0 1 0 22a15 15 0 0 0 0-22zM76 122a12 12 0 0 1 0 24a16 16 0 0 0 0-24zM104 82a8 8 0 0 1 0 16a11 11 0 0 0 0-16z" fill="#A5B3C0" />
      <path d="M117 35A64 64 0 0 1 117 155A72 72 0 0 0 117 35z" fill="#AEBCC9" />
    </L>
  ),
  sun: (
    <>
      <L c="pth-sun" w={180} h={180}>
        <circle cx="90" cy="90" r="108" fill="var(--halo)" fillOpacity=".12" />
      </L>
      <L c="pth-sun pth-spin" w={180} h={180}><path d={RAYS} fill="#EE9427" /></L>
      <L c="pth-sun" w={180} h={180}>
        <circle cx="90" cy="90" r="54" fill="#FFD56E" />
        <path d="M109 39.5A54 54 0 0 1 58 133.5A66 66 0 0 0 109 39.5z" fill="#F3B443" />
      </L>
    </>
  ),
  stars: (
    <>
      <L c="pth-figure" w={142} h={90}>
        <path d="M85 51L105 30L79 10L57 28L36 11L11 33L36 54L85 51L108 80" fill="none" stroke="var(--link)" strokeWidth="1.5" />
        {NODES.map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="3" fill="var(--link)" />)}
      </L>
      <L c="pth-figure pth-lit" w={142} h={90}><circle cx="36" cy="11" r="4.5" fill="var(--spark)" /><circle cx="105" cy="30" r="4.5" fill="var(--spark)" /></L>
      <L c="pth-figure pth-lit pth-later" w={142} h={90}><circle cx="11" cy="33" r="4.5" fill="var(--spark)" /><circle cx="79" cy="10" r="4.5" fill="var(--spark)" /><circle cx="85" cy="51" r="4.5" fill="var(--spark)" /></L>
      <L c="pth-star" w={96} h={96}>
        <path d="M48 4L61.2 33.8L93.6 37.2L69.4 58.9L76.2 90.8L48 74.5L19.8 90.8L26.6 58.9L2.4 37.2L34.8 33.8z" fill="#5C96F2" stroke="#5C96F2" strokeWidth="4" strokeLinejoin="round" />
        <path d="M48 52L48 4L34.8 33.8zM48 52L2.4 37.2L26.6 58.9zM48 52L19.8 90.8L48 74.5zM48 52L76.2 90.8L69.4 58.9zM48 52L93.6 37.2L61.2 33.8z" fill="#8FBDFF" />
        <path d="M48 52L48 4L61.2 33.8zM48 52L93.6 37.2L69.4 58.9zM48 52L76.2 90.8L48 74.5zM48 52L19.8 90.8L26.6 58.9zM48 52L2.4 37.2L34.8 33.8z" fill="#3568CE" />
      </L>
      <L c="pth-comet" w={90} h={40}><path d="M0 34L88 1L90 6z" fill="var(--spark)" /></L>
    </>
  ),
  galaxy: (
    <>
      <L c="pth-planet" w={200} h={130}>
        <circle cx="26" cy="22" r="9" fill="#C99BD8" />
        <path d="M30 14A9 9 0 0 1 22 30A11.5 11.5 0 0 0 30 14z" fill="#8E63A8" />
        <path d="M18 68A82 23 0 0 1 182 68" transform="rotate(-18 100 68)" fill="none" stroke="#B87A25" strokeWidth="9" />
        <circle cx="100" cy="66" r="50" fill="#7A63CE" />
        <path d="M54 46.5A50 50 0 0 1 68 27.5C90 35 122 28 137 32.5A50 50 0 0 1 146.5 47C118 42 86 56 54 46.5zM52 80C84 94 118 78 149.6 72A50 50 0 0 1 146 85C120 88 92 104 60 96A50 50 0 0 1 52 80z" fill="#9A86E6" />
        <path d="M117 19A50 50 0 0 1 76 110A62 62 0 0 0 117 19z" fill="#4B378F" />
        <path d="M18 68A82 23 0 0 0 182 68" transform="rotate(-18 100 68)" fill="none" stroke="#F6C869" strokeWidth="9" />
        <path d="M22.5 70A78 19 0 0 0 177.5 70" transform="rotate(-18 100 68)" fill="none" stroke="#D99A3A" strokeWidth="2.5" />
      </L>
      <L c="pth-planet pth-orbit" w={200} h={130}><circle cx="100" cy="68" r="6" fill="#FFF3D3" /></L>
    </>
  ),
}

/** Нижний край места, 120 px: дальние слои и ближний — цветом следующего неба. */
const LAND: Record<RankId, ReactNode> = {
  galaxy: (
    <L>
      <path d="M-700 78C-420 58 -200 94 -20 76C90 66 150 60 214 42C250 60 320 84 760 88V190H-700z" fill="var(--g1)" />
      <path d="M214 42C250 60 320 84 760 88V190H240C268 130 254 84 214 42z" fill="var(--g2)" />
      <path d="M-700 100C-400 92 -180 112 -60 106C40 101 74 90 104 74C160 96 220 108 300 98C340 93 372 84 760 74V190H-700z" fill="var(--sa)" />
      <path d="M104 74C160 96 220 108 300 98C262 110 214 118 158 117C148 104 130 88 104 74z" fill="var(--g3)" />
    </L>
  ),
  stars: (
    <L>
      <path d="M-700 66C-500 50 -300 84 -120 68C40 54 120 86 230 68C310 55 350 44 760 48V190H-700z" fill="var(--s1)" />
      <path d="M-700 90C-480 80 -300 100 -100 88C60 79 160 104 270 88C330 79 374 68 760 72V190H-700z" fill="var(--s2)" />
      <path d="M-700 110C-480 102 -260 116 -60 107C90 100 200 118 310 105C350 100 380 92 760 94V190H-700z" fill="var(--ua)" />
    </L>
  ),
  sun: (
    <>
      <L c="pth-drift"><path d={bar(246, 72, 300, 13) + bar(120, 86, 90, 9) + bar(-700, 80, 742, 11)} fill="var(--u1)" /></L>
      <L><path d={bar(196, 90, 600, 22) + bar(-700, 98, 800, 18) + 'M-700 108H760V190H-700z'} fill="var(--ma)" /></L>
    </>
  ),
  moon: (
    <>
      <L c="pth-drift"><path d={puffs(94, [34, 20, 46, 27])} fill="var(--m1)" /></L>
      <L c="pth-drift pth-back2"><path d={puffs(108, [24, 38, 18, 30])} fill="var(--m2)" /></L>
      <L><path d={puffs(118, [30, 20, 38, 24])} fill="var(--pa)" /></L>
    </>
  ),
  summit: (
    <>
      <L>
        <path d="M-700 92L-300 78L-120 96L14 70L70 90L134 60L190 86L236 58L300 88L352 50L400 70L760 60V190H-700z" fill="var(--p1)" />
        <path d="M112 132L172 88L204 106L248 56L276 84L322 4L368 74L404 54L760 96V190H112z" fill="var(--p2)" />
        <path d="M322 4L368 74L362 134H318L336 88L318 58zM248 56L276 84L300 132L262 118L252 86zM172 88L204 106L216 132H190L182 112zM404 54L760 96V190H396L388 92z" fill="var(--p3)" />
        <path d="M322 4L303 37L311 47L318 39L325 55L334 43L343 51L349 45z" fill="var(--p4)" />
        <path d="M322 4L349 45L343 51L334 43L329 49L325 28zM248 56L276 84L265 82L258 74L252 78z" fill="var(--p5)" />
        <path d="M248 56L236 69.5L243 75L249 69L252 78L258 74z" fill="var(--p4)" />
        <path d="M-700 112L-200 104L-60 116L36 100L104 114L180 102L262 115L330 104L400 113L760 102V190H-700z" fill="var(--ta)" />
      </L>
      <L c="pth-flag"><path d="M322 -16L344 -10L322 -3z" fill="#E4574B" /></L>
      <L c="pth-pole"><path d="M321 -17h2V6h-2z" fill="var(--p4)" /></L>
    </>
  ),
  trail: (
    <>
      <L c="pth-drift"><path d={bar(296, 4, 60, 9) + bar(250, 18, 78, 11)} fill="var(--t1)" /></L>
      <L>
        <path d="M-700 90C-420 72 -200 96 -40 82C80 72 150 98 236 74C300 56 350 62 760 60V190H-700z" fill="var(--t1)" />
        <path d="M286 62C330 56 400 62 760 60V190H330C340 120 326 84 286 62z" fill="var(--t2)" />
        <path d="M-700 110C-460 96 -220 116 -80 106C40 97 130 82 220 96C300 108 350 96 760 90V190H-700z" fill="var(--ra)" />
        {ROAD}
        <path d={FIRS.map((f) => f[0]).join('')} fill="var(--t3)" />
        <path d={FIRS.map((f) => f[1]).join('')} fill="var(--t4)" />
      </L>
      <L c="pth-walk"><circle cx="244" cy="124" r="8" fill="#FFF1C9" fillOpacity=".3" /><circle cx="244" cy="124" r="3.6" fill="#FFF6DC" /></L>
    </>
  ),
}

const STARRY: RankId[] = ['moon', 'stars', 'galaxy']

/** Задник одного ранга. */
export function Sky({ rank }: { rank: RankId }) {
  const ref = useOnScreen<HTMLDivElement>()
  return (
    <div ref={ref} className="pth-back" aria-hidden>
      {STARRY.includes(rank) && (
        <>
          <span className="pth-stars" />
          <span className="pth-stars pth-blink" />
        </>
      )}
      <span className="pth-lum">{LUM[rank]}</span>
      <span className="pth-land">{LAND[rank]}</span>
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

/** Дом вполоборота: стена с коньком, тёмный бок, скат крыши, светлый край. */
function house(x: number, y: number, base: number, f: number, s: number, k: number) {
  const m = x + f / 2
  return {
    wall: `M${x} ${base}V${y}L${m} ${y - k}L${x + f} ${y}V${base}z`,
    side: `M${x + f} ${y}h${s}V${base}h${-s}z`,
    roof: `M${m} ${y - k}h${s}L${x + f + s + 3} ${y + 3}H${x + f + 3}z`,
    edge: `M${x - 3} ${y + 3}L${m} ${y - k}L${x + f + 3} ${y + 3}`,
  }
}
const FAR = [house(56, 62, 160, 26, 30, 17), house(126, 50, 160, 30, 34, 20), house(216, 66, 160, 26, 38, 16), house(296, 44, 160, 30, 30, 20), house(366, 60, 160, 28, 300, 18), house(-420, 60, 160, 28, 400, 18)]
const MID = [house(18, 66, 200, 36, 34, 24), house(96, 92, 200, 34, 50, 22), house(188, 84, 200, 38, 40, 25), house(274, 94, 200, 34, 44, 22), house(358, 82, 200, 40, 300, 26), house(-420, 90, 200, 40, 390, 24)]
const all = (hs: ReturnType<typeof house>[], part: keyof ReturnType<typeof house>) => hs.map((h) => h[part]).join('')
/** Окна: горят всегда и три группы, которые живут по очереди. */
const WIN = 'M31 82h9v11h-9zM206 100h9v11h-9zM291 110h8v10h-8zM141 68h7v9h-7zM312 62h7v9h-7z'
const TURN = ['M31 104h9v11h-9zM110 108h8v10h-8zM232 78h6v8h-6z', 'M62 80h6v9h-6zM374 100h9v11h-9zM150 104h8v9h-8z', 'M206 122h9v11h-9zM330 66h7v9h-7z']

/** Откуда всё началось: городок под холмами, дорога уходит от конька крыши вверх. */
export function Roofs() {
  const ref = useOnScreen<HTMLDivElement>()
  return (
    <div ref={ref} className="pth-back pth-town" aria-hidden>
      <L c="pth-tail"><g transform="translate(0 -119)">{ROAD}</g></L>
      <L h={262}>
        <path d={all(FAR, 'wall')} fill="var(--f1)" />
        <path d={all(FAR, 'side')} fill="var(--f2)" />
        <path d={all(FAR, 'roof')} fill="var(--f3)" />
        <path d="M250 34h9v26h-9zM68 34h8v20h-8z" fill="var(--f2)" />
        <path d={all(MID, 'wall')} fill="var(--w1)" />
        <path d={all(MID, 'side')} fill="var(--w2)" />
        <path d={all(MID, 'roof')} fill="var(--w4)" />
        <path d={all(MID, 'edge')} fill="none" stroke="var(--w3)" strokeWidth="5" strokeLinejoin="round" />
        <path d="M118 52h10v24h-10zM300 56h9v22h-9z" fill="var(--w4)" />
        <path d={WIN} fill="var(--win)" />
      </L>
      {/* Окна трёх домов гаснут и загораются по очереди: под светлым — тёмное стекло. */}
      <L h={262}><path d={TURN.join('')} fill="var(--off)" /></L>
      {TURN.map((d, i) => (
        <L key={i} h={262} c={`pth-win pth-win${i}`}><path d={d} fill="var(--win)" /></L>
      ))}
      <L h={262} c="pth-smoke"><path d="M123 46a5 5 0 1 0 .1 0zM128 34a6.5 6.5 0 1 0 .1 0z" fill="var(--t1)" /></L>
      <L h={262}>
        <path d="M-700 262V150H-20L30 122L84 152V262zM-20 262" fill="var(--w5)" />
        <path d="M66 262V168L122 134L182 168H260V146L306 120L352 146L364 153H760V262z" fill="var(--w5)" />
        <path d="M30 122L84 152V262H52V140zM122 134L182 168V262H146V152zM306 120L364 153V262H330V138z" fill="var(--w6)" />
        <path d="M100 178h12v14h-12zM282 156h11v14h-11zM4 156h11v14H4z" fill="var(--win)" />
      </L>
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
