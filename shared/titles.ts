/**
 * Титулы для «Карточки титула»: имя, короткая метка и за что даётся. Общее для
 * приложения (шторка, запасная ссылка) и воркера (подпись сообщения, приветствие
 * друга): строку от клиента воркер не берёт, имя титула знает сам.
 *
 * Правда о титулах — каталог (src/lib/rewards.ts), словарь (src/lib/dict/items.ts)
 * и «Путь» (src/lib/prizes.ts); сходится ли с ними эта таблица, сверяет
 * scripts/test-titles.mjs на каждый lint. В СТАРТОВЫЙ ЧАНК НЕ ИМПОРТИРОВАТЬ.
 */
export type TitleFrom = 'level' | 'path' | 'shop' | 'advent' | 'quest' | 'gift'
export type TitleLang = 'ru' | 'en'

export interface TitleDef {
  ru: string
  en: string
  /** Метка до 16 знаков без эмодзи — столько вмещает метка участника чата Telegram. */
  tag_ru: string
  tag_en: string
  /** Уровень, за который дают (титулы уровня и «Пути»): его сверяет воркер. */
  level?: number
  /** Сколько дней учёта нужно вдобавок к уровню. */
  days?: number
  from: TitleFrom
}

const def = (from: TitleFrom, ru: string, en: string, level?: number, days?: number, tag_ru = ru, tag_en = en): TitleDef => ({
  ru,
  en,
  tag_ru,
  tag_en,
  ...(level ? { level, days } : {}),
  from,
})

/** Стартового «Новенький» здесь нет: он есть у каждого, показывать нечего. */
export const TITLES: Readonly<Record<string, TitleDef>> = {
  title_lvl1: def('level', 'Первопроходец', 'Pioneer', 1, 5),
  title_lvl2: def('level', 'Копилка', 'Piggy Bank', 2, 10),
  title_lvl3: def('level', 'Знаток монет', 'Coin Connoisseur', 3, 15),
  title_lvl4: def('level', 'Мастер учёта', 'Ledger Master', 4, 20),
  title_lvl5: def('level', 'Стратег', 'Strategist', 5, 30),
  title_lvl6: def('level', 'Кит', 'Whale', 6, 40),
  title_lvl7: def('level', 'Живая легенда', 'Living Legend', 7, 50),
  title_lvl8: def('level', 'Финансовый маг', 'Money Wizard', 8, 60),
  title_lvl9: def('level', 'Мидас', 'Midas', 9, 70),
  title_lvl10: def('level', 'Император Кошеля', 'Koshel Emperor', 10, 80),

  title_moon: def('path', 'Лунный гость', 'Moon Guest', 13, 100),
  title_sun: def('path', 'Ходячее солнце', 'Walking Sun', 18, 150),
  title_stars: def('path', 'Семь звёзд', 'Seven Stars', 23, 200),
  title_galaxy: def('path', 'Вне орбиты', 'Off Orbit', 28, 250),

  title_saver: def('shop', 'Хранитель монет', 'Coin Keeper'),
  title_budget: def('shop', 'Магистр бюджета', 'Budget Master'),
  title_guru: def('shop', 'Гуру финансов', 'Finance Guru'),
  title_lord: def('shop', 'Властелин кошелька', 'Wallet Lord', undefined, undefined, 'Властелин'),
  title_investor: def('shop', 'Инвестор', 'Investor'),
  title_shark: def('shop', 'Акула бизнеса', 'Business Shark'),
  title_crypto: def('shop', 'Криптомагнат', 'Crypto Tycoon'),
  title_minimal: def('shop', 'Минималист', 'Minimalist'),
  title_treasurer: def('shop', 'Казначей', 'Treasurer'),
  title_stoic: def('shop', 'Стоик', 'Stoic'),

  title_ambassador: def('gift', 'Амбассадор', 'Ambassador'),
  title_fan: def('quest', 'Преданный фанат', 'True fan'),

  title_snowman: def('advent', 'Снеговик', 'Snowman'),
  title_elf: def('advent', 'Бюджетный эльф', 'Budget elf'),
  title_tangerine: def('advent', 'Барон Мандарин', 'Baron Tangerine'),
  title_reindeer: def('advent', 'Олень-эконом', 'Budget reindeer'),
  title_strategist: def('advent', 'Хладнокровный', 'Cool-headed'),
  title_drifts: def('advent', 'Царь сугробов', 'Snowdrift king'),
  title_santa: def('advent', 'Дед Мороз', 'Father Frost'),
  title_newyear: def('advent', 'Новогодний дух', 'Holiday spirit'),
}

const get = (id: unknown): TitleDef | null =>
  typeof id === 'string' && Object.prototype.hasOwnProperty.call(TITLES, id) ? TITLES[id] : null

export const titleDef = get
export const titleLang = (lang: unknown): TitleLang => (lang === 'en' ? 'en' : 'ru')

/** Имя титула или null (незнакомый id, «Новенький»). */
export function titleName(id: unknown, lang: TitleLang): string | null {
  return get(id)?.[lang] ?? null
}

/** Метка до 16 знаков. */
export function titleTag(id: unknown, lang: TitleLang): string | null {
  const t = get(id)
  return t && (lang === 'en' ? t.tag_en : t.tag_ru)
}

/**
 * Может ли человек этого уровня носить титул. Уровень сверяем, дни — нет: раньше
 * титулы уровня давали по другим условиям, у честных их не отнимаем. Магазин и
 * адвент живут на телефоне — для них только «есть в каталоге».
 */
export function titleAllowed(id: unknown, level: number): boolean {
  const t = get(id)
  return !!t && level >= (t.level ?? 1)
}

/** Подпись сообщения с карточкой (и запасной ссылки). `title` — уже проверенное имя. */
export function cardCaption(title: string | null, lang: TitleLang): string {
  if (lang === 'en') {
    return title
      ? `My Koshel title is “${title}”. Start with one expense and earn yours.`
      : 'I track my spending with Koshel. Start with one entry, it’s quick.'
  }
  return title
    ? `Мой титул в Кошеле\u00A0— «${title}». Начни с одной траты и получи свой.`
    : 'Веду траты в Кошеле. Начни с одной записи\u00A0— это быстро.'
}

export const cardButton = (lang: TitleLang): string => (lang === 'en' ? 'Open Koshel' : 'Открыть Кошель')
