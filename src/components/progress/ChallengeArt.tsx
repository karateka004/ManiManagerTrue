import type { ReactNode } from 'react'
import type { ChallengeId } from '../../lib/usePrizes'

/**
 * Рисунок испытания недели — маленький плакат в кольце прогресса, тем же почерком,
 * что плитки (rewards/TileScene): ровные плоскости, свет слева сверху. Подвижная
 * часть — отдельный <svg>, движение — `.pgh-a-*` в styles/pg-hub.css.
 */
export function ChallengeArt({ id }: { id: ChallengeId }) {
  return <span className={`pgh-art pgh-art-${id}`}>{ART[id]}</span>
}

function L({ c, children }: { c?: string; children: ReactNode }) {
  return (
    <svg className={c} width={34} height={34} viewBox="0 0 34 34">
      {children}
    </svg>
  )
}

const ART: Record<ChallengeId, ReactNode> = {
  // Записал сразу — костёр ещё горячий.
  fresh: (
    <>
      <L c="pgh-a-sway"><path d="M17 5C18.5 11 25.5 13 25.5 20.5C25.5 26 21.8 29 17 29C12.2 29 8.5 25.8 8.5 20.8C8.5 17 10.8 15.5 11.5 12C13 13 13.7 14.5 13.8 16C16 13 17.3 9.5 17 5z" fill="#E4472B" /></L>
      <L c="pgh-a-sway pgh-a-sway2"><path d="M17.2 14.5C18.5 18 21.5 19 21.5 23C21.5 26.5 19.5 29 17 29C14.5 29 12.5 27 12.5 23.8C12.5 20 16.5 19 17.2 14.5z" fill="#FFC163" /></L>
    </>
  ),
  // Траты по категориям: круг из долей, одна выдвигается.
  cats: (
    <>
      <L>
        <path d="M17 17.5V7A10.5 10.5 0 1 0 24.4 24.9z" fill="#F0B24A" />
        <path d="M17 17.5L7.9 12.25A10.5 10.5 0 0 1 17 7z" fill="#FBE6C8" />
        <path d="M17 17.5L24.4 24.9A10.5 10.5 0 0 1 11.75 26.6z" fill="#C98528" />
      </L>
      <L c="pgh-a-slice"><path d="M18 16.5V6A10.5 10.5 0 0 1 25.4 23.9z" fill="#3FB39B" /><path d="M18 16.5L28.5 16.5A10.5 10.5 0 0 1 25.4 23.9z" fill="#25806F" /></L>
    </>
  ),
  // Записка, по строке идёт карандаш.
  notes: (
    <>
      <L>
        <path d="M8 8.5H25V27H8z" fill="#FBE6C8" />
        <path d="M20 8.5H25V27H20z" fill="#E3C49C" />
        <path d="M11 13H20V14.8H11zM11 17H18V18.8H11z" fill="#A9764A" />
      </L>
      <L c="pgh-a-write">
        <path d="M12.5 23.5L14 19.7L24.2 9.5L26.7 12L16.5 22.2z" fill="#F0B24A" />
        <path d="M15.25 20.95L25.45 10.75L26.7 12L16.5 22.2z" fill="#C06A2C" />
        <path d="M12.5 23.5L14 19.7L16.5 22.2z" fill="#4A2A16" />
      </L>
    </>
  ),
  // Сообщение боту: три точки набирают ответ.
  bot: (
    <>
      <L>
        <path d="M7 9.5H27V22.5H15.5L10.5 27V22.5H7z" fill="#EAF2F7" />
        <path d="M21.5 9.5H27V22.5H18z" fill="#B4CADB" />
      </L>
      {[12, 17, 22].map((x, i) => (
        <L key={x} c={`pgh-a-type pgh-a-t${i}`}><circle cx={x} cy={16} r={1.8} fill="#235A83" /></L>
      ))}
    </>
  ),
}
