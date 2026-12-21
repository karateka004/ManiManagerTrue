/**
 * Номера релизов — в двух местах: RELEASES (lib/whatsnew.ts, тексты для шторки
 * «Обновления») и RELEASE_VERSIONS (lib/releaseVersions.ts, только номера — по
 * ним Профиль считает непросмотренные, не загружая тексты). Здесь — что списки
 * совпадают по порядку. Разойдутся — счётчик на строке «Обновления» покажет не
 * то число.
 *
 * Запуск: `node --import ./worker/scripts/ts-resolve.mjs scripts/check-releases.mjs`
 */
const { RELEASES } = await import('../src/lib/whatsnew.ts')
const { RELEASE_VERSIONS } = await import('../src/lib/releaseVersions.ts')

const full = RELEASES.map((r) => r.version)
const problems = []
const n = Math.max(full.length, RELEASE_VERSIONS.length)
for (let i = 0; i < n; i++) {
  if (full[i] !== RELEASE_VERSIONS[i]) {
    problems.push(`позиция ${i + 1}: в RELEASES ${full[i] ?? '—'}, в RELEASE_VERSIONS ${RELEASE_VERSIONS[i] ?? '—'}`)
    break
  }
}
if (problems.length) {
  console.error('check-releases: номера релизов разошлись — новый номер добавь в начало RELEASE_VERSIONS (src/lib/releaseVersions.ts)\n  - ' + problems.join('\n  - '))
  process.exit(1)
}
console.log(`check-releases: ${full.length} релизов, RELEASE_VERSIONS совпадает с RELEASES`)
