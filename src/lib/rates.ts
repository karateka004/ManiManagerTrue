/**
 * Курсы валют (2.15): чтобы показать «всего ≈» в основной валюте, когда человек
 * ведёт несколько. Курсы справочные — берёт воркер (`/rates`, раз в 12 часов),
 * телефон держит их сутки в localStorage. Нет сети и нет сохранённых — итога нет,
 * валюты показываются по отдельности, как раньше.
 *
 * Модуль крошечный и ничего не делает, пока его не позвали: курсы запрашиваются,
 * только когда на экране действительно несколько валют.
 */
import { useEffect, useState } from 'react'
import { WORKER_URL, isBackendConfigured } from './api'
import { whenIdle } from './idle'

const KEY = 'koshel:rates'
const FRESH_MS = 24 * 3_600_000

export interface Rates {
  at: number
  /** Сколько единиц валюты за 1 доллар. */
  usd: Record<string, number>
}

function valid(v: unknown): v is Rates {
  const r = v as Rates | null
  return !!r && typeof r.at === 'number' && Number.isFinite(r.at) && !!r.usd && typeof r.usd === 'object'
}

function read(): Rates | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) || 'null')
    return valid(v) ? v : null
  } catch {
    return null
  }
}

let memory: Rates | null | undefined
let loading: Promise<Rates | null> | null = null
const listeners = new Set<(r: Rates | null) => void>()

async function load(): Promise<Rates | null> {
  if (!isBackendConfigured()) return memory ?? null
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(`${WORKER_URL}/rates`, { signal: ctrl.signal }).finally(() => clearTimeout(timer))
    const body: unknown = await res.json()
    if (!res.ok || !valid(body)) return memory ?? null
    // Сохраняем со своим временем получения: часы сервера и телефона могут расходиться.
    memory = { at: Date.now(), usd: body.usd }
    try {
      localStorage.setItem(KEY, JSON.stringify(memory))
    } catch {
      /* приватный режим — курсы живут до перезапуска */
    }
    listeners.forEach((f) => f(memory ?? null))
    return memory
  } catch {
    return memory ?? null
  }
}

/** Курсы или null, если их пока нет. Устаревшие обновляет в простое. */
export function useRates(enabled = true): Rates | null {
  const [rates, setRates] = useState<Rates | null>(() => (memory === undefined ? (memory = read()) : memory))
  useEffect(() => {
    if (!enabled) return
    listeners.add(setRates)
    let cancel = () => {}
    if (!memory || Date.now() - memory.at > FRESH_MS) {
      cancel = whenIdle(() => {
        loading ??= load().finally(() => {
          loading = null
        })
      })
    }
    return () => {
      cancel()
      listeners.delete(setRates)
    }
  }, [enabled])
  return enabled ? rates : null
}

/** Перевести сумму; null — курса для одной из валют нет. */
export function convert(amount: number, from: string, to: string, rates: Rates): number | null {
  if (from === to) return amount
  const a = rates.usd[from]
  const b = rates.usd[to]
  if (!(a > 0) || !(b > 0)) return null
  return (amount / a) * b
}

/**
 * Сложить суммы в разных валютах в одной. null — хотя бы для одной курса нет
 * (итог без части слагаемых был бы враньём).
 */
export function sumIn(parts: [string, number][], to: string, rates: Rates): number | null {
  let total = 0
  for (const [cur, amount] of parts) {
    const v = convert(amount, cur, to, rates)
    if (v === null) return null
    total += v
  }
  return total
}
