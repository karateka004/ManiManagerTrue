import coins from '../../assets/photo/tile-coins.webp'
import cup from '../../assets/photo/tile-cup.webp'
import gift from '../../assets/photo/tile-gift.webp'
import match from '../../assets/photo/tile-match.webp'
import matchOff from '../../assets/photo/tile-match-off.webp'
import road from '../../assets/photo/tile-road.webp'

export type Scene = 'coins' | 'podium' | 'flame' | 'path' | 'advent'

/**
 * Снимок, ровный тон под ним (пока грузится — по краю кадра, чтобы не мигало) и
 * точка кадра: на узкой плитке бока срезаются, предмет остаётся целым.
 */
const PHOTO: Record<Scene, { src: string; tone: string; at: string }> = {
  coins: { src: coins, tone: '#2a170c', at: '76%' },
  podium: { src: cup, tone: '#37312b', at: '78%' },
  flame: { src: match, tone: '#0e0e0f', at: '66%' },
  path: { src: road, tone: '#373b42', at: '74%' },
  advent: { src: gift, tone: '#3e3a2d', at: '62%' },
}

/**
 * Обложка плитки хаба «Прогресс» — фотография предмета (3.0): стопка монет,
 * кубок на камне, спичка, дорога. Предмет в правой половине кадра, слева тёмное
 * поле — там висит бейдж с данными. Исходники и кадрирование — scripts/art/build.py.
 *
 * Поле плитки задаёт размер, снимок ложится по нему (cover) — раскладка от
 * загрузки не меняется.
 */
export function TileScene({ scene, unlit }: { scene: Scene; /** Спичка ещё не зажжена: день серии не засчитан. */ unlit?: boolean }) {
  const { src, tone, at } = PHOTO[scene]
  return (
    <span aria-hidden className="absolute inset-0 block" style={{ background: tone }}>
      <Photo src={src} at={at} />
      {/* Целая спичка лежит сверху и растворяется, когда день засчитан, — та же спичка загорается. */}
      {scene === 'flame' && <Photo src={matchOff} at={at} className="tile-match" hidden={!unlit} />}
    </span>
  )
}

function Photo({ src, at, className = '', hidden }: { src: string; at: string; className?: string; hidden?: boolean }) {
  return (
    <img
      src={src}
      alt=""
      width={600}
      height={324}
      decoding="async"
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${className}`}
      style={{ objectPosition: at, opacity: hidden ? 0 : undefined }}
    />
  )
}
