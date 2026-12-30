/** Сценарий истории: какому факту какая сцена, краски заголовка и слова. */
import type { Lang } from '../../lib/i18n'
import type { YearFact, YearKind, YearStory } from '../../lib/yearStory'
import { DEFAULT_CATEGORIES, getCategory, type Category } from '../../store/categories'
import { formatDay, formatMoney, type Currency } from '../../lib/format'
import type { Build, Ramp } from './px/core'
import { hoard } from './px/hoard'
import { lake } from './px/lake'
import { peaks } from './px/peaks'
import { shop } from './px/shop'
import { thingOf } from './px/things'
import { tower } from './px/tower'
import { truck } from './px/truck'

export interface Shot {
  kind: YearKind
  /** Строки заголовка в момент k (0…1): числа набегают вместе с рисунком. */
  title: (k: number) => string[]
  body: string
  /** Фраза целиком — для диктора. */
  spoken: string
  /** free — высота сверху, занятая текстом. */
  build: (w: number, h: number, free: number) => Build
  /** Лицо букв сверху вниз — от светлого к цвету сцены, и их толщина. */
  face: Ramp
  side: Ramp
  /** Верх и низ сцены — цвета шапки и нижней полосы Telegram. */
  edge: [string, string]
  /** Этаж мира: камера идёт к следующей сцене вверх, вниз или вбок. */
  floor: number
}

const LOOK: Record<YearKind, Pick<Shot, 'face' | 'side' | 'edge' | 'floor'>> = {
  open: { face: ['#ffab5e', '#ffc879', '#ffe2a6', '#fff4d8', '#ffffff'], side: ['#2a1140', '#7c2f56'], edge: ['#0d0b26', '#3a4a80'], floor: 1 },
  habit: { face: ['#ffa24c', '#ffc873', '#ffe5ac', '#fff6e0', '#ffffff'], side: ['#160a22', '#7a3420'], edge: ['#050a1c', '#0a1122'], floor: 1 },
  month: { face: ['#ffd98e', '#ffeabb', '#fff6e0', '#ffffff'], side: ['#0d2460', '#3f6fb0'], edge: ['#0f1d52', '#3c4f8c'], floor: 3 },
  day: { face: ['#8fc4ff', '#bfe0ff', '#e6f4ff', '#ffffff'], side: ['#04081c', '#2f5590'], edge: ['#04061c', '#243a78'], floor: 2 },
  left: { face: ['#f6a02c', '#ffc24a', '#ffde7c', '#fff3bf', '#fffdf0'], side: ['#2a0d1c', '#8f3f16'], edge: ['#0b0a26', '#7a3018'], floor: 0 },
  streak: { face: ['#58d6a0', '#97ecbc', '#d2fbe0', '#ffffff'], side: ['#041030', '#136070'], edge: ['#04061c', '#0b1842'], floor: 2 },
  end: { face: ['#ff8fa0', '#ffb9b4', '#ffe0d2', '#ffffff'], side: ['#1a0a34', '#7c2458'], edge: ['#080720', '#4a5c94'], floor: 1 },
}

const FORMS = {
  ru: { day: ['день', 'дня', 'дней'], time: ['раз', 'раза', 'раз'], buy: ['покупка', 'покупки', 'покупок'], rec: ['запись', 'записи', 'записей'] },
  en: { day: ['day', 'days', 'days'], time: ['time', 'times', 'times'], buy: ['purchase', 'purchases', 'purchases'], rec: ['entry', 'entries', 'entries'] },
}
const MONTHS = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
const RULES = { ru: new Intl.PluralRules('ru'), en: new Intl.PluralRules('en') }
const N = '\u00A0'

export type Say = { lang: 'ru' | 'en'; num: (n: number) => string; word: (what: keyof typeof FORMS.ru, n: number) => string }
export function sayer(l: Lang): Say {
  const lang = l === 'en' ? 'en' : 'ru'
  const f = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU')
  return {
    lang,
    num: (n) => f.format(n),
    word: (what, n) => {
      const r = RULES[lang].select(n)
      return FORMS[lang][what][r === 'one' ? 0 : r === 'few' ? 1 : 2]
    },
  }
}

export interface Names {
  cats: Category[]
  catName: (id: string, fallback: string) => string
  /** Имя ранга на языке приложения. */
  rank: string
}

export function script(story: YearStory, l: Lang, names: Names): Shot[] {
  const { lang, num, word } = sayer(l)
  const ru = lang === 'ru'
  const cur = story.currency as Currency
  // Набегающая сумма — без копеек: иначе хвост мелькает.
  const money = (v: number) => formatMoney(Math.round(v), cur)
  const cat = (id: string) => getCategory(id, names.cats)
  const name = (id: string) => names.catName(id, cat(id).name)
  const inline = (id: string) => (ru && DEFAULT_CATEGORIES.some((c) => c.id === id) ? name(id).toLowerCase() : name(id))
  const full = (v: number, k: number) => money(k >= 1 ? v : v * k)
  const share = (v: number) => Math.max(1, Math.round(v * 100)) + (ru ? N : '') + '%'
  const lit = new Set((story.facts[0] as Extract<YearFact, { kind: 'open' }>).lit)

  return story.facts.map((f): Shot => {
    const make = (title: Shot['title'], body: string, build: Shot['build']): Shot => ({ kind: f.kind, title, body, spoken: title(1).join(' ') + (ru ? ': ' : ': ') + body, build, ...LOOK[f.kind] })
    const count = (n: number, k: number, what: keyof typeof FORMS.ru) => num(Math.round(n * k)) + N + word(what, k < 1 ? 5 : n)
    switch (f.kind) {
      case 'open':
        return make(
          (k) => [count(f.lit.length, k, 'day')],
          ru ? `с${N}записями в${N}${story.year}-м. За${N}каждый в${N}доме горит окно` : `with an entry in ${story.year}. Each one lit a${N}window`,
          (w, h, free) => tower(w, h, { year: story.year, lit }, false, free),
        )
      case 'habit': {
        const title = f.title || name(f.categoryId)
        return make(
          (k) => [title, count(f.count, k, 'time')],
          (f.title ? '' : ru ? 'самая частая категория, ' : 'your most frequent category, ') + (ru ? `на${N}${money(f.total)} за${N}год` : `${money(f.total)} over the${N}year`),
          (w, h, free) => shop(w, h, { thing: thingOf(f.title, cat(f.categoryId).icon), count: f.count }, free),
        )
      }
      case 'month':
        return make((k) => [MONTHS[lang][f.month], full(f.spent, k)], ru ? `самый дорогой месяц${N}года` : `your most expensive month`, (w, h, free) => peaks(w, h, { months: f.months }, free))
      case 'day': {
        const big = f.parts[0]
        const what = f.count > 1 ? `${f.count}${N}${word('buy', f.count)}` : inline(big.categoryId)
        return make(
          (k) => [formatDay(f.at).replace(' ', N), full(f.spent, k)],
          ru ? `самый щедрый день: ${what}` : `your most generous day: ${what}`,
          (w, h) => truck(w, h, { boxes: f.parts.map((p) => ({ size: p.share, color: cat(p.categoryId).color })) }),
        )
      }
      case 'left':
        return make((k) => [full(f.left, k)], ru ? `осталось от${N}доходов, это${N}${share(f.share)}` : `left over, ${share(f.share)} of${N}your income`, (w, h, free) => hoard(w, h, { share: f.share }, free))
      case 'streak':
        return make(
          (k) => [count(f.days, k, 'day'), ru ? 'подряд' : 'in a row'],
          ru ? `Самая длинная серия. За${N}каждый день${N}— фонарик` : `Your longest streak, a${N}lantern for every day`,
          (w, h) => lake(w, h, { days: f.days }),
        )
      case 'end':
        return make(
          () => [ru ? `Твой${N}${story.year}` : `Your${N}${story.year}`],
          ru ? `${num(f.records)}${N}${word('rec', f.records)}, ранг «${names.rank}», уровень${N}${f.level}` : `${num(f.records)}${N}${word('rec', f.records)}, ${names.rank} rank, level${N}${f.level}`,
          (w, h, free) => tower(w, h, { year: story.year, lit }, true, free),
        )
    }
  })
}
