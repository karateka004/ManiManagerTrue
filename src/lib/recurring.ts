/**
 * Регулярные платежи — расчёт общий с воркером (shared/recurring.ts: бот
 * предлагает записать платёж в день срока). Здесь — те же функции с типами приложения.
 */
import type { Transaction } from '../store/transactions'
import type { Category } from '../store/categories'
import type { Currency } from './currencies'
import { buildRecurring as build, recurringKey, type Recurring as SharedRecurring, type ManualRecur } from '../../shared/recurring'

export type Recurring = Omit<SharedRecurring, 'currency'> & { currency: Currency }
export { recurringKey }

export const buildRecurring = build as (
  history: Transaction[],
  now: number,
  byId: Map<string, Category>,
  fallbackCurrency: Currency,
  manual?: readonly ManualRecur[],
) => Recurring[]
