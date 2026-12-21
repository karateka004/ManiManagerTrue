/**
 * Простая i18n: словарь RU/EN + хук useT().
 *
 * Язык хранится в сторе (`lang`), переключается в Настройках. Дефолт — по языку
 * Telegram (ru → русский, иначе английский).
 *
 * Использование:
 *   const t = useT()
 *   <span>{t('nav.home')}</span>
 *   t('quest.progress', { current: 2, goal: 5 })  // подстановка {current}/{goal}
 *
 * Здесь — только ключи стартового чанка (Главная, панель вкладок, App) и мелочь,
 * нужная нескольким разделам. Ключи ленивых экранов — в словарях разделов
 * `lib/dict/*.ts`: модуль регистрирует их при импорте (`addDict`), и тексты едут
 * с чанком экрана, а не в стартовом (было ~47 КБ словаря в index-*.js, из них
 * Главной нужно ~7). Файл, в котором написан ключ такого словаря (или склейка
 * 'reward.' + id), импортирует словарь сам: `import '../lib/dict/settings'` —
 * модуль словаря выполнится раньше, чем ключ дойдёт до t(). Сторожит
 * `scripts/check-i18n.mjs` (в `npm run lint`).
 */
import { useEffect } from 'react'
import { useStore } from '../store/transactions'
import { categoryName } from './categoryNames'
import { setFormatLocale } from './format'
import { getReward } from './rewards'

export type Lang = 'ru' | 'en'

export type Dict = Record<string, { ru: string; en: string }>

const DICT: Dict = {
  /* Навигация / вкладки */
  'nav.home': { ru: 'Главная', en: 'Home' },
  'nav.analytics': { ru: 'Аналитика', en: 'Analytics' },
  'nav.profile': { ru: 'Профиль', en: 'Profile' },
  'nav.rewards': { ru: 'Прогресс', en: 'Progress' },
  'nav.add': { ru: 'Добавить операцию', en: 'Add transaction' },

  /* Общие */
  'common.income': { ru: 'Доходы', en: 'Income' },
  'common.expense': { ru: 'Расходы', en: 'Expenses' },
  'common.cancel': { ru: 'Отмена', en: 'Cancel' },

  /* Поиск по операциям */
  'search.open': { ru: 'Поиск по операциям', en: 'Search transactions' },
  'common.save': { ru: 'Сохранить', en: 'Save' },
  'common.delete': { ru: 'Удалить', en: 'Delete' },
  'common.edit': { ru: 'Изменить', en: 'Edit' },
  'common.close': { ru: 'Закрыть', en: 'Close' },
  'common.back': { ru: 'Назад', en: 'Back' },
  'common.all_time': { ru: 'За всё время', en: 'All time' },

  /* Настройки */
  'settings.save_failed': { ru: 'Не получилось сохранить', en: 'Couldn’t save' },
  'settings.save_failed_sub': { ru: 'Проверь связь и попробуй ещё раз', en: 'Check your connection and try again' },
  'sync.merged': { ru: 'Подтянули изменения с другого устройства', en: 'Synced changes from your other device' },
  'remind.granted': { ru: 'Напоминания включены', en: 'Reminders are on' },
  'remind.granted_sub': { ru: 'Вечером и только в дни без записей', en: 'Evenings, only on days with no entries' },
  'remind.denied_settings_sub': {
    ru: 'Без разрешения Telegram бот не сможет написать',
    en: 'Without Telegram’s permission the bot can’t message you',
  },

  /* Ассистент: вопросы про свои деньги прямо в приложении */
  'ai.open': { ru: 'Открыть ассистента', en: 'Open assistant' },

  /* Профиль */
  'profile.guest': { ru: 'Гость', en: 'Guest' },
  'profile.level': { ru: 'Уровень {level} из {max}', en: 'Level {level} of {max}' },

  /* Планирование (бюджет/лимиты/цели) */
  'plan.tab_limits': { ru: 'Лимиты', en: 'Limits' },
  'plan.tab_goals': { ru: 'Цели', en: 'Goals' },
  'plan.tab_invest': { ru: 'Активы', en: 'Assets' },

  /* Лидерборд */
  'lb.level_short': { ru: 'ур.', en: 'lvl' },

  /* Обзор — первый сегмент Аналитики */
  'due.title': { ru: 'Пора записать', en: 'Time to record' },
  'recap.title': { ru: 'Итоги: {month}', en: 'Recap: {month}' },
  'recap.top': { ru: 'Больше всего', en: 'Biggest category' },
  'recap.biggest': { ru: 'Самая крупная', en: 'Largest expense' },
  'recap.free_days': { ru: 'Дней без трат', en: 'Days without spending' },
  'recap.count': { ru: 'Операций', en: 'Entries' },
  'due.record': { ru: 'Записать', en: 'Record' },

  /* Добавление операции */
  'add.save_expense': { ru: 'Записать расход', en: 'Save expense' },
  'balance.reconcile': { ru: 'Сверить', en: 'Reconcile' },
  'balance.total_rate': { ru: 'Все валюты, курс на {date}', en: 'All currencies, {date} rates' },

  /* Уведомления внизу экрана */
  'toast.deleted': { ru: 'Операция удалена', en: 'Entry deleted' },

  /* Новый уровень */
  'toast.restore': { ru: 'Вернуть', en: 'Restore' },

  /* Редактор категорий */
  'cat.limit_line': { ru: 'лимит {limit} · {pct}%', en: 'limit {limit} · {pct}%' },

  /* Подпись баланса по периоду */
  'balance.day': { ru: 'Баланс за день', en: 'Daily balance' },
  'balance.week': { ru: 'Баланс за неделю', en: 'Weekly balance' },
  'balance.month': { ru: 'Баланс за месяц', en: 'Monthly balance' },
  'balance.year': { ru: 'Баланс за год', en: 'Yearly balance' },
  'balance.all': { ru: 'Баланс за всё время', en: 'All-time balance' },
  'balance.custom': { ru: 'Баланс за период', en: 'Period balance' },

  /* Бюджет-плашка */
  'budget.exceeded': { ru: 'Лимит превышен', en: 'Limit exceeded' },
  'budget.near': { ru: 'Лимит на пределе', en: 'Near the limit' },
  'budget.and_more': { ru: 'и ещё {n}', en: 'and {n} more' },

  /* Переключатель периода */
  'period.day': { ru: 'День', en: 'Day' },
  'period.week': { ru: 'Неделя', en: 'Week' },
  'period.month': { ru: 'Месяц', en: 'Month' },
  'period.year': { ru: 'Год', en: 'Year' },
  'period.custom': { ru: 'Период', en: 'Period' },
  'period.more': { ru: 'Ещё периоды', en: 'More periods' },
  'period.prev': { ru: 'Назад', en: 'Back' },
  'period.next': { ru: 'Вперёд', en: 'Forward' },

  /* Пустое состояние списка */
  'empty.title': { ru: 'Пусто, но это поправимо', en: 'Empty — but fixable' },
  'empty.text': {
    ru: 'Добавь первую операцию кнопкой + внизу или просто напиши боту своими словами: «Ушло 300 на кофе» — и здесь появится разбивка по категориям.',
    en: 'Add your first entry with the + button below, or just text the bot in plain words: “Spent 3 on coffee” — a category breakdown will appear here.',
  },
  'empty.enable_demo': { ru: 'Включить демо-режим', en: 'Enable demo mode' },

  /* Шторка «Достижения» (RoadpassSheet) */
  'roadpass.equipped': { ru: 'Надето', en: 'Equipped' },
  'roadpass.equip': { ru: 'Надеть', en: 'Equip' },

  /* Валюта: выбор, перенос записей, подсказка на Главной */
  'cur.title_main': { ru: 'Основная валюта', en: 'Main currency' },
  'balance.tap': { ru: 'Записать операцию', en: 'Add an entry' },
  'home.cap_goal': { ru: 'Цель', en: 'Goal' },
  'home.greet_morning': { ru: 'Доброе утро', en: 'Good morning' },
  'home.greet_day': { ru: 'Добрый день', en: 'Good afternoon' },
  'home.greet_evening': { ru: 'Добрый вечер', en: 'Good evening' },
  'home.greet_night': { ru: 'Доброй ночи', en: 'Good night' },

  /* Остаток на сегодня (дневной лимит из месячного бюджета) */
  'home.today_kicker': { ru: 'На сегодня', en: 'For today' },
  'home.today_left_label': { ru: 'Можно потратить сегодня', en: 'Left to spend today' },
  'home.today_over_label': { ru: 'Перерасход сегодня', en: 'Over today' },
  'home.month_line': { ru: 'Месяц: {spent} из {budget}', en: 'Month: {spent} of {budget}' },
  'home.fixed_ahead': { ru: 'впереди платежи на {sum}', en: '{sum} in bills ahead' },
  'home.budget_set': { ru: 'Задать бюджет месяца', en: 'Set a monthly budget' },
  'home.budget_typical': { ru: 'Обычно за месяц уходит около {sum}', en: 'You usually spend about {sum} a month' },
  'home.today_spent': { ru: 'Потрачено {spent} из {perDay}', en: 'Spent {spent} of {perDay}' },
  'home.today_exhausted': { ru: 'Бюджет месяца исчерпан', en: 'Monthly budget used up' },
  'home.today_bills': { ru: 'Остаток уйдёт на платежи', en: 'The rest goes to bills' },
  'home.today_month_over': { ru: 'Сверх бюджета на {over}\u00A0— до конца месяца только необходимое', en: 'Over budget by {over}\u00A0— stick to essentials till month-end' },
  'home.today_spent_only': { ru: 'Сегодня потрачено {spent}', en: 'Spent today: {spent}' },
  'home.today_days': { ru: 'ещё {days} дн.', en: '{days} d left' },

  /* Плашка демо-режима */
  'demo.banner': { ru: 'Демо-режим: показаны примерные данные', en: 'Demo mode: sample data shown' },
  // Своя запись выключила демо: тост (бот, «Пора записать») или подстрока тоста записи.
  'demo.off': { ru: 'Демо выключено', en: 'Demo mode is off' },
  'demo.off_sub': { ru: 'Здесь теперь твои записи', en: 'Your own entries are here now' },
  'common.exit': { ru: 'Выйти', en: 'Exit' },
}

/** Словарь раздела (lib/dict/*) — дописать к общему; ключи не пересекаются (сверяет check-i18n). */
export function addDict(more: Dict): void {
  Object.assign(DICT, more)
}

/** Подстановка переменных вида {name}. */
function interpolate(str: string, vars?: Record<string, string | number>): string {
  if (!vars) return str
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`))
}

/**
 * Название и описание вещи, которой нет в словаре: новогодняя коллекция (2.12)
 * держит их в самом каталоге (lib/rewards.ts, ru и en) — словарь целиком в
 * стартовом чанке, и кириллица девяти вещей прибавляла к нему почти килобайт.
 */
function rewardText(lang: Lang, key: string): string | undefined {
  const m = /^reward\.(.+)\.(name|hint)$/.exec(key)
  const r = m ? getReward(m[1]) : undefined
  if (!m || !r) return undefined
  const en = lang === 'en' ? r.en : undefined
  return m[2] === 'name' ? (en?.name ?? r.name) : (en?.hint ?? r.hint)
}

/** Перевести ключ на указанный язык (вне React). */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const entry = DICT[key]
  if (!entry) return rewardText(lang, key) ?? key
  // Язык не из словаря (испорченные данные, блоб из версии с новым языком) —
  // по-русски. Раньше entry['de'] давал undefined: пустые подписи по всему
  // приложению, а строки с подстановкой падали на undefined.replace.
  return interpolate(entry[lang] ?? entry.ru, vars)
}

export type TFunc = (key: string, vars?: Record<string, string | number>) => string

/** Хук перевода: подписывается на язык из стора. */
export function useT(): TFunc {
  const lang = useStore((s) => s.lang)
  return (key, vars) => translate(lang, key, vars)
}

export type CatNameFunc = (id: string, fallback: string) => string

/**
 * Хук названия категории: встроенные переводятся, пользовательские остаются
 * такими, какими их назвали. `fallback` — поле `name` из категории.
 */
export function useCatName(): CatNameFunc {
  const lang = useStore((s) => s.lang)
  return (id, fallback) => categoryName(lang, id, fallback)
}

/** Слово «день» с правильным склонением (RU) / числом (EN). */
export function daysWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'day' : 'days'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'день'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'дня'
  return 'дней'
}

/** Слово «категория» с правильным склонением (RU) / числом (EN). */
export function categoriesWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'category' : 'categories'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'категория'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'категории'
  return 'категорий'
}

/** Слово «монета» с правильным склонением (RU) / числом (EN). */
export function coinsWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'coin' : 'coins'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'монета'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'монеты'
  return 'монет'
}

/** Слово «операция» с правильным склонением (RU) / числом (EN). */
export function opsWord(lang: Lang, n: number): string {
  if (lang === 'en') return n === 1 ? 'entry' : 'entries'
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'операция'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'операции'
  return 'операций'
}

/** Короткие названия дней недели (Пн…Вс / Mon…Sun). */
export function weekdaysShort(lang: Lang): string[] {
  return lang === 'ru'
    ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
}

/** Дни недели полностью, с понедельника. Для заголовков: «Суббота — самый…». */
export function weekdaysFull(lang: Lang): string[] {
  return lang === 'ru'
    ? ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
    : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
}

/**
 * Дни недели с предлогом — для оборота «в понедельник».
 *
 * Предлог входит в строку, потому что он меняется вместе со словом: «во
 * вторник», но «в среду». А падеж в русском тут винительный, именительный не
 * годится («в среда»). В английском предлог всегда «on», но список держим
 * парным, чтобы не ветвить вызовы.
 */
export function weekdaysAccusative(lang: Lang): string[] {
  return lang === 'ru'
    ? ['в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье']
    : ['on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday', 'on Saturday', 'on Sunday']
}

/**
 * Синхронизирует локаль форматтера дат/денег (dayjs + суффикс «к»/«k») с
 * выбранным языком. Монтируется один раз в App рядом с useTheme/useAccent.
 */
export function useFormatLocale() {
  const lang = useStore((s) => s.lang)
  useEffect(() => {
    setFormatLocale(lang)
  }, [lang])
}
