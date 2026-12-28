import { useStore } from '../../store/transactions'

/** Тексты катсцены ранга — отдельно от общего словаря: едут вместе с ней. */
const RU = {
  'ask.kicker': '10\u00A0уровней позади',
  'ask.title': 'Подбрось монету',
  'ask.hint': 'Смахни вверх или нажми',
  'ask.label': 'Подбросить монету',
  'skip': 'Пропустить',
  'level': '{n}-й уровень',
  'moon': 'Монета не\u00A0упала. Теперь это твоя\u00A0Луна.',
  'sun': 'Затмение позади. Дальше светишь\u00A0ты.',
  'stars': 'Дни сложились в\u00A0созвездие. Оно\u00A0называется «Кошель».',
  'galaxy': 'Весь твой путь уместился в\u00A0одну галактику.',
  'you': 'Ты',
  'seen': 'Так тебя видят в\u00A0рейтинге',
  'name': 'Имя нового уровня',
  'again': 'Посмотреть ещё раз',
  'again_label': 'Посмотреть ещё раз: {rank}',
  'close': 'Закрыть',
}
const EN: Record<keyof typeof RU, string> = {
  'ask.kicker': 'Ten levels behind you',
  'ask.title': 'Toss the coin',
  'ask.hint': 'Swipe up or tap',
  'ask.label': 'Toss the coin',
  'skip': 'Skip',
  'level': 'Level {n}',
  'moon': 'The coin never came down. It’s your Moon now.',
  'sun': 'The eclipse is over. From here on, you shine.',
  'stars': 'Your days form a constellation. It’s called the Purse.',
  'galaxy': 'Your whole path fits inside one galaxy.',
  'you': 'You',
  'seen': 'This is how the leaderboard sees you',
  'name': 'Your new level name',
  'again': 'Watch again',
  'again_label': 'Watch again: {rank}',
  'close': 'Close',
}
export type SceneKey = keyof typeof RU

export function useSceneT() {
  const en = useStore((s) => s.lang) === 'en'
  return (key: SceneKey, vars?: Record<string, string | number>) => (en ? EN : RU)[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''))
}
