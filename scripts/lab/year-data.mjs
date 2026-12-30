// Выдуманные годы для кадров «Итогов года»: много записей, средне, мало.
const days = (share, from = 0, seed = 1) => {
  const s = new Set()
  let a = seed
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647)
  for (let m = 0; m < 12; m++) for (let d = 0; d < new Date(2026, m + 1, 0).getDate(); d++) {
    const k = m * 31 + d
    if (k < from || k > 11 * 31 + 29) continue
    if (r() < share) s.add(k)
  }
  return s
}
export const SAMPLES = {
  big: { year: 2026, lit: days(0.86, 0, 7) },
  mid: { year: 2026, lit: days(0.42, 5 * 31, 9) },
  small: { year: 2026, lit: days(0.3, 10 * 31 + 12, 5) },
}
