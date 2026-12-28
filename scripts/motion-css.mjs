/**
 * styles/motion-tokens.css из таблицы движения (src/lib/motion.ts).
 *   node --import ./worker/scripts/ts-resolve.mjs scripts/motion-css.mjs   — записать (сверяет test-motion в lint)
 *   … scripts/motion-css.mjs --bake настройки.json                                — перенести в таблицу то, что
 *       владелец накрутил в «Мастерской движения» («Скопировать настройки»), и записать CSS
 */
import { readFileSync, writeFileSync } from 'node:fs'

const SRC = 'src/lib/motion.ts'
const OUT = 'src/styles/motion-tokens.css'
const bake = process.argv.indexOf('--bake')
if (bake > 0) {
  const { moves } = JSON.parse(readFileSync(process.argv[bake + 1], 'utf8'))
  let src = readFileSync(SRC, 'utf8')
  for (const [id, m] of Object.entries(moves)) {
    const row = new RegExp(`^  ${id}: \\{.*\\} as Move,$`, 'm')
    if (!row.test(src)) throw new Error(`motion-css: в таблице нет «${id}»`)
    const fields = ['ms', 'k', 'b', 's', 'd'].filter((f) => m[f] !== undefined && (m[f] || f === 'ms')).map((f) => `${f}: ${m[f]}`)
    if (m.ease) fields.push(`ease: [${m.ease.join(', ')}]`)
    src = src.replace(row, `  ${id}: { ${fields.join(', ')} } as Move,`)
  }
  writeFileSync(SRC, src)
}
const { MOTION } = await import('../src/lib/motion.ts')
const { motionCss } = await import('../src/lib/motionCss.ts')
const css = `/* Собрано из src/lib/motion.ts: node --import ./worker/scripts/ts-resolve.mjs scripts/motion-css.mjs — руками не править. */\n${motionCss(MOTION)}`
writeFileSync(OUT, css)
console.log(css)
