import clsx from 'clsx'

/**
 * Красная коробка с плитки «Подарок ждёт» (scripts/skins/gifts/box.mjs, mini.mjs): коробка и крышка с бантом —
 * отдельными слоями. `live` — ждёт: крышка приподнимается; `open` — крышка парит, из-под неё свет, `pop` — с самим
 * открытием. `mini` — маленькая, для ячейки шкатулки. Движение — `.adv-gift` в styles/advent.css.
 */
export function GiftBox({ size = 36, mini, live, open, pop }: { size?: number; mini?: boolean; live?: boolean; open?: boolean; pop?: boolean }) {
  return (
    <span className={clsx('adv-gift', mini && 'is-mini', live && 'is-live', open && 'is-open', pop && 'is-pop')} style={{ width: size, height: size }} aria-hidden>
      {open && <i className="adv-gift-light" />}
      <i className="adv-gift-box" />
      <i className="adv-gift-lid" />
    </span>
  )
}
