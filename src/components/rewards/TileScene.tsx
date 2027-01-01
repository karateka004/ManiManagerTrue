import '../../styles/tile-scene.css'

export type Scene = 'coins' | 'podium' | 'flame' | 'path' | 'advent'

/**
 * Обложка плитки хаба «Прогресс» (3.4): пиксельный мир тем же языком, что легендарные карточки и «Итоги года».
 * Картинки печёт `scripts/skins/px.mjs tiles/<имя>` из `scripts/skins/tiles/`, слои и движение — `.ts-*` в
 * styles/tile-scene.css.
 *
 * Поле 360×107 стоит у правого нижнего угла: на узкой плитке левый край срезается (там бейдж), на широкой
 * виден весь мир. Слои движения — отдельные элементы: прозрачность и сдвиг ведёт композитор.
 */
export function TileScene({ scene, unlit }: { scene: Scene; /** Костёр ещё не разожжён: день серии не засчитан. */ unlit?: boolean }) {
  return (
    <span aria-hidden className={`ts ts-${scene}`}>
      <span className="ts-l" />
      <span className="ts-l ts-a" data-unlit={unlit || undefined} />
      <span className="ts-l ts-b" data-unlit={unlit || undefined} />
      {scene === 'podium' && <span className="ts-l ts-c" />}
    </span>
  )
}
