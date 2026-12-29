import { useStore } from '../../store/transactions'

/**
 * Тексты Магазина — отдельно от общего словаря (как у Аналитики): едут только с
 * его чанком. Названия и описания вещей — в lib/dict/items (`reward.<id>.*`).
 */
const RU = {
  'kicker': 'Монеты за записи',
  'title': 'Магазин',
  'deal': 'Витрина дня',
  'deal.until': 'Новая витрина через {time}',
  'hm': '{h} ч {m} мин',
  'h': '{h} ч',
  'm': '{m} мин',

  'kind.card': 'Обложки',
  'kind.frame': 'Рамки',
  'kind.title': 'Титулы',
  'kind.accent': 'Палитры',
  'kind.effect': 'Эффекты',
  'kind.ny': 'Новый год',
  'kind.mine': 'Награды',
  'chips': 'Разделы магазина',
  'ny.title': 'Новогодняя коллекция',
  'ny.badge': 'Адвент',
  'ny.hint': 'Вещи коллекции\u00A0— только из окошек адвент-\u2060календаря.',
  'mine.title': 'Твои награды',
  'mine.hint': 'Получены за уровни и задания. За монеты не продаются.',

  'of': '{n} из {total}',
  'collected': 'Собрано {n} из {total}',
  'collected.all': 'Коллекция собрана: {n} из {total}',
  'earn': 'Монеты дают задания, серия и первая запись дня. Витрина меняется каждую ночь.',

  'new': 'Новое',
  'on': 'Надето',
  'owned': 'Куплено',
  'got': 'Получено',
  'free': 'Бесплатно',
  'wear': 'Надеть',
  'pick': 'Выбрать',

  'item.card': 'Обложка «{name}»',
  'item.frame': 'Рамка «{name}»',
  'item.title': 'Титул «{name}»',
  'item.accent': 'Палитра «{name}»',
  'item.effect': 'Эффект «{name}»',
  'from.level': 'Награда за {n}-й уровень',
  'as.rating': 'Так тебя увидят в рейтинге',
  'as.balance': 'Баланс на Главной станет таким',
  'as.accent': 'Кнопки и полосы станут такими',

  'buy': 'Купить за',
  'left': 'Останется {n} {word}',
  'left.zero': 'Монет не останется',
  'bought': 'Куплено и надето',
  'off.back': 'Вернуть «{name}»',
  'off.frame': 'Снять рамку',
  'off.effect': 'Убрать эффект',
  'close': 'Закрыть',
  'go': 'К заданиям',
  'go.claim': 'Забрать на «Прогрессе»',

  'short': 'Не хватает {n} {word}',
  'where': 'Где взять монеты',
  'short.of': '{have} из {price}',
  'src.ready': 'Готовые награды',
  'src.quests': 'Задания',
  'src.week': 'Награды недели',
  'src.level': '{n}-й уровень',
  'src.day': 'Первая запись дня',
  'src.upto': 'до {n}',
}
type Key = keyof typeof RU

const EN: Record<Key, string> = {
  'kicker': 'Coins for entries',
  'title': 'Shop',
  'deal': 'Daily deal',
  'deal.until': 'New deals in {time}',
  'hm': '{h}h {m}m',
  'h': '{h}h',
  'm': '{m}m',

  'kind.card': 'Covers',
  'kind.frame': 'Frames',
  'kind.title': 'Titles',
  'kind.accent': 'Palettes',
  'kind.effect': 'Effects',
  'kind.ny': 'New Year',
  'kind.mine': 'Rewards',
  'chips': 'Shop sections',
  'ny.title': 'New Year collection',
  'ny.badge': 'Advent',
  'ny.hint': 'Collection items come only from advent calendar windows.',
  'mine.title': 'Your rewards',
  'mine.hint': 'Earned with levels and quests. Not sold for coins.',

  'of': '{n} of {total}',
  'collected': 'Collected {n} of {total}',
  'collected.all': 'Collection complete: {n} of {total}',
  'earn': 'Coins come from quests, your streak and the first entry of the day. Deals change every night.',

  'new': 'New',
  'on': 'Equipped',
  'owned': 'Bought',
  'got': 'Earned',
  'free': 'Free',
  'wear': 'Equip',
  'pick': 'Choose',

  'item.card': '“{name}” cover',
  'item.frame': '“{name}” frame',
  'item.title': '“{name}” title',
  'item.accent': '“{name}” palette',
  'item.effect': '“{name}” effect',
  'from.level': 'Reward for level {n}',
  'as.rating': 'How others see you on the leaderboard',
  'as.balance': 'Your balance on Home will look like this',
  'as.accent': 'Buttons and bars will look like this',

  'buy': 'Buy for',
  'left': '{n} {word} left after',
  'left.zero': 'No coins left after',
  'bought': 'Bought and equipped',
  'off.back': 'Back to “{name}”',
  'off.frame': 'Take the frame off',
  'off.effect': 'Turn the effect off',
  'close': 'Close',
  'go': 'Go to quests',
  'go.claim': 'Claim in Progress',

  'short': '{n} {word} short',
  'where': 'Where to get coins',
  'short.of': '{have} of {price}',
  'src.ready': 'Rewards ready to claim',
  'src.quests': 'Quests',
  'src.week': 'Weekly rewards',
  'src.level': 'Level {n}',
  'src.day': 'First entry of the day',
  'src.upto': 'up to {n}',
}

export type ShopT = (key: Key, vars?: Record<string, string | number>) => string

const translator =
  (dict: Record<Key, string>): ShopT =>
  (key, vars) => {
    const s = dict[key]
    return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : s
  }
// По одной функции на язык: она стоит в зависимостях мемо.
const BY_LANG = { ru: translator(RU), en: translator(EN) }

export function useShopT(): ShopT {
  return BY_LANG[useStore((s) => s.lang) === 'en' ? 'en' : 'ru']
}
