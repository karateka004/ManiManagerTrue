/**
 * Словарь по разделам: ключ доходит до t() только вместе со своим словарём.
 *
 * В `src/lib/i18n.ts` — ключи стартового чанка; ключи ленивых экранов — в
 * `src/lib/dict/<раздел>.ts`, которые регистрируются при импорте (`addDict`).
 * Если файл пишет ключ раздела, а словарь не импортирует, ошибки не будет ни в
 * tsc, ни в сборке: экран просто покажет «settings.theme» вместо «Тема» —
 * когда этот словарь ещё не загрузил кто-то другой. Поэтому сверяем на lint:
 *
 *  1. ключ определён ровно в одном месте (ядро или один словарь);
 *  2. файл, где написан ключ словаря (строкой) или склейка с его началом
 *     ('reward.' + id, `quest.${id}`), импортирует этот словарь сам;
 *  3. файл не импортирует словарь, из которого ничего не берёт (тексты зря
 *     поехали бы в чанк экрана).
 *
 * Модуль словаря выполняется раньше импортировавшего его файла, а ключ не
 * может попасть в t() раньше, чем выполнится файл, где он написан, — значит,
 * к первому t() словарь уже зарегистрирован.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import ts from 'typescript'

// Файлы со своими словарями (свой t): совпадение ключа с общим — не наш ключ.
const OWN_DICT = new Set(['src/components/advent/text.ts'])

const posix = (p) => p.split(sep).join('/')
function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (/\.tsx?$/.test(name)) yield posix(p)
  }
}

const parse = (f) => ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

/** Ключи из `const DICT = {…}` или `addDict({…})`. */
function dictKeys(f) {
  const keys = []
  const visit = (n) => {
    if (
      ts.isObjectLiteralExpression(n) &&
      ((ts.isVariableDeclaration(n.parent) && n.parent.name.getText() === 'DICT') ||
        (ts.isCallExpression(n.parent) && n.parent.expression.getText() === 'addDict'))
    ) {
      for (const p of n.properties) keys.push(p.name.text)
    }
    ts.forEachChild(n, visit)
  }
  visit(parse(f))
  return keys
}

const errors = []
const home = new Map() // ключ → 'core' | имя словаря
const define = (key, where) => {
  if (home.has(key)) errors.push(`ключ «${key}» определён дважды: ${home.get(key)} и ${where}`)
  else home.set(key, where)
}
for (const k of dictKeys('src/lib/i18n.ts')) define(k, 'core')
const DICTS = readdirSync('src/lib/dict').filter((n) => n.endsWith('.ts')).map((n) => n.slice(0, -3))
for (const d of DICTS) for (const k of dictKeys(`src/lib/dict/${d}.ts`)) define(k, d)
const lazyKeys = [...home].filter(([, d]) => d !== 'core')

for (const f of files('src')) {
  if (f === 'src/lib/i18n.ts' || f.startsWith('src/lib/dict/') || OWN_DICT.has(f)) continue
  const sf = parse(f)
  const need = new Map() // словарь → пример ключа
  const imported = new Set()
  const visit = (n) => {
    if (ts.isImportDeclaration(n) && !n.importClause) {
      const m = /(?:^|\/)dict\/(\w+)$/.exec(n.moduleSpecifier.text)
      if (m) imported.add(m[1])
    }
    if (ts.isStringLiteral(n)) {
      const d = home.get(n.text)
      if (d && d !== 'core' && !need.has(d)) need.set(d, n.text)
      // Склейка: 'reward.' + id — нужны все словари с ключами на это начало.
      const p = n.parent
      if (ts.isBinaryExpression(p) && p.left === n && p.operatorToken.kind === ts.SyntaxKind.PlusToken && n.text.includes('.')) {
        for (const [k, dd] of lazyKeys) if (k.startsWith(n.text) && !need.has(dd)) need.set(dd, n.text + '…')
      }
    }
    if (ts.isTemplateExpression(n) && n.head.text.includes('.')) {
      for (const [k, dd] of lazyKeys) if (k.startsWith(n.head.text) && !need.has(dd)) need.set(dd, n.head.text + '${…}')
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  for (const [d, key] of need) {
    if (!imported.has(d)) errors.push(`${f}: ключ «${key}» — в словаре lib/dict/${d}.ts, а файл его не импортирует (import '…/lib/dict/${d}')`)
  }
  for (const d of imported) {
    if (!DICTS.includes(d)) errors.push(`${f}: импорт несуществующего словаря dict/${d}`)
    else if (!need.has(d)) errors.push(`${f}: импортирует lib/dict/${d}.ts, но не берёт из него ни одного ключа — лишний импорт`)
  }
}

if (errors.length) {
  console.error('check-i18n:\n  ' + errors.join('\n  '))
  process.exit(1)
}
console.log(`check-i18n: ${home.size} ключей (ядро ${home.size - lazyKeys.length}, словари разделов ${lazyKeys.length} в ${DICTS.length}), импорты сходятся`)
