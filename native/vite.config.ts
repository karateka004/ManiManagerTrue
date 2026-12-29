import { rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))
/** Как пишет путь сам Vite: на Windows — тоже с прямой чертой. */
const module = (p: string) => here(p).replace(/\\/g, '/')

/**
 * Модули, которых в приложении из магазина быть не должно, — на заглушки.
 * Подмена по пути файла: исходники веб-версии о ней не знают.
 */
function nativeStubs(): Plugin {
  const swap = new Map([
    [module('../src/lib/clarity.ts'), module('./src/stubs/clarity.ts')],
    [module('../src/lib/updateCheck.ts'), module('./src/stubs/updateCheck.ts')],
  ])
  const used = new Set<string>()
  return {
    name: 'koshel-native-stubs',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const r = await this.resolve(source, importer, { ...options, skipSelf: true })
      const to = r && swap.get(r.id)
      if (!to) return null
      used.add(r.id)
      return to
    },
    buildEnd() {
      // Файл переименовали — подмена молча перестала бы работать.
      for (const from of swap.keys()) if (!used.has(from)) this.error(`Заглушка не понадобилась: ${from}`)
    },
  }
}

/** Иконки и заставки «На экран „Домой“» приложению не нужны: у него свои. */
function dropPwa(): Plugin {
  return {
    name: 'koshel-native-drop-pwa',
    closeBundle() {
      rmSync(here('./www/pwa'), { recursive: true, force: true })
      rmSync(here('./www/manifest.webmanifest'), { force: true })
    },
  }
}

export default defineConfig({
  root: here('.'),
  // Флаги валют и лицензии — те же, что у веб-версии.
  publicDir: here('../public'),
  base: './',
  plugins: [nativeStubs(), react(), dropPwa()],
  css: { postcss: here('..') },
  build: {
    target: 'es2020',
    outDir: here('./www'),
    emptyOutDir: true,
    // Шрифты — файлами: их data: запрещает CSP (см. корневой vite.config.ts).
    assetsInlineLimit: (filePath) => (/\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined),
    // Файлы лежат в самом приложении — предзагрузка чанков только мешала бы.
    modulePreload: false,
  },
})
