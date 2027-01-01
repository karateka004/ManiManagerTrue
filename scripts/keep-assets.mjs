/**
 * Оформление прошлых сборок остаётся на сайте месяц. Clarity хранит не видео, а структуру
 * страницы: стили, картинки и шрифты она скачивает с сайта сама, по именам той сборки, что была у
 * человека. Выкатка заменяла сайт целиком, и не успевшие скачаться записи показывались голым списком.
 *
 * Переносит из прошлой публикации (ветка gh-pages) файлы assets/, которых нет в новой сборке, кроме
 * скриптов. День, когда файл ушёл из сборки, — в old-assets.json рядом с index.html; старше KEEP_DAYS
 * не переносим.
 *
 * Запуск (deploy-app.yml): `node scripts/keep-assets.mjs <папка прошлой публикации> dist`
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const KEEP_DAYS = 30
export const LIST = 'old-assets.json'
const KEEP = /\.(css|webp|png|svg|woff2)$/

/** Список прошлой публикации; битый или пустой — как будто его не было. */
function readList(dir) {
  try {
    const v = JSON.parse(readFileSync(join(dir, LIST), 'utf8'))
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

export function keepAssets(old, dist, today = new Date().toISOString().slice(0, 10)) {
  const from = join(old, 'assets')
  const was = readList(old)
  const list = {}
  let dropped = 0
  for (const name of existsSync(from) ? readdirSync(from).sort() : []) {
    if (!KEEP.test(name) || existsSync(join(dist, 'assets', name))) continue
    const age = (Date.parse(today) - Date.parse(was[name])) / 864e5
    if (age > KEEP_DAYS) {
      dropped++
      continue
    }
    // Нет даты или она не читается — файл ушёл из сборки только что.
    list[name] = Number.isFinite(age) ? was[name] : today
    mkdirSync(join(dist, 'assets'), { recursive: true })
    copyFileSync(join(from, name), join(dist, 'assets', name))
  }
  writeFileSync(join(dist, LIST), JSON.stringify(list, null, 1) + '\n')
  return { kept: Object.keys(list).length, dropped }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [old, dist] = process.argv.slice(2)
  if (!old || !dist) throw new Error('Нужны две папки: прошлая публикация и новая сборка')
  const { kept, dropped } = keepAssets(old, dist)
  console.log(`Оформление прошлых сборок: оставлено ${kept}, убрано старше ${KEEP_DAYS} дней — ${dropped}`)
}
