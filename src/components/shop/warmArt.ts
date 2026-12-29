import { isLowEnd } from '../../lib/perf'
import { loadCovers, loadRankSkins } from '../../lib/rankSkins'

/**
 * Рисунки обложек и рамок — SVG внутри CSS. Браузер разбирает каждый отдельным документом,
 * когда рисунок впервые понадобился: первый кадр Магазина ждал их десяток (CPU ×4 — 60 мс).
 * Поэтому разбираем заранее, пока человек стоит на «Прогрессе», — по одному за паузу.
 * Ссылки держим: пока картинка жива, CSS берёт её же, а не разбирает заново.
 */
const kept = new Map<string, HTMLImageElement>()

function pictures(): string[] {
  const out = new Set<string>()
  for (const sheet of document.styleSheets) {
    if (!/(covers|skins-ranks)-[^/]+\.css$/.test(sheet.href ?? '')) continue
    for (const rule of sheet.cssRules) for (const m of rule.cssText.matchAll(/url\("(data:image\/svg[^"]+)"\)/g)) if (!kept.has(m[1])) out.add(m[1])
  }
  return [...out]
}

/** Разбор в паузах; возвращает отмену (ушли со вкладки) — в следующий раз продолжит с того же места. */
export function warmArt(): () => void {
  if (isLowEnd()) return () => {}
  let off = false
  let left: string[] = []
  // На iOS requestIdleCallback нет — короткий таймер.
  const idle = (fn: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn) : setTimeout(fn, 60))
  const next = () => {
    const url = off ? undefined : left.shift()
    if (!url) return
    const img = new Image()
    img.src = url
    kept.set(url, img)
    idle(next)
  }
  void Promise.all([loadCovers(), loadRankSkins()]).then(() =>
    idle(() => {
      if (off) return
      left = pictures()
      next()
    }),
  )
  return () => {
    off = true
  }
}
