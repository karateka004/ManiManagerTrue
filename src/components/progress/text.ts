/**
 * Тексты хаба «Прогресса» 3.0 (ru/en) — ленивым чанком вкладки, не в общем
 * словаре. Как components/analytics/text.ts: переменные — `{name}`, склонения —
 * функциями ниже. \\u2060 у дефиса: «9-й» не рвётся между строками.
 */
import { useStore } from '../../store/transactions'
import type { Lang } from '../../lib/i18n'

const RU = {
  'hero.to': 'До {n}\u2060-\u2060го',
  'hero.top': 'Все 30 уровней пройдены',
  'hero.open': 'Открыть «Путь»: {name}, {n}\u2060-\u2060й уровень',
  'hero.new_card': 'Обложка',
  'hero.new_title': 'Титул',
  'hero.new_frame': 'Рамка',
  'hero.at': '{what} на\u00A0{n}\u2060-\u2060м\u00A0уровне',
  'hero.days': '{what} через\u00A0{n}\u00A0{word} с\u00A0записью',
  'hero.ready1': 'Награда ждёт',
  'hero.ready': 'Награды ждут: {n}',
  'got.one': 'Твоё: «{name}»',
  'got.many': 'Получено вещей: {n}',
  'got.look': 'Посмотреть',

  'week.title': 'Неделя',
  'week.tap': 'без записи, в\u00A0отметки не идёт',
  'week.d_record': 'есть запись',
  'week.d_tap': 'без записи',
  'week.d_empty': 'пусто',
  'week.d_future': 'впереди',
  'week.d_today': 'сегодня',
  'week.mark': '{n} {word}',
  'week.all': 'Все 7',
  'week.got': 'Получено',
  'week.closed': 'Неделя закрыта',
  'week.past': 'За прошлые недели',
  'ch.fresh_x': 'Записывай траты в\u00A0тот\u00A0же\u00A0день: {have}\u00A0из\u00A0{need}\u00A0дней',
  'ch.cats_x': 'Записи в\u00A0разных категориях: {have}\u00A0из\u00A0{need}',
  'ch.notes_x': 'Подписывай, на\u00A0что ушло: {have}\u00A0из\u00A0{need}\u00A0дней',
  'ch.bot_x': 'Напиши «Ушло 300 на\u00A0кофе»: {have}\u00A0из\u00A0{need}\u00A0записей',
  'ch.kicker': 'Испытание недели',
  'ch.open_bot': 'Открыть чат',

  'claim': 'Забрать',

  'back.title': 'С возвращением',
  'back.add': 'Записать',

  'tile.rating': 'Рейтинг',
  'tile.path': 'Путь',
  'tile.place': '№\u00A0{n}',

  'q.ready': 'Готово: {n}',
  'q.have': '{n} из {total}',
  'q.first': 'Записать',
  'q.next': 'Новые задания\u00A0— через\u00A0{time}',

  'fr.title': 'Друзья',
  'fr.mark': '{n} {word}',
  'fr.got': 'получено',
  'fr.call': 'Позвать друга',
  'fr.copy': 'Скопировать ссылку',
  'fr.each': 'За каждого, кто сделает первую запись: {xp}\u00A0XP и\u00A0{coins}\u00A0монет.',
  'fr.show': 'Кто пришёл: {n}',
} as const

const EN: Record<keyof typeof RU, string> = {
  'hero.to': 'To level {n}',
  'hero.top': 'All 30 levels done',
  'hero.open': 'Open the Path: {name}, level {n}',
  'hero.new_card': 'Cover',
  'hero.new_title': 'Title',
  'hero.new_frame': 'Frame',
  'hero.at': '{what} at\u00A0level\u00A0{n}',
  'hero.days': '{what} in\u00A0{n}\u00A0{word} with an\u00A0entry',
  'hero.ready1': 'A reward is waiting',
  'hero.ready': 'Rewards waiting: {n}',
  'got.one': 'Yours: “{name}”',
  'got.many': 'New items: {n}',
  'got.look': 'View',

  'week.title': 'This week',
  'week.tap': 'no entry that day, doesn’t count here',
  'week.d_record': 'has an entry',
  'week.d_tap': 'no entry',
  'week.d_empty': 'empty',
  'week.d_future': 'ahead',
  'week.d_today': 'today',
  'week.mark': '{n} {word}',
  'week.all': 'All 7',
  'week.got': 'Claimed',
  'week.closed': 'Week complete',
  'week.past': 'From past weeks',
  'ch.fresh_x': 'Log spending the same day it happens: {have}\u00A0of\u00A0{need}\u00A0days',
  'ch.cats_x': 'Entries in different categories: {have}\u00A0of\u00A0{need}',
  'ch.notes_x': 'Add a note on what it was for: {have}\u00A0of\u00A0{need}\u00A0days',
  'ch.bot_x': 'Send “Spent 300 on\u00A0coffee”: {have}\u00A0of\u00A0{need}\u00A0entries',
  'ch.kicker': 'Weekly challenge',
  'ch.open_bot': 'Open the chat',

  'claim': 'Claim',

  'back.title': 'Welcome back',
  'back.add': 'Add an entry',

  'tile.rating': 'Leaderboard',
  'tile.path': 'Path',
  'tile.place': '#{n}',

  'q.ready': 'Ready: {n}',
  'q.have': '{n} of {total}',
  'q.first': 'Add',
  'q.next': 'New quests in\u00A0{time}',

  'fr.title': 'Friends',
  'fr.mark': '{n} {word}',
  'fr.got': 'claimed',
  'fr.call': 'Invite a friend',
  'fr.copy': 'Copy link',
  'fr.each': 'For each friend who adds a first entry: {xp}\u00A0XP and {coins}\u00A0coins.',
  'fr.show': 'Who joined: {n}',
}

export type HubKey = keyof typeof RU
export type HubT = (key: HubKey, vars?: Record<string, string | number>) => string

function fill(s: string, vars?: Record<string, string | number>): string {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] === undefined ? `{${k}}` : String(vars[k]))) : s
}

/** Тексты хаба на языке человека. */
export function useHubT(): HubT {
  const en = useStore((s) => s.lang) === 'en'
  return (key, vars) => fill(en ? EN[key] : RU[key], vars)
}

/** 1 / 2–4 / 5+ по-русски, один или много по-английски. */
function word(lang: Lang, n: number, ru: readonly [string, string, string], en: readonly [string, string]): string {
  if (lang === 'en') return n === 1 ? en[0] : en[1]
  const m = n % 100
  const d = n % 10
  return m > 10 && m < 20 ? ru[2] : d === 1 ? ru[0] : d > 1 && d < 5 ? ru[1] : ru[2]
}

export const friendsWord = (lang: Lang, n: number) => word(lang, n, ['друг', 'друга', 'друзей'], ['friend', 'friends'])
