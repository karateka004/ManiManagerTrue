/**
 * Быстрая проверка перед коммитом: те же шаги, что `npm run lint` в корне и в worker/,
 * но параллельно и без лишнего вывода — строка итога, а у упавшего шага хвост его ошибки.
 *
 *   npm run check            — приложение и воркер
 *   npm run check app        — только приложение (или worker)
 *   npm run check streak     — только шаги, в имени которых есть слово
 *
 * Список шагов читается из `lint` обоих package.json: второй раз его вести не нужно.
 * Actions гоняют сам `lint`.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'

const words = process.argv.slice(2)
const steps = [['app', '.'], ['worker', 'worker']].flatMap(([side, dir]) =>
  JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')).scripts.lint.split(' && ').map((cmd) => ({
    side,
    dir,
    cmd,
    name: `${side}/${cmd.startsWith('tsc') ? 'tsc' : cmd.split('/').pop().replace('.mjs', '')}`,
  })),
)
const queue = words.length ? steps.filter((s) => words.some((w) => s.side === w || s.name.includes(w))) : steps
if (!queue.length) {
  console.error(`Нет шагов по словам: ${words.join(', ')}`)
  process.exit(1)
}
// Долгое — первым: иначе оно начнётся последним, и все будут ждать его одного.
const LONG = ['worker/test-clarity', 'app/tsc', 'worker/tsc']
queue.sort((a, b) => LONG.includes(b.name) - LONG.includes(a.name))

const total = queue.length
const started = Date.now()
const failed = []

function run({ dir, cmd, name, side }) {
  let line = cmd
  if (cmd.startsWith('tsc')) {
    // Память tsc о прошлом прогоне: повторная проверка типов — секунды вместо пятнадцати.
    mkdirSync(`${dir}/node_modules/.cache`, { recursive: true })
    line = `node node_modules/typescript/bin/${cmd} --incremental --tsBuildInfoFile node_modules/.cache/check.tsbuildinfo`
  }
  // Тесты воркера считают сутки по UTC, как Cloudflare.
  const env = side === 'worker' ? { ...process.env, TZ: 'UTC' } : process.env
  return new Promise((done) => {
    const p = spawn(line, { cwd: dir, shell: true, env })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('close', (code) => {
      if (code !== 0) failed.push({ name, out: out.trim().split('\n').slice(-30).join('\n') })
      done()
    })
  })
}

const lanes = Math.max(2, Math.min(6, Math.floor(cpus().length / 2)))
await Promise.all(
  Array.from({ length: lanes }, async () => {
    while (queue.length) await run(queue.shift())
  }),
)

for (const f of failed) console.error(`\n✗ ${f.name}\n${f.out}`)
console.log(`${failed.length ? '✗' : '✓'} ${total - failed.length} из ${total} за ${((Date.now() - started) / 1000).toFixed(1)} с`)
process.exit(failed.length ? 1 : 0)
