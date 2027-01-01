import { memo, useMemo } from 'react'
import { useStore } from '../../../store/transactions'
import { doorPrize, type DoorPrize, type DoorState } from '../../../lib/advent'
import { ADVENT_FINAL_NEED, finalKey, openedCount } from '../../../lib/season'
import { GiftBox } from './GiftBox'
import { GiftGlyph } from './GiftGlyph'
import { useAdventT } from '../text'
import { weekGrid, type BoardProps } from './types'

/**
 * Шкатулка: гранатовая коробка под золотой лентой с бантом, 31 ящичек по дням
 * недели, всё — пиксельное, как плитки «Прогресса» (scripts/skins/gifts). Крышечка с
 * числом откидывается вверх — внутри лежит подарок окошка (рамка, титул, монеты…).
 * На крышке дня — флажок «ты здесь», как на полосе уровня. В пустых клетках
 * последней недели — отсек главного подарка.
 */
const WEEK = {
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
}

/** memo: см. AdventCalendar — пропсы стабильны, пока окошки и день те же. */
export const BoxBoard = memo(function BoxBoard({ year, phase, states, selected, opening, doorRef, onDoor, label }: BoardProps) {
  const lang = useStore((s) => s.lang)
  const advent = useStore((s) => s.advent)
  const t = useAdventT()
  const grid = useMemo(() => weekGrid(year), [year])
  const firstCol = grid[0].col
  const last = grid[30]
  const tail = 6 - last.col
  // Золотой и живой — только пока его можно забрать.
  const finalReady = phase === 'finale' && !advent.includes(finalKey(year)) && openedCount(advent, year) >= ADVENT_FINAL_NEED

  return (
    <div className="adv-board adv-box-board" data-advent-board="box">
      <span className="bx-ribbon" aria-hidden />
      <span className="bx-bow" aria-hidden />

      <div className="bx-week" aria-hidden>
        {WEEK[lang === 'en' ? 'en' : 'ru'].map((d, i) => (
          <span key={d} className={i >= 5 ? 'is-we' : ''}>
            {d}
          </span>
        ))}
      </div>

      <div className="bx-grid">
        {Array.from({ length: firstCol }, (_, c) => (
          <span key={`m${c}`} className="bx-medal" style={{ gridColumn: c + 1, gridRow: 1 }} aria-hidden>
            <i className="bx-bit" />
          </span>
        ))}
        {states.map((state, i) => {
          const day = i + 1
          // Только что нажатое рисуем открытым, не дожидаясь стора (AdventCalendar.commit).
          const shown = opening === day ? 'open' : state
          return (
            <Cell
              key={day}
              day={day}
              col={grid[i].col}
              row={grid[i].row}
              state={shown}
              prize={shown === 'open' ? doorPrize(day, advent, year) : null}
              selected={selected === day}
              opening={opening === day}
              label={label(day, shown)}
              doorRef={doorRef}
              onDoor={onDoor}
            />
          )
        })}
        {tail >= 2 && (
          <span
            className={`bx-final ${finalReady ? 'is-ready' : ''}`}
            style={{ gridColumn: `${last.col + 2} / span ${tail}`, gridRow: last.row + 1 }}
            aria-hidden
          >
            <GiftBox mini live={finalReady} />
            <span>{t('coll.final')}</span>
          </span>
        )}
      </div>
    </div>
  )
})

interface CellProps extends Pick<BoardProps, 'doorRef' | 'onDoor'> {
  day: number
  col: number
  row: number
  state: DoorState
  /** Что лежит в открытом ящичке. */
  prize: DoorPrize | null
  selected: boolean
  opening: boolean
  label: string
}

const samePrize = (a: DoorPrize | null, b: DoorPrize | null) =>
  a === b || (!!a && !!b && a.type === b.type && (a as { id?: string | null }).id === (b as { id?: string | null }).id)

/** Ящичек. memo: доска перерисовывается на каждое открытие, а меняется в ней одно окошко. */
const Cell = memo(
  function Cell({ day, col, row, state, prize, selected, opening, label, doorRef, onDoor }: CellProps) {
    const ref = useMemo(() => doorRef(day), [doorRef, day])
    const paper = (col + row) % 4
    return (
      <button
        ref={ref}
        type="button"
        data-day={day}
        data-state={state}
        onClick={() => onDoor(day)}
        aria-label={label}
        className={['adv-door', 'bx-cell', `is-${state}`, selected ? 'is-sel' : '', opening ? 'is-opening' : ''].join(' ')}
        style={{ gridColumn: col + 1, gridRow: row + 1 }}
      >
        <span className="bx-well">
          <span className="bx-tissue" />
          {prize && (
            <span className="bx-ks">
              <GiftGlyph prize={prize} />
            </span>
          )}
        </span>
        <span className={`bx-lid paper-${paper}`}>
          <span className="bx-num">{day}</span>
          {state === 'today' && (
            <span className="bx-flag" aria-hidden>
              <i className="bx-bit is-pole" />
              <i className="bx-bit is-cloth pgh-wave" />
            </span>
          )}
        </span>
      </button>
    )
  },
  (a, b) =>
    (Object.keys(b) as (keyof CellProps)[]).every((k) => (k === 'prize' ? samePrize(a.prize, b.prize) : a[k] === b[k])),
)
