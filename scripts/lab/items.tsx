// Стенд вещей Магазина: npx vite --port 5199 → /scripts/lab/items.html?s=cards|thumbs|frames|titles
// only=sun,moon — часть набора; theme=light; still — без движения. Разметка карты — та же, что у BalanceCard.
import { createRoot } from 'react-dom/client'
// @ts-expect-error — обычный JS
import { init } from './seed.js'

const q = new URLSearchParams(location.search)
localStorage.clear()
init({ now: '2026-12-22T19:30:00', theme: q.get('theme') ?? 'dark', lang: 'ru', months: 2, only: 0, period: { mode: 'month', anchor: '2026-12-22' } })

async function start() {
  await import('@fontsource-variable/manrope')
  await import('../../src/index.css')
  await import('../../src/styles/motion.css')
  await import('../../src/styles/motion-tokens.css')
  await import('../../src/styles/skins.css')
  await import('../../src/styles/pg-shop.css')
  const { applyInitialAppearance } = await import('../../src/lib/useTheme')
  const { REWARDS } = await import('../../src/lib/rewards')
  const { heroSkinClass } = await import('../../src/lib/useHeroSkin')
  const { Avatar } = await import('../../src/components/Avatar')
  const { Plaque } = await import('../../src/components/shop/Plaque')
  const { BigPlaque } = await import('../../src/components/shop/Goods')
  const { translate } = await import('../../src/lib/i18n')
  await import('../../src/lib/dict/items')
  applyInitialAppearance()
  const s = q.get('s') ?? 'cards'
  const only = q.get('only')?.split(',')
  const kind = { cards: 'card', thumbs: 'card', frames: 'frame', titles: 'title' }[s]!
  const list = REWARDS.filter((r) => r.kind === kind && r.id !== 'frame_none' && (!only || only.includes(r.id.replace(/^[a-z]+_/, ''))))
  const Hero = ({ id, big = '27', cents = ',81' }: { id: string; big?: string; cents?: string }) => (
    <div className={`hero-surface relative overflow-hidden rounded-4xl px-6 py-5 ${heroSkinClass(id)}`}>
      <div className="relative">
        <div className="caption text-white/70">Баланс за период</div>
        <div className="mt-1 text-display-lg text-white"><span className="tabular">{big}<span className="opacity-80 text-[0.6em]">{cents}</span> <span className="opacity-60 text-[0.6em]">€</span></span></div>
        <div className="mt-4 flex">
          <div className="pr-4"><div className="caption text-white/65">Доходы</div><div className="tabular text-sm font-bold text-white">+ 2.550,12 €</div></div>
          <div className="border-l border-white/20 px-4"><div className="caption text-white/65">Расходы</div><div className="tabular text-sm font-bold text-white">− 2.522,31 €</div></div>
        </div>
      </div>
    </div>
  )
  const name = (id: string) => translate('ru', 'reward.' + id + '.name')
  const Cell = ({ r }: { r: (typeof list)[number] }) => {
    const cap = <div className="mt-1.5 text-[12px] text-ink-muted">{r.id} · {name(r.id)} · {r.rarity}</div>
    if (s === 'cards') return <div style={{ width: 358 }} data-cell={r.id}><Hero id={r.id} />{cap}</div>
    if (s === 'thumbs') return <div style={{ width: 166 }} data-cell={r.id}><div aria-hidden className={`hero-surface rounded-2xl ${heroSkinClass(r.id)}`} style={{ height: 104, ['--cs' as string]: '.5px' }} />{cap}</div>
    if (s === 'frames') return <div style={{ width: 200 }} data-cell={r.id}><div className="flex items-end gap-3"><Avatar size={136} frameId={r.id} /><Avatar size={44} frameId={r.id} /></div>{cap}</div>
    return <div style={{ width: 250 }} data-cell={r.id}><div className="shop-velvet shop-stage"><BigPlaque reward={r} /></div><Plaque reward={r} />{cap}</div>
  }
  createRoot(document.getElementById('root')!).render(
    <div style={{ padding: 16, display: 'flex', flexWrap: 'wrap', gap: 20, width: +(q.get('w') ?? 1180) }}>{list.map((r) => <Cell key={r.id} r={r} />)}</div>,
  )
}
void start()
