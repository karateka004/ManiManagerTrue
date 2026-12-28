import { readFileSync } from 'node:fs'
import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Идентификатор, имя и версия — ТОЛЬКО в app.config.json. Отсюда их берут и этот
 * файл, и Android (app/build.gradle), и проект Xcode (scripts/apply.mjs). После
 * первой загрузки в магазин идентификатор сменить нельзя — это другое приложение.
 */
const app = JSON.parse(readFileSync(new URL('./app.config.json', import.meta.url), 'utf8')) as {
  id: string
  name: string
}

/** Фон страницы тёмной темы (--c-surface в src/index.css): под ним нет белой вспышки. */
const SURFACE = '#0E0F0E'

const config: CapacitorConfig = {
  appId: app.id,
  appName: app.name,
  webDir: 'www',
  backgroundColor: SURFACE,
  zoomEnabled: false,
  // Отладчик WebView — только в отладочных сборках (так по умолчанию у Capacitor).
  ios: {
    // Отступы вырезов считает сама страница (--safe-top/--safe-bottom).
    contentInset: 'never',
    preferredContentMode: 'mobile',
  },
  android: {
    // До Chromium 83 Capacitor вставляет свой мост встроенным скриптом, а его
    // запрещает CSP страницы. Заодно это граница для es2020 и CSS приложения.
    minWebViewVersion: 90,
  },
  plugins: {
    SystemBars: {
      // Настоящие отступы — ещё и переменными --safe-area-inset-*: в старых
      // WebView (< 140) env(safe-area-inset-*) врёт.
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    SplashScreen: {
      // Убирает boot.ts, когда на экране уже нарисована Главная.
      launchAutoHide: false,
      launchFadeOutDuration: 200,
      backgroundColor: SURFACE,
      showSpinner: false,
    },
  },
}

export default config
