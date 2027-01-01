/** Оформление прошлых сборок на сайте (keep-assets.mjs): что остаётся, сколько и что уходит. */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KEEP_DAYS, LIST, keepAssets } from './keep-assets.mjs'

const root = mkdtempSync(join(tmpdir(), 'keep-assets-'))
let n = 0
/** Папка сборки: файлы assets/ с содержимым и, если дан, список старых. */
const site = (files, list) => {
  const dir = join(root, String(n++))
  mkdirSync(join(dir, 'assets'), { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, 'assets', name), text)
  if (list !== undefined) writeFileSync(join(dir, LIST), typeof list === 'string' ? list : JSON.stringify(list))
  return dir
}
const list = (dir) => JSON.parse(readFileSync(join(dir, LIST), 'utf8'))
const has = (dir, name) => existsSync(join(dir, 'assets', name))

try {
  // Первая выкатка: списка ещё нет.
  const a = site({ 'index-A.css': 'a', 'same.webp': 'old', 'pic-A.webp': 'p', 'index-A.js': 'js' })
  const b = site({ 'index-B.css': 'b', 'same.webp': 'new' })
  assert.deepEqual(keepAssets(a, b, '2027-01-01'), { kept: 2, dropped: 0 })
  assert.equal(readFileSync(join(b, 'assets/index-A.css'), 'utf8'), 'a')
  assert.equal(readFileSync(join(b, 'assets/same.webp'), 'utf8'), 'new', 'файл новой сборки не трогаем')
  assert.ok(!has(b, 'index-A.js'), 'скрипты не храним')
  assert.deepEqual(list(b), { 'index-A.css': '2027-01-01', 'pic-A.webp': '2027-01-01' })

  // Следующая: дата прежняя, срок от новых выкаток не продлевается.
  const c = site({ 'index-C.css': 'c' })
  keepAssets(b, c, '2027-01-20')
  assert.equal(list(c)['index-A.css'], '2027-01-01')
  assert.equal(list(c)['index-B.css'], '2027-01-20')

  // Ровно месяц — ещё лежит, на день больше — уходит.
  assert.equal(KEEP_DAYS, 30)
  const d = site({ 'index-D.css': 'd' })
  keepAssets(c, d, '2027-01-31')
  assert.ok(has(d, 'index-A.css'))
  const e = site({ 'index-E.css': 'e' })
  assert.equal(keepAssets(c, e, '2027-02-01').dropped, 2)
  assert.ok(!has(e, 'index-A.css') && has(e, 'index-B.css'))

  // Файл вернулся в сборку — он снова текущий.
  const f = site({ 'index-A.css': 'a' })
  keepAssets(c, f, '2027-01-21')
  assert.ok(!('index-A.css' in list(f)))

  // Битый список и пустая прошлая публикация выкатку не роняют.
  const g = site({ 'index-G.css': 'g' })
  assert.equal(keepAssets(site({ 'x.css': 'x' }, '{'), g, '2027-01-01').kept, 1)
  assert.equal(keepAssets(join(root, 'нет'), site({}), '2027-01-01').kept, 0)
  console.log('test-keep-assets: всё OK')
} finally {
  rmSync(root, { recursive: true, force: true })
}
