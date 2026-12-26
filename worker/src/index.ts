/**
 * Кошель — Cloudflare Worker (бэкенд для бота).
 *
 * Делает то, чего статичное приложение не может само:
 *   1. /tg/webhook — принимает сообщения боту: «кофе 300» становится операцией.
 *   2. /inbox/* — очередь таких операций до ближайшего открытия приложения.
 *   3. /feedback — принимает отзыв из мини-аппа и шлёт его тебе в ЛС бота.
 *   4. /referral + /stats — учёт реферальных приглашений в KV.
 *   5. /data/* — облачная копия данных пользователя.
 *
 * Безопасность: запросы из мини-аппа обязаны содержать `initData` — подписанную
 * строку от Telegram WebApp. Воркер проверяет HMAC-подпись ботовым токеном,
 * поэтому подделать пользователя нельзя. Токен бота наружу не выходит.
 * Вебхук защищён отдельным секретом в заголовке (см. handleTgWebhook).
 *
 * Секреты (выставляются через `wrangler secret bulk`, см. CLAUDE.md):
 *   BOT_TOKEN         — токен @TrueManiManager_Bot из BotFather
 *   TG_WEBHOOK_SECRET — свой секрет вебхука (его же Telegram шлёт в заголовке)
 *   GEMINI_API_KEY    — ключ разбора сообщений (необязателен: без него работают правила)
 *   ADMIN_KEY         — ключ owner-ручек
 *
 * KV namespace (биндинг в wrangler.toml): REFERRALS
 */

import { ADMIN_HTML } from './admin'
import type { Env } from './env'
import { ADMIN_URL, answerQuestion, APP_URL, BOT_COMMANDS, ensureBotProfile, handleTgUpdate } from './bot'
import { dropFromInbox, readInbox, MAX_INBOX_IMPORT } from './inbox'
import { sendPromoOnce } from './promo'
import { readWeeklyChoice, runWeeklyDigest, setWeeklyChoice } from './weekly'
import { checkLimitAlerts } from './limitAlerts'
import { putStory, serveStory } from './story'
import { getRates } from './rates'
import { runRecurringPrompts } from './recurringPrompt'
import { runDebtReminders } from './debts'
import { cronLists } from './cronLists'
import { claimReferral, readFriends, settleReferral } from './referrals'
import { appInviteLink, CHANNEL, ensureAppLink, fanStats, launchOnce, trackFan } from './channel'
import { sendStorageReportOnce } from './storage'
import { clarityAction, clarityBlock, clarityNightly, clarityTick } from './clarity'
import { quickStartStats, trackQuickStart } from './quickstart'
import {
  cleanHour,
  cleanTz,
  forgetBlock,
  pickReminderText,
  readReminderHour,
  readReminderStats,
  reminderKeyboard,
  reminderPreference,
  runDailyReminders,
  setReminderChoice,
  setReminderHour,
} from './reminders'
import { cleanHistory } from './answer'
import { isRateLimited } from './limits'
import {
  BACKFILL_SLICE,
  DATA_PREFIX,
  activityStrip,
  assemble as assembleParts,
  backfillCards,
  buildUserCard,
  collectPeople,
  computeDashboard,
  dayReport,
  digestText,
  fitMeta,
  localToday,
  parseBlob,
  type ParsedBlob,
  parseUpdatedAt,
  readHistory,
  recordSnapshot,
  sectionsOf,
  snapshotRow,
  writeDaysIn,
  writeStrip,
  type Collected,
  type DataMeta,
  type WebhookHealth,
} from './analytics'
import { markDay, mskDateStr, mskDay, mskDayStart, startOfTodayMskMs } from './days'
import { SRC_PREFIX, campaignTag, startParamOf, type SourceMeta } from './sources'
import type { InboxMeta } from './inbox'
import { XP_ADVENT, XP_ALL_QUESTS, XP_PER_REFERRAL, XP_PER_TRANSACTION } from '../../shared/xp'
import {
  escapeHtml,
  getWebhookInfo,
  sendMessage,
  setChatMenuButton,
  setMyCommands,
  setWebhook,
  type TgUpdate,
} from './tg'

export type { Env }

interface TgUser {
  id: number
  first_name?: string
  last_name?: string
  username?: string
}

/** Запись о приглашённом друге (хранится в KV под `refs:<refId>`). */

/**
 * Публичная карточка участника для таблицы лидеров.
 * Хранится в одном ключе KV `leaderboard` как map `{ [id]: LeaderEntry }`.
 * Финансовые данные сюда НЕ попадают — только геймификация (XP/уровень и т.п.).
 */
interface LeaderEntry {
  id: number
  name: string
  username?: string
  xp: number
  level: number
  /** ID надетой косметики (каталог на клиенте; здесь — просто строки). */
  title?: string
  frame?: string
  accent?: string
  ops: number
  coins: number
  streakBest: number
  /** Сколько друзей пригласил (для рейтинга по рефералам). */
  refs: number
  /** epoch ms последнего обновления */
  at: number
  /**
   * epoch ms первого запуска. Профиль уходит при КАЖДОМ старте, поэтому здесь
   * дата регистрации точнее, чем в метаданных `data:` (те появляются только
   * после первой синхронизации). Проставляется один раз и больше не меняется.
   */
  firstSeen?: number
  /** firstSeen — оценка (запись существовала до появления поля). */
  fsx?: 1
  /**
   * Метка рекламной ссылки, по которой человек впервые открыл приложение
   * (sources.ts). Только для аналитики — в публичный рейтинг не уходит.
   */
  src?: string
  /**
   * Дни запусков приложения: маска и день её нулевого бита (days.ts). По ним
   * считается честное удержание D1…D30. Только для аналитики.
   */
  vm?: string
  vd?: number
}

/** Ключ и лимит размера таблицы лидеров в KV. */
const LB_KEY = 'leaderboard'
const LB_MAX = 500

/* ---------- Потолок XP: рейтинг не должен верить числу из тела запроса ---------- */

/**
 * Клиент сам присылает свой XP, и раньше воркер принимал любое число до
 * миллиарда: одного запроса из консоли хватало, чтобы навсегда занять первое
 * место. Теперь значение режется потолком, выведенным из данных, которые сервер
 * знает сам: числа операций в облачном блобе и своего счётчика рефералов.
 *
 * Константы начисления — общие с приложением (shared/xp.ts).
 */
// Опыт за операцию, друга, все задания и адвент — общие с приложением числа
// (shared/xp.ts; с таблицами приложения их сверяет scripts/test-xp.mjs). Серия,
// которую в декабре засчитывают окошки адвента, — в запасе на серию ниже.
/**
 * Запас на XP от ежедневной серии (src/lib/streak.ts: 2 XP в день плюс 20/40/100
 * на рубежах 7/14/30). Величина не фиксированная — она копится со временем,
 * поэтому считаем от рекорда серии из блоба самого игрока.
 *
 * Множитель 4 — на то, что серию можно набирать заново много раз, а рекорд при
 * этом не растёт. Слагаемое 600 — запас на рубежи и на игрока, у которого рекорд
 * ещё нулевой. Потолок обязан быть щедрым: заниженный отнимает прогресс у
 * честного человека, а это хуже, чем оставить накрутчику немного простора.
 */
const XP_PER_STREAK_DAY = 2
const STREAK_REBUILD_FACTOR = 4
const XP_STREAK_BASE = 600
/**
 * Запас на операции, записанные ПОСЛЕ последней выгрузки в облако: профиль
 * уходит при запуске, а блоб мог отстать на несколько записей. Потолок не должен
 * задевать честного человека, поэтому небольшой люфт закладываем намеренно.
 */
const XP_GRACE = 30 * XP_PER_TRANSACTION
/** Сколько операций принимаем на веру, если облачного блоба ещё нет (первый запуск).
 * Небольшое: без блоба это ничем не подтверждённое число от клиента, и давать по
 * нему заметный XP «с нуля» — щель для накрутки рейтинга. Реальные операции
 * приезжают облачным блобом почти сразу (его пишет /data/put). */
const OPS_WITHOUT_BLOB = 50
/**
 * Абсолютный предел, применяемый ко ВСЕМ записям рейтинга при каждой записи —
 * заодно подрезает значения, накрученные до появления проверки. Честному игроку
 * столько не набрать: это порядка 16 000 операций.
 */
/**
 * Абсолютный предел на ОДНУ присланную величину — заслон от значения вроде 1e9.
 * Уже сохранённые результаты не трогаем: накопленный прогресс сохраняется как есть.
 */
const HARD_MAX_XP = 200_000
const HARD_MAX_COINS = 200_000

/** Пороги уровней — копия LEVELS из src/lib/levels.ts. */
const LEVEL_MIN_XP = [0, 60, 180, 400, 750, 1300, 2200, 3500, 5200, 7500]

/** Уровень считаем из XP сами, а не берём из тела запроса. */
function levelForXp(xp: number): number {
  let level = 1
  for (let i = 0; i < LEVEL_MIN_XP.length; i++) if (xp >= LEVEL_MIN_XP[i]) level = i + 1
  return level
}

/** Безопасное неотрицательное целое из недоверенного ввода. */
function clampInt(x: unknown): number {
  const n = Math.floor(Number(x))
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.min(n, 1_000_000_000)
}

/* ------------------------------------------------------------------ */
/* CORS                                                               */
/* ------------------------------------------------------------------ */

function corsHeaders(env: Env, origin: string | null): HeadersInit {
  const allowed = (env.ALLOWED_ORIGINS ?? '*').split(',').map((s) => s.trim()).filter(Boolean)
  // Никогда не отражаем ПРОИЗВОЛЬНЫЙ origin: '*' в списке = публично; иначе только
  // точное совпадение из allowlist, при несовпадении — первый разрешённый (а не запрошенный).
  let allowOrigin: string
  if (allowed.includes('*')) allowOrigin = '*'
  else if (origin && allowed.includes(origin)) allowOrigin = origin
  else allowOrigin = allowed[0] ?? '*'
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(data: unknown, init: ResponseInit, env: Env, origin: string | null): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(env, origin), ...(init.headers ?? {}) },
  })
}

/* ------------------------------------------------------------------ */
/* Проверка подписи Telegram initData                                  */
/* ------------------------------------------------------------------ */

async function hmac(keyBytes: ArrayBuffer | Uint8Array, msg: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg))
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Возвращает пользователя, если подпись валидна, иначе null.
 * Алгоритм из доков Telegram: «Validating data received via the Mini App».
 */
/**
 * Сравнение строк за постоянное время. Обычное `!==` выходит на первом же
 * несовпавшем символе, и по времени ответа подпись теоретически подбирается
 * побайтово. Разница в длине не секрет, её проверяем сразу.
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function verifyInitData(initData: string, botTokenRaw: string): Promise<TgUser | null> {
  if (!initData) return null
  const botToken = botTokenRaw.trim() // секрет мог прийти с \r\n при задании через пайп
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return null
  params.delete('hash')

  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n')

  const secretKey = await hmac(new TextEncoder().encode('WebAppData'), botToken)
  const computed = toHex(await hmac(secretKey, dataCheckString))
  if (!timingSafeEqual(computed, hash)) return null

  // защита от старых данных (24 часа)
  const authDate = Number(params.get('auth_date') ?? 0)
  if (authDate && Date.now() / 1000 - authDate > 86400) return null

  try {
    const userRaw = params.get('user')
    // Поле user от Telegram компактное; что-то длиннее — мусор/попытка DoS парсера.
    if (!userRaw || userRaw.length > 1000) return null
    const parsed = JSON.parse(userRaw) as TgUser
    // id Telegram — всегда положительное целое. Строку или дробь не принимаем:
    // из id строятся ключи KV (`data:${id}` и др.), и нечисловой id мог бы
    // склеить чужие ключи или замусорить пространство имён.
    if (!Number.isSafeInteger(parsed.id) || parsed.id <= 0) return null
    return parsed
  } catch {
    return null
  }
}

/* ------------------------------------------------------------------ */
/* Telegram Bot API                                                   */
/* ------------------------------------------------------------------ */
/* Вызовы Bot API живут в src/tg.ts — их стало больше, чем уместно держать
   в файле с маршрутами (правка сообщения, ответ на кнопку, регистрация вебхука). */

function userLabel(u: TgUser): string {
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Без имени'
  const handle = u.username ? ` (@${u.username})` : ''
  return `${escapeHtml(name)}${escapeHtml(handle)} [id ${u.id}]`
}

/* ------------------------------------------------------------------ */
/* Анти-абуз: rate limiting + чтение initData                          */
/* ------------------------------------------------------------------ */
/* Сам ограничитель — в src/limits.ts: им пользуется и бот. */

function tooMany(env: Env, origin: string | null): Response {
  return json({ ok: false, error: 'rate_limited' }, { status: 429 }, env, origin)
}

/**
 * initData из тела POST (`{ initData }`) или из query `?initData=` (GET, обратная
 * совместимость со старыми закешированными клиентами на время выката). Новые
 * клиенты шлют POST с телом — подписанный токен не попадает в URL/логи/Referer.
 */
async function readInitData(req: Request): Promise<string> {
  if (req.method === 'POST') {
    const body = (await readBody(req)) as { initData?: string }
    return typeof body.initData === 'string' ? body.initData : ''
  }
  return new URL(req.url).searchParams.get('initData') ?? ''
}

/* ------------------------------------------------------------------ */
/* Маршруты                                                           */
/* ------------------------------------------------------------------ */

export default {
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const origin = req.headers.get('Origin')
    const url = new URL(req.url)

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, origin) })
    }

    try {
      // Вебхук — первым: это самый частый запрос к воркеру, и он единственный
      // приходит не из мини-аппа, а от Telegram (со своей проверкой доступа).
      if (url.pathname === '/tg/webhook' && req.method === 'POST') {
        return await handleTgWebhook(req, env)
      }
      if (url.pathname === '/ask' && req.method === 'POST') {
        return await handleAsk(req, env, origin)
      }
      if (url.pathname === '/inbox/get' && req.method === 'POST') {
        return await handleInboxGet(req, env, origin)
      }
      if (url.pathname === '/inbox/ack' && req.method === 'POST') {
        return await handleInboxAck(req, env, origin)
      }
      if (url.pathname === '/feedback' && req.method === 'POST') {
        return await handleFeedback(req, env, origin)
      }
      if (url.pathname === '/referral' && req.method === 'POST') {
        return await handleReferral(req, env, origin)
      }
      if (url.pathname === '/stats' && (req.method === 'GET' || req.method === 'POST')) {
        return await handleStats(req, env, origin)
      }
      if (url.pathname === '/profile' && req.method === 'POST') {
        return await handleProfile(req, env, origin)
      }
      if (url.pathname === '/leaderboard' && (req.method === 'GET' || req.method === 'POST')) {
        return await handleLeaderboard(req, env, origin)
      }
      if (url.pathname === '/data/get' && req.method === 'POST') {
        return await handleDataGet(req, env, origin)
      }
      if (url.pathname === '/data/put' && req.method === 'POST') {
        return await handleDataPut(req, env, origin, ctx)
      }
      if (url.pathname === '/export' && req.method === 'POST') {
        return await handleExport(req, env, origin)
      }
      if (url.pathname === '/reminders' && req.method === 'POST') {
        return await handleReminders(req, env, origin)
      }
      if (url.pathname === '/reminders/get' && req.method === 'POST') {
        return await handleReminders(req, env, origin, true)
      }
      if (url.pathname === '/check-sub' && req.method === 'POST') {
        return await handleCheckSub(req, env, origin)
      }
      if (url.pathname === '/rates' && req.method === 'GET') {
        // Курсы валют: общие для всех, без входа; телефон и CDN держат час.
        const rates = await getRates(env, Date.now())
        if (!rates) return json({ ok: false, error: 'unavailable' }, { status: 503 }, env, origin)
        return json({ ok: true, ...rates }, { status: 200, headers: { 'Cache-Control': 'public, max-age=3600' } }, env, origin)
      }
      if (url.pathname === '/story' && req.method === 'POST') {
        return await handleStoryPut(req, env, origin)
      }
      if (url.pathname.startsWith('/story/') && req.method === 'GET') {
        return await serveStory(env, url.pathname)
      }
      if (url.pathname === '/qs' && req.method === 'POST') {
        return await handleQuickStart(req, env, origin)
      }
      if (url.pathname === '/gift-notify' && req.method === 'POST') {
        return await handleGiftNotify(req, env, origin)
      }
      if (url.pathname === '/admin/test' && req.method === 'POST') {
        return await handleAdminTest(req, env, origin)
      }
      if (url.pathname === '/admin/webhook' && req.method === 'POST') {
        return await handleAdminWebhook(req, env, origin)
      }
      if (url.pathname === '/admin' && req.method === 'GET') {
        return new Response(ADMIN_HTML, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            // Внутренний инструмент: self + inline (графики/скрипт рисуются на странице).
            // Шрифт тот же, что в приложении, — иначе дашборд выглядел бы чужим.
            // telegram.org — скрипт WebApp: открытый из бота, дашборд входит по
            // подписи владельца без пароля. Встраивать страницу разрешено только
            // веб-версии Telegram (она открывает мини-аппы во фрейме).
            'Content-Security-Policy':
              "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
              "font-src 'self' https://fonts.gstatic.com; script-src 'self' 'unsafe-inline' https://telegram.org; " +
              "connect-src 'self'; img-src 'self' data:; frame-ancestors 'self' https://web.telegram.org",
            'Cache-Control': 'no-store',
          },
        })
      }
      if (url.pathname === '/admin/stats' && req.method === 'POST') {
        return await handleAdminStats(req, env, origin)
      }
      if (url.pathname === '/admin/person' && req.method === 'POST') {
        return await handleAdminPerson(req, env, origin)
      }
      if (url.pathname === '/admin/digest' && req.method === 'POST') {
        return await handleAdminDigest(req, env, origin)
      }
      if (url.pathname === '/admin/clarity' && req.method === 'POST') {
        return await handleAdminClarity(req, env, origin)
      }
      if (url.pathname === '/' || url.pathname === '/health') {
        return json({ ok: true, service: 'koshel-worker', build: 'sec-26dec-a1' }, { status: 200 }, env, origin)
      }
    } catch (e) {
      // Не светим внутренности клиенту; полную ошибку видно в `wrangler tail`.
      console.error('[worker] unhandled error', e)
      return json({ ok: false, error: 'internal_error' }, { status: 500 }, env, origin)
    }

    return json({ ok: false, error: 'not_found' }, { status: 404 }, env, origin)
  },

  /** Cron-хендлер: снимок метрик (00:00 МСК) или почасовая рассылка напоминаний (см. wrangler.toml). */
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    if (event.cron === '0 21 * * *') {
      ctx.waitUntil(nightlyAnalytics(env, event.scheduledTime))
      // Итог суток из Clarity — в историю админки (см. clarity.ts).
      ctx.waitUntil(clarityNightly(env, event.scheduledTime).catch((e) => console.error('[cron] clarity', e)))
    } else if (event.cron === LB_CRON) {
      ctx.waitUntil(rebuildLeaderboard(env))
      // Профиль бота (описания, меню) — сам после выката, см. ensureBotProfile.
      ctx.waitUntil(ensureBotProfile(env).catch((e) => console.error('[cron] профиль бота', e)))
      // Новый промо-ролик — владельцу, один раз (см. promo.ts).
      ctx.waitUntil(sendPromoOnce(env).catch((e) => console.error('[cron] промо', e)))
      // Отчёт по базе — владельцу, один раз после выката (см. storage.ts).
      ctx.waitUntil(sendStorageReportOnce(env).catch((e) => console.error('[cron] отчёт по базе', e)))
      // Аватарки бота и канала и пост в канал — один раз (см. channel.ts).
      ctx.waitUntil(launchOnce(env).catch((e) => console.error('[cron] канал', e)))
      // Ссылка канала для особого задания в приложении — один раз (см. channel.ts).
      ctx.waitUntil(ensureAppLink(env).catch((e) => console.error('[cron] ссылка канала', e)))
    } else {
      // Списки `data:` и `inbox:` — один проход на весь час, общий для звеньев
      // цепочки (см. cronLists.ts): раньше каждое перебирало их само.
      const lists = cronLists(env)
      // Сначала недельный отчёт (воскресный вечер): кому он ушёл, тому в этот
      // час напоминание не идёт.
      ctx.waitUntil(
        runWeeklyDigest(env, event.scheduledTime, lists)
          .catch((e) => {
            console.error('[cron] недельный отчёт', e)
            return new Set<string>()
          })
          // Затем «пора записать регулярный платёж» — и тоже вместо напоминания.
          .then(async (skip) => {
            const prompted = await runRecurringPrompts(env, event.scheduledTime, skip, lists).catch((e) => {
              console.error('[cron] регулярные платежи', e)
              return new Set<string>()
            })
            return new Set([...skip, ...prompted])
          })
          // Срок долга сегодня — тоже отдельным сообщением.
          .then(async (skip) => {
            const debts = await runDebtReminders(env, event.scheduledTime, skip, lists).catch((e) => {
              console.error('[cron] долги', e)
              return new Set<string>()
            })
            return new Set([...skip, ...debts])
          })
          .then((skip) => runDailyReminders(env, event.scheduledTime, skip, lists)),
      )
      // Свежие 24 часа Clarity — в 06, 12 и 18 МСК (сам проверяет час).
      ctx.waitUntil(clarityTick(env, event.scheduledTime).catch((e) => console.error('[cron] clarity', e)))
    }
  },
}

async function handleFeedback(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; text?: string }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  // Анти-спам в ЛС владельцу: не более 5 отзывов в час на пользователя.
  if (await isRateLimited(env, 'fb', user.id, 5, 3600)) return tooMany(env, origin)

  const text = (body.text ?? '').trim().slice(0, 2000)
  if (!text) return json({ ok: false, error: 'empty' }, { status: 400 }, env, origin)

  await sendMessage(
    env,
    env.OWNER_CHAT_ID,
    `📝 <b>Новый отзыв</b>\nОт: ${userLabel(user)}\n\n${escapeHtml(text)}`,
  )
  return json({ ok: true }, { status: 200 }, env, origin)
}

async function handleReferral(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; ref?: string }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'ref', user.id, 10, 60)) return tooMany(env, origin)
  // Друг засчитывается после первой записи (referrals.ts), сейчас — только ожидание.
  const r = await claimReferral(env, user, body.ref)
  return json({ ok: true, ...r }, { status: 200 }, env, origin)
}

async function handleStats(req: Request, env: Env, origin: string | null): Promise<Response> {
  const initData = await readInitData(req)
  const user = await verifyInitData(initData, env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)

  const referrals = Number((await env.REFERRALS.get(`count:${user.id}`)) ?? '0')
  const friends = readFriends(await env.REFERRALS.get(`refs:${user.id}`))
  friends.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)) // новые сверху
  return json({ ok: true, referrals, friends }, { status: 200 }, env, origin)
}

/* ------------------------------------------------------------------ */
/* Таблица лидеров                                                    */
/* ------------------------------------------------------------------ */

async function readLeaderboard(env: Env): Promise<Record<string, LeaderEntry>> {
  return parseLeaderboard(await env.REFERRALS.get(LB_KEY))
}

function parseLeaderboard(raw: string | null): Record<string, LeaderEntry> {
  try {
    return JSON.parse(raw ?? '{}') as Record<string, LeaderEntry>
  } catch {
    return {}
  }
}

/** Закрепить статистику участника (вызывается клиентом при заходе в профиль). */
async function handleProfile(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as {
    initData?: string
    xp?: number
    level?: number
    ops?: number
    coins?: number
    streakBest?: number
    title?: string
    frame?: string
    accent?: string
  }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'prof', user.id, 10, 60)) return tooMany(env, origin)

  // Число рефералов берём из авторитетного счётчика в KV, а не из тела запроса.
  const refs = clampInt((await env.REFERRALS.get(`count:${user.id}`)) ?? '0')

  // Прежняя карточка нужна, чтобы потолок не опустил уже достигнутый результат.
  const previousEntry = await readOwnLeaderEntry(env, user.id)

  // Число операций — из облачного блоба этого пользователя: он пишется другим
  // эндпоинтом и служит здесь независимым источником правды. Блоба может не быть
  // при самом первом запуске — тогда принимаем присланное, но с жёстким лимитом.
  const { value: blobRaw, metadata: dataMeta } = await env.REFERRALS.getWithMetadata<DataMeta>(`${DATA_PREFIX}${user.id}`)
  let blobOps = -1
  let streakBest = 0
  // Счёт операций и рекорд серии уже лежат в карточке метаданных той же записи
  // KV: buildUserCard считает их по этому самому блобу при каждой синхронизации.
  // Профиль уходит на каждом запуске приложения, и разбирать ради двух чисел
  // блоб в мегабайт (раньше — дважды) незачем. Карточка не 2.16 (нет `wn`),
  // урезанная или с нулём — по самому блобу, как раньше.
  const card = blobRaw ? dataMeta?.c : undefined
  if (card && typeof card.wn === 'number' && typeof card.ops === 'number' && card.ops > 0 && typeof card.sb === 'number' && card.sb > 0) {
    blobOps = card.ops
    streakBest = card.sb
  } else if (blobRaw) {
    try {
      const stored = JSON.parse(blobRaw) as { blob?: unknown }
      if (typeof stored?.blob === 'string') {
        const parsed = parseBlob(stored.blob)
        blobOps = blobTxCount(parsed)
        streakBest = Math.max(0, blobStreakBest(parsed))
      }
    } catch {
      /* битая запись — считаем, что блоба нет */
    }
  }
  const ops = blobOps >= 0 ? blobOps : Math.min(clampInt(body.ops), OPS_WITHOUT_BLOB)
  const streakXp = streakBest * XP_PER_STREAK_DAY * STREAK_REBUILD_FACTOR + XP_STREAK_BASE

  // Потолок: операции + рефералы + все задания + адвент + серия + запас на несинхронизированное.
  const maxXp =
    ops * XP_PER_TRANSACTION + refs * XP_PER_REFERRAL + XP_ALL_QUESTS + XP_ADVENT + streakXp + XP_GRACE
  const capped = Math.min(clampInt(body.xp), maxXp, HARD_MAX_XP)

  // Косметика — недоверенные строки: только кап длины, клиент валидирует id по каталогу.
  const cosmetic = (x: unknown): string | undefined =>
    typeof x === 'string' && x ? x.slice(0, 40) : undefined
  const title = cosmetic(body.title)
  const frame = cosmetic(body.frame)
  const accent = cosmetic(body.accent)

  // Потолок только НЕ ПУСКАЕТ выше положенного, но никогда не опускает уже
  // достигнутое: если облачный блоб отстал или пропал, честный игрок не должен
  // потерять позицию. Накрутке это не помогает — поднять значение всё равно
  // можно только до потолка.
  const previousXp = clampInt(previousEntry?.xp)
  const xp = Math.max(capped, previousXp)

  const now = Date.now()
  // День запуска — в маску дней. Новой записи в KV это не стоит: карточка и так
  // переписывается при первом за сутки запуске (см. проверку ниже).
  const visits = markDay(
    previousEntry?.vm !== undefined ? { m: previousEntry.vm, d: previousEntry.vd } : undefined,
    mskDay(now),
  )
  // Метка рекламной ссылки — только при самом первом запуске: считаем первое
  // касание, и старый пользователь, нажавший на рекламу, не попадёт в её улов.
  const src = previousEntry ? previousEntry.src : (campaignTag(startParamOf(body.initData ?? '')) ?? undefined)

  const entry: LeaderEntry = {
    id: user.id,
    name: [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Без имени',
    username: user.username,
    xp,
    level: levelForXp(xp), // уровень выводим из XP, а не принимаем от клиента
    title,
    frame,
    accent,
    ops,
    coins: Math.min(clampInt(body.coins), HARD_MAX_COINS),
    streakBest: Math.min(clampInt(body.streakBest), 3650), // 10 лет — заведомо выше реального
    refs,
    at: now,
    // Дата первого запуска: ставим один раз и больше не трогаем. Для тех, кто
    // уже был в рейтинге до появления поля, берём дату последнего обновления —
    // это оценка «не позже чем», и аналитика помечает такие когорты приблизительными.
    firstSeen: previousEntry?.firstSeen ?? (previousEntry ? previousEntry.at : now),
    ...(previousEntry && previousEntry.firstSeen === undefined ? { fsx: 1 as const } : previousEntry?.fsx ? { fsx: 1 as const } : {}),
    ...(src ? { src } : {}),
    vm: visits.m,
    vd: visits.d,
  }

  // Профиль уходит при каждом запуске приложения, а меняется редко. Писать
  // карточку заново имеет смысл, только если в ней что-то изменилось или если
  // прошлая запись была в другие сутки: дата последнего визита нужна аналитике,
  // но с точностью до дня, а не до запуска.
  if (previousEntry && sameLeaderEntry(previousEntry, entry) && sameMskDay(previousEntry.at, entry.at)) {
    return json({ ok: true, unchanged: true }, { status: 200 }, env, origin)
  }

  try {
    await writeOwnLeaderEntry(env, entry)
  } catch (e) {
    // Не удалось записать карточку — это не повод ронять запуск приложения:
    // рейтинг подтянется при следующем визите.
    console.error('[profile] карточка не записана', e)
  }
  return json({ ok: true }, { status: 200 }, env, origin)
}

/* ---------- Рейтинг: карточка на человека + сборка кроном ----------
   Раньше весь рейтинг был ОДНИМ ключом KV, и каждый запуск приложения у
   каждого человека читал его целиком, менял свою строку и писал обратно. Это
   ломалось трижды:
     - KV принимает не больше одной записи в секунду на ключ, и после рассылки
       запуски шли бы чаще — записи отбивались бы с ошибкой;
     - чтение-изменение-запись без блокировки: двое одновременно — и карточка
       первого затёрта второй, молча;
     - ключ держал только топ-500 по XP, и новые люди с нулевым XP вытесняли
       друг друга сразу после записи.
   Теперь у каждого своя карточка `lb:<id>` (значение — та же карточка в
   метаданных, чтобы сборка шла одним `list` без чтения каждого ключа), а общий
   ключ `leaderboard` собирает крон раз в пять минут. Читатели рейтинга не
   изменились: им по-прежнему отдаётся один ключ. */

const LB_USER_PREFIX = 'lb:'

/** Расписание сборки общего ключа рейтинга — обязано совпадать со строкой в wrangler.toml. */
const LB_CRON = '*/5 * * * *'

/** Потолок метаданных KV — 1024 байта; держимся ниже с запасом. */
const LB_META_BUDGET = 950

/** Своя карточка: сначала новый ключ, для тех, кто ещё не заходил после перехода, — прежний общий. */
async function readOwnLeaderEntry(env: Env, id: number): Promise<LeaderEntry | undefined> {
  const own = await env.REFERRALS.getWithMetadata<LeaderEntry>(`${LB_USER_PREFIX}${id}`)
  if (own.metadata && typeof own.metadata.id === 'number') return own.metadata
  return (await readLeaderboard(env))[String(id)]
}

/** Карточка, ужатая под лимит метаданных: длинное имя важнее места в рейтинге. */
function fitLeaderEntry(e: LeaderEntry): LeaderEntry {
  const out: LeaderEntry = {
    ...e,
    name: e.name.slice(0, 64),
    username: e.username?.slice(0, 32),
  }
  if (JSON.stringify(out).length <= LB_META_BUDGET) return out
  return { ...out, name: out.name.slice(0, 24), title: undefined, frame: undefined, accent: undefined }
}

async function writeOwnLeaderEntry(env: Env, entry: LeaderEntry): Promise<void> {
  const fitted = fitLeaderEntry(entry)
  // Значение — короткая заглушка: всё нужное лежит в метаданных, которые
  // приходят вместе со списком ключей.
  await env.REFERRALS.put(`${LB_USER_PREFIX}${entry.id}`, '1', { metadata: fitted })
}

/** Совпадают ли две карточки по всему, кроме времени записи. */
function sameLeaderEntry(a: LeaderEntry, b: LeaderEntry): boolean {
  const strip = (e: LeaderEntry) => JSON.stringify({ ...e, at: 0 })
  return strip(fitLeaderEntry(a)) === strip(fitLeaderEntry(b))
}

function sameMskDay(a: number | undefined, b: number): boolean {
  if (typeof a !== 'number') return false
  return startOfTodayMskMs(a) === startOfTodayMskMs(b)
}

/**
 * Все карточки рейтинга: прежний общий ключ, поверх него — личные карточки.
 * Нужно и крону, который собирает общий ключ, и админке, которой нужны все
 * люди, а не только топ.
 */
async function readAllLeaderEntries(env: Env, base?: Record<string, LeaderEntry>): Promise<Record<string, LeaderEntry>> {
  const map = base ?? (await readLeaderboard(env))
  let cursor: string | undefined
  do {
    const page = await env.REFERRALS.list<LeaderEntry>({ prefix: LB_USER_PREFIX, cursor })
    for (const k of page.keys) {
      const e = k.metadata
      if (e && typeof e.id === 'number') map[String(e.id)] = e
    }
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return map
}

/**
 * Собрать общий ключ рейтинга (крон раз в пять минут).
 *
 * В общий ключ идут топ по XP и топ по приглашениям — объединением, чтобы
 * доска рефералов не теряла людей с малым XP. Общее число участников кладём в
 * метаданные ключа: в самом ключе людей не больше топа, а «из скольких»
 * считается по всем.
 */
async function rebuildLeaderboard(env: Env): Promise<void> {
  // Общий ключ — одним чтением: он и основа сборки (прежние карточки), и образец
  // для сравнения ниже. Раньше его читали дважды за каждый запуск крона.
  const current = await env.REFERRALS.getWithMetadata<{ total?: number }>(LB_KEY)
  const all = Object.values(await readAllLeaderEntries(env, parseLeaderboard(current.value)))
  const byXp = [...all].sort((a, b) => b.xp - a.xp).slice(0, LB_MAX)
  const byRefs = [...all]
    .filter((e) => (e.refs ?? 0) > 0)
    .sort((a, b) => (b.refs ?? 0) - (a.refs ?? 0))
    .slice(0, LB_MAX)

  const map: Record<string, LeaderEntry> = {}
  for (const e of [...byXp, ...byRefs]) map[String(e.id)] = e

  const next = JSON.stringify(map)
  // Ничего не поменялось — не пишем: запись в KV стоит денег, а чтение почти нет.
  if (current.value === next && current.metadata?.total === all.length) return
  await env.REFERRALS.put(LB_KEY, next, { metadata: { total: all.length } })
}

/** Сколько всего участников (не только тех, кто попал в общий ключ). */
async function readLeaderboardTotal(env: Env, fallback: number): Promise<number> {
  const { metadata } = await env.REFERRALS.getWithMetadata<{ total?: number }>(LB_KEY)
  return typeof metadata?.total === 'number' ? Math.max(metadata.total, fallback) : fallback
}

/**
 * Карточка для чужих глаз. Метка источника, дни визитов и дата прихода нужны
 * только аналитике владельца: рейтинг видят все участники, и показывать им, когда
 * и как часто заходит каждый, незачем.
 */
function publicEntry(e: LeaderEntry): Omit<LeaderEntry, 'src' | 'vm' | 'vd' | 'firstSeen' | 'fsx' | 'username' | 'at'> {
  // `username` и `at` (время последнего захода) рейтингу чужих глаз не нужны —
  // клиент их не рисует, а по @username человека можно найти в Telegram напрямую.
  // `id` оставляем: клиент по нему помечает строку «· ты».
  const { src: _src, vm: _vm, vd: _vd, firstSeen: _fs, fsx: _fsx, username: _u, at: _at, ...rest } = e
  return rest
}

/** Отдать топ участников + позицию вызывающего (по XP и по рефералам). */
async function handleLeaderboard(req: Request, env: Env, origin: string | null): Promise<Response> {
  const initData = await readInitData(req)
  const user = await verifyInitData(initData, env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)

  const map = await readLeaderboard(env)
  const myId = String(user.id)
  // Свою карточку берём из личного ключа: общий собирается кроном раз в пять
  // минут, и без этого человек не видел бы себя сразу после первого запуска.
  const own = await env.REFERRALS.getWithMetadata<LeaderEntry>(`${LB_USER_PREFIX}${myId}`)
  if (own.metadata && typeof own.metadata.id === 'number') map[myId] = own.metadata
  const all = Object.values(map)
  // Топ, отдаваемый клиенту. 100 — чтобы при нынешней базе (<100 активных)
  // в списке были видны все, а не только первые 50.
  const TOP = 100

  // Собирает доску для заданной сортировки: топ + позиция вызывающего.
  const board = (sorted: LeaderEntry[]) => {
    const rankIdx = sorted.findIndex((e) => String(e.id) === myId)
    return {
      top: sorted.slice(0, TOP).map(publicEntry),
      me: rankIdx >= 0 ? { rank: rankIdx + 1, ...publicEntry(sorted[rankIdx]) } : null,
    }
  }

  const byXp = [...all].sort((a, b) => b.xp - a.xp || b.ops - a.ops || (a.at ?? 0) - (b.at ?? 0))
  const byRefs = [...all].sort(
    (a, b) => (b.refs ?? 0) - (a.refs ?? 0) || b.xp - a.xp || (a.at ?? 0) - (b.at ?? 0),
  )

  const total = await readLeaderboardTotal(env, all.length)
  return json({ ok: true, total, xp: board(byXp), refs: board(byRefs) }, { status: 200 }, env, origin)
}

/* ------------------------------------------------------------------ */
/* Облачная синхронизация данных пользователя                          */
/* ------------------------------------------------------------------ */
/*
 * Привязывает весь стор приложения к Telegram-аккаунту, чтобы данные были
 * доступны с любого устройства. Храним сериализованный persist-блоб приложения
 * (строка `{state,version}`) в KV под ключом `data:<userId>` вместе с меткой
 * времени последнего изменения. Стратегия разрешения конфликтов — last-write-wins
 * по `updatedAt` (для персонального приложения сценарий «одно устройство за раз»
 * этого достаточно). Доступ только по проверенной подписи initData — чужие данные
 * прочитать нельзя.
 */

/* Префикс ключа KV для пользовательских данных — DATA_PREFIX из analytics.ts. */
/**
 * Потолок размера блоба (символов) — защита от мусора. Операция в блобе ~140
 * символов: прежние 2 млн — это ~14 000 операций, и выписка банка за пару лет
 * (импорт CSV до 20 000 строк) молча переставала уходить в облако. 12 млн —
 * ~85 000 операций, раньше упрётся localStorage телефона (~5 МБ); значение KV
 * держит до 25 МБ. Замеры — docs/storage-design.md.
 */
const MAX_BLOB = 12_000_000

/**
 * Сколько операций в persist-блобе приложения. Нужно, чтобы «пустой» снимок не
 * затирал сохранённые данные (сбой загрузки на новом устройстве).
 * -1 — блоб не разобрать: тогда по нему не судим и сохраняем как обычно.
 */
function blobTxCount(blob: string | ParsedBlob): number {
  const parsed = typeof blob === 'string' ? parseBlob(blob) : blob
  const list = (parsed?.state as { transactions?: unknown } | null | undefined)?.transactions
  return Array.isArray(list) ? list.length : -1
}

/**
 * Рекорд ежедневной серии из блоба. Нужен для потолка XP: за серию тоже даётся
 * опыт, и без этого слагаемого потолок со временем задушил бы честного игрока.
 * -1 — блоб не разобрать.
 */
function blobStreakBest(blob: string | ParsedBlob): number {
  const parsed = typeof blob === 'string' ? parseBlob(blob) : blob
  if (!parsed) return -1
  const best = Number((parsed.state as { streak?: { best?: unknown } } | null | undefined)?.streak?.best)
  return Number.isFinite(best) && best >= 0 ? Math.min(Math.floor(best), 3650) : 0
}

/* Аналитическая карточка (buildUserCard, fitMeta, DataMeta) — в analytics.ts. */

/** Отдать сохранённые данные пользователя (или null, если их ещё нет). */
async function handleDataGet(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)

  const raw = await env.REFERRALS.get(`${DATA_PREFIX}${user.id}`)
  let data: { blob: string; updatedAt: number } | null = null
  if (raw) {
    try {
      data = JSON.parse(raw)
    } catch {
      data = null
    }
  }
  return json({ ok: true, data }, { status: 200 }, env, origin)
}

/** Сохранить данные пользователя. Не затираем более свежие данные более старыми. */
async function handleDataPut(req: Request, env: Env, origin: string | null, ctx?: ExecutionContext): Promise<Response> {
  const body = (await readBody(req)) as {
    initData?: string
    blob?: string
    updatedAt?: number
    allowEmpty?: boolean
    /** Часовой пояс устройства, минуты от UTC — для напоминаний по местному времени. */
    tz?: unknown
    /** От какой версии облака ведёт устройство (приложение 2.6+). */
    base?: unknown
    /** Случайный id отправки (2.6+): по нему устройство узнаёт свой снимок. */
    pid?: unknown
  }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  // Анти-DDoS/квота: не более 20 записей в минуту на пользователя (блоб до 12 млн символов).
  if (await isRateLimited(env, 'dput', user.id, 20, 60)) return tooMany(env, origin)

  const blob = typeof body.blob === 'string' ? body.blob : ''
  if (!blob) return json({ ok: false, error: 'empty' }, { status: 400 }, env, origin)
  if (blob.length > MAX_BLOB) return json({ ok: false, error: 'too_large' }, { status: 413 }, env, origin)

  const updatedAt = parseUpdatedAt(body.updatedAt)
  const key = `${DATA_PREFIX}${user.id}`

  // Читаем значение+метаданные сразу: для защиты от гонок и для firstSeen (аналитика).
  const existing = await env.REFERRALS.getWithMetadata<DataMeta>(key)

  // firstSeen — когда пользователя увидели впервые. Старым ключам без firstSeen ставим их
  // прошлый updatedAt (оценка, чтобы они НЕ считались «новыми сегодня»); новым — текущее время.
  let firstSeen: number
  if (typeof existing.metadata?.firstSeen === 'number') {
    firstSeen = existing.metadata.firstSeen
  } else if (existing.value) {
    try {
      firstSeen = parseUpdatedAt((JSON.parse(existing.value) as { updatedAt?: number }).updatedAt)
    } catch {
      firstSeen = updatedAt
    }
  } else {
    firstSeen = updatedAt
  }

  // Приложение 2.6+ присылает версию-основу и id отправки; версию облака тогда
  // выдаёт сервер (часы устройств не сравниваются). Старое — как раньше.
  const base = typeof body.base === 'number' && Number.isFinite(body.base) ? body.base : null
  const pid = typeof body.pid === 'string' && /^[0-9a-z]{1,32}$/.test(body.pid) ? body.pid : undefined
  let prev: { updatedAt?: number; blob?: string; pid?: string } | null = null
  if (existing.value) {
    try {
      prev = JSON.parse(existing.value)
    } catch {
      prev = null // битое значение — перезапишем
    }
  }
  const prevV = typeof prev?.updatedAt === 'number' ? prev.updatedAt : 0
  let identical = false
  // Новый снимок разбираем один раз и только когда он нужен (повтор отправки и
  // конфликт отвечают раньше): по нему страховка от пустого снимка, карточка
  // метаданных и лимиты. Раньше тот же блоб разбирался до трёх раз и вдобавок
  // прежний — на 10 000 операций ~15 мс процессора на каждую синхронизацию.
  let parsedNext: ParsedBlob | undefined
  const next = (): ParsedBlob => (parsedNext === undefined ? (parsedNext = parseBlob(blob)) : parsedNext)

  // Защита от гонок между устройствами.
  if (prev) {
    if (base !== null) {
      // Повтор той же отправки (ответ потерялся по дороге) — она уже лежит.
      if (pid && prev.pid === pid) return json({ ok: true, updatedAt: prevV }, { status: 200 }, env, origin)
      // То же содержимое — новой версии не выпускаем: иначе каждый запуск
      // второго устройства «менял» бы облако, и первое сливалось бы на пустом
      // месте. День визита и пояс в метаданных обновим.
      if (prev.blob === blob) identical = true
      // Облако с тех пор изменил кто-то другой: не затираем — отдаём текущее,
      // приложение сольёт свои изменения с ним и пришлёт итог.
      else if (prevV > base) return json({ ok: true, conflict: true, data: prev }, { status: 200 }, env, origin)
    } else if (prevV > updatedAt) {
      return json({ ok: true, skipped: true, data: prev }, { status: 200 }, env, origin)
    }
    // Последний рубеж против потери данных: снимок БЕЗ операций не затирает
    // сохранённый С операциями. Клиент присылает allowEmpty только когда
    // человек сам удалил всё — тогда пустой снимок законен.
    // Прежний блоб разбираем, только если новый пуст: иначе страховке он не нужен.
    if (!identical && !body.allowEmpty && typeof prev.blob === 'string') {
      if (blobTxCount(next()) === 0 && blobTxCount(prev.blob) > 0) {
        return json({ ok: true, skipped: true, reason: 'empty_guard' }, { status: 200 }, env, origin)
      }
    }
  }
  // Версия: у 2.6+ — серверная и строго растёт; у старого приложения — его метка.
  const version = base === null ? updatedAt : identical ? prevV : Math.max(Date.now(), prevV + 1)
  const writer = identical ? prev?.pid : pid

  // Метаданные несут всё, что нужно аналитике и рассылке: активность, дату
  // первого визита и компактную карточку. Благодаря им дашборд собирает статистику
  // одним `list`, ни разу не читая сами блобы (см. buildUserCard).
  // Синхронизация — тоже след активности: отмечаем день в маске той же записью.
  const visits = markDay(
    existing.metadata?.vm !== undefined ? { m: existing.metadata.vm, d: existing.metadata.vd } : undefined,
    mskDay(Date.now()),
  )
  // Пояс: от приложения 2.6+; старое приложение его не шлёт — оставляем прежний.
  const tz = cleanTz(body.tz) ?? cleanTz(existing.metadata?.tz)
  const meta = fitMeta({
    updatedAt: version,
    firstSeen,
    // Дни записи карточки — по местным суткам человека (без пояса — МСК).
    c: buildUserCard(next(), { tz }) ?? undefined,
    vm: visits.m,
    vd: visits.d,
    // Последняя синхронизация по часам сервера: «был сегодня» для напоминаний,
    // даже когда содержимое не менялось и версия осталась прежней.
    seen: Date.now(),
    ...(tz !== undefined ? { tz } : {}),
  })
  await env.REFERRALS.put(key, JSON.stringify({ blob, updatedAt: version, ...(writer ? { pid: writer } : {}) }), { metadata: meta })
  // Пришёл по ссылке и сделал первую запись — друг засчитывается пригласившему.
  // Проверяем один раз — когда записи появились впервые (было 0 или облака не было).
  if (!identical && (meta.c?.ops ?? 0) > 0 && !(Number(existing.metadata?.c?.ops) > 0)) {
    const job = settleReferral(env, String(user.id), meta.c?.ops ?? 0).catch((e) => console.error('[ref] засчёт', e))
    if (ctx) ctx.waitUntil(job)
    else await job
  }
  // Лимиты категорий: дошли до 80 % или превышены — бот напишет (после ответа приложению).
  if (!identical) {
    const job = checkLimitAlerts(env, user.id, next(), Date.now(), tz).catch((e) => console.error('[limits] уведомление', e))
    if (ctx) ctx.waitUntil(job)
    else await job
  }
  return json({ ok: true, updatedAt: version }, { status: 200 }, env, origin)
}

/* ------------------------------------------------------------------ */
/* Бот: приём сообщений и очередь входящих                             */
/* ------------------------------------------------------------------ */

/**
 * Вебхук Telegram.
 *
 * Доверие держится на секрете, который знают только Telegram и мы: он задан в
 * setWebhook и приходит в заголовке каждого обновления. Секрет не выставлен —
 * вебхук закрыт наглухо, и это правильный отказ: принимать «обновления» от кого
 * угодно означало бы, что записать операцию любому нашему пользователю может
 * любой, кто знает его numeric id.
 */
async function handleTgWebhook(req: Request, env: Env): Promise<Response> {
  const secret = env.TG_WEBHOOK_SECRET ?? ''
  const got = req.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? ''
  if (!secret || !timingSafeEqual(got, secret)) {
    return new Response('forbidden', { status: 403 })
  }

  const update = (await req.json().catch(() => null)) as TgUpdate | null
  if (update) {
    try {
      await handleTgUpdate(update, env)
    } catch (e) {
      // Полную ошибку видно в `wrangler tail`.
      console.error('[bot] обновление не обработано', e)
    }
  }
  // Кроме чужого секрета отвечаем 200 всегда: на любой другой ответ Telegram
  // начнёт повторять доставку, и одно непонятое сообщение превратится в поток.
  return new Response('ok', { status: 200 })
}

/**
 * Owner-only регистрация вебхука — чтобы это делалось с телефона, а не из
 * консоли. Защита та же, что у /admin/test: секрет в заголовке X-Admin-Key.
 * Адрес вебхука берём из самого запроса, чтобы не держать копию домена в коде.
 */
async function handleAdminWebhook(req: Request, env: Env, origin: string | null): Promise<Response> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (await isRateLimited(env, 'admin-try', ip, ADMIN_TRY_PER_MIN, 60)) return tooMany(env, origin)
  const key = req.headers.get('X-Admin-Key') ?? ''
  if (!env.ADMIN_KEY || !timingSafeEqual(key, env.ADMIN_KEY)) {
    return json({ ok: false, error: 'forbidden' }, { status: 403 }, env, origin)
  }
  if (!env.TG_WEBHOOK_SECRET) {
    return json({ ok: false, error: 'no_webhook_secret' }, { status: 400 }, env, origin)
  }

  const target = `${new URL(req.url).origin}/tg/webhook`
  // Накопившуюся очередь сбрасываем: Telegram хранит недоставленные обновления
  // сутки, и среди них наверняка есть «привет» тем, кому бот никогда не отвечал.
  // Записать это сейчас как операции значило бы внести человеку то, чего он не ждёт.
  const set = await setWebhook(env, target, env.TG_WEBHOOK_SECRET, true)
  // Заодно обустраиваем сам чат: список команд для синей кнопки «Меню» и вход в
  // приложение слева от поля ввода. Это настройки бота, а не воркера, — их надо
  // выставить один раз, и логично делать это там же, где регистрируется вебхук.
  const commands = await setMyCommands(env, BOT_COMMANDS)
  const profile = await ensureBotProfile(env, true)
  const menu = await setChatMenuButton(env, 'Кошель', APP_URL)
  const info = await getWebhookInfo(env)
  return json({ ok: set.ok, url: target, set: set.body, commands, profile, menu, info }, { status: 200 }, env, origin)
}

/**
 * Ассистент в мини-аппе: вопрос про свои деньги — ответ по своим же итогам.
 *
 * Считает и отвечает тот же код, что в чате (bot.ts → answerQuestion): одна
 * логика, одна выжимка, одна квота. Личность — из проверенной подписи initData,
 * поэтому чужие числа сюда попасть не могут.
 */
async function handleAsk(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; text?: string; history?: unknown; lang?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'ask', user.id, 20, 60)) return tooMany(env, origin)

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : ''
  if (!text) return json({ ok: false, error: 'empty' }, { status: 400 }, env, origin)

  // Память разговора приносит приложение (2.3+): три последних вопроса с ответами.
  const lang = body.lang === 'en' || body.lang === 'ru' ? body.lang : undefined
  const res = await answerQuestion(env, user.id, text, cleanHistory(body.history), lang)
  return json(res, { status: 200 }, env, origin)
}

/** Отдать приложению операции, записанные через бота и ещё не забранные. */
async function handleInboxGet(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'inbox', user.id, 60, 60)) return tooMany(env, origin)

  const inbox = await readInbox(env, user.id)
  return json({ ok: true, items: inbox.items }, { status: 200 }, env, origin)
}

/**
 * Подтверждение приёма: приложение записало эти операции у себя, из очереди их
 * можно убрать. Именно по списку id, а не «очистить всё» — человек мог написать
 * боту ровно в ту секунду, пока приложение сливало входящие.
 */
async function handleInboxAck(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; ids?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'inbox', user.id, 60, 60)) return tooMany(env, origin)

  const ids = Array.isArray(body.ids)
    ? body.ids.filter((x): x is string => typeof x === 'string').slice(0, MAX_INBOX_IMPORT)
    : []
  if (ids.length === 0) return json({ ok: true, removed: 0 }, { status: 200 }, env, origin)

  const { removed, left } = await dropFromInbox(env, user.id, ids)
  return json({ ok: true, removed: removed.length, left }, { status: 200 }, env, origin)
}

/* Ежедневные напоминания (cron, /reminders, кнопки в боте) — в reminders.ts. */

/* ------------------------------------------------------------------ */
/* Выгрузка операций файлом                                            */
/* ------------------------------------------------------------------ */

/** Больше двух мегабайт — это уже не выгрузка, а попытка чем-то нас нагрузить. */
const EXPORT_MAX_BYTES = 2 * 1024 * 1024

/** Имя файла чистим до безопасного: приходит оно от клиента. */
function safeFilename(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.replace(/[^A-Za-z0-9._-]/g, '') : ''
  const cut = name.slice(0, 60)
  return cut.toLowerCase().endsWith('.csv') && cut.length > 4 ? cut : 'koshel.csv'
}

/**
 * Отправить пользователю его операции файлом в чат с ботом.
 *
 * Почему через бота, а не ссылкой на скачивание: в webview Telegram обычная
 * ссылка с `download` срабатывает не везде — на iOS она молча ничего не делает.
 * Бот у нас и так есть, и это единственный надёжный способ отдать человеку его
 * собственные данные.
 *
 * Файл приходит от клиента: это данные самого пользователя, и уходят они в его
 * же чат. Проверяем подпись initData, размер и имя файла — этого достаточно.
 */
async function handleExport(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; csv?: string; filename?: string; caption?: string }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'exp', user.id, 5, 3600)) return tooMany(env, origin)

  const csv = typeof body.csv === 'string' ? body.csv : ''
  if (!csv.trim()) return json({ ok: false, error: 'empty' }, { status: 400 }, env, origin)

  // BOM обязателен: без него Excel читает кириллицу как мусор.
  const bytes = new TextEncoder().encode(String.fromCharCode(0xfeff) + csv)
  if (bytes.length > EXPORT_MAX_BYTES) {
    return json({ ok: false, error: 'too_large' }, { status: 413 }, env, origin)
  }

  const form = new FormData()
  form.append('chat_id', String(user.id))
  form.append('caption', typeof body.caption === 'string' ? body.caption.slice(0, 200) : '')
  form.append('document', new Blob([bytes], { type: 'text/csv' }), safeFilename(body.filename))

  try {
    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN.trim()}/sendDocument`, {
      method: 'POST',
      body: form,
    })
    const data = (await res.json()) as { ok?: boolean; description?: string }
    if (data?.ok) return json({ ok: true }, { status: 200 }, env, origin)
    // Бот не может писать первым: человек не запускал его или заблокировал.
    const blocked = /bot was blocked|chat not found|can't initiate conversation/i.test(data?.description ?? '')
    return json({ ok: false, error: blocked ? 'blocked' : 'send_failed' }, { status: 200 }, env, origin)
  } catch (e) {
    console.error('[worker] export failed', e)
    return json({ ok: false, error: 'send_failed' }, { status: 200 }, env, origin)
  }
}

/**
 * Напоминания: тумблер в приложении. С `enabled` — записать выбор, без него —
 * прочитать, что сейчас: напоминания можно выключить и в боте, и тумблер в
 * Настройках должен показывать правду, а не то, что помнит устройство.
 *
 * `/reminders/get` — только чтение (с 2.3). Отдельным путём, а не «запись без
 * поля enabled»: воркер до 2.2 такой запрос понимал как «выключить» — при
 * старом воркере и новом приложении каждое открытие Настроек молча выключало
 * бы напоминания. На старом воркере новый путь даёт 404, и приложение просто
 * не трогает тумблер. Чтение через `/reminders` без `enabled` оставлено для
 * приложений 2.2.
 *
 * `weekly` (2.16) — итог недели отдельно от напоминаний (`weekly:<id>`, см.
 * weekly.ts): необязательное поле записи; чтение отдаёт явный выбор или null.
 * Приложение 2.15 поля не шлёт — запись `enabled` отвечает ровно как раньше.
 */
async function handleReminders(req: Request, env: Env, origin: string | null, readOnly = false): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; enabled?: unknown; weekly?: unknown; hour?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'rem', user.id, 10, 60)) return tooMany(env, origin)

  const enabled = !readOnly && typeof body.enabled === 'boolean' ? body.enabled : undefined
  const weekly = !readOnly && typeof body.weekly === 'boolean' ? body.weekly : undefined
  // Час напоминаний (2.16): число 7–23 — выбрать, null — «как обычно» (окно 18–21).
  const hour = readOnly || !('hour' in body) ? undefined : body.hour === null ? null : cleanHour(body.hour)
  if (hour !== undefined) {
    await forgetBlock(env, user.id)
    await setReminderHour(env, user.id, hour)
    await env.REFERRALS.delete(`blocked:${user.id}`)
    return json({ ok: true, hour }, { status: 200 }, env, origin)
  }
  // Просит итог из приложения — значит, только что разрешил боту писать (или
  // уже мог): метка «писать нельзя» ('b'/'n') от прошлого отказа Telegram больше
  // не правда. Иначе отчёт так и не ушёл бы. Бот всё ещё закрыт — первая же
  // отправка поставит её заново.
  if (weekly !== undefined) {
    if (weekly) await forgetBlock(env, user.id)
    await setWeeklyChoice(env, user.id, weekly)
  }
  if (enabled !== undefined) {
    await setReminderChoice(env, user.id, enabled)
    // Включил в приложении — например, только что разрешил боту писать. Метка
    // «заблокировал» от прошлого отказа Telegram (403) больше не правда; если
    // бот всё ещё закрыт, следующее напоминание поставит её заново.
    if (enabled) await env.REFERRALS.delete(`blocked:${user.id}`)
  }
  if (weekly !== undefined) return json({ ok: true, weekly, ...(enabled !== undefined ? { enabled } : {}) }, { status: 200 }, env, origin)
  if (enabled !== undefined) return json({ ok: true, enabled }, { status: 200 }, env, origin)
  const [pref, week, h] = await Promise.all([reminderPreference(env, user.id), readWeeklyChoice(env, user.id), readReminderHour(env, user.id)])
  return json({ ok: true, enabled: pref, weekly: week, hour: h }, { status: 200 }, env, origin)
}

/**
 * Тело запроса — объект или пустой объект. `null`, число или строка в JSON
 * (мусорный запрос) раньше доходили до `body.initData` и роняли обработчик в 500.
 */
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const v: unknown = await req.json().catch(() => null)
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

/**
 * Шаг быстрого старта (см. quickstart.ts): номер шага, сколько трат записал,
 * ввёл ли доход, закрыл ли крестиком. Сумм нет.
 */
async function handleQuickStart(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as {
    initData?: string
    s?: unknown
    e?: unknown
    i?: unknown
    d?: unknown
    x?: unknown
  }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'qs', user.id, 30, 60)) return tooMany(env, origin)
  const ok = await trackQuickStart(env, user.id, body)
  return json({ ok }, { status: ok ? 200 : 400 }, env, origin)
}

/** Канал для задания «подписаться» (публичный username). */
const CHANNEL_USERNAME = '@Svyat_research'

/**
 * Проверка подписок: канал задания subscribe_channel и канал обновлений (особое
 * задание fan_channel) — бот вызывает getChatMember. Требует, чтобы бот был
 * АДМИНОМ канала — иначе Telegram не отдаст членство, и мы мягко отвечаем false
 * (без 500), чтобы клиент просто показал «Подписаться». `fan` — шаг воронки
 * особого задания (см. trackFan), `link` — ссылка канала «из приложения».
 */
/** Картинка итогов для истории Telegram: приложение присылает JPEG, получает адрес на час. */
async function handleStoryPut(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; image?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'story', user.id, 6, 3600)) return tooMany(env, origin)
  const r = await putStory(env, body.image)
  if ('error' in r) return json({ ok: false, error: r.error }, { status: r.error === 'too_large' ? 413 : 400 }, env, origin)
  return json({ ok: true, url: `${new URL(req.url).origin}/story/${r.id}.jpg` }, { status: 200 }, env, origin)
}

async function handleCheckSub(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; fan?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'sub', user.id, 20, 60)) return tooMany(env, origin)

  const member = async (chat: string): Promise<boolean> => {
    try {
      const u =
        `https://api.telegram.org/bot${env.BOT_TOKEN.trim()}/getChatMember` +
        `?chat_id=${encodeURIComponent(chat)}&user_id=${user.id}`
      const data = (await (await fetch(u)).json()) as { ok?: boolean; result?: { status?: string } }
      const st = data?.result?.status
      return data?.ok === true && (st === 'creator' || st === 'administrator' || st === 'member')
    } catch {
      return false
    }
  }
  // Канал обновлений — только пока у человека на экране особое задание (`fan`):
  // после его срока и у старых клиентов лишних запросов к Telegram и KV нет.
  const fan = body.fan === 'saw' || body.fan === 'click' ? body.fan : null
  const [subscribed, updates, link] = await Promise.all([
    member(CHANNEL_USERNAME),
    fan ? member(CHANNEL) : false,
    fan ? appInviteLink(env).catch(() => null) : null,
  ])
  if (fan) await trackFan(env, user.id, fan, updates).catch(() => {})
  return json({ ok: true, subscribed, updates, link }, { status: 200 }, env, origin)
}

/* ------------------------------------------------------------------ */
/* Персональные подарки: поздравление от бота                          */
/* ------------------------------------------------------------------ */

/**
 * Тексты поздравлений по id награды. Сервер шлёт ТОЛЬКО известные награды —
 * произвольный текст с клиента отправить нельзя.
 */
const GIFT_MESSAGES: Record<string, string> = {
  title_ambassador:
    '🎁 <b>Персональная награда от команды Кошеля</b>\n\n' +
    'Тебе вручён легендарный титул <b>«Амбассадор»</b> — особый знак за преданность приложению. ' +
    'Он уже у тебя в профиле и виден всем в таблице лидеров.\n\nСпасибо, что ты с нами! 💚',
}

/**
 * Поздравление получателю персонального подарка. Вызывается приложением в момент
 * выдачи (см. useGrantPersonalGifts): личность берём из проверенной подписи
 * initData — чужому человеку сообщение не уйдёт, численный id заранее не нужен.
 * Дедуп в KV (`giftmsg:<id>:<rewardId>`, бессрочно) — каждый подарок поздравляем один раз.
 */
async function handleGiftNotify(req: Request, env: Env, origin: string | null): Promise<Response> {
  const body = (await readBody(req)) as { initData?: string; rewards?: unknown }
  const user = await verifyInitData(body.initData ?? '', env.BOT_TOKEN)
  if (!user) return json({ ok: false, error: 'bad_init_data' }, { status: 401 }, env, origin)
  if (await isRateLimited(env, 'gift', user.id, 5, 60)) return tooMany(env, origin)

  const rewards = Array.isArray(body.rewards)
    ? body.rewards.filter((r): r is string => typeof r === 'string').slice(0, 10)
    : []

  let sent = 0
  for (const rewardId of rewards) {
    const text = GIFT_MESSAGES[rewardId]
    if (!text) continue // неизвестная награда — молча пропускаем
    const dedupKey = `giftmsg:${user.id}:${rewardId}`
    if (await env.REFERRALS.get(dedupKey)) continue
    const r = await sendMessage(env, user.id, text, {
      inline_keyboard: [[{ text: '👑 Открыть Кошель', web_app: { url: APP_URL } }]],
    })
    if (r.ok) {
      await env.REFERRALS.put(dedupKey, '1')
      sent++
    }
  }
  return json({ ok: true, sent }, { status: 200 }, env, origin)
}

/**
 * Owner-only ручной триггер для проверки: шлёт ВЛАДЕЛЬЦУ сегодняшнее напоминание
 * (тот же текст и кнопка, что в рассылке). Защита — секрет `ADMIN_KEY` в заголовке
 * `X-Admin-Key`. Радиус поражения минимален: эндпоинт всегда пишет только
 * OWNER_CHAT_ID, никого больше зацепить нельзя даже при утечке ключа.
 */
async function handleAdminTest(req: Request, env: Env, origin: string | null): Promise<Response> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (await isRateLimited(env, 'admin-try', ip, ADMIN_TRY_PER_MIN, 60)) return tooMany(env, origin)
  const key = req.headers.get('X-Admin-Key') ?? ''
  if (!env.ADMIN_KEY || !timingSafeEqual(key, env.ADMIN_KEY)) {
    return json({ ok: false, error: 'forbidden' }, { status: 403 }, env, origin)
  }
  const r = await sendMessage(env, env.OWNER_CHAT_ID, pickReminderText(Date.now()), reminderKeyboard())
  return json({ ok: r.ok, status: r.status }, { status: 200 }, env, origin)
}

/* ------------------------------------------------------------------ */
/* Аналитика владельца: дашборд, карточка человека, сводка              */
/* ------------------------------------------------------------------ */
/*
 * Расчёты живут в analytics.ts. Здесь — доступ, кэш и сбор входных данных.
 */

/**
 * Кто может смотреть аналитику. Два пути:
 *   - пароль (секрет ADMIN_KEY) в заголовке X-Admin-Key — из любого браузера;
 *   - подпись Telegram владельца в X-Tg-Init-Data — когда дашборд открыт
 *     кнопкой из бота (/admin или кнопка под утренней сводкой). Пароль тогда не
 *     нужен: подпись подделать нельзя, а id владельца известен.
 */
async function isAdmin(req: Request, env: Env): Promise<boolean> {
  const key = req.headers.get('X-Admin-Key') ?? ''
  if (key && env.ADMIN_KEY && timingSafeEqual(key, env.ADMIN_KEY)) return true
  const initData = req.headers.get('X-Tg-Init-Data') ?? ''
  if (!initData) return false
  const user = await verifyInitData(initData, env.BOT_TOKEN)
  return !!user && String(user.id) === String(env.OWNER_CHAT_ID ?? '').trim()
}

async function adminGate(req: Request, env: Env, origin: string | null, scope: string, perMin: number): Promise<Response | null> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown'
  // Заслон от перебора ADMIN_KEY: лимит по IP ДО проверки ключа, иначе неверные
  // ключи ничем не ограничены (сам `scope`-лимит ниже срабатывает уже после входа).
  if (await isRateLimited(env, 'admin-try', ip, ADMIN_TRY_PER_MIN, 60)) return tooMany(env, origin)
  if (!(await isAdmin(req, env))) return json({ ok: false, error: 'forbidden' }, { status: 403 }, env, origin)
  if (await isRateLimited(env, scope, ip, perMin, 60)) return tooMany(env, origin)
  return null
}

/** Попыток входа в админку с одного IP в минуту — заведомо выше, чем нужно владельцу. */
const ADMIN_TRY_PER_MIN = 20

/**
 * Собранная таблица людей живёт в памяти изолята 20 секунд. Дашборд обновляется
 * сам раз в минуту и перерисовывается при каждом переключении — без кэша каждое
 * такое действие заново перечисляло бы всю базу.
 */
const COLLECT_TTL_MS = 20_000
let collectedCache: { at: number; c: Collected } | null = null

async function collectFresh(env: Env, maxAgeMs: number): Promise<Collected> {
  const now = Date.now()
  if (collectedCache && now - collectedCache.at <= maxAgeMs) return collectedCache.c
  const c = await collectPeople(env, readAllLeaderEntries(env))
  collectedCache = { at: now, c }
  return c
}

/**
 * Здоровье вебхука — ответ Telegram на getWebhookInfo, раз в минуту. После
 * рассылки это первое, что надо видеть: если бот не успевает, люди пишут ему, а
 * ответа не получают, и ни в одной другой цифре это не отразится.
 */
let webhookCache: { at: number; h: WebhookHealth | null } | null = null

async function webhookHealth(env: Env): Promise<WebhookHealth | null> {
  const now = Date.now()
  if (webhookCache && now - webhookCache.at < 60_000) return webhookCache.h
  let h: WebhookHealth | null = null
  try {
    const info = (await getWebhookInfo(env)) as {
      result?: { url?: string; pending_update_count?: number; last_error_message?: string; last_error_date?: number }
    } | null
    const r = info?.result
    if (r) {
      const pending = r.pending_update_count ?? 0
      const lastErrorAt = r.last_error_date ? r.last_error_date * 1000 : undefined
      // Старая ошибка — история, а не проблема: Telegram помнит последнюю
      // ошибку, даже если с тех пор всё доставлялось.
      const recentError = !!lastErrorAt && now - lastErrorAt < 30 * 60_000
      h = {
        registered: !!r.url,
        pending,
        ...(r.last_error_message ? { lastError: r.last_error_message.slice(0, 160) } : {}),
        ...(lastErrorAt ? { lastErrorAt } : {}),
        ok: !!r.url && pending < 50 && !recentError,
      }
    }
  } catch {
    h = null
  }
  webhookCache = { at: now, h }
  return h
}

/** Дашборд: всё, что нужно странице, одним ответом. */
async function handleAdminStats(req: Request, env: Env, origin: string | null): Promise<Response> {
  const denied = await adminGate(req, env, origin, 'admin', 60)
  if (denied) return denied

  const body = (await readBody(req)) as { backfill?: boolean; fresh?: boolean }

  // Дозаполнение карточек — до сбора, чтобы результат был виден в этом же ответе.
  let backfill: { scanned: number; filled: number; done: boolean } | null = null
  if (body.backfill) {
    backfill = await backfillCards(env, BACKFILL_SLICE)
    if (backfill.filled) collectedCache = null
  }

  const now = Date.now()
  const [c, history, webhook, fan, clarity, qs] = await Promise.all([
    collectFresh(env, body.fresh ? 0 : COLLECT_TTL_MS),
    readHistory(env),
    webhookHealth(env),
    fanStats(env, Date.now()).catch(() => null),
    clarityBlock(env, now).catch(() => null),
    quickStartStats(env, now).catch(() => null),
  ])
  return json(
    { ...computeDashboard(c, history, now, webhook), backfill, fan, clarity, qs },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
    env,
    origin,
  )
}

/**
 * Clarity из админки: вставить или убрать токен выгрузки, обновить цифры.
 * Токен приходит один раз и обратно не отдаётся (см. clarity.ts).
 */
async function handleAdminClarity(req: Request, env: Env, origin: string | null): Promise<Response> {
  const denied = await adminGate(req, env, origin, 'aclarity', 10)
  if (denied) return denied
  const body = (await readBody(req)) as { action?: unknown; token?: unknown }
  return json(await clarityAction(env, body), { status: 200, headers: { 'Cache-Control': 'no-store' } }, env, origin)
}

/**
 * Карточка одного человека по нажатию в списке. Читаем его ключи напрямую —
 * шесть обращений к KV на одно нажатие, а не всю базу.
 */
async function handleAdminPerson(req: Request, env: Env, origin: string | null): Promise<Response> {
  const denied = await adminGate(req, env, origin, 'aperson', 60)
  if (denied) return denied

  const body = (await readBody(req)) as { id?: unknown }
  const id = String(body.id ?? '')
  if (!/^\d{1,20}$/.test(id)) return json({ ok: false, error: 'bad_id' }, { status: 400 }, env, origin)

  // data:<id> перечисляем, а не читаем: значение — весь блоб человека (до 12 млн символов),
  // а нужны только метаданные.
  const [dataPage, own, inbox, src, claimed, blocked, remind] = await Promise.all([
    env.REFERRALS.list<DataMeta>({ prefix: `${DATA_PREFIX}${id}`, limit: 20 }),
    env.REFERRALS.getWithMetadata<LeaderEntry>(`${LB_USER_PREFIX}${id}`),
    env.REFERRALS.getWithMetadata<InboxMeta>(`inbox:${id}`),
    env.REFERRALS.getWithMetadata<SourceMeta>(`${SRC_PREFIX}${id}`),
    env.REFERRALS.get(`claimed:${id}`),
    env.REFERRALS.get(`blocked:${id}`),
    env.REFERRALS.get(`remind:${id}`),
  ])
  const dataMeta = dataPage.keys.find((k) => k.name === `${DATA_PREFIX}${id}`)?.metadata ?? undefined
  const lbEntry =
    own.metadata && typeof own.metadata.id === 'number' ? own.metadata : (await readLeaderboard(env))[id]

  const one = assembleOne(id, dataMeta, lbEntry, inbox.metadata, src.metadata, !!claimed, !!blocked)
  const p = one.people[0]
  if (!p) return json({ ok: false, error: 'not_found' }, { status: 404 }, env, origin)

  // С какого дня маски знают правду — берём общий, если база недавно собиралась:
  // по одному человеку его не определить.
  const trackFrom = collectedCache?.c.trackFrom ?? one.trackFrom
  const now = Date.now()
  const today = mskDay(now)
  const span = 35
  const card = p.card
  return json(
    {
      ok: true,
      id: p.id,
      name: p.name,
      username: p.username,
      firstSeen: p.firstSeen,
      lastSeen: p.lastSeen,
      approx: p.approx,
      src: p.src,
      fromRef: p.fromRef,
      blocked: p.blocked,
      // Явный выбор важнее тумблера в карточке: '1' перебивает rm: 0.
      remindersOff: remind === '0' || (remind !== '1' && remind !== 'b' && card?.rm === 0),
      inApp: p.inApp,
      ops: p.ops,
      botOps: p.botOps,
      botFirst: p.bot?.f,
      botLast: p.bot?.l,
      lastWrite: p.lastWrite,
      card: card
        ? {
            ft: card.ft,
            lt: card.lt,
            dd: card.dd,
            cur: card.cur,
            lang: card.lang,
            th: card.th,
            bud: card.bud,
            lim: card.lim,
            gl: card.gl,
            iv: card.iv,
            cat: card.cat,
            sb: card.sb,
            dm: card.dm,
            cc: card.cc,
            v: card.v,
            wn: card.wn,
          }
        : null,
      // Дни ЗАПИСИ (2.16): за 30 местных суток (приложение ∪ бот; null — неизвестно),
      // первая запись (null — неизвестно, не было — нет поля) и отметки под полосой активности.
      writes30: writeDaysIn(p, localToday(p, now) - 29, localToday(p, now)),
      firstWrite: p.firstWrite === null ? null : Number.isFinite(p.firstWrite) ? p.firstWrite : undefined,
      sections: sectionsOf(card),
      game: { xp: p.xp, level: p.level, coins: p.coins, streakBest: p.streakBest, refs: p.refs },
      strip: activityStrip(p, trackFrom, today, span),
      wstrip: writeStrip(p, today, span),
      stripFrom: mskDayStart(today - span + 1),
      trackFrom: trackFrom === null ? null : mskDayStart(trackFrom),
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
    env,
    origin,
  )
}

/** Один человек через ту же сборку, что и вся база: правила слияния одни. */
function assembleOne(
  id: string,
  data: DataMeta | undefined,
  lb: LeaderEntry | undefined,
  inbox: InboxMeta | null,
  src: SourceMeta | null,
  claimed: boolean,
  blocked: boolean,
): Collected {
  return assembleParts(
    data ? [[id, data]] : [],
    lb ? { [id]: lb } : {},
    [[id, inbox]],
    [[id, src]],
    claimed ? [id] : [],
    blocked ? [id] : [],
  )
}

/** Сводка в Telegram прямо сейчас — по кнопке в дашборде (итоги текущих суток). */
async function handleAdminDigest(req: Request, env: Env, origin: string | null): Promise<Response> {
  const denied = await adminGate(req, env, origin, 'adigest', 5)
  if (denied) return denied
  const now = Date.now()
  const c = await collectFresh(env, 0)
  const ok = await sendDigest(env, digestText(dayReport(c, mskDay(now), now)))
  return json({ ok }, { status: ok ? 200 : 502 }, env, origin)
}

/**
 * Отправить сводку владельцу с кнопкой, открывающей дашборд прямо в Telegram.
 * Ночная (`silent`) приходит без звука: крон срабатывает в полночь, а читать её
 * будут утром.
 */
async function sendDigest(env: Env, text: string, silent = false): Promise<boolean> {
  const owner = String(env.OWNER_CHAT_ID ?? '').trim()
  if (!owner) return false
  const r = await sendMessage(
    env,
    owner,
    text,
    { inline_keyboard: [[{ text: 'Открыть аналитику', web_app: { url: ADMIN_URL } }]] },
    silent,
  )
  return r.ok
}

/**
 * Ночь (00:00 МСК): снимок завершившихся суток для графиков, порция
 * дозаполнения карточек и утренняя сводка владельцу. Сбор один на всё.
 */
async function nightlyAnalytics(env: Env, nowMs: number): Promise<void> {
  const c = await collectPeople(env, readAllLeaderEntries(env))
  const ended = mskDay(nowMs) - 1
  await recordSnapshot(env, snapshotRow(c, ended, nowMs))
  try {
    await backfillCards(env, BACKFILL_SLICE)
  } catch (e) {
    console.error('[worker] backfill failed', e)
  }
  if ((env.ADMIN_DIGEST ?? 'on').trim() !== 'off') {
    try {
      const reminders = await readReminderStats(env, mskDateStr(mskDayStart(ended)))
      await sendDigest(env, digestText(dayReport(c, ended, nowMs), { reminders }), true)
    } catch (e) {
      console.error('[worker] digest failed', e)
    }
  }
}
