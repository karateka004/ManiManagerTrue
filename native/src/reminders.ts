/**
 * «Не забудь записать» — уведомлением телефона: бот без аккаунта написать не может.
 * Тумблер — тот же, что в Настройках (`remindersEnabled`). Записал сегодня — сегодня
 * молчим. Сервера не нужно: уведомления местные, ставятся заранее.
 */
import { LocalNotifications } from '@capacitor/local-notifications'
import { createdAtOf } from '../../shared/stamp'
import { useStore } from '../../src/store/transactions'
import { reminderTimes } from './plan'

const CHANNEL = 'reminders'
/** Свои номера: ставим и снимаем только их. */
const FIRST_ID = 1000
/** Столько записей — и уже есть о чём напоминать: спрашиваем разрешение. */
const ASK_AFTER = 3

const TEXT = {
  ru: { title: 'Как прошёл день?', body: 'Запиши траты, пока помнишь\u00A0— это пара касаний', channel: 'Напоминания' },
  en: { title: 'How was your day?', body: 'Log your spending while you remember, it takes a couple of taps', channel: 'Reminders' },
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

function recordedToday(): boolean {
  const now = new Date()
  // Свежие записи — в начале списка: ищем недалеко.
  return useStore
    .getState()
    .transactions.slice(0, 50)
    .some((t) => {
      const at = createdAtOf(t.id)
      return at !== null && sameDay(new Date(at), now)
    })
}

let queue = Promise.resolve()
/** Пересобрать расписание. По одному: две пересборки разом задвоили бы напоминания. */
function reschedule() {
  queue = queue.then(apply).catch((e) => console.error('[native] напоминания', e))
}

async function apply() {
  const { notifications } = await LocalNotifications.getPending()
  const mine = notifications.filter((n) => n.id >= FIRST_ID)
  if (mine.length) await LocalNotifications.cancel({ notifications: mine.map(({ id }) => ({ id })) })
  const s = useStore.getState()
  if (!s.remindersEnabled || (await LocalNotifications.checkPermissions()).display !== 'granted') return
  const t = s.lang === 'en' ? TEXT.en : TEXT.ru
  // Канал — только у Android; на iPhone метода нет.
  await LocalNotifications.createChannel({ id: CHANNEL, name: t.channel, importance: 3 }).catch(() => {})
  await LocalNotifications.schedule({
    notifications: reminderTimes(new Date(), recordedToday()).map((at, i) => ({
      id: FIRST_ID + i,
      title: t.title,
      body: t.body,
      channelId: CHANNEL,
      // Точный будильник (по умолчанию) на Android 12+ открыл бы экран настроек системы.
      isExactNotification: false,
      schedule: { at },
    })),
  })
}

/**
 * Разрешение iPhone спрашивает один раз в жизни, поэтому не на первом экране:
 * когда человек включил тумблер сам или уже сделал несколько записей.
 */
async function ask() {
  const p = await LocalNotifications.checkPermissions()
  if (p.display === 'prompt' || p.display === 'prompt-with-rationale') await LocalNotifications.requestPermissions()
  reschedule()
}

export function startReminders() {
  reschedule()
  useStore.subscribe((s, prev) => {
    if (s.remindersEnabled !== prev.remindersEnabled) {
      if (s.remindersEnabled) void ask()
      else reschedule()
    } else if (s.transactions !== prev.transactions || s.lang !== prev.lang) {
      const added = s.transactions.length === prev.transactions.length + 1
      if (added && s.remindersEnabled && s.transactions.length >= ASK_AFTER) void ask()
      else reschedule()
    }
  })
}
