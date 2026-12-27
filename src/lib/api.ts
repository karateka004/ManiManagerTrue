/**
 * Клиент к Cloudflare Worker (бэкенду бота).
 *
 * ⚠️ После деплоя воркера вставь его URL в WORKER_URL ниже
 *    (вид: https://koshel-worker.<субдомен>.workers.dev).
 *    Пока строка пустая — функции просто молча ничего не делают,
 *    приложение продолжает работать как раньше.
 */
import { tg } from './telegram'
import { CURRENCIES, type Currency } from './currencies'

export const WORKER_URL = 'https://koshel-worker.karateka004.workers.dev'

/** Имя бота для реферальных ссылок. */
export const BOT_USERNAME = 'TrueManiManager_Bot'

/**
 * Короткое имя Mini App, если оно задано в BotFather (Bot Settings → Configure
 * Mini App → у приложения есть отдельный short name). Тогда ссылка вида
 * `t.me/<bot>/<short>?startapp=...` открывает именно это приложение и ПЕРЕДАЁТ
 * start_param.
 *
 * Если оставить пустым — используется ссылка `t.me/<bot>?startapp=...`, которая
 * открывает «Main Mini App». ВАЖНО: чтобы start_param дошёл, в BotFather должно
 * быть включено главное мини-приложение (Bot Settings → Configure Mini App →
 * Enable / задать URL). Бот ТОЛЬКО с кнопкой-меню start_param не получает —
 * тогда реферальная ссылка не сработает, пока не включишь Main Mini App.
 */
export const APP_SHORT_NAME = 'koshelapp'

export const isBackendConfigured = () => WORKER_URL.length > 0

/** Реф-ссылка-приглашение для текущего пользователя. */
export function buildReferralLink(): string {
  const id = tg.user?.id
  const base = APP_SHORT_NAME
    ? `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}`
    : `https://t.me/${BOT_USERNAME}`
  // Без id (вне Telegram) отдаём чистую ссылку на бота — без пустого startapp.
  return id ? `${base}?startapp=ref${id}` : base
}

/** Достаёт числовой id пригласившего из start_param (формат refNNN). */
export function parseRefParam(param: string | null): string | null {
  if (!param) return null
  const digits = param.replace(/[^0-9]/g, '')
  // Telegram user id — до ~12 цифр; всё длиннее/пустое отбрасываем.
  return digits.length >= 1 && digits.length <= 12 ? digits : null
}

/**
 * Таймаут запроса к воркеру. Без него на плохой мобильной сети fetch висел
 * минутами: рейтинг и ассистент бесконечно крутили загрузку, а зависший
 * первый запрос синхронизации молча оставлял сессию без облака.
 */
const REQUEST_TIMEOUT_MS = 15000

export async function post(path: string, body: unknown, timeoutMs = REQUEST_TIMEOUT_MS): Promise<any> {
  if (!isBackendConfigured()) throw new Error('backend_not_configured')
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : undefined
  try {
    const res = await fetch(`${WORKER_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl?.signal,
    })
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/** Отправить отзыв (попадёт владельцу бота в ЛС). */
export async function sendFeedback(text: string): Promise<{ ok: boolean; error?: string }> {
  return post('/feedback', { initData: tg.initData, text })
}

/** Зарегистрировать реферала (вызывается один раз при заходе по ссылке). */
export async function registerReferral(ref: string): Promise<{ ok: boolean; counted?: boolean }> {
  return post('/referral', { initData: tg.initData, ref })
}

/** Запись о приглашённом друге. */
export interface ReferralFriend {
  id: number
  name: string
  username?: string
  /** epoch ms момента присоединения */
  at: number
  /** Ещё не сделал первую запись (2.16) — в счёт не идёт. */
  pending?: boolean
}

/** Получить статистику рефералов: количество + список приглашённых. */
export async function getReferralStats(): Promise<{
  ok: boolean
  referrals: number
  friends: ReferralFriend[]
}> {
  if (!isBackendConfigured() || !tg.initData) return { ok: false, referrals: 0, friends: [] }
  // POST с телом: подписанный initData НЕ попадает в URL/логи/Referer.
  return post('/stats', { initData: tg.initData })
}

/* ---------- Таблица лидеров ---------- */

/** Публичная карточка участника (только геймификация, без финансов). */
export interface LeaderEntry {
  id: number
  name: string
  xp: number
  level: number
  /**
   * Место; при равном счёте — общее (1, 1, 3), а не порядковый номер строки.
   * Старый воркер поля не шлёт — тогда место = номер строки в `top`.
   */
  rank?: number
  /** ID надетого косметического титула (rewards.ts) — «флекс» в рейтинге. */
  title?: string
  /** ID надетой рамки аватара — рисуем ободок вокруг кружка игрока. */
  frame?: string
  /** ID надетого акцента — цвет ободка, когда рамки нет. */
  accent?: string
  ops: number
  coins: number
  streakBest: number
  /** Сколько друзей пригласил (для рейтинга по рефералам). */
  refs: number
  /** Очки недели, 0…70 (только в строках доски «Неделя»). */
  wp?: number
}

/** Одна доска рейтинга: топ + позиция текущего пользователя. */
export interface LeaderBoard {
  /** До ста строк. */
  top: LeaderEntry[]
  /** Своя строка; `same` — сколько человек делят это место, считая тебя (старый воркер не шлёт). */
  me: (LeaderEntry & { rank: number; same?: number }) | null
  /** «Рядом с тобой»: ты и по двое выше и ниже. Есть, только если ты не попал в `top`. */
  near?: LeaderEntry[]
}

/** Доска недели: очки за дни с записью, с нуля каждый понедельник. */
export interface WeekBoard extends LeaderBoard {
  /** Понедельник этой недели, 'YYYY-MM-DD'. */
  from: string
  /** Сколько человек уже записывали на этой неделе. */
  total: number
}

/** Закрепить статистику текущего участника на сервере (для рейтинга). */
export async function submitProfile(stats: {
  xp: number
  level: number
  ops: number
  coins: number
  streakBest: number
  /** ID надетой косметики (опционально — старый воркер поля просто игнорирует). */
  title?: string
  frame?: string
  accent?: string
}): Promise<{ ok: boolean }> {
  if (!isBackendConfigured() || !tg.initData) return { ok: false }
  // Профиль шлётся при каждом запуске и каждом открытии «Прогресса», а меняется
  // редко. Тот же профиль, уже отправленный сегодня, не шлём: сервер всё равно
  // его не запишет, а запрос к воркеру — это его лимиты. Первый запуск за день
  // уходит всегда — по нему аналитика видит, что человек заходил.
  const sig = JSON.stringify(stats)
  const day = new Date().toDateString()
  try {
    const last = JSON.parse(localStorage.getItem(PROFILE_SENT_KEY) || '{}') as { sig?: string; day?: string }
    if (last.sig === sig && last.day === day) return { ok: true }
  } catch {
    /* нет доступа к хранилищу — просто отправим */
  }
  const res = await post('/profile', { initData: tg.initData, ...stats })
  if (res?.ok) {
    try {
      localStorage.setItem(PROFILE_SENT_KEY, JSON.stringify({ sig, day }))
    } catch {
      /* переживём: в худшем случае отправим ещё раз */
    }
  }
  return res
}

/** Что и когда последним ушло в рейтинг — чтобы не слать одно и то же. */
const PROFILE_SENT_KEY = 'koshel:profileSent'

/**
 * Получить таблицы лидеров: по XP, по рефералам и за неделю. Каждая содержит топ
 * участников + позицию текущего пользователя.
 *
 * `week` может не быть: старый воркер или «Неделя» ещё не началась (WEEK_FROM) —
 * тогда этой доски нет. Идёт неделя по поясу телефона (`tz`) — та же, что в
 * карточке «Неделя»; `me === null` в ней — на этой неделе ещё не записывал (или
 * сервер пока не видел записей: свои очки приложение считает и само).
 */
export async function getLeaderboard(): Promise<{
  ok: boolean
  total: number
  xp: LeaderBoard
  refs: LeaderBoard
  week?: WeekBoard
}> {
  const empty: LeaderBoard = { top: [], me: null }
  if (!isBackendConfigured() || !tg.initData) return { ok: false, total: 0, xp: empty, refs: empty }
  // POST с телом: подписанный initData НЕ попадает в URL/логи/Referer.
  return post('/leaderboard', { initData: tg.initData, tz: -new Date().getTimezoneOffset() })
}

/* ---------- Облачная синхронизация данных (привязка к TG-аккаунту) ---------- */

/** Снимок данных пользователя в облаке: сериализованный стор + метка времени. */
export interface CloudSnapshot {
  /** Сериализованный persist-блоб приложения (`{state,version}` строкой). */
  blob: string
  /** Версия облака: с 2.6 её выдаёт сервер (epoch ms, строго растёт). */
  updatedAt: number
  /** Чья отправка лежит в облаке (с 2.6): своя узнаётся по нему. */
  pid?: string
}

/** Забрать данные пользователя из облака (или null, если их там ещё нет). */
export async function pullCloud(): Promise<CloudSnapshot | null> {
  if (!isBackendConfigured() || !tg.initData) return null
  // Тянет весь блоб (до 1,5 МБ): общего таймаута не хватило бы на медленной
  // сети, и синк у человека с большой историей не включался бы никогда.
  const res = await post('/data/get', { initData: tg.initData }, 60000)
  // Ошибка сервера (или протухшая подпись) — это не «облака нет»: принять
  // пустоту значило бы потом слить своё с несуществующей версией.
  if (!res?.ok) throw new Error('pull_failed')
  return res.data ? (res.data as CloudSnapshot) : null
}

/** Сохранить данные пользователя в облако. */
export async function pushCloud(
  blob: string,
  updatedAt: number,
  /**
   * Разрешить сохранить снимок БЕЗ операций поверх облака, в котором они были.
   * Ставится только когда человек сам удалил все операции в этой сессии —
   * иначе сервер отклонит пустой снимок как защиту от потери данных.
   */
  allowEmpty = false,
  /**
   * От какой версии облака ведёт это устройство. Облако с тех пор изменил кто-то
   * другой — сервер не перезапишет его, а вернёт текущее (`conflict` + `data`).
   */
  base?: number,
  /** Случайный id отправки: потерялся ответ — по нему узнаем свой снимок в облаке. */
  pid?: string,
): Promise<{ ok: boolean; updatedAt?: number; skipped?: boolean; conflict?: boolean; data?: CloudSnapshot }> {
  if (!isBackendConfigured() || !tg.initData) return { ok: false }
  // Блоб бывает в сотни килобайт — на медленной сети отправке нужно время.
  // Пояс устройства (минуты от UTC): бот напоминает по местному вечеру, а не по МСК.
  const tz = -new Date().getTimezoneOffset()
  return post('/data/put', { initData: tg.initData, blob, updatedAt, allowEmpty, tz, base, pid }, 30000)
}

/* ---------- Ассистент: вопросы про свои деньги ---------- */

/** Почему ответа нет. Каждой причине в интерфейсе соответствует свой текст. */
export type AskError = 'quota' | 'unavailable' | 'unclear' | 'looks_like_record'

/** Иконка раздела ответа — смысловой ключ, приложение рисует её своей линейной иконкой. */
export type AskIcon = 'money' | 'chart' | 'calendar' | 'budget' | 'category' | 'goal' | 'income' | 'warning' | 'tip' | 'help'

/**
 * Ответ карточкой (с 2.3): заголовок, суть, разделы строк «параметр — значение»,
 * совет и вопросы-продолжения. Числа в ней воркер сверил с выжимкой по деньгам
 * человека — выдуманная моделью сумма сюда не доходит.
 */
export interface AskCard {
  title: string
  lead: string
  sections: { heading: string; icon?: AskIcon; rows: { label: string; value: string }[] }[]
  tip?: string
  followups: string[]
}

/** Реплика разговора для памяти ассистента: «а в прошлом месяце?» продолжает прошлый вопрос. */
export interface AskTurn {
  q: string
  a: string
}

export type AskResult = { ok: true; answer: string; card?: AskCard } | { ok: false; error: AskError }

const ASK_ERRORS: AskError[] = ['quota', 'unavailable', 'unclear', 'looks_like_record']
const ASK_ICONS: AskIcon[] = ['money', 'chart', 'calendar', 'budget', 'category', 'goal', 'income', 'warning', 'tip', 'help']

/** Карточка из ответа воркера — проверяем форму: кривое поле не должно ронять экран. */
function readCard(x: unknown): AskCard | undefined {
  const c = x as Record<string, unknown> | null
  if (!c || typeof c !== 'object') return undefined
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const sections = (Array.isArray(c.sections) ? c.sections : [])
    .map((s) => {
      const sec = s as Record<string, unknown>
      const rows = (Array.isArray(sec?.rows) ? sec.rows : [])
        .map((r) => ({ label: str((r as Record<string, unknown>)?.label), value: str((r as Record<string, unknown>)?.value) }))
        .filter((r) => r.label && r.value)
      const icon = ASK_ICONS.includes(sec?.icon as AskIcon) ? (sec.icon as AskIcon) : undefined
      return { heading: str(sec?.heading), icon, rows }
    })
    .filter((s) => s.heading && s.rows.length)
  const card: AskCard = {
    title: str(c.title),
    lead: str(c.lead),
    sections,
    tip: str(c.tip) || undefined,
    followups: (Array.isArray(c.followups) ? c.followups : []).filter((f): f is string => typeof f === 'string' && !!f.trim()).slice(0, 3),
  }
  return card.title || card.lead || card.sections.length ? card : undefined
}

/**
 * Спросить ассистента про свои деньги.
 *
 * Считает и отвечает воркер по итогам этого пользователя — те же числа, что
 * показывает приложение. Наружу уходит только текст вопроса и выжимка по
 * суммам; список операций не отправляется.
 */
export async function askAssistant(text: string, history: AskTurn[] = [], lang?: 'ru' | 'en'): Promise<AskResult> {
  if (!isBackendConfigured() || !tg.initData) return { ok: false, error: 'unavailable' }
  try {
    const res = await post('/ask', { initData: tg.initData, text, history: history.slice(-3), lang }, 25000)
    if (res?.ok && typeof res.answer === 'string' && res.answer.trim()) {
      return { ok: true, answer: res.answer, card: readCard(res.card) }
    }
    const code = typeof res?.error === 'string' ? res.error : ''
    return { ok: false, error: ASK_ERRORS.includes(code as AskError) ? (code as AskError) : 'unavailable' }
  } catch {
    return { ok: false, error: 'unavailable' }
  }
}

/* ---------- Входящие: операции, записанные сообщением боту ---------- */

/**
 * Операция, записанная через бота и ещё не перенесённая в приложение.
 *
 * Лежит в облаке ОТДЕЛЬНО от блоба (ключ `inbox:<id>`), а не внутри него.
 * Причина в том, что синхронизация — last-write-wins по времени, и приложение
 * отправляет свой блоб целиком: запиши бот прямо в блоб, открытое приложение
 * затёрло бы его запись своим следующим пушем, молча.
 */
export interface InboxEntry {
  /** Идентификатор транспорта: им же подтверждается приём. */
  id: string
  type: 'income' | 'expense'
  amount: number
  currency?: Currency
  categoryId: string
  note?: string
  date: string
  /** Из CSV, присланного боту файлом: кладётся импортом, с отсевом записанного. */
  imp?: 1
  /** Момент сообщения боту (мс, воркер 2.16+): по нему запись засчитывает день серии. */
  at?: number
}

const CURRENCY_CODES = new Set<string>(CURRENCIES.map((c) => c.code))

/**
 * Записи приходят из сети и попадают прямо в деньги человека, поэтому каждое
 * поле проверяем здесь, а не надеемся на сервер: сломанная сумма испортила бы
 * всю аналитику, а неизвестный код валюты выпал бы из подсчётов.
 */
function isUsableEntry(x: unknown): x is InboxEntry {
  const e = x as InboxEntry | null
  if (!e || typeof e.id !== 'string') return false
  if (e.type !== 'income' && e.type !== 'expense') return false
  if (typeof e.amount !== 'number' || !Number.isFinite(e.amount) || e.amount <= 0) return false
  if (typeof e.categoryId !== 'string' || !e.categoryId) return false
  // Дата обязана разбираться: запись с «NaN-NaN-NaN» (так было у слова-ключа
  // «constructor» в разборе 2.2) не попадает ни в один период, но есть в итогах.
  if (typeof e.date !== 'string' || !e.date || !Number.isFinite(Date.parse(e.date))) return false
  if (e.currency !== undefined && !CURRENCY_CODES.has(e.currency)) return false
  if (e.note !== undefined && typeof e.note !== 'string') return false
  return true
}

/** Забрать операции, записанные через бота. Пусто — их нет или бэкенд недоступен. */
export async function pullInbox(): Promise<InboxEntry[]> {
  if (!isBackendConfigured() || !tg.initData) return []
  const res = await post('/inbox/get', { initData: tg.initData })
  const items = res?.ok && Array.isArray(res.items) ? res.items : []
  return items.filter(isUsableEntry)
}

/**
 * Подтвердить приём: эти записи уже в сторе, из очереди их можно убрать.
 * Подтверждаем по id, а не «очистить всё»: человек мог написать боту ровно в ту
 * секунду, пока шёл слив, и очистка целиком съела бы новую запись.
 */
export async function ackInbox(ids: string[]): Promise<boolean> {
  if (!isBackendConfigured() || !tg.initData || ids.length === 0) return false
  const res = await post('/inbox/ack', { initData: tg.initData, ids })
  return !!res?.ok
}

/* ---------- Напоминания (ежедневный пуш от бота) ---------- */

/**
 * Включить/выключить вечерние напоминания на сервере — рассылка идёт по нему.
 * false — сервер выбор не принял (нет сети): тумблер надо вернуть, иначе он
 * показывал бы «выключено», а бот продолжал бы писать.
 */
export async function setReminders(enabled: boolean): Promise<boolean> {
  // Вне Telegram сохранять негде — выбор живёт только на устройстве, и это не ошибка.
  if (!isBackendConfigured() || !tg.initData) return true
  try {
    const res = await post('/reminders', { initData: tg.initData, enabled })
    return res?.ok === true
  } catch {
    return false
  }
}

/**
 * Шаг быстрого старта — в админку (воркер, qs:<id>): до какого шага дошёл,
 * сколько трат записал, ввёл ли доход, закрыл ли крестиком. Без сумм. Не
 * дошло — не страшно: следующий шаг пришлёт то же самое и больше.
 */
/** Шаги обучения новичка (`v: 2`; без `v` — анкета быстрого старта до 2.9). */
export function reportQuickStart(p: { s: number; e: number; i: boolean; d?: boolean; x?: number; v?: 2 }): void {
  if (!isBackendConfigured() || !tg.initData) return
  post('/qs', { initData: tg.initData, ...p }).catch(() => {})
}


/* ---------- Подписки на каналы (задания subscribe_channel и fan_channel) ---------- */

export interface SubStatus {
  /** Канал задания subscribe_channel. */
  subscribed: boolean
  /** Канал обновлений — особое задание. */
  updates: boolean
  /** Пригласительная ссылка канала обновлений «из приложения» (по ней Telegram считает вступивших). */
  link: string | null
}

export const NO_SUB: SubStatus = { subscribed: false, updates: false, link: null }

/**
 * Подписки текущего пользователя — бот делает getChatMember. `fan` — шаг
 * воронки особого задания для аналитики: задание на экране ('saw') или нажали
 * «Подписаться» ('click'); без него канал обновлений воркер не проверяет.
 * Вне Telegram / без бэкенда / при ошибке — null: прежний ответ не затирать
 * (иначе сбой сети превращал бы «Забрать» обратно в «Подписаться»).
 */
export async function checkSubscription(fan?: 'saw' | 'click'): Promise<SubStatus | null> {
  if (!isBackendConfigured() || !tg.initData) return null
  try {
    const res = await post('/check-sub', { initData: tg.initData, ...(fan ? { fan } : {}) })
    if (res?.ok !== true) return null
    return {
      subscribed: !!res?.subscribed,
      updates: !!res?.updates,
      link: typeof res?.link === 'string' && res.link.startsWith('https://t.me/') ? res.link : null,
    }
  } catch {
    return null
  }
}

/* ---------- Персональные подарки ---------- */

/**
 * Попросить бота поздравить текущего пользователя с персональным подарком в ЛС.
 * Сервер валидирует награды по своему whitelist и шлёт каждую один раз (дедуп в KV).
 * Возвращает true, если запрос дошёл (в т.ч. когда всё уже было отправлено раньше).
 */
export async function notifyGift(rewards: string[]): Promise<boolean> {
  if (!isBackendConfigured() || !tg.initData || rewards.length === 0) return false
  try {
    const res = await post('/gift-notify', { initData: tg.initData, rewards })
    return !!res?.ok
  } catch {
    return false
  }
}

/* ---------- Выгрузка операций ---------- */

export type ExportResult = 'ok' | 'blocked' | 'failed' | 'too_large' | 'no_backend'

/**
 * Отправить операции файлом в чат с ботом.
 *
 * Скачивание прямо из webview Telegram ненадёжно (на iOS ссылка с `download`
 * молча ничего не делает), поэтому файл отправляет бот. Вне Telegram вызывать
 * незачем — там сработает обычное скачивание, см. Settings.
 */
export async function exportTransactions(
  csv: string,
  filename: string,
  caption: string,
): Promise<ExportResult> {
  if (!isBackendConfigured() || !tg.initData) return 'no_backend'
  try {
    // Загрузка CSV плюс отправка файла ботом: обрыв по таймауту после того,
    // как файл уже ушёл, кончился бы повторной отправкой — время с запасом.
    const r = await post('/export', { initData: tg.initData, csv, filename, caption }, 60000)
    if (r?.ok) return 'ok'
    if (r?.error === 'blocked') return 'blocked'
    if (r?.error === 'too_large') return 'too_large'
    return 'failed'
  } catch {
    return 'failed'
  }
}
