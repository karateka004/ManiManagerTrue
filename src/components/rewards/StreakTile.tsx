import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Check, Plus } from 'lucide-react'
import { useStore } from '../../store/transactions'
import { daysWord, useT } from '../../lib/i18n'
import { hapticTap } from '../../lib/telegram'
import dayjs from 'dayjs'
import { effectiveStreak, streakWeek } from '../../lib/streak'
import { freezesLeft } from '../../lib/season'
import { STREAK_GIFTS } from '../../lib/rewards'
import { TILE_RGB, TileBadge } from '../ui/Tile'
import { TileScene } from './TileScene'

/**
 * Серия записей (2.16) — плитка хаба «Прогресс». День засчитывает первая
 * запись за сутки (lib/streakCredit), а не касание плитки: удержание делают
 * записи в разные дни, а не заходы за монетами.
 *
 * Пока сегодня записи нет, поле обложки горит сплошным градиентом, а в углу —
 * «Записать»: тап открывает шторку записи, как «+». Засчитано — галочка и счёт.
 * Под заголовком — длина серии (или счёт до подарка) и семь последних дней.
 *
 * Разметка повторяет Tile вручную: у горячего состояния своё поле и свой цвет
 * сцены — протаскивать этот частный случай в общий Tile незачем.
 */
export function StreakTile({ festive, onAdd }: { festive?: boolean; onAdd?: () => void }) {
  const streak = useStore((s) => s.streak)
  const lang = useStore((s) => s.lang)
  const t = useT()

  // Заморозки серии из адвента (до 14 января): пропуск, который они закроют, серию не гасит.
  const freezes = freezesLeft(useStore((s) => s.advent))
  const active = effectiveStreak(streak, undefined, freezes)
  const done = streak.lastClaim === dayjs().format('YYYY-MM-DD')
  const week = useMemo(() => streakWeek(streak, undefined, freezes), [streak, freezes])

  // День засчитан, пока плитка на экране (запись из шторки поверх «Прогресса»), —
  // сегодняшняя полоска и галочка с отскоком.
  const [justDone, setJustDone] = useState(false)
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) setJustDone(true)
    wasDone.current = done
  }, [done])

  const onClick = () => {
    hapticTap()
    if (!done) onAdd?.()
  }

  // Ближайший рубеж с подарком: до него три дня или меньше — пишем счёт до
  // него («4 из 7 до подарка») вместо рекорда: это повод не пропустить завтра.
  const giftDay = Object.keys(STREAK_GIFTS)
    .map(Number)
    .sort((a, b) => a - b)
    .find((day) => day > active)
  const giftSoon = giftDay !== undefined && giftDay - active <= 3

  const subtitle =
    active > 0
      ? giftSoon
        ? t('streak.gift_hint', { n: active, of: giftDay })
        : t('streak.in_row', { n: active, word: daysWord(lang, active) }) +
          (streak.best > active ? ' · ' + t('roadpass.streak_record', { best: streak.best }) : '')
      : t('streak.none')

  return (
    <button
      type="button"
      onClick={onClick}
      data-streak-tile={done ? 'done' : 'wait'}
      data-add-from="tile"
      style={{ '--tile-a': done ? TILE_RGB.orange : '255 255 255' } as CSSProperties}
      className="press-soft relative flex min-h-[154px] w-full flex-col overflow-hidden rounded-4xl bg-surface-raised text-left shadow-soft"
    >
      <div
        className={`relative h-[106px] w-full overflow-hidden ${
          done ? 'tile-art' : 'bg-gradient-to-br from-amber-400 to-orange-500'
        }`}
      >
        <TileScene scene="flame" festive={festive} />
        <div className="absolute right-2.5 top-2.5">
          {done ? (
            <TileBadge>
              <Check size={13} strokeWidth={3} className={justDone ? 'pop' : ''} />
            </TileBadge>
          ) : (
            <span className="sheen flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-orange-600 shadow-soft">
              <Plus size={12} strokeWidth={3} />
              {t('due.record')}
            </span>
          )}
        </div>
      </div>

      <div className="w-full px-4 pb-4 pt-3">
        <div className="text-[16px] font-bold leading-tight text-ink">{t('streak.title')}</div>
        <div className="mt-1 text-[12px] leading-snug text-ink-subtle">{subtitle}</div>
        {/* Семь последних дней: закрашены дни серии; сегодняшний, пока записи
            нет, мягко «дышит», после записи — заполняется с отскоком. */}
        <span className="mt-2 flex gap-[3px]" aria-hidden>
          {week.map((on, i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                on ? 'bg-orange-500' : i === 6 && !done ? 'breathe bg-orange-500/40' : 'bg-surface-sunken'
              } ${i === 6 && on && justDone ? 'pop' : ''}`}
            />
          ))}
        </span>
      </div>
    </button>
  )
}
