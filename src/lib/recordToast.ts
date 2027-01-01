import { RECORD_COINS, takeStreakCredit, useStore } from '../store/transactions'
import { createElement } from 'react'
import { Flame } from 'lucide-react'
import type { StreakCredit } from './streakCredit'
import { undoCreditPatch } from './streakHistory'
import { coinsWord, translate, type Lang } from './i18n'
import './dict/entry'
import './dict/items'
import { showToast } from './toast'
import { clarityEvent } from './clarity'

/**
 * Тост после НОВОЙ записи — один для шторки записи и «Пора записать» на Главной:
 * первая за день — «3-й день подряд» с огоньком (дальше — «Записано»), категория
 * и сумма, монеты, подарок за рубеж
 * серии и «Отменить». Слот тоста один (lib/toast): серия — в той же плашке, не
 * вторым тостом. Модуль ленивый (шторка записи, «Пора записать» — импортом
 * по нажатию): тексты серии — здесь, не в общем словаре.
 */

// Без «Записано ·» впереди: тост с огоньком и так приходит сразу после
// «Записать», а с ним строка не влезала и на 375 px («Записано · 12-й…»).
// Что записано — во второй строке (категория и сумма).
const TEXT: Record<'streak' | 'start' | 'gift', Record<Lang, string>> = {
  streak: { ru: '{n}-й день подряд', en: 'Day {n} in a row' },
  start: { ru: 'Серия началась', en: 'Streak started' },
  gift: { ru: 'Подарок за {n} дней подряд\u00A0— «{name}»', en: 'Gift for a {n}-day streak\u00A0— “{name}”' },
}

export interface RecordSnapshot {
  coins: number
  coinDay: string | null
}

/**
 * Показать тост записи `id`. `snap` — монеты и coinDay до commitTransaction,
 * `credit` — takeStreakCredit() сразу после неё. `sub` — «Еда · −300 €».
 * Возвращает, сколько монет принесла запись (вместе с днём серии), — шторке для
 * эффекта первой записи дня.
 */
export function showRecordToast(
  id: string,
  snap: RecordSnapshot,
  sub: string,
  credit: StreakCredit | null = takeStreakCredit(),
  /** Запись разожгла костёр на Главной: про серию скажет он, в тосте — просто «Записано». */
  plain = false,
): number {
  const s = useStore.getState()
  const lang = s.lang
  const t = (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars)
  const own = (k: keyof typeof TEXT, vars: Record<string, string | number> = {}) =>
    (TEXT[k][lang] ?? TEXT[k].ru).replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? ''))
  const recordCoins = s.coinDay !== snap.coinDay ? RECORD_COINS : 0
  const gained = Math.max(0, s.coins - snap.coins)
  if (credit) clarityEvent('streak_day')

  const text = credit && !plain
    ? credit.count > 1
      ? own('streak', { n: credit.count })
      : own('start')
    : t('toast.saved')
  // Подарок за рубеж — главная новость: во второй строке вместо суммы.
  const line = credit?.gift
    ? own('gift', { n: credit.milestone, name: t('reward.' + credit.gift + '.name') })
    : `${sub}${gained > 0 && !plain ? ` · +${gained} ${coinsWord(lang, gained)}` : ''}`

  showToast({
    icon: gained > 0 && !plain ? 'coins' : 'check',
    ...(credit && !plain ? { glyph: createElement(Flame, { size: 15, strokeWidth: 2.6, className: 'text-orange-400' }) } : {}),
    text,
    // «+7 монет» — во второй строке: в первой на 320 px оно обрезалось.
    sub: line,
    ...(credit?.gift ? { duration: 7000 } : {}),
    action: {
      label: t('toast.undo'),
      // Монеты за первую запись дня и день серии уходят вместе с записью
      // (день с выпавшей вещью-подарком остаётся — см. undoCreditPatch).
      run: () =>
        useStore.getState().undoCommit(id, {
          coins: recordCoins,
          coinDay: snap.coinDay,
          streak: credit ? (s) => undoCreditPatch(s, credit) : undefined,
        }),
    },
  })
  return gained
}
