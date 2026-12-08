/**
 * Напоминание о долге в день срока (приложение 2.15, «Долги»).
 *
 * Человек сам поставил срок — значит, ждёт напоминания: шлём в его вечерний
 * час, даже если он давно не заходил. Блоб читаем только у тех, у кого срок
 * сегодня: ближайшие сроки лежат в карточке метаданных (`c.du`, см. analytics.ts).
 * Об одном долге — один раз (`debtrem:<id>`). Выключенные напоминания — молчим.
 */
import type { Env } from './env'
import { DATA_PREFIX, type DataMeta } from './analytics'
import { APP_URL, BTN_OPEN } from './app'
import { DAY_MS } from './days'
import { formatMoney } from './money'
import { readState } from './recurringPrompt'
import { extrasAllowed, REM_SLOTS, localHour, markUnreachable, readChoices, reminderClock, slotForId } from './reminders'
import { escapeHtml, sendMessage } from './tg'

export const DEBT_REM_PREFIX = 'debtrem:'

export interface DueDebt {
  id: string
  dir: 'lent' | 'borrowed'
  person: string
  left: number
  currency?: string
}

/** Открытые долги со сроком в этот местный день ('ГГГГ-ММ-ДД'). */
export function debtsDueOn(state: Record<string, unknown>, date: string): DueDebt[] {
  const out: DueDebt[] = []
  for (const d of (Array.isArray(state.debts) ? state.debts : []) as Record<string, unknown>[]) {
    if (!d || d.closedAt || d.due !== date || typeof d.id !== 'string') continue
    const left = Number(d.amount) - (Number(d.repaid) || 0)
    if (!(left > 0)) continue
    out.push({
      id: d.id,
      dir: d.dir === 'borrowed' ? 'borrowed' : 'lent',
      person: typeof d.person === 'string' ? d.person.slice(0, 40) : '—',
      left,
      ...(typeof d.currency === 'string' ? { currency: d.currency } : {}),
    })
  }
  return out
}

export function debtText(items: DueDebt[], lang: 'ru' | 'en'): string {
  const money = (d: DueDebt) => formatMoney(Math.round(d.left * 100) / 100, d.currency)
  const line = (d: DueDebt) =>
    lang === 'en'
      ? d.dir === 'lent'
        ? `• ${escapeHtml(d.person)} owes you ${money(d)}`
        : `• You owe ${escapeHtml(d.person)} ${money(d)}`
      : d.dir === 'lent'
        ? `• ${escapeHtml(d.person)} — вернуть тебе ${money(d)}`
        : `• ${escapeHtml(d.person)} — ты возвращаешь ${money(d)}`
  const head = lang === 'en' ? (items.length > 1 ? 'Debts due today' : 'A debt is due today') : items.length > 1 ? 'Сегодня срок долгов' : 'Сегодня срок долга'
  return `📌 <b>${head}</b>\n${items.map(line).join('\n')}`
}

/** Крон каждый час. Возвращает, кому ушло напоминание (им обычное в этот час не шлём). */
export async function runDebtReminders(env: Env, nowMs: number, skip?: ReadonlySet<string>): Promise<Set<string>> {
  const sent = new Set<string>()
  if ((env.REMINDERS_MODE ?? 'off').trim() !== 'all') return sent

  const due: { id: string; date: string; rm?: number }[] = []
  let cursor: string | undefined
  do {
    const page: KVNamespaceListResult<DataMeta> = await env.REFERRALS.list<DataMeta>({ prefix: DATA_PREFIX, cursor })
    for (const k of page.keys) {
      const id = k.name.slice(DATA_PREFIX.length)
      const m = k.metadata
      if (!id || !/^\d+$/.test(id) || skip?.has(id) || !Array.isArray(m?.c?.du) || !extrasAllowed(env, id)) continue
      const clock = reminderClock(m.tz, m.c.cur)
      if (localHour(nowMs, clock.tz) !== clock.start + slotForId(id, REM_SLOTS)) continue
      const today = Math.floor((nowMs + clock.tz * 60_000) / DAY_MS)
      if (!m.c.du.includes(today)) continue
      due.push({ id, date: new Date(today * DAY_MS).toISOString().slice(0, 10), rm: m.c.rm })
    }
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  if (!due.length) return sent

  const choices = await readChoices(env)
  for (const c of due) {
    try {
      const listed = choices.get(c.id)
      const choice = listed === undefined ? null : listed ?? (await env.REFERRALS.get(`remind:${c.id}`))
      if (choice === '0' || choice === 'b' || choice === 'n' || (choice !== '1' && c.rm === 0)) continue
      const state = await readState(env, c.id)
      if (!state) continue
      const key = `${DEBT_REM_PREFIX}${c.id}`
      let done: string[] = []
      try {
        const v: unknown = JSON.parse((await env.REFERRALS.get(key)) || '[]')
        if (Array.isArray(v)) done = v.filter((x): x is string => typeof x === 'string')
      } catch {
        /* битая метка */
      }
      const items = debtsDueOn(state, c.date).filter((d) => !done.includes(d.id))
      if (!items.length) continue
      const r = await sendMessage(env, c.id, debtText(items, state.lang === 'en' ? 'en' : 'ru'), {
        inline_keyboard: [[{ text: BTN_OPEN, web_app: { url: APP_URL } }]],
      })
      if (r.status === 403) await markUnreachable(env, c.id, r.description)
      if (!r.ok) continue
      await env.REFERRALS.put(key, JSON.stringify([...done, ...items.map((d) => d.id)].slice(-50)), { expirationTtl: 60 * 86_400 })
      sent.add(c.id)
    } catch (e) {
      console.error('[debts] не отправлено', e)
    }
  }
  return sent
}
