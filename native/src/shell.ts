/**
 * Оболочка телефона под видом Telegram.
 *
 * Приложение уже умеет работать внутри чужой оболочки: вибрация, «Назад», цвета
 * шапки, ссылки и «свернули/вернулись» идут через `window.Telegram.WebApp`
 * (src/lib/telegram.ts). Здесь тот же объект, только за ним — телефон. Поэтому
 * веб-версия про магазинную сборку не знает ничего.
 *
 * Чего здесь нет намеренно: `initData` и пользователя. Аккаунта нет — облако,
 * рейтинг, друзья, ассистент и бот выключаются сами (`tg.isInTelegram`), а версия
 * Bot API «не дотягивает» до телеграмных окон. Вход — docs/native.md.
 */
import { SystemBarType, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import type { Mirror } from './mirror'

type Callback = () => void
type Shell = NonNullable<NonNullable<Window['Telegram']>['WebApp']>

const quiet = () => {}

const IMPACT = {
  light: ImpactStyle.Light,
  medium: ImpactStyle.Medium,
  heavy: ImpactStyle.Heavy,
  // «Мягкий» и «жёсткий» из Telegram: таких у плагина нет — ближайшие по силе.
  soft: ImpactStyle.Light,
  rigid: ImpactStyle.Medium,
} as const
const NOTICE = {
  success: NotificationType.Success,
  warning: NotificationType.Warning,
  error: NotificationType.Error,
} as const

const listeners = new Map<string, Set<Callback>>()
const emit = (event: string) => {
  for (const cb of [...(listeners.get(event) ?? [])]) cb()
}

/** Обработчик «Назад» от pushBackHandler и показана ли кнопка (есть что закрывать). */
const back = { fns: new Set<Callback>(), shown: false }

/** Тёмный ли цвет #RRGGBB — какими рисовать значки системы поверх него. */
function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16)
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 150
}
function paintBar(bar: SystemBarType, color: string) {
  const style = isDark(color) ? SystemBarsStyle.Dark : SystemBarsStyle.Light
  SystemBars.setStyle({ bar, style }).catch(quiet)
}

/** Ссылка наружу: Safari/Chrome, а t.me откроет Telegram, если он стоит. */
function openOutside(url: string) {
  // Обе оболочки Capacitor отдают чужие адреса из window.open системе.
  window.open(url, '_blank')
}

export function installShell() {
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', () => emit('themeChanged'))

  const button = {
    text: '',
    show: quiet,
    hide: quiet,
    enable: quiet,
    disable: quiet,
    onClick: quiet,
    offClick: quiet,
    setParams: quiet,
  }
  const shell: Shell = {
    ready: quiet,
    expand: quiet,
    close: () => void App.minimizeApp().catch(quiet),
    themeParams: {},
    get colorScheme() {
      return scheme.matches ? ('dark' as const) : ('light' as const)
    },
    // Полоса под часами красится стилем страницы (styles/standalone.css), здесь —
    // только цвет значков: над светлой темой полоса зелёная, внизу — фон страницы.
    setHeaderColor: (c) => paintBar(SystemBarType.StatusBar, c),
    setBackgroundColor: (c) => paintBar(SystemBarType.NavigationBar, c),
    onEvent: (event, cb) => {
      let set = listeners.get(event)
      if (!set) listeners.set(event, (set = new Set()))
      set.add(cb)
    },
    offEvent: (event, cb) => void listeners.get(event)?.delete(cb),
    HapticFeedback: {
      impactOccurred: (style) => void Haptics.impact({ style: IMPACT[style] }).catch(quiet),
      notificationOccurred: (type) => void Haptics.notification({ type: NOTICE[type] }).catch(quiet),
      // selectionChanged у плагина работает только между start и end — лёгкий удар надёжнее.
      selectionChanged: () => void Haptics.impact({ style: ImpactStyle.Light }).catch(quiet),
    },
    MainButton: button,
    BackButton: {
      show: () => {
        back.shown = true
      },
      hide: () => {
        back.shown = false
      },
      onClick: (cb) => void back.fns.add(cb),
      offClick: (cb) => void back.fns.delete(cb),
    },
    platform: 'native',
    initData: '',
    initDataUnsafe: {},
    openLink: openOutside,
    openTelegramLink: openOutside,
    version: '6.0',
    isVersionAtLeast: () => false,
  }
  window.Telegram = { WebApp: shell }
}

/**
 * Системная «Назад» Android: верхний слой → Главная → свернуть. Экран не закрываем:
 * свёрнутое приложение возвращается мгновенно и на том же месте.
 */
export function onSystemBack() {
  if (back.shown && back.fns.size) {
    for (const fn of [...back.fns]) fn()
    return
  }
  const home = document.querySelector<HTMLElement>('[data-tour="tab-home"]')
  if (home && home.getAttribute('aria-current') !== 'page') home.click()
  else void App.minimizeApp().catch(quiet)
}

/** Свернули и вернулись — то же, что `deactivated`/`activated` у Telegram. */
export async function followLifecycle(mirror: Mirror) {
  // По одному: в браузере (e2e) плагин грузится лениво, и три вызова разом создали
  // бы три его копии — слышала бы события только последняя.
  await App.addListener('backButton', onSystemBack)
  await App.addListener('pause', () => {
    emit('deactivated')
    // Стор дописывает отложенное по pagehide (flushPersist), следом — копия файлом.
    window.dispatchEvent(new Event('pagehide'))
    void mirror.flush()
  })
  await App.addListener('resume', () => emit('activated'))
}
