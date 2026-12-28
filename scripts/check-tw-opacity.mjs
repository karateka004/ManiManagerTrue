/**
 * Прозрачность в классах Tailwind — только из шкалы.
 *
 * `bg-brand-500/15` работает, а `bg-brand-500/16` Tailwind просто не
 * генерирует: ни ошибки, ни предупреждения, класса нет. Так в тёмной теме
 * месяцами жили сломанные плашки тренда и чипы в «Потоке денег» — светлый фон
 * от светлой темы и тёмный текст поверх. Глазами в коде это не видно, поэтому
 * проверяем на каждый lint.
 *
 * Если нужна прозрачность вне шкалы — пишите явно, в скобках: `bg-x/[.16]`.
 *
 * Здесь же — запрет `space-x/y-*` и `divide-x/y`: их правила вида
 * «.space-y-3 > :not([hidden]) ~ :not([hidden])» справа ловят любой элемент, и
 * браузер при вставке или снятии ЛЮБОГО узла (шторка, тост) пересчитывал стили
 * всей страницы — 400–600 элементов. Одного такого класса в сборке достаточно.
 *
 * И третье: переменные на :root/.dark — только в стартовом CSS. Ленивый приходит в
 * открытое приложение, и наследуемое на <html> пересчитывало все 900 элементов, со
 * скрытыми вкладками (до 100 мс под CPU ×4). Ставьте их на свои элементы.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SCALE = new Set([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100])
const PREFIX = '(?:bg|text|border|ring|from|via|to|fill|stroke|shadow|outline|divide|placeholder|decoration|accent|caret)'
const RE = new RegExp(`(?<![\\w\\[-])((?:[a-z]+:)*${PREFIX}-[a-z0-9-]+)/(\\d{1,3})(?![\\d\\]])`, 'g')

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (/\.(tsx?|css)$/.test(name)) yield p
  }
}

// Комментарии вырезаем: в них классы цитируются как пример ошибки.
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/.*$/gm, '$1')

const SIBLING = /(?<![\w[-])(?:[a-z]+:)*-?(?:space-[xy]-[\w.[\]]+|divide-[xy](?:-\w+)?)(?![\w-])/g

/** CSS, который есть до первого кадра (main.tsx и панель вкладок). */
const START = /(?:^|[\\/])(?:index|motion|motion-tokens|skins|liquid-bottom-bar|standalone)\.css$/
const ROOT = /(?:^|[,}])\s*(?::root|html|body|\.dark|html\.dark|html:not\(\.dark\))\s*(?=[,{])/

const bad = []
const root = []
const sibling = []
for (const f of files('src')) {
  const lines = stripComments(readFileSync(f, 'utf8')).split('\n')
  lines.forEach((line, i) => {
    for (const m of line.matchAll(RE)) {
      if (!SCALE.has(Number(m[2]))) bad.push(`${f}:${i + 1}  ${m[0]}`)
    }
    for (const m of line.matchAll(SIBLING)) sibling.push(`${f}:${i + 1}  ${m[0]}`)
    if (f.endsWith('.css') && !START.test(f) && ROOT.test(line)) root.push(`${f}:${i + 1}  ${line.trim().slice(0, 60)}`)
  })
}

if (bad.length) {
  console.error('check-tw-opacity: прозрачность вне шкалы Tailwind — такие классы не генерируются:\n  ' + bad.join('\n  '))
  console.error('Возьмите ближайшее из шкалы (5, 10, 15, 20…) или задайте явно: /[.16]')
  process.exit(1)
}
if (sibling.length) {
  console.error('check-tw-opacity: space-*/divide-* — пересчёт стилей всей страницы на каждую вставку узла:\n  ' + sibling.join('\n  '))
  console.error('Возьмите flex flex-col gap-* и border-t border-hairline first:border-t-0 на детях')
  process.exit(1)
}
if (root.length) {
  console.error('check-tw-opacity: :root/.dark в ленивом CSS — пересчёт стилей всей страницы, когда он приходит:\n  ' + root.join('\n  '))
  console.error('Переменные — на элементах, которые их читают (пример — styles/pg-hub.css)')
  process.exit(1)
}
console.log('check-tw-opacity: все прозрачности из шкалы, space-*/divide-* нет, :root — только в стартовом CSS')
