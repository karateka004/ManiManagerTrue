/**
 * Картинка в историю Telegram: дом-календарь под салютом, 1080 × 1920. Ни сумм, ни
 * заметок: только записи, дни, серия и уровень — история публична.
 */
import { BOT_USERNAME, isBackendConfigured } from '../../lib/api'
import { openStory } from '../../lib/openStory'
import { canShareToStory } from '../../lib/telegram'
import type { YearOf, YearStory } from '../../lib/yearStory'
import { Stage } from './px/core'
import { FACE, SIDE, lineOf, warmLetters, write } from './px/type'
import { sayer, type Shot } from './script'

const Z = 4
const W = 270
const H = 480
const FONT = '"Manrope Variable", Manrope, system-ui, sans-serif'
const TEXT = {
  ru: { mine: 'Мой', days: 'с\u00A0записями', row: 'подряд', level: 'уровень', by: 'Веду бюджет в\u00A0Кошеле', open: 'Открыть Кошель' },
  en: { mine: 'My', days: 'tracked', row: 'in a row', level: 'level', by: 'I\u00A0budget with Koshel', open: 'Open Koshel' },
}

export async function drawYear(story: YearStory, lang: 'ru' | 'en', shot: Shot): Promise<HTMLCanvasElement> {
  const t = TEXT[lang]
  const say = sayer(lang)
  const end = story.facts[story.facts.length - 1] as YearOf<'end'>
  const title = `${t.mine}\u00A0${story.year}`
  await warmLetters(title)
  const g = new Stage(W, H)
  g.over = { [FACE]: shot.face, [SIDE]: shot.side }
  g.title = () => write(g, title, 21, 66, 45, 9)
  const b = shot.build(W, H, 150)
  let r = b.next()
  while (!r.done) r = b.next()
  r.value.frame(g, 5.35)

  const small = document.createElement('canvas')
  small.width = W
  small.height = H
  const img = new ImageData(W, H)
  new Uint32Array(img.data.buffer).set(g.rgba)
  // Низ уходит в темноту той же сеткой, что и небо: подпись читается поверх снега.
  const DARK = 86
  for (let y = H - DARK; y < H; y++) for (let x = 0; x < W; x++) {
    const k = Math.min(1, (y - H + DARK) / 44) * 0.78
    const v = Math.min(5, Math.floor(k * 6 + ((x * 5 + y * 3 + (x & y & 1) * 4) & 7) / 8)) / 6
    const i = (y * W + x) * 4
    for (let q = 0; q < 3; q++) img.data[i + q] = img.data[i + q] * (1 - v) + [8, 7, 34][q] * v
  }
  small.getContext('2d')!.putImageData(img, 0, 0)
  const canvas = document.createElement('canvas')
  canvas.width = W * Z
  canvas.height = H * Z
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  c.drawImage(small, 0, 0, W * Z, H * Z)

  const stats = [
    [say.num(end.records), say.word('rec', end.records)],
    [say.num(end.days), `${say.word('day', end.days)} ${t.days}`],
    ...(end.streak >= 3 ? [[say.num(end.streak), `${say.word('day', end.streak)} ${t.row}`]] : []),
  ]
  const y0 = (66 + lineOf(45)) * Z + 62
  c.fillStyle = '#fff'
  c.shadowColor = 'rgba(4,4,24,.6)'
  c.shadowBlur = 14
  c.shadowOffsetY = 3
  let x = 84
  const gap = 58
  // Ряд чисел ужимаем целиком: длинные подписи не вылезут за край.
  let k = 1
  const wide = () => stats.reduce((a, [n, l]) => {
    c.font = `800 ${76 * k}px ${FONT}`
    const wn = c.measureText(n).width
    c.font = `700 ${32 * k}px ${FONT}`
    return a + Math.max(wn, c.measureText(l).width) + gap
  }, -gap)
  while (wide() > W * Z - 168 && k > 0.6) k -= 0.03
  for (const [n, l] of stats) {
    c.font = `800 ${76 * k}px ${FONT}`
    const wn = c.measureText(n).width
    c.fillText(n, x, y0 + 26)
    c.font = `700 ${32 * k}px ${FONT}`
    c.fillText(l, x, y0 + 72)
    x += Math.max(wn, c.measureText(l).width) + gap
  }
  c.textAlign = 'center'
  c.font = `800 44px ${FONT}`
  c.fillText(t.by, (W * Z) / 2, H * Z - 140)
  c.font = `700 36px ${FONT}`
  c.fillText(`@${BOT_USERNAME}`, (W * Z) / 2, H * Z - 86)
  return canvas
}

export async function shareYear(story: YearStory, lang: 'ru' | 'en', shot: Shot): Promise<boolean> {
  if (!canShareToStory() || !isBackendConfigured()) return false
  const canvas = await drawYear(story, lang, shot)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
  if (!blob) return false
  const t = TEXT[lang]
  return openStory(blob, `${t.mine}\u00A0${story.year}. ${t.by}`, t.open)
}
