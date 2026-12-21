/**
 * Недельный отчёт: в воскресенье вечером бот присылает итог недели — сколько
 * потрачено, сравнение с прошлой неделей, главные категории, бюджет месяца.
 *
 * ЗАЧЕМ. Напоминания зовут записать; отчёт даёт повод открыть приложение тем,
 * кто и так ведёт учёт: человек видит пользу от своих записей.
 *
 * КОМУ. Тем, у кого за календарную неделю записи есть хотя бы в двух днях —
 * отчёт из одной траты выглядит насмешкой. Выбор человека — `weekly:<id>`
 * (2.16: итог недели отдельно от напоминаний):
 *   '1' — просил итог сам (Настройки, итог обучения, карточка на Главной,
 *         «Присылать снова» под отчётом): шлём, даже если напоминания выключены;
 *   '0' — отказался (кнопка под отчётом, Настройки): не шлём;
 *   нет ключа — как напоминания (приложение до 2.16 о ключе не знает): выключил
 *         их ('0' или тумблер в карточке) — отчёта нет.
 * Бот заблокирован или человек не нажимал Start ('b'/'n') — не шлём никогда.
 *
 * КОГДА. Воскресенье по местным суткам, в тот же час-слот, что и напоминания
 * (18–21 местного; без пояса — 15–18 МСК). Кому ушёл отчёт, тому в этот вечер
 * напоминание не идёт (`runWeeklyDigest` возвращает список — см. index.ts).
 *
 * Суммы человек получает о СЕБЕ и в личный чат; в аналитику и рейтинг они не идут.
 */
import type { Env } from './env'
import { DATA_PREFIX } from './analytics'
import { INBOX_PREFIX, type InboxMeta } from './inbox'
import { cronLists, type CronLists } from './cronLists'
import { APP_URL, BTN_OPEN } from './app'
import { loadContext, mondayOf, type UserContext } from './context'
import { DAY_MS } from './days'
import { CATEGORY_EN, plural, roundMoney } from './facts'
import { formatMoney } from './money'
import { extrasAllowed, localDay, localHour, markUnreachable, readChoiceMeta, reminderClock, targetHour } from './reminders'
import { escapeHtml, sendMessage } from './tg'

export const WEEKLY_PREFIX = 'weekly:'
const weeklyKey = (id: string | number) => `${WEEKLY_PREFIX}${id}`

export const WEEKLY_OFF_BUTTON = 'Не присылать отчёты'
export const WEEKLY_ON_BUTTON = 'Присылать снова'
export const WEEKLY_OFF_DONE = 'Хорошо, недельные отчёты больше не присылаю.'
export const WEEKLY_ON_DONE = 'Включил: итог недели буду присылать по воскресеньям.'

/** Меньше дней с записями — отчёт не шлём. */
export const WEEKLY_MIN_DAYS = 2
/** Был в приложении или писал боту не раньше чем столько суток назад — иначе блоб не читаем. */
const ACTIVE_WINDOW_DAYS = 7
const SEND_PER_SEC = 20

/** Воскресенье ли сейчас по местным суткам (эпоха — четверг). */
export function isLocalSunday(nowMs: number, tz: number): boolean {
  return (((localDay(nowMs, tz) + 4) % 7) + 7) % 7 === 0
}

/**
 * Воскресенье ли сейчас хоть в одном поясе, какой может достаться человеку:
 * cleanTz пускает −12…+14 ч с шагом 15 минут, пояса по валюте и МСК — внутри.
 * Окно — с 10:00 UTC субботы до 12:00 UTC понедельника.
 */
export function sundayAnywhere(nowMs: number): boolean {
  for (let tz = -720; tz <= 840; tz += 15) if (isLocalSunday(nowMs, tz)) return true
  return false
}

/**
 * Записать выбор человека. «Присылать» — явное '1', а не «нет ключа»: без ключа
 * отчёт идёт за напоминаниями, и включённый кнопкой или в приложении итог молча
 * пропадал бы у того, кто напоминания выключил. Значение — и в метаданных: как у
 * `remind:`, выборы можно собрать одним `list`.
 */
export async function setWeeklyChoice(env: Env, id: string | number, on: boolean): Promise<void> {
  const v = on ? '1' : '0'
  await env.REFERRALS.put(weeklyKey(id), v, { metadata: { v } })
}

/** Явный выбор: true/false, null — не выбирал (отчёт идёт за напоминаниями). */
export async function readWeeklyChoice(env: Env, id: string | number): Promise<boolean | null> {
  const v = await env.REFERRALS.get(weeklyKey(id))
  return v === '1' ? true : v === '0' ? false : null
}

/**
 * Слать ли отчёт. `remind` — значение `remind:<id>` (null — ключа нет), `rm` —
 * тумблер напоминаний из карточки блоба, `weekly` — значение `weekly:<id>`.
 * Чистая функция — проверяется тестом.
 */
export function weeklyAllowed(remind: string | null, rm: number | undefined, weekly: string | null): boolean {
  // Писать нельзя: бот заблокирован или человек не нажимал Start.
  if (remind === 'b' || remind === 'n') return false
  if (weekly === '0') return false
  // Просил итог сам — он не зависит от напоминаний.
  if (weekly === '1') return true
  // Выбора нет — как раньше: за напоминаниями.
  if (remind === '0') return false
  return remind === '1' || rm !== 0
}

export function weeklyKeyboard() {
  return {
    inline_keyboard: [[{ text: BTN_OPEN, web_app: { url: APP_URL } }], [{ text: WEEKLY_OFF_BUTTON, callback_data: 'w:0' }]],
  }
}

/**
 * Текст отчёта или null, если сказать нечего. Чистая функция — проверяется тестом.
 * Сравнение с прошлой неделей — только когда учёт покрывает её целиком.
 */
export function weeklyText(ctx: UserContext, today: number): string | null {
  if (ctx.weekActiveDays < WEEKLY_MIN_DAYS || !(ctx.spentThisWeek > 0)) return null
  const en = ctx.lang === 'en'
  const money = (n: number) => formatMoney(roundMoney(n), ctx.currency)
  const names = new Map(ctx.categories.map((c) => [c.id, c.name]))
  const cat = (id: string) => escapeHtml((en && CATEGORY_EN[id]) || names.get(id) || id)
  const lines: string[] = [en ? '<b>Your week in Koshel</b>' : '<b>Итоги недели</b>', '']

  let spent = en ? `Spent: <b>${money(ctx.spentThisWeek)}</b>` : `Потрачено: <b>${money(ctx.spentThisWeek)}</b>`
  const weekStart = mondayOf(today)
  const lastCovered = ctx.firstDay !== null && ctx.firstDay <= weekStart - 7
  if (lastCovered && ctx.spentLastWeek > 0) {
    const pct = Math.round(((ctx.spentThisWeek - ctx.spentLastWeek) / ctx.spentLastWeek) * 100)
    if (Math.abs(pct) < 5) spent += en ? ' — about the same as last week' : ' — почти как на прошлой неделе'
    else if (pct > 0) spent += en ? ` — ${pct}% more than last week` : ` — на ${pct}% больше, чем на прошлой неделе`
    else spent += en ? ` — ${-pct}% less than last week` : ` — на ${-pct}% меньше, чем на прошлой неделе`
  }
  lines.push(spent)

  const top = ctx.weekByCategory.slice(0, 3)
  if (top.length) {
    lines.push((en ? 'Most on: ' : 'Больше всего: ') + top.map((c) => `${cat(c.id)} — ${money(c.sum)}`).join(', '))
  }
  lines.push(
    en
      ? `Days with entries: ${ctx.weekActiveDays} of 7`
      : `Дней с записями: ${ctx.weekActiveDays} из 7`,
  )

  if (ctx.monthlyBudget > 0) {
    const left = ctx.monthlyBudget - ctx.spentMonth
    const days = en ? `${ctx.daysLeft} d` : plural(ctx.daysLeft, ['день', 'дня', 'дней'])
    lines.push('')
    if (left >= 0) {
      lines.push(
        en
          ? `Monthly budget: ${money(left)} left for ${days}`
          : `Бюджет месяца: осталось ${money(left)} на ${days}`,
      )
    } else {
      lines.push(en ? `Monthly budget: over by ${money(-left)}` : `Бюджет месяца: перерасход ${money(-left)}`)
    }
  }
  const over = ctx.limits.filter((l) => l.limit > 0 && l.spent > l.limit)
  if (over.length) {
    lines.push((en ? 'Over limit: ' : 'Сверх лимита: ') + over.slice(0, 3).map((l) => cat(l.id)).join(', '))
  }
  return lines.join('\n')
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * Разослать отчёты тем, у кого сейчас воскресный час-слот. Возвращает id тех,
 * кому отчёт ушёл. Кандидаты — по метаданным; блоб читаем только у активных за
 * неделю и только в их час.
 */
export async function runWeeklyDigest(env: Env, nowMs: number, lists: CronLists = cronLists(env)): Promise<Set<string>> {
  const sent = new Set<string>()
  const mode = (env.REMINDERS_MODE ?? 'off').trim()
  if (mode === 'off') return sent
  // Отчёт уходит только в местное воскресенье. Ни в одном поясе сейчас не
  // воскресенье (вторник–пятница целиком, ~70 % часов недели) — кандидатов нет
  // по построению, и списки KV (`remind:`, `inbox:`, `data:`) не читаем вовсе.
  if (!sundayAnywhere(nowMs)) return sent

  const due: { id: string; tz: number; rm?: number }[] = []
  // Выбор и час напоминаний — заранее: итог приходит в тот же час, что напоминание.
  const { choices, hours } = await readChoiceMeta(env)
  const consider = (id: string, lastActive: number, clock: { tz: number; start: number }, rm?: number) => {
    if (mode === 'owner' && id !== String(env.OWNER_CHAT_ID)) return
    if (!extrasAllowed(env, id)) return
    if (!isLocalSunday(nowMs, clock.tz)) return
    if (localHour(nowMs, clock.tz) !== targetHour(id, clock, hours)) return
    if (!(lastActive > nowMs - ACTIVE_WINDOW_DAYS * DAY_MS)) return
    due.push({ id, tz: clock.tz, rm })
  }

  const bot = new Map<string, InboxMeta>()
  for (const k of await lists.inbox()) {
    const id = k.name.slice(INBOX_PREFIX.length)
    if (id && typeof k.metadata?.l === 'number') bot.set(id, k.metadata)
  }

  const seen = new Set<string>()
  for (const k of await lists.data()) {
    const id = k.name.slice(DATA_PREFIX.length)
    if (!id || !/^\d+$/.test(id)) continue
    seen.add(id)
    const m = k.metadata
    const app = Math.max(typeof m?.updatedAt === 'number' ? m.updatedAt : 0, typeof m?.seen === 'number' ? m.seen : 0)
    consider(id, Math.max(app, bot.get(id)?.l ?? 0), reminderClock(m?.tz, m?.c?.cur), m?.c?.rm)
  }
  for (const [id, b] of bot) {
    if (seen.has(id) || !/^\d+$/.test(id)) continue
    consider(id, b.l ?? 0, reminderClock(undefined, undefined))
  }
  if (due.length === 0) return sent

  for (let i = 0; i < due.length; i += SEND_PER_SEC) {
    const started = Date.now()
    const batch = due.slice(i, i + SEND_PER_SEC)
    const results = await Promise.allSettled(batch.map((c) => sendOne(env, c, nowMs, choices)))
    results.forEach((r, j) => {
      if (r.status === 'rejected') console.error('[weekly] не отправлено', r.reason)
      else if (r.value) sent.add(batch[j].id)
    })
    const spent = Date.now() - started
    if (spent < 1000 && i + SEND_PER_SEC < due.length) await sleep(1000 - spent)
  }
  if (sent.size) console.log(`[weekly] отчётов отправлено: ${sent.size}`)
  return sent
}

async function sendOne(
  env: Env,
  c: { id: string; tz: number; rm?: number },
  nowMs: number,
  choices: Map<string, string | null>,
): Promise<boolean> {
  const listed = choices.get(c.id)
  const choice = listed === undefined ? null : listed ?? (await env.REFERRALS.get(`remind:${c.id}`))
  if (choice === 'b' || choice === 'n') return false
  if (!weeklyAllowed(choice, c.rm, await env.REFERRALS.get(weeklyKey(c.id)))) return false

  // Неделя — с местного понедельника по местное воскресенье, в том же поясе, по
  // которому выбран воскресный час. Западнее Москвы этот вечер — уже понедельник
  // по МСК, восточнее ночь на понедельник — ещё воскресенье: считай выжимка
  // сутки по МСК, неделя съезжала бы на часы у полуночи.
  const ctx = await loadContext(env, c.id, nowMs, { tz: c.tz })
  const text = weeklyText(ctx, localDay(nowMs, c.tz))
  if (!text) return false

  let r = await sendMessage(env, c.id, text, weeklyKeyboard())
  if (r.status === 429) {
    await sleep(1500)
    r = await sendMessage(env, c.id, text, weeklyKeyboard())
  }
  if (r.status === 403) {
    // Напоминания человек выключил сам ('0'), а итог оставил: метка 'b' затёрла бы
    // его «Не напоминать», а forgetBlock после возвращения стёр бы ключ совсем —
    // и напоминания пошли бы снова. Выбор не трогаем: следующая попытка — через неделю.
    if (choice !== '0') await markUnreachable(env, c.id, r.description)
    return false
  }
  return r.ok
}
