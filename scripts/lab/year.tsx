// Стенд «Итогов года»: npx vite --port 5311 → /scripts/lab/year.html?who=big
// who=big|mid|small|none — чья активность, lang=en, scr=2 — с какого экрана, cur=USD, now=2027-01-04T12:00:00,
// card=1 — карточка Главной вместо истории, share=1 — картинка для истории Telegram.
import { createRoot } from 'react-dom/client'
// @ts-expect-error — обычный JS
import { init } from './seed.js'
// @ts-expect-error — обычный JS
import { yearTx } from './year-data.mjs'

const q = new URLSearchParams(location.search)
const KEY = 'finance-mini-app:v1'
localStorage.clear()
init({ now: q.get('now') ?? '2026-12-30T21:00:00', theme: q.get('theme') ?? 'dark', lang: q.get('lang') ?? 'ru', months: 1 })
const blob = JSON.parse(localStorage.getItem(KEY)!)
const who = q.get('who') ?? 'big'
blob.state.currency = q.get('cur') ?? 'RUB'
blob.state.transactions = yearTx(who, new Date(2026, 11, 30, 21), blob.state.currency).reverse()
blob.state.streak = { count: 3, best: { big: 42, mid: 11, small: 6, none: 1 }[who], lastClaim: null }
blob.state.bonusXp = { big: 4200, mid: 900, small: 60, none: 0 }[who]
localStorage.setItem(KEY, JSON.stringify(blob))
;(window as unknown as { Telegram: { WebApp: Record<string, unknown> } }).Telegram.WebApp.shareToStory = () => {}

async function start() {
  await import('@fontsource-variable/manrope')
  await import('../../src/index.css')
  await import('../../src/styles/motion.css')
  const { applyInitialAppearance } = await import('../../src/lib/useTheme')
  applyInitialAppearance()
  const { Player } = await import('../../src/components/year/YearStory')
  const { yearStoryOf } = await import('../../src/components/year/facts')
  const root = createRoot(document.getElementById('root')!)
  const story = yearStoryOf(2026)
  if (!story) return root.render(<p id="none">Истории нет</p>)
  if (q.get('share')) {
    const { drawYear } = await import('../../src/components/year/share')
    const { script } = await import('../../src/components/year/script')
    const lang = q.get('lang') === 'en' ? 'en' : 'ru'
    const c = await drawYear(story, lang, script(story, lang, { cats: [], catName: (_, n) => n, rank: '' }).at(-1)!)
    c.id = 'share'
    c.style.width = '100%'
    document.getElementById('root')!.remove()
    return document.body.append(c)
  }
  root.render(<Player story={story} start={+(q.get('scr') ?? 0)} onClose={() => root.render(<p id="closed">Закрыто</p>)} />)
}
void start()
