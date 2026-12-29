/**
 * Подарок с плитки «Серия дня» в декабре (rewards/TileScene) — тем же рисунком: главный
 * подарок на доске и неоткрытые окошки. Крышка отдельным <svg>: у ждущего приподнимается
 * (`.adv-gift.is-live`, styles/advent.css).
 */
export function GiftBox({ size = 40, live }: { size?: number; live?: boolean }) {
  const svg = { width: size, height: size, viewBox: '0 0 40 40' }
  return (
    <span className={live ? 'adv-gift is-live' : 'adv-gift'} style={{ width: size, height: size }} aria-hidden>
      <svg {...svg}>
        <path d="M6 18H34V37H6z" fill="#D8433F" />
        <path d="M25 18H34V37H25z" fill="#A52A33" />
        <path d="M17 18H23V37H17z" fill="#FFE3B0" />
        <path d="M6 18H34V21H6z" fill="#7E1D28" />
      </svg>
      <svg {...svg}>
        <path d="M4 12H36V19H4z" fill="#EE5B4F" />
        <path d="M26 12H36V19H26z" fill="#BE343A" />
        <path d="M17 12H23V19H17z" fill="#FFF0CF" />
        <path d="M20 12C13 11.5 9 8 10.7 5C13 1.5 19 5.5 20 12C21 5.5 27 1.5 29.3 5C31 8 27 11.5 20 12z" fill="#FFE3B0" />
        <path d="M20 12C15.9 10.8 12.5 8.5 13.3 6.8C14.8 5 18.3 8 20 12zM20 12C21.7 8 25.2 5 26.7 6.8C27.5 8.5 24.1 10.8 20 12z" fill="#D9A45E" />
      </svg>
    </span>
  )
}
