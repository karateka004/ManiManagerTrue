/**
 * Словарь ленивых экранов — Карточки разрешения писать и итога недели на Главной.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/notify'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Настройки */
  'remind.nudge_title': { ru: 'Напоминать вечером?', en: 'Evening reminders?' },
  'remind.nudge_text': {
    ru: 'В день без записей бот напишет вечером одно сообщение — ответить можно прямо в чате. Telegram спросит разрешение.',
    en: 'On days with no entries, the bot sends one evening message — you can reply right in the chat. Telegram will ask for permission.',
  },
  'remind.nudge_yes': { ru: 'Напоминать', en: 'Remind me' },
  'remind.nudge_no': { ru: 'Не нужно', en: 'No thanks' },
  'remind.denied': { ru: 'Хорошо, без напоминаний', en: 'OK, no reminders' },
  'remind.denied_sub': { ru: 'Включить можно в Настройках', en: 'Turn them on in Settings' },
  'remind.off': { ru: 'Напоминания выключены', en: 'Reminders are off' },
  'remind.undo': { ru: 'Вернуть', en: 'Undo' },
  'remind.open_chat': { ru: 'Нажми «Запустить» внизу чата с ботом', en: 'Tap Start at the bottom of the bot chat' },
})
