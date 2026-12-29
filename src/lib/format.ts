import dayjs from 'dayjs'
// Английская локаль встроена в dayjs — отдельный файл не нужен.
import 'dayjs/locale/ru'
import { getCurrency, type Currency } from './currencies'

dayjs.locale('ru')

export type { Currency }

/** Текущий язык форматтера — влияет на суффикс «к»/«k» и даты. */
let currentLang: 'ru' | 'en' = 'ru'

/** Переключить локаль dayjs и язык форматтера (вызывается реактивно при смене s.lang). */
export function setFormatLocale(lang: 'ru' | 'en') {
  currentLang = lang
  dayjs.locale(lang)
}

/**
 * Кэш числовых форматтеров. `new Intl.NumberFormat` — заметно дорогая конструкция,
 * а наборов параметров у нас единицы (локаль x число знаков после запятой), поэтому
 * держим готовые экземпляры вместо создания нового на каждый вызов formatMoney.
 */
const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>()

function numberFormat(locale: string, minFrac: number): Intl.NumberFormat {
  const key = locale + minFrac
  let f = NUMBER_FORMATS.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale, { minimumFractionDigits: minFrac, maximumFractionDigits: 2 })
    NUMBER_FORMATS.set(key, f)
  }
  return f
}

/** Format amount with thin spaces between thousands and currency symbol */
export function formatMoney(value: number, currency: Currency = 'USD', opts?: { compact?: boolean; sign?: boolean }) {
  const meta = getCurrency(currency)
  const sign = opts?.sign ? (value > 0 ? '+' : value < 0 ? '−' : '') : ''
  // Пробел перед символом валюты — НЕРАЗРЫВНЫЙ: иначе «148,64 €» переносится
  // так, что «€» уезжает на следующую строку и подпись выглядит сломанной.
  const NBSP = '\u00A0'

  // Коротко: «125к ₽», «6,7 млн ₽»; 999 500 — уже миллион, а не «1000к».
  let v = Math.abs(value)
  let unit = ''
  if (opts?.compact && v >= 1000) {
    const m = v >= 999_500
    v /= m ? 1e6 : 1000
    v = +v.toFixed(v < 100 ? 1 : 0)
    unit = currentLang === 'ru' ? (m ? NBSP + 'млн' : 'к') : m ? 'M' : 'k'
  }

  const formatted = numberFormat(meta.locale, unit || v % 1 === 0 ? 0 : 2).format(v)

  return `${sign}${formatted}${unit}${NBSP}${meta.symbol}`
}

/** День с месяцем целиком: «20 января», в английском — «January 20». */
export const formatDay = (d: dayjs.ConfigType) => dayjs(d).format(currentLang === 'en' ? 'MMMM D' : 'D MMMM')

/** Short date for transaction rows (e.g. "5 февр.") */
export function formatShortDate(iso: string) {
  return dayjs(iso).format('D MMM')
}

export { dayjs }
