/**
 * Ролик предпросмотра в профиле бота, 1080×1920: запись, линия месяца, шары, «Итоги месяца».
 * Съёмка — capture-analytics.cjs --preview en add race orbs story.
 */
window.POST = (() => {
const D = 17.6
const BIG = { S: 1.72, top: 700 }
const FULL = { S: 1.37, top: 700 } // телефон целиком: видно, какие клавиши жмёт палец
return {
  D,
  H: 1920,
  brand: 'Koshel',
  dir: 'previewen',
  CUTS: [
    { src: 'add', a: 0, b: 4.9, from: 0, rate: 1, bg: ['#041d16', '#128058'], glow: '#58e0a8' },
    { src: 'race', a: 4.9, b: 9.4, from: 0.4, rate: 1, bg: ['#04172e', '#1b6ab3'], glow: '#6fc0ff' },
    { src: 'orbs', a: 9.4, b: 12.9, from: 0, rate: 1, bg: ['#150a36', '#5a2fb4'], glow: '#a184ff' },
    { src: 'story', a: 12.9, b: 17.6, from: 1.05, rate: 1.05, bg: ['#080f3c', '#2c47d0'], glow: '#8aa0ff' },
  ],
  TITLES: [
    { a: -1, b: 4.7, lines: ['Track money', 'right in Telegram'] },
    { a: 5.1, b: 9.2, lines: ['See where the', 'month is going'] },
    { a: 9.6, b: 12.7, lines: ['Where the', 'money went'] },
    { a: 13.1, b: 17.4, lines: ['Your month', 'as a story'] },
  ],
  camera: (t, { zoom, io, span }) => (t < 3 ? zoom(BIG, FULL, io(span(t, 0.3, 1.1))) : zoom(FULL, BIG, io(span(t, 4.5, 5.4)))),
}
})()
