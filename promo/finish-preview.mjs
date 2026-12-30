/**
 * Ролик предпросмотра бота со звуком: картинка как есть (1080×1920), AAC. Немой ролик сервер не берёт (MEDIA_VIDEO_STORY_MISSING).
 * Звук свой — sound.mjs: лёгкий фон, нажатия и смены экранов. Добавлять с телефона: Telegram Desktop на 31.12.2026 файлы
 * со звуком не загрузил («Не удалось обновить предпросмотр»), с телефона не проверено.
 *
 *   node promo/finish-preview.mjs ru en   → promo/media/koshel-3.2-preview-<язык>.mp4 (их шлёт владельцу бот, promo.ts)
 *   (после render-post.cjs preview-ru|en; ffmpeg — FFMPEG или из imageio-ffmpeg)
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderWav } from './sound.mjs'

const out = fileURLToPath(new URL('./out/', import.meta.url))
const media = fileURLToPath(new URL('./media/', import.meta.url))
const ff = process.env.FFMPEG || execFileSync('python', ['-X', 'utf8', '-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], { encoding: 'utf8' }).trim()
const D = 17.6
const events = [
  ...[0.9, 1.9, 2.25, 2.95, 3.75, 15.33].map((t, i) => ({ kind: 'key', t, i })),
  { kind: 'receive', t: 4.15 },
  ...[4.95, 9.45, 12.95].map((t) => ({ kind: 'swish', t })),
]
writeFileSync(out + 'preview.wav', renderWav(events, D, { music: true }))
for (const l of process.argv.slice(2)) {
  execFileSync(ff, ['-y', '-v', 'error', '-i', `${out}koshel-preview-${l}-1080x1920.mp4`, '-i', out + 'preview.wav', '-map', '0:v', '-map', '1:a', '-t', String(D),
    '-c:v', 'copy',
    '-af', `volume=-8dB,afade=t=out:st=${D - 0.9}:d=0.9`, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', `${media}koshel-3.2-preview-${l}.mp4`])
  console.log(l, 'готово')
}
