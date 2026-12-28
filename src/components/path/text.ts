import { useStore } from '../../store/transactions'
import { getReward, type RewardKind } from '../../lib/rewards'
import { translate } from '../../lib/i18n'
import '../../lib/dict/items'

/**
 * Тексты «Пути», праздника уровня и строки уровня в Профиле — отдельно от общего
 * словаря (как у Аналитики): едут с этими экранами. Имена уровней, рангов и вещей —
 * в lib/dict/items.
 */
const RU = {
  'title': 'Путь',
  'kicker': '{n} {days} с\u00A0записью',
  'back_to': 'Открыть уровни {from}\u2060–\u2060{to}',
  'hide': 'Свернуть уровни {from}\u2060–\u2060{to}',

  'all.title': '{n} {prizes} ждут тебя',
  'all.cta': 'Забрать всё',
  'claim': 'Забрать',
  'claim_level': 'Забрать награду за {level}',
  'claimed': 'Забрано: {what}',
  'claimed_n': 'Забрано: {n} {prizes}',
  'equip': 'Надеть',
  'equipped': 'Надето',
  'take_off': 'Снять: {name}',
  'put_on': 'Надеть: {name}',

  'coins': '{n}\u00A0{coins}',
  'and': '{a} и\u00A0{b}',
  'card': 'Обложка «{name}»',
  'title_of': 'Титул «{name}»',
  'frame': 'Рамка «{name}»',

  'levels': 'Уровни {from}\u2060–\u2060{to}',
  'waiting': '{n} {prizes} {wait}',
  'days_left': 'Ещё {n} {days} с\u00A0записью',
  'xp': '{n} XP',
  'to_next': 'До {level} {n} XP',
  'you': 'Ты',
  'next_title': 'Следующий титул',
  'title_word': 'Титул',
  'need_xp': 'Ещё {n} XP',
  'need_records': 'около {n} {records}',
  'sample': 'так увидят в\u00A0рейтинге',
  'change': 'Сменить титул',
  'pick': 'Выбрать титул',
  'close': 'Свернуть',
  'mine': 'Твои титулы',
  'show': 'Показать другу',
  'show_item': 'Показать другу: {name}',
  'range': '{from}\u2060–\u2060{to} · с\u00A0{n}\u00A0XP',
  'more': 'И ещё {what}',
  'max': 'Все {n} уровней пройдены',
  'end_title': 'Дальше карт пока нет',
  'end_text': 'Опыт копится и после 30-го уровня: он виден в рейтинге. А новые монеты приносят записи и карточка «Неделя».',

  'level': '{n}-й уровень',
  'level_rank': '{rank} · {n}-й уровень',

  'up.moon': 'За\u00A0Императором начинается небо. Теперь\u00A0ты {name}.',
  'up.sun': 'Луна пройдена, впереди свет. Теперь\u00A0ты {name}.',
  'up.stars': 'Отсюда видны целые созвездия. Теперь\u00A0ты {name}.',
  'up.galaxy': 'Последний ранг пути. Теперь\u00A0ты {name}.',
  'up.card_sub': 'Для карты баланса',
  'up.title_sub': 'Увидят все в рейтинге',
  'up.frame_sub': 'Вокруг твоего аватара',
  'up.coins_sub': 'Уже в кошельке',
  'up.later_days': '{what} откроется позже: ещё {n} {days} с\u00A0записью',
  'up.wear_card': 'Надеть обложку',
  'up.wear_title': 'Надеть титул',
  'up.wear_frame': 'Надеть рамку',
  'up.wear_all': 'Надеть всё',
  'up.later': 'Позже',
  'up.ok': 'Продолжить',
}

const EN: Record<keyof typeof RU, string> = {
  'title': 'Path',
  'kicker': '{n} {days} with an entry',
  'back_to': 'Open levels {from}\u2060–\u2060{to}',
  'hide': 'Collapse levels {from}\u2060–\u2060{to}',

  'all.title': '{n} {prizes} are waiting',
  'all.cta': 'Claim all',
  'claim': 'Claim',
  'claim_level': 'Claim the reward for {level}',
  'claimed': 'Claimed: {what}',
  'claimed_n': 'Claimed: {n} {prizes}',
  'equip': 'Equip',
  'equipped': 'Equipped',
  'take_off': 'Take off: {name}',
  'put_on': 'Equip: {name}',

  'coins': '{n}\u00A0{coins}',
  'and': '{a} and\u00A0{b}',
  'card': '“{name}” cover',
  'title_of': '“{name}” title',
  'frame': '“{name}” frame',

  'levels': 'Levels {from}\u2060–\u2060{to}',
  'waiting': '{n} {prizes} {wait}',
  'days_left': '{n} more {days} with an entry',
  'xp': '{n} XP',
  'to_next': '{n} XP to {level}',
  'you': 'You',
  'next_title': 'Next title',
  'title_word': 'Title',
  'need_xp': '{n} XP to go',
  'need_records': 'about {n} {records}',
  'sample': 'as seen on the leaderboard',
  'change': 'Change title',
  'pick': 'Choose a title',
  'close': 'Close',
  'mine': 'Your titles',
  'show': 'Show a friend',
  'show_item': 'Show a friend: {name}',
  'range': '{from}\u2060–\u2060{to} · from\u00A0{n}\u00A0XP',
  'more': 'Plus {what}',
  'max': 'All {n} levels complete',
  'end_title': 'No maps beyond this point yet',
  'end_text': 'XP keeps adding up after level 30: it shows on the leaderboard. Entries and the Week card keep bringing coins.',

  'level': 'Level {n}',
  'level_rank': '{rank} · level {n}',

  'up.moon': 'Beyond the Emperor the sky begins. You are now: {name}.',
  'up.sun': 'The Moon is behind you, light ahead. You are now: {name}.',
  'up.stars': 'Whole constellations are in sight. You are now: {name}.',
  'up.galaxy': 'The last rank of the path. You are now: {name}.',
  'up.card_sub': 'For your balance card',
  'up.title_sub': 'Everyone sees it on the leaderboard',
  'up.frame_sub': 'Around your avatar',
  'up.coins_sub': 'Already in your wallet',
  'up.later_days': '{what} opens later: {n} more {days} with an entry',
  'up.wear_card': 'Equip the cover',
  'up.wear_title': 'Equip the title',
  'up.wear_frame': 'Equip the frame',
  'up.wear_all': 'Equip all',
  'up.later': 'Later',
  'up.ok': 'Continue',
}

export type PathKey = keyof typeof RU
type Vars = Record<string, string | number>

const FORMS = {
  days: { ru: ['день', 'дня', 'дней'], en: ['day', 'days'] },
  coins: { ru: ['монета', 'монеты', 'монет'], en: ['coin', 'coins'] },
  prizes: { ru: ['награда', 'награды', 'наград'], en: ['reward', 'rewards'] },
  records: { ru: ['записи', 'записей', 'записей'], en: ['entry', 'entries'] },
  titles: { ru: ['титул', 'титула', 'титулов'], en: ['title', 'titles'] },
  covers: { ru: ['обложка', 'обложки', 'обложек'], en: ['cover', 'covers'] },
  frames: { ru: ['рамка', 'рамки', 'рамок'], en: ['frame', 'frames'] },
  wait: { ru: ['ждёт', 'ждут', 'ждут'], en: ['is waiting', 'are waiting'] },
} as const
type Form = keyof typeof FORMS

function form(en: boolean, w: Form, n: number): string {
  if (en) return FORMS[w].en[n === 1 ? 0 : 1]
  const d = n % 10
  const h = n % 100
  return FORMS[w].ru[d === 1 && h !== 11 ? 0 : d >= 2 && d <= 4 && (h < 12 || h > 14) ? 1 : 2]
}

export interface PathT {
  (key: PathKey, vars?: Vars): string
  /** Число с разрядами по языку. */
  num: (n: number) => string
  /** «3 титула», «200 монет». */
  count: (n: number, what: Form) => string
  /** «обложка», «титул» — одна вещь без числа. */
  one: (what: Form) => string
  /** «Обложка «Луна»» — вещь с её видом. */
  item: (rewardId: string) => string
  /** «До 13-го»: уровень в нужной форме для to_next. */
  toLevel: (n: number) => string
}

/**
 * Тексты на языке человека. `{days}`, `{coins}`, `{records}`… — слово, согласованное
 * с числом `{n}` той же строки.
 */
export function usePathT(): PathT {
  const lang = useStore((s) => s.lang)
  const en = lang === 'en'
  const num = (n: number) => n.toLocaleString(en ? 'en-US' : 'ru-RU')
  const t = ((key, vars) =>
    (en ? EN : RU)[key].replace(/\{(\w+)\}/g, (_, k: string) => {
      const v = vars?.[k]
      if (v !== undefined) return typeof v === 'number' ? num(v) : v
      return k in FORMS && typeof vars?.n === 'number' ? form(en, k as Form, vars.n) : `{${k}}`
    })) as PathT
  t.num = num
  t.count = (n, what) => `${num(n)}\u00A0${form(en, what, n)}`
  t.one = (what) => (en ? `a ${form(en, what, 1)}` : form(en, what, 1))
  t.item = (id) => {
    const kind: RewardKind | undefined = getReward(id)?.kind
    const name = translate(lang, `reward.${id}.name`)
    return kind === 'card' ? t('card', { name }) : kind === 'frame' ? t('frame', { name }) : t('title_of', { name })
  }
  t.toLevel = (n) => (en ? `level ${n}` : `${n}-го`)
  return t
}
