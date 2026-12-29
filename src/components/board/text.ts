import { useMemo } from 'react'
import { useStore } from '../../store/transactions'

/** Тексты рейтинга — едут со шторкой, а не в общем словаре. */
const RU = {
  title: 'Рейтинг',
  'tab.xp': 'Всё время',
  'tab.week': 'Неделя',
  'tab.refs': 'Друзья',

  near: 'Рядом с тобой',
  best: 'Лучшие',
  'best.week': 'Лучшие на неделе',
  all: 'Все места',
  more: 'и ещё {n}',
  and: 'и',
  you: 'ты',
  'you.pod': 'Ты',
  noname: 'Без имени',
  free: 'Свободно',
  place: 'место',
  mine: 'К своей строке',
  show: 'Показать титул другу',

  'ahead': 'впереди на {n} {unit}',
  'ahead.recs': 'впереди примерно на {n} {recs}',
  'lead.solo': 'Ты на первом месте',
  'lead.same': 'Первое место делят {n} {people}',
  'top': 'До первой сотни {n} {unit}',

  'gain.first': 'Запись сегодня даст {n} {unit}',
  'gain.more': 'Ещё одна запись: +{n} {unit}',
  'gain.x': 'Очки дают первые 5 записей за день',
  'max': 'На сегодня взят максимум',

  'out.xp': 'Первая запись, и ты в рейтинге',
  'out.refs': 'Появишься здесь после первой записи друга',
  'empty.week': 'Новая неделя, все с\u00A0нуля',
  'empty.week.x': 'Первая запись даст 6 очков и место на подиуме',
  'empty.xp': 'Здесь пока никого',
  'empty.xp.x': 'Первая запись, и подиум твой',
  'empty.refs': 'Пока никто не звал друзей',
  'empty.refs.x': 'Позови одного, и подиум твой',
  record: 'Записать',

  'err': 'Рейтинг не загрузился',
  'err.x': 'Проверь интернет и попробуй ещё раз',
  'err.retry': 'Повторить',
  'err.stale': 'Нет связи, места с прошлого раза',
  'tg': 'Рейтинг живёт в Telegram',
  'tg.x': 'Открой Кошель через бота, и увидишь своё место',
  privacy:
    'В рейтинге только опыт, уровень, очки недели и число друзей. Суммы доходов и расходов сюда не попадают.',
}
type Key = keyof typeof RU
const EN: Record<Key, string> = {
  title: 'Leaderboard',
  'tab.xp': 'All time',
  'tab.week': 'Week',
  'tab.refs': 'Friends',

  near: 'Around you',
  best: 'Top players',
  'best.week': 'Best this week',
  all: 'All places',
  more: 'and {n} more',
  and: 'and',
  you: 'you',
  'you.pod': 'You',
  noname: 'No name',
  free: 'Open',
  place: 'place',
  mine: 'Go to my row',
  show: 'Show my title to a friend',

  'ahead': 'is {n} {unit} ahead',
  'ahead.recs': 'is about {n} {recs} ahead',
  'lead.solo': 'You are in first place',
  'lead.same': '{n} {people} share first place',
  'top': '{n} {unit} to the top 100',

  'gain.first': 'An entry today gives {n} {unit}',
  'gain.more': 'One more entry: +{n} {unit}',
  'gain.x': 'The first 5 entries of a day give points',
  'max': 'That is the maximum for today',

  'out.xp': 'Add your first entry to join',
  'out.refs': 'You appear here after a friend’s first entry',
  'empty.week': 'A new week, everyone starts from zero',
  'empty.week.x': 'The first entry gives 6 points and a podium place',
  'empty.xp': 'Nobody here yet',
  'empty.xp.x': 'Add an entry and the podium is yours',
  'empty.refs': 'Nobody has invited friends yet',
  'empty.refs.x': 'Invite one and the podium is yours',
  record: 'Add an entry',

  'err': 'Leaderboard did not load',
  'err.x': 'Check your connection and try again',
  'err.retry': 'Try again',
  'err.stale': 'No connection, these places are from last time',
  'tg': 'The leaderboard lives in Telegram',
  'tg.x': 'Open Koshel from the bot to see your place',
  privacy:
    'Only experience, level, weekly points and invited friends are ranked. Your income and expense amounts never get here.',
}

type Forms = readonly [one: string, few: string, many: string]
const WORDS = {
  people: { ru: ['человек', 'человека', 'человек'], en: ['player', 'players'] },
  days: { ru: ['день', 'дня', 'дней'], en: ['day', 'days'] },
  points: { ru: ['очко', 'очка', 'очков'], en: ['point', 'points'] },
  friends: { ru: ['друг', 'друга', 'друзей'], en: ['friend', 'friends'] },
  /** «впереди на 1 друга». */
  friendsBy: { ru: ['друга', 'друга', 'друзей'], en: ['friend', 'friends'] },
  /** «примерно на 21 запись». */
  recs: { ru: ['запись', 'записи', 'записей'], en: ['entry', 'entries'] },
} satisfies Record<string, { ru: Forms; en: readonly [string, string] }>
export type Word = keyof typeof WORDS

function wordOf(en: boolean, w: Word, n: number): string {
  if (en) return WORDS[w].en[n === 1 ? 0 : 1]
  const d = n % 100
  const u = n % 10
  return WORDS[w].ru[d > 10 && d < 20 ? 2 : u === 1 ? 0 : u > 1 && u < 5 ? 1 : 2]
}

export interface BoardText {
  (key: Key, vars?: Record<string, string | number>): string
  /** Слово в нужной форме. */
  w: (word: Word, n: number) => string
  /** Число с разрядами. */
  n: (v: number) => string
}

export function useBoardT(): BoardText {
  const en = useStore((s) => s.lang) === 'en'
  return useMemo(() => {
    const fmt = new Intl.NumberFormat(en ? 'en-US' : 'ru-RU')
    const n = (v: number) => fmt.format(v)
    const f = (key: Key, vars: Record<string, string | number> = {}) =>
      (en ? EN : RU)[key].replace(/\{(\w+)\}/g, (_, k: string) => {
        const v = vars[k] ?? (k in WORDS ? wordOf(en, k as Word, Number(vars.n)) : '')
        // Число и слово за ним не разрываются переносом.
        return typeof v === 'number' ? n(v) : v
      }).replace(/(\d) /g, '$1\u00A0')
    return Object.assign(f, { w: (word: Word, c: number) => wordOf(en, word, c), n })
  }, [en])
}
