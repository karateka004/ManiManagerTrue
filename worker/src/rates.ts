/**
 * Курсы валют — чтобы приложение могло показать «всего в основной валюте»,
 * когда человек ведёт несколько. Раньше каждая валюта жила отдельно: курсов не было.
 *
 * Источник — бесплатные сервисы без ключа: open.er-api.com (раз в сутки), запасной —
 * currency-api на jsDelivr. Берём только наши 92 валюты, храним в KV `rates` и
 * обновляем не чаще раза в 12 часов — по запросу приложения, без отдельного крона.
 * Источник недоступен — отдаём прошлые курсы (лучше вчерашний курс, чем ничего).
 *
 * Курсы справочные: в приложении итог помечен «≈» и датой.
 */
import type { Env } from './env'
import { CURRENCIES } from '../../shared/currencies'

export const RATES_KEY = 'rates'
const FRESH_MS = 12 * 3_600_000

export interface Rates {
  /** Когда получены (мс). */
  at: number
  /** Сколько единиц валюты за 1 доллар. */
  usd: Record<string, number>
}

const CODES = CURRENCIES.map((c) => c.code as string)

function pick(src: Record<string, unknown> | undefined, lower: boolean): Record<string, number> | null {
  if (!src || typeof src !== 'object') return null
  const out: Record<string, number> = {}
  for (const code of CODES) {
    const v = src[lower ? code.toLowerCase() : code]
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[code] = v
  }
  // Меньше половины списка — ответ битый: старые курсы лучше.
  return Object.keys(out).length >= CODES.length / 2 && out.USD ? out : null
}

async function fetchJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    return res.ok ? ((await res.json()) as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Свежие курсы из сети; null — оба источника не ответили. */
export async function fetchRates(): Promise<Record<string, number> | null> {
  const a = await fetchJson('https://open.er-api.com/v6/latest/USD')
  const first = a?.result === 'success' ? pick(a.rates as Record<string, unknown>, false) : null
  if (first) return first
  const b = await fetchJson('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json')
  return pick(b?.usd as Record<string, unknown>, true)
}

/** Курсы из хранилища, при необходимости обновлённые. null — их нет и взять неоткуда. */
export async function getRates(env: Env, nowMs: number): Promise<Rates | null> {
  let saved: Rates | null = null
  try {
    const raw = await env.REFERRALS.get(RATES_KEY)
    const v = raw ? (JSON.parse(raw) as Rates) : null
    if (v && typeof v.at === 'number' && v.usd && typeof v.usd === 'object') saved = v
  } catch {
    /* битая запись — перезапишем */
  }
  if (saved && nowMs - saved.at < FRESH_MS) return saved
  const fresh = await fetchRates()
  if (!fresh) return saved
  const next: Rates = { at: nowMs, usd: fresh }
  await env.REFERRALS.put(RATES_KEY, JSON.stringify(next))
  return next
}
