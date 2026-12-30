// Стенд одного блока Аналитики: npx vite --port 5199 → /scripts/lab/an.html?b=Race
// b — файл из src/components/analytics (через запятую — несколько подряд), theme=light, lang=en,
// now=2026-12-22T19:30:00, months=14 (сколько месяцев истории), only=6 (оставить N записей),
// mode=month|week|day|year|all, anchor=2026-11-10, w — ширина задаётся окном.
import { createElement, useState, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, domAnimation } from 'framer-motion'
// @ts-expect-error — обычный JS
import { init } from './seed.js'

const q = new URLSearchParams(location.search)
localStorage.clear()
init({
  now: q.get('now') ?? '2026-12-22T19:30:00',
  theme: q.get('theme') ?? 'dark',
  lang: q.get('lang') ?? 'ru',
  months: +(q.get('months') ?? 14),
  only: +(q.get('only') ?? 0),
  period: { mode: q.get('mode') ?? 'month', anchor: q.get('anchor') ?? (q.get('now') ?? '2026-12-22').slice(0, 10) },
})

const files = import.meta.glob('../../src/components/analytics/*.tsx')

async function start() {
  await import('@fontsource-variable/manrope')
  await import('../../src/index.css')
  await import('../../src/styles/motion.css')
  await import('../../src/styles/motion-tokens.css')
  await import('../../src/components/analytics/analytics.css')
  const { applyInitialAppearance } = await import('../../src/lib/useTheme')
  const { useStore } = await import('../../src/store/transactions')
  const { selectOverview, selectDataState } = await import('../../src/store/analytics')
  applyInitialAppearance()
  const say = (name: string) => (...a: unknown[]) => console.log('[действие]', name, ...a.map((x) => JSON.stringify(x)?.slice(0, 120)))
  const on = { category: say('category'), plan: say('plan'), day: say('day'), edit: say('edit'), add: say('add'), addIncome: say('addIncome'), ask: say('ask'), month: say('month') }
  const blocks = await Promise.all(
    (q.get('b') ?? 'Race').split(',').map(async (b) => {
      const mod = (await files[`../../src/components/analytics/${b}.tsx`]()) as Record<string, ComponentType<never>>
      const key = Object.keys(mod).find((k) => /Block$/.test(k))
      if (!key) throw new Error(b + ': нет экспорта …Block')
      return mod[key]
    }),
  )
  function Lab() {
    const s = useStore()
    const [key, setKey] = useState(0)
    ;(window as unknown as { replay: () => void }).replay = () => setKey((k) => k + 1)
    return (
      <LazyMotion features={domAnimation} strict>
        <div className="tab-panel">
          <div className="an-page pb-32" key={key}>
            <div className="an-aura" aria-hidden />
            {blocks.map((B, i) => createElement(B as ComponentType<Record<string, unknown>>, { key: i, o: selectOverview(s), data: selectDataState(s), period: s.period, on }))}
          </div>
        </div>
      </LazyMotion>
    )
  }
  createRoot(document.getElementById('root')!).render(<Lab />)
}
void start()
