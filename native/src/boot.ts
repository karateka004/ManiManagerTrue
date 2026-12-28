/**
 * Точка входа приложения из магазина: оболочка → данные → то же приложение, что в
 * Telegram (src/main.tsx). Порядок важен: стор читает localStorage при загрузке
 * модуля, поэтому копию возвращаем до импорта.
 */
import '../../src/styles/standalone.css'
import './native.css'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { SplashScreen } from '@capacitor/splash-screen'
import { interceptDownloads } from './files'
import { restore, startMirror, type MirrorFiles } from './mirror'
import { followLifecycle, installShell } from './shell'

/** Library, а не Documents: в «Файлах» её не видно, а в копию iCloud она попадает. */
const files: MirrorFiles = {
  async read(path) {
    const { data } = await Filesystem.readFile({ path, directory: Directory.Library, encoding: Encoding.UTF8 })
    return typeof data === 'string' ? data : null
  },
  async write(path, data) {
    await Filesystem.writeFile({ path, data, directory: Directory.Library, encoding: Encoding.UTF8 })
  },
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))

async function boot() {
  installShell()
  interceptDownloads()
  // Ждём без таймаута: опоздавшее восстановление легло бы поверх уже открытого
  // приложения. Файла нет или он не читается — restore это не ошибка.
  await restore(files, localStorage).catch((e) => console.error('[native] копия не прочиталась', e))
  void followLifecycle(startMirror(files, localStorage, (e) => console.error('[native] копия не записалась', e)))
  await import('../../src/main')
  await nextFrame()
  await nextFrame()
}

void boot()
  .catch((e) => console.error('[native] запуск', e))
  // Заставка уходит при любом исходе: пустой экран под ней хуже ошибки на экране.
  .finally(() => void SplashScreen.hide().catch(() => {}))
  .then(() => import('./texts'))
  .then(() => import('./reminders'))
  .then((m) => m.startReminders())
  .catch((e) => console.error('[native] напоминания', e))
