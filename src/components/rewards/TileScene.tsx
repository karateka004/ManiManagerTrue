import { useEffect, useState, type ReactNode } from 'react'
import { afterFrame } from '../../lib/afterFrame'

export type Scene = 'coins' | 'podium' | 'flame' | 'path' | 'advent'

/**
 * Обложка плитки хаба «Прогресс» — маленький плакат, нарисованный кодом (3.0):
 * ровные плоскости цвета, свет слева сверху, длинная тень вправо. И живой:
 * монета подпрыгивает на стопке, огонь колышется, по дороге идёт огонёк.
 *
 * Поле 200×106 в пикселях стоит у правого нижнего угла: на узкой плитке левый
 * край срезается (там бейдж), на широкой фон тянется дальше. Каждая подвижная
 * часть — отдельный внешний <svg>: transform и opacity такого слоя ведёт
 * композитор и в Chromium, и в WebKit; внутренности <svg> WebKit рисует главным
 * потоком. Движение — `.ts-*` в styles/progress.css.
 *
 * Фигуры встают следом за первым кадром (фон — сразу): экран и четыре рисунка одной
 * задачей были заметны при первом заходе на вкладку.
 */
export function TileScene({ scene, unlit }: { scene: Scene; /** Костёр ещё не разожжён: день серии не засчитан. */ unlit?: boolean }) {
  const [on, setOn] = useState(false)
  useEffect(() => afterFrame(() => setOn(true)), [])
  return (
    <span aria-hidden className={`ts ts-${scene}`}>
      {on && scene === 'coins' && COINS}
      {on && scene === 'podium' && PODIUM}
      {on && scene === 'flame' && <Fire unlit={unlit} />}
      {on && scene === 'path' && PATH}
      {on && scene === 'advent' && ADVENT}
    </span>
  )
}

/** Слой сцены; `c` — класс движения. */
function L({ c = '', children }: { c?: string; children: ReactNode }) {
  return (
    <svg className={`ts-l ${c}`} width={200} height={106} viewBox="0 0 200 106">
      {children}
    </svg>
  )
}

/** Монета плашмя: ребро в два тона и верхняя грань. */
function Coin({ y, x = 152 }: { y: number; x?: number }) {
  return (
    <>
      <path d={`M${x - 25} ${y}v7a25 7.5 0 0 0 50 0v-7z`} fill="#E09A33" />
      <path d={`M${x + 4} ${y + 7.4}v7a25 7.5 0 0 0 21-7.4v-7z`} fill="#A9651B" />
      <ellipse cx={x} cy={y} rx={25} ry={7.5} fill="#FFD27A" />
      <ellipse cx={x} cy={y} rx={17.5} ry={4.8} fill="#F0B24A" />
      <path d={`M${x - 17.5} ${y}a17.5 4.8 0 0 1 35 0a17.5 3.4 0 0 0-35 0z`} fill="#C98528" />
    </>
  )
}

const COINS = (
  <>
    <L>
      <path d="M-600 80H200V106H-600z" fill="#8A5723" />
      <path d="M128 94L176 88L236 122H176z" fill="#5E3814" />
      <path d="M96 92L118 96L150 122H128z" fill="#5E3814" />
    </L>
    <L c="ts-drop ts-d1"><Coin y={82} /></L>
    <L c="ts-drop ts-d2"><Coin x={155} y={74} /></L>
    <L c="ts-drop ts-d3"><Coin x={150} y={66} /></L>
    <L c="ts-drop ts-d4"><Coin x={153} y={58} /></L>
    {/* Прислонённая монета: ребро, лицо, ободок. */}
    <L c="ts-roll">
      <ellipse cx={113.5} cy={79.5} rx={14} ry={16.5} transform="rotate(-14 113.5 79.5)" fill="#A9651B" />
      <ellipse cx={110} cy={79} rx={14} ry={16.5} transform="rotate(-14 110 79)" fill="#FFD27A" />
      <ellipse cx={110} cy={79} rx={9.6} ry={11.6} transform="rotate(-14 110 79)" fill="#F0B24A" />
      <path d="M100.7 81.3a9.6 11.6-14 0 1 15.8-11.3a9.6 11.6-14 0 0-15.8 11.3z" fill="#C98528" />
    </L>
    <span className="ts-l ts-drop ts-d5"><L c="ts-flip"><Coin x={151} y={50} /></L></span>
  </>
)

/** Ступень пьедестала: верх, перед и тень на правой части переда. */
function Step({ x, y, a, b, top }: { x: number; y: number; a: string; b: string; top: string }) {
  return (
    <>
      <path d={`M${x} ${y}h28V97h-28z`} fill={a} />
      <path d={`M${x + 17} ${y}h11V97h-11z`} fill={b} />
      <path d={`M${x} ${y}l5-5h28l-5 5z`} fill={top} />
    </>
  )
}

/** Лучи за кубком: веер через один. */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const p = (deg: number) => `${(152 + 130 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(42 + 130 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`
  return `M152 42L${p(i * 30)}L${p(i * 30 + 13)}z`
}).join('')

const PODIUM = (
  <>
    <L c="ts-rays"><path d={RAYS} fill="#9FE3D2" fillOpacity={0.13} /></L>
    <L>
      <path d="M-600 86H200V106H-600z" fill="#0F4A4C" />
      <path d="M108 97H195L230 120H140z" fill="#0A3436" />
    </L>
    <L c="ts-rise ts-d3"><Step x={166} y={78} a="#D98B57" b="#A95F33" top="#F2B48A" /></L>
    <L c="ts-rise ts-d2"><Step x={110} y={69} a="#B9C8CB" b="#8499A0" top="#E3ECEC" /></L>
    <L c="ts-rise ts-d1"><Step x={138} y={56} a="#F3C15C" b="#C98A2B" top="#FFE3A1" /></L>
    <span className="ts-l ts-drop ts-d5">
      <L c="ts-hop">
        <path d="M140.5 26h-7.5v5.5c0 6 4 9.5 10.5 10M166.5 26h7.5v5.5c0 6-4 9.5-10.5 10" fill="none" stroke="#E0A03A" strokeWidth={3} />
        <path d="M139.5 21H167.5V30C167.5 39 162 44 155.5 45V49H161V53.5H146V49H151.5V45C145 44 139.5 39 139.5 30z" fill="#FFD98A" />
        <path d="M156.5 21H167.5V30C167.5 39 162 44 155.5 45V49H161V53.5H154C157 45 157.5 34 156.5 21z" fill="#D08F2C" />
        <ellipse cx={153.5} cy={21} rx={14} ry={2.8} fill="#8A5614" />
      </L>
    </span>
    <span className="ts-l ts-drop ts-d6">
      <L c="ts-hop ts-hop2">
        <circle cx={126} cy={59} r={7.5} fill="#DDE7E8" />
        <path d="M128.5 51.9a7.5 7.5 0 0 1-6.5 13.5a9 9 0 0 0 6.5-13.5z" fill="#93A8AE" />
      </L>
    </span>
    <span className="ts-l ts-drop ts-d7">
      <L c="ts-hop ts-hop3">
        <circle cx={182} cy={68} r={7.5} fill="#F0A878" />
        <path d="M184.5 60.9a7.5 7.5 0 0 1-6.5 13.5a9 9 0 0 0 6.5-13.5z" fill="#B0663A" />
      </L>
    </span>
  </>
)

function Fire({ unlit }: { unlit?: boolean }) {
  return (
    <>
      <L>
        <path d="M-600 84H200V120H-600z" fill="#5A1A1C" />
        <path d="M-600 84L60 68L104 84zM64 84L118 60L176 84zM150 84L200 66V84z" fill="#421216" />
      </L>
      <span className="ts-fire" data-unlit={unlit || undefined}>
        <span className="ts-glow" />
        <L><ellipse cx={152} cy={94} rx={58} ry={8} fill="#A83B24" fillOpacity={0.55} /></L>
        <L c="ts-sway"><path d="M152 26C156 40 173 46 174 66C175 82 165 92 152 92C139 92 129 82 130 67C130.5 58 136 54 138 46C142 49 144 53 144 57C150 49 153 38 152 26z" fill="#E4472B" /></L>
        <L c="ts-sway ts-sway2"><path d="M153 46C157 55 167 60 167 72C167 84 161 92 152 92C143 92 137 84 137 74C137 67 142 64 143 58C147 61 148 64 148.5 67C152 61 154 54 153 46z" fill="#FF8B3D" /></L>
        <L c="ts-sway ts-sway3"><path d="M152.5 64C155 70 160.5 73 160.5 80.5C160.5 87.5 157 92 152 92C147 92 143.5 87.5 143.5 81C143.5 74 151 72 152.5 64z" fill="#FFDE8F" /></L>
        <L c="ts-ember"><path d="M136 62h2.6v2.6h-2.6zM166 56h2v2h-2z" fill="#FFB765" /></L>
        <L c="ts-ember ts-ember2"><path d="M160 48h2.4v2.4h-2.4zM143 52h1.8v1.8h-1.8z" fill="#FFB765" /></L>
      </span>
      <L>
        <path d="M118 100L178 86.5L181 92.5L122 106z" fill="#7A4A2B" />
        <path d="M184 100L126 86.5L123 92.5L181 106z" fill="#A66B3F" />
        <path d="M184 100L181 106L177 105L180 99z" fill="#E2B184" />
        <path d="M118 100L122 106L126 105.1L122.2 99z" fill="#D59F70" />
      </L>
      {unlit && (
        <>
          <L c="ts-coal"><path d="M140 92l9-2 6 2 8-2.5-7 5-8 .500z" fill="#FF7A3D" /></L>
          <L c="ts-smoke"><path d="M152 84C146 76 159 71 153 62C148 54 158 50 154 42" fill="none" stroke="#D9B8AE" strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" /></L>
        </>
      )}
    </>
  )
}

const PATH = (
  <>
    <L c="ts-stars">
      <path d="M96 16h1.8v1.8H96zM118 30h1.5v1.5H118zM188 14h1.8v1.8h-1.8zM108 44h1.4v1.4h-1.4zM176 40h1.5v1.5h-1.5zM70 26h1.5v1.5H70z" fill="#F6E4D2" />
    </L>
    <L>
      <circle cx={150} cy={30} r={15} fill="#FBE6C8" />
      <path d="M156 16.3a15 15 0 0 1-14 26.3a19 19 0 0 0 14-26.3z" fill="#E3B79B" />
    </L>
    <L c="ts-cloud"><path d="M118 36h26a4 4 0 0 1 0 8h-34a4 4 0 0 1 0-8zM160 24h20a3 3 0 0 1 0 6h-26a3 3 0 0 1 0-6z" fill="#B98BB0" fillOpacity={0.75} /></L>
    <L>
      <path d="M-600 80L40 70L74 48L96 62L122 40L142 58L164 44L186 60L200 52V106H-600z" fill="#6A4688" />
      <path d="M74 48L96 62L90 74L78 62zM122 40L142 58L138 72L126 56zM164 44L186 60L182 72L168 58z" fill="#54357A" />
      <path d="M-600 96L30 88L62 66L92 84L112 68L136 80L176 58L200 72V106H-600z" fill="#452A6B" />
      <path d="M62 66L92 84L84 94L68 80zM112 68L136 80L128 90L116 80zM176 58L200 72V88L180 72z" fill="#331D56" />
    </L>
    <L c="ts-road">
      <path d="M150 72C158 74 160 77 152 80C140 84.5 124 86 128 92C131 97 146 98 148 106H188C186 95 152 95 150 90.5C149 87 166 84 167 78.5C168 74 158 71.5 150 72z" fill="#F2C9A4" />
      <path d="M167 78.5C168 74 158 71.5 150 72C158 73 162.5 75.5 161 79C158.5 84 143 86.5 143.5 91.5C144 96 172 96 176 106H188C186 95 152 95 150 90.5C149 87 166 84 167 78.5z" fill="#C98F8A" />
    </L>
    <L c="ts-walk"><circle cx={166} cy={102} r={7} fill="#FFF1C9" fillOpacity={0.28} /><circle cx={166} cy={102} r={3.2} fill="#FFF6DC" /></L>
    <L><path d="M-600 106L40 98L88 102L118 96L136 106zM200 92L186 98L178 106H200z" fill="#1F1140" /></L>
  </>
)

/** Снег: рисунок высотой в поле, повторённый дважды, — сдвиг на поле замыкает круг. */
const FLAKES = 'M88 12h3v3h-3zM112 40h2v2h-2zM180 22h3v3h-3zM136 70h2v2h-2zM98 84h3v3h-3zM190 64h2v2h-2zM160 8h2v2h-2zM72 56h2v2h-2zM122 96h2v2h-2zM168 90h3v3h-3z'

const ADVENT = (
  <>
    <L>
      <path d="M-600 84C-300 74 -40 92 40 84C110 77 150 84 200 78V106H-600z" fill="#DCE9F2" />
      <path d="M130 96H182L214 112H150z" fill="#A9C2D6" />
    </L>
    <L>
      <path d="M126 58H180V96H126z" fill="#D8433F" />
      <path d="M160 58H180V96H160z" fill="#A52A33" />
      <path d="M147 58H159V96H147z" fill="#FFE3B0" />
      <path d="M126 58H180V62H126z" fill="#7E1D28" />
    </L>
    <L c="ts-beam"><path d="M130 58L96 -26H210L176 58z" fill="#FFE9B8" fillOpacity={0.34} /></L>
    <L c="ts-lid">
      <path d="M122 47H184V59H122z" fill="#EE5B4F" />
      <path d="M163 47H184V59H163z" fill="#BE343A" />
      <path d="M147 47H159V59H147z" fill="#FFF0CF" />
      <path d="M153 47C141 46 134 40 137 35C141 29 151 36 153 47C155 36 165 29 169 35C172 40 165 46 153 47z" fill="#FFE3B0" />
      <path d="M153 47C146 45 140 41 141.5 38C144 35 150 40 153 47zM153 47C156 40 162 35 164.5 38C166 41 160 45 153 47z" fill="#D9A45E" />
    </L>
    <span className="ts-l ts-snow">
      <L><path d={FLAKES} fill="#F4F9FF" fillOpacity={0.85} /></L>
      <svg className="ts-l ts-snow2" width={200} height={106} viewBox="0 0 200 106"><path d={FLAKES} fill="#F4F9FF" fillOpacity={0.85} /></svg>
    </span>
  </>
)
