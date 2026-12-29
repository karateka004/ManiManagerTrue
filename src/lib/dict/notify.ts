/**
 * Словарь ленивых экранов — Карточки разрешения писать и итога недели на Главной, ответы Настроек.
 * Ключи регистрируются при импорте модуля (addDict): файл, который берёт ключ
 * отсюда, импортирует словарь сам — `import '…/lib/dict/notify'`. Так тексты едут
 * с чанком экрана, а не в стартовом (см. lib/i18n.ts; сторожит scripts/check-i18n.mjs).
 */
import { addDict } from '../i18n'

addDict({
  /* Настройки */
  'remind.nudge_title': { ru: 'Напоминать вечером?', en: 'Evening reminders?' },
  'remind.nudge_text': {
    ru: 'В день без записей бот напишет вечером одно сообщение\u00A0— ответить можно прямо в чате. Telegram спросит разрешение.',
    en: 'On days with no entries, the bot sends one evening message\u00A0— you can reply right in the chat. Telegram will ask for permission.',
  },
  'remind.nudge_yes': { ru: 'Напоминать', en: 'Remind me' },
  'remind.nudge_no': { ru: 'Не нужно', en: 'No thanks' },
  'remind.denied': { ru: 'Хорошо, без напоминаний', en: 'OK, no reminders' },
  'remind.denied_sub': { ru: 'Включить можно в Настройках', en: 'Turn them on in Settings' },
  'remind.off': { ru: 'Напоминания выключены', en: 'Reminders are off' },
  'remind.undo': { ru: 'Вернуть', en: 'Undo' },
  'remind.open_chat': { ru: 'Нажми «Запустить» внизу чата с ботом', en: 'Tap Start at the bottom of the bot chat' },
  'settings.save_failed': { ru: 'Не получилось сохранить', en: 'Couldn’t save' },
  'settings.save_failed_sub': { ru: 'Проверь связь и попробуй ещё раз', en: 'Check your connection and try again' },
  'remind.granted': { ru: 'Напоминания включены', en: 'Reminders are on' },
  'remind.granted_sub': { ru: 'Вечером и только в дни без записей', en: 'Evenings, only on days with no entries' },
  'remind.denied_settings_sub': {
    ru: 'Без разрешения Telegram бот не сможет написать',
    en: 'Without Telegram’s permission the bot can’t message you',
  },
})
