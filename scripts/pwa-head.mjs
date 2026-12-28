/**
 * «На экран „Домой“» (PWA): иконка, имя, окно без адресной строки, заставка и полоса
 * под часами. Только разметка index.html: в Telegram ничего из этого не действует
 * (стиль — под media display-mode), а стартовый JS не меняется ни на байт.
 * Service worker не ставим намеренно — docs/native.md, «Почему без service worker».
 */
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const link = (attrs) => ({ tag: 'link', attrs, injectTo: 'head' })
const meta = (name, content) => ({ tag: 'meta', attrs: { name, content }, injectTo: 'head' })

export function homeScreenTags() {
  const css = read('../src/styles/standalone.css')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return [
    link({ rel: 'manifest', href: './manifest.webmanifest' }),
    link({ rel: 'apple-touch-icon', href: './pwa/apple-touch-icon.png' }),
    meta('mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-title', 'Кошель'),
    // Страница заходит под часы: полосу там рисуем сами (standalone.css).
    meta('apple-mobile-web-app-status-bar-style', 'black-translucent'),
    { tag: 'style', attrs: { media: '(display-mode: standalone)' }, children: css, injectTo: 'head' },
    // Заставка: без картинки ровно под свой экран iPhone показывает белый лист.
    ...JSON.parse(read('./pwa-screens.json')).map(([w, h, d]) =>
      link({
        rel: 'apple-touch-startup-image',
        media: `(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${d})`,
        href: `./pwa/splash-${w * d}x${h * d}.png`,
      }),
    ),
  ]
}
