/**
 * Тексты хаба «Прогресса» 3.0 (ru/en) — ленивым чанком вкладки, не в общем
 * словаре. Как components/analytics/text.ts: переменные — `{name}`, склонения —
 * функциями ниже. \\u2060 у дефиса: «9-й» не рвётся между строками.
 */
import { useStore } from '../../store/transactions'
import type { Lang } from '../../lib/i18n'

const RU = {
  'hero.sub': '{rank}\u00A0· {n}\u2060-\u2060й\u00A0уровень',
  'hero.to': 'До {n}\u2060-\u2060го',
  'hero.about': 'около\u00A0{n} {word}',
  'hero.top': 'Все 30 уровней пройдены',
  'hero.open': 'Открыть «Путь»: {name}, {n}\u2060-\u2060й уровень',
  'hero.new_card': 'Новая обложка',
  'hero.new_title': 'Новый титул',
  'hero.new_frame': 'Новая рамка',
  'hero.at': 'на\u00A0{n}\u2060-\u2060м\u00A0уровне',
  'hero.days': 'ещё\u00A0{n} {word} с\u00A0записью',
  'hero.ready1': 'Награда ждёт',
  'hero.ready': 'Награды ждут: {n}',
  'hero.ready_at': 'за\u00A0{n}\u2060-\u2060й\u00A0уровень',
  'hero.ready_coins': 'и ещё\u00A0{coins} {word}',
  'got.one': 'Твоё: «{name}»',
  'got.many': 'Получено вещей: {n}',
  'got.look': 'Посмотреть',

  'week.title': 'Неделя',
  'week.days': '{n} {word} с\u00A0записью',
  'week.none': 'пока без записей',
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
  'week.closed_x': 'Всё собрано. Новая\u00A0— в\u00A0понедельник',
  'week.past': 'За прошлые недели',
  'week.past_x': '+{xp}\u00A0XP, {coins}\u00A0{word}',
  'ch.fresh': 'По горячим следам',
  'ch.fresh_x': 'Записывай траты в\u00A0тот же день\u00A0— {need} дня за неделю, есть\u00A0{have}',
  'ch.cats': 'Вся картина',
  'ch.cats_x': 'Записи в\u00A0{need} разных категориях, есть\u00A0{have}',
  'ch.notes': 'С подписью',
  'ch.notes_x': 'Подпиши, на что ушло,\u00A0— в\u00A0{need} разных дня, есть\u00A0{have}',
  'ch.bot': 'Напиши боту',
  'ch.bot_x': 'Отправь {need} записи сообщением, есть\u00A0{have}',
  'ch.kicker': 'Испытание недели',
  'ch.add': 'Записать',
  'ch.open_bot': 'Открыть чат',
  'ch.bot_hint': 'Например: «Ушло 300 на\u00A0кофе»',

  'claim': 'Забрать',

  'back.title': 'С возвращением',
  'back.text': 'Уровень, монеты и вещи на месте. Начни с\u00A0одной записи за сегодня.',
  'back.add': 'Записать',

  'tile.deal': 'Витрина\u00A0−{pct}%',
  'tile.shop_all': 'Коллекция собрана',
  'tile.rating': 'Рейтинг',
  'tile.path': 'Путь',
  'tile.path_left': 'Ещё {n} {word}',
  'tile.path_top': 'Пройден весь',
  'tile.path_ready': 'Ждут награды: {n}',
  'tile.gift': 'подарок\u00A0на\u00A0{n}\u2060-\u2060й',

  'q.ready': 'Готово: {n}',
  'q.reward': '+{xp}\u00A0XP, {coins}\u00A0{word}',
  'q.have': '{n} из {total}',
  'q.first': 'Записать',
  'q.next': 'Новые задания\u00A0— через\u00A0{time}',

  'fr.title': 'Друзья',
  'fr.of': '{n} из {total}',
  'fr.mark': '{n} {word}',
  'fr.got': 'получено',
  'fr.call': 'Позвать друга',
  'fr.copy': 'Скопировать ссылку',
  'fr.each': 'За каждого, кто начнёт записывать,\u00A0— сразу {xp}\u00A0XP и\u00A0{coins}\u00A0монет.',
  'fr.show': 'Кто пришёл: {n}',
} as const

const EN: Record<keyof typeof RU, string> = {
  'hero.sub': '{rank}\u00A0· level\u00A0{n}',
  'hero.to': 'To level {n}',
  'hero.about': 'about\u00A0{n} {word}',
  'hero.top': 'All 30 levels done',
  'hero.open': 'Open the Path: {name}, level {n}',
  'hero.new_card': 'New card skin',
  'hero.new_title': 'New title',
  'hero.new_frame': 'New frame',
  'hero.at': 'at\u00A0level\u00A0{n}',
  'hero.days': '{n} more {word} with an\u00A0entry',
  'hero.ready1': 'A reward is waiting',
  'hero.ready': 'Rewards waiting: {n}',
  'hero.ready_at': 'for\u00A0level\u00A0{n}',
  'hero.ready_coins': 'plus\u00A0{coins} {word}',
  'got.one': 'Yours: “{name}”',
  'got.many': 'New items: {n}',
  'got.look': 'View',

  'week.title': 'This week',
  'week.days': '{n} {word} with an\u00A0entry',
  'week.none': 'no entries yet',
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
  'week.closed_x': 'All collected. A new one starts on\u00A0Monday',
  'week.past': 'From past weeks',
  'week.past_x': '+{xp}\u00A0XP, {coins}\u00A0{word}',
  'ch.fresh': 'While it’s fresh',
  'ch.fresh_x': 'Log spending the same day it happens\u00A0— {need} days this week, {have} so\u00A0far',
  'ch.cats': 'The full picture',
  'ch.cats_x': 'Entries in {need} different categories, {have} so\u00A0far',
  'ch.notes': 'Signed',
  'ch.notes_x': 'Add a note on what it was for\u00A0— on {need} different days, {have} so\u00A0far',
  'ch.bot': 'Text the bot',
  'ch.bot_x': 'Send {need} entries as messages, {have} so\u00A0far',
  'ch.kicker': 'Weekly challenge',
  'ch.add': 'Add an entry',
  'ch.open_bot': 'Open the chat',
  'ch.bot_hint': 'For example: “Spent 300 on\u00A0coffee”',

  'claim': 'Claim',

  'back.title': 'Welcome back',
  'back.text': 'Your level, coins and items are all here. Start with one entry for today.',
  'back.add': 'Add an entry',

  'tile.deal': 'Daily deal\u00A0−{pct}%',
  'tile.shop_all': 'Collection complete',
  'tile.rating': 'Ranking',
  'tile.path': 'Path',
  'tile.path_left': '{n} more {word}',
  'tile.path_top': 'All done',
  'tile.path_ready': 'Rewards waiting: {n}',
  'tile.gift': 'gift\u00A0on\u00A0day\u00A0{n}',

  'q.ready': 'Ready: {n}',
  'q.reward': '+{xp}\u00A0XP, {coins}\u00A0{word}',
  'q.have': '{n} of {total}',
  'q.first': 'Add',
  'q.next': 'New quests in\u00A0{time}',

  'fr.title': 'Friends',
  'fr.of': '{n} of {total}',
  'fr.mark': '{n} {word}',
  'fr.got': 'claimed',
  'fr.call': 'Invite a friend',
  'fr.copy': 'Copy link',
  'fr.each': 'For everyone who starts logging you get +{xp} XP and {coins} coins right away.',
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

/** «(около) 21 записи, 78 записей» — родительный падеж. */
export const aboutRecords = (lang: Lang, n: number) => word(lang, n, ['записи', 'записей', 'записей'], ['entry', 'entries'])
export const levelsWord = (lang: Lang, n: number) => word(lang, n, ['уровень', 'уровня', 'уровней'], ['level', 'levels'])
export const friendsWord = (lang: Lang, n: number) => word(lang, n, ['друг', 'друга', 'друзей'], ['friend', 'friends'])
