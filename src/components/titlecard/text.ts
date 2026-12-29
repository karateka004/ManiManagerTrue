/** Тексты «Карточки титула» — едут со шторкой, а не в общем словаре. */
const RU = {
  title: 'Карточка титула',
  hint: 'Друг увидит имя, титул и\u00A0уровень.\nСумм на карточке нет.',
  send: 'Отправить другу',
  story: 'В историю',
  copy: 'Скопировать ссылку',
  wait: 'Готовлю карточку…',
  sent: 'Карточка отправлена',
  copied: 'Ссылка скопирована',
  copy_failed: 'Ссылка не скопировалась',
  fail: 'Карточка не получилась. Отправь ссылку.',
  fail_story: 'Не получилось открыть историю',
  why_path: '{n}-й уровень и {d} учёта',
  why_level: '{n}-й уровень',
  why_shop: 'Из Магазина',
  why_advent: 'Из новогоднего календаря',
  why_gift: 'Подарок от Кошеля',
  why_quest: 'За особое задание',
  foot: 'Кошель\u00A0— учёт трат',
  story_text: 'Мой титул в Кошеле',
  story_text_none: 'Веду траты в Кошеле',
  story_link: 'Открыть Кошель',
}
export type CardText = Record<keyof typeof RU, string>

const EN: CardText = {
  title: 'Title card',
  hint: 'Your friend sees your name, title and\u00A0level.\nNo amounts.',
  send: 'Send to a friend',
  story: 'Add to story',
  copy: 'Copy link',
  wait: 'Preparing the card…',
  sent: 'Card sent',
  copied: 'Link copied',
  copy_failed: 'Couldn’t copy the link',
  fail: 'Couldn’t make the card. Send the link instead.',
  fail_story: 'Couldn’t open the story editor',
  why_path: 'Level {n} and {d} tracked',
  why_level: 'Level {n}',
  why_shop: 'From the Shop',
  why_advent: 'From the advent calendar',
  why_gift: 'A gift from Koshel',
  why_quest: 'For a special quest',
  foot: 'Koshel: expense tracker',
  story_text: 'My Koshel title',
  story_text_none: 'I track my spending with Koshel',
  story_link: 'Open Koshel',
}

export const cardText = (lang: string): CardText => (lang === 'en' ? EN : RU)

/** «1 день», «2 дня», «100 дней» / «1 day», «100 days». */
export function daysPhrase(lang: string, n: number): string {
  if (lang === 'en') return `${n} ${n === 1 ? 'day' : 'days'}`
  const a = n % 10
  const b = n % 100
  return `${n} ${a === 1 && b !== 11 ? 'день' : a > 1 && a < 5 && (b < 10 || b > 20) ? 'дня' : 'дней'}`
}
