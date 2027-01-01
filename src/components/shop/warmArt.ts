import { isLowEnd } from '../../lib/perf'
import { loadCovers, loadRankSkins } from '../../lib/rankSkins'
import { GOODS_ART } from './goodsArt'

/**
 * Картинки обложек и рамок — отдельные файлы, и браузер просит их, только когда вещь впервые на экране:
 * полки Магазина открывались бы пустыми. Поэтому качаем заранее, пока человек стоит на «Прогрессе», —
 * миры «Пути», миниатюры обложек (полный размер нужен лишь надетой и примерочной), рамки, катушку и баночки, по одной за паузу.
 */
const kept = new Map<string, HTMLImageElement>()

function pictures(): string[] {
  const out = new Set<string>()
  for (const sheet of document.styleSheets) {
    const file = /(covers|skins-ranks|pg-path|Sky)-[^/]+\.css$/.exec(sheet.href ?? '')
    if (!file) continue
    for (const rule of sheet.cssRules)
      for (const m of rule.cssText.matchAll(/url\("?([^")]+\.webp)"?\)/g)) {
        if (file[1] === 'covers' && !/-s-[^/]+$/.test(m[1])) continue
        const url = new URL(m[1], sheet.href!).href
        if (!kept.has(url)) out.add(url)
      }
  }
  for (const art of Object.values(GOODS_ART)) {
    const url = new URL(art, location.href).href
    if (!kept.has(url)) out.add(url)
  }
  return [...out]
}

/** Загрузка в паузах; возвращает отмену (ушли со вкладки) — в следующий раз продолжит с того же места. */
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
    img.onload = img.onerror = () => idle(next)
    img.src = url
    kept.set(url, img)
  }
  // «Путь» — первым: его плитка на этом же экране.
  void Promise.all([import('../../styles/pg-path.css').catch(() => {}), loadCovers(), loadRankSkins()]).then(() =>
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
