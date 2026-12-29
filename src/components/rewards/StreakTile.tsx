import { useEffect, useMemo, useRef, useState } from 'react'
import { Coins, Flame } from 'lucide-react'
import dayjs from 'dayjs'
import { useStore } from '../../store/transactions'
import { selectWeek } from '../../lib/usePrizes'
import { useT } from '../../lib/i18n'
import '../../lib/dict/items'
import '../../lib/dict/progress'
import { hapticNotify, hapticTap } from '../../lib/telegram'
import { effectiveStreak, streakReward, streakWeek } from '../../lib/streak'
import { freezesLeft } from '../../lib/season'
import { burst, flyCoins, floatText, BRAND_FX } from '../../lib/fx'
import { showToast } from '../../lib/toast'
import { clarityEvent } from '../../lib/clarity'
import { getReward } from '../../lib/rewards'
import { TileBadge } from '../ui/Tile'
import { TileScene } from './TileScene'

/**
 * Серия дня — плитка хаба «Прогресс». День засчитывает касание плитки
 * («Забрать +N», как до 2.16) или первая запись за сутки (lib/streakCredit) —
 * что раньше. Награда одна: второй способ в тот же день ничего не добавляет.
 *
 * Пока день не засчитан, костёр на рисунке тлеет, в углу — «Забрать +N»;
 * засчитан — разгорается, в углу — длина серии. До «Недели» под заголовком ещё семь
 * последних дней полосками.
 *
 * Разметка повторяет Tile вручную: у состояния «ждёт» свой бейдж и рисунок —
 * протаскивать этот частный случай в общий Tile незачем.
 */
export function StreakTile() {
  const streak = useStore((s) => s.streak)
  const claimDailyStreak = useStore((s) => s.claimDailyStreak)
  const equipReward = useStore((s) => s.equipReward)
  const t = useT()
  // Семь дней показывает карточка «Неделя» выше — вторые семь полосок здесь лишние.
  const hasWeek = useStore((s) => selectWeek(s) !== null)

  // Заморозки серии из адвента (до 14 января): пропуск, который они закроют, серию не гасит.
  const freezes = freezesLeft(useStore((s) => s.advent))
  const active = effectiveStreak(streak, undefined, freezes)
  const done = streak.lastClaim === dayjs().format('YYYY-MM-DD')
  // Награда за сегодня: продолжение серии, если она жива, иначе первый день.
  const next = streakReward(active > 0 ? streak.count + 1 : 1)
  const week = useMemo(() => streakWeek(streak, undefined, freezes), [streak, freezes])

  // День засчитан, пока плитка на экране (касанием или записью из шторки
  // поверх «Прогресса»), — сегодняшняя полоска и число серии с отскоком.
  const [justDone, setJustDone] = useState(false)
  const wasDone = useRef(done)
  useEffect(() => {
    if (done && !wasDone.current) setJustDone(true)
    wasDone.current = done
  }, [done])
  const badgeRef = useRef<HTMLSpanElement>(null)

  const onClick = () => {
    if (done) {
      hapticTap()
      return
    }
    // Координаты бейджа — до изменения стора: после него бейдж сменится.
    const from = badgeRef.current?.getBoundingClientRect()
    const credit = claimDailyStreak()
    if (!credit) return
    hapticNotify('success')
    clarityEvent('streak_tap')
    if (from) {
      const at = { x: from.left + from.width / 2, y: from.top + from.height / 2 }
      floatText(at, `+${credit.coins}`)
      flyCoins(at, Math.min(8, 3 + Math.round(credit.coins / 5)))
      // Рубеж серии (3/7/14/30 дней) — небольшое конфетти поверх монеток.
      if (credit.milestone) burst(at, { colors: BRAND_FX, count: 22, spread: 110, confetti: true })
    }
    // Подарок за рубеж — тостом с «Надеть»: вещь уже в купленном.
    const gift = getReward(credit.gift)
    if (gift) {
      showToast({
        icon: 'gift',
        text: t('streak.gift', { n: credit.milestone }),
        sub: t('reward.' + gift.id + '.name'),
        duration: 7000,
        action: { label: t('roadpass.equip'), run: () => equipReward(gift.kind, gift.id) },
      })
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-disabled={done}
      data-streak-tile={done ? 'done' : 'wait'}
      className="press-soft relative flex w-full flex-col overflow-hidden rounded-4xl bg-surface-raised text-left shadow-soft"
    >
      <div className="relative h-[106px] w-full overflow-hidden">
        <TileScene scene="flame" unlit={!done} />
        <div className="absolute left-2.5 top-2.5">
          {done ? (
            <TileBadge>
              <span className={`inline-flex items-center gap-1 ${justDone ? 'pop' : ''}`}>
                <Flame size={12} strokeWidth={2.6} aria-hidden />
                {active}
              </span>
            </TileBadge>
          ) : (
            <span
              ref={badgeRef}
              className="sheen flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold tabular-nums text-orange-700 shadow-soft"
            >
              {t('quest.claim')} +{next.coins}
              <Coins size={11} strokeWidth={2.6} aria-hidden />
            </span>
          )}
        </div>
      </div>

      <div className="tile-text">
        <div className="text-[16px] font-bold leading-tight text-ink">{t('streak.title')}</div>
        {/* Семь последних дней: закрашены дни серии; сегодняшний, пока день не
            засчитан, мягко «дышит», после — заполняется с отскоком. */}
        {!hasWeek && (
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
        )}
      </div>
    </button>
  )
}
