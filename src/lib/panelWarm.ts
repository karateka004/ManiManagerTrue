import { openBlocks, waiting, WARM } from './tabActive'

/**
 * Скрытую вкладку (.tab-panel[data-off], content-visibility: hidden) браузер не
 * считает вовсе — ни стилей, ни раскладки. Считаем её заранее, в простое:
 * результат браузер хранит, и свайп или нажатие показывают готовое.
 *
 * Первый расчёт — кусками. «Прогресс» целиком (970 элементов) занимал одну
 * задачу на ~125 мс под CPU ×4, и касание в этот момент ждало её. Поэтому блоки
 * экрана сначала прячем каждый по отдельности и открываем по одному в паузу.
 */

/** Сколько элементов считать за раз (4–8 мс под CPU ×4). */
const STEP = 40
/** Быстрому телефону — несколько раз подряд, пока не вышло это время, мс. */
const SLICE = 3

const CAN = typeof CSS !== 'undefined' && CSS.supports?.('content-visibility', 'hidden')

/** Панели, которые уже посчитаны или побывали на экране: им кусками незачем. */
let known = new WeakSet<HTMLElement>()

/** Сменили тему или акцент — стили считаются заново у всех: снова кусками и в простое. */
const recolor = new Set<() => void>()
const colors = () => {
  const { classList, style } = document.documentElement
  return classList.contains('dark') + style.getPropertyValue('--brand-500')
}
let painted = colors()
new MutationObserver(() => {
  if (painted === (painted = colors())) return
  known = new WeakSet()
  recolor.forEach((start) => start())
}).observe(document.documentElement, { attributeFilter: ['class', 'style'] })

const size = (el: Element) => el.getElementsByTagName('*').length + 1

/** Разбить экран на блоки: крупные — глубже, пока не станут посильными. */
function split(root: Element, out: HTMLElement[]) {
  for (const el of Array.from(root.children)) {
    if (!(el instanceof HTMLElement)) continue
    const kids = Array.from(el.children)
    // Внутрь SVG не заходим: content-visibility там не действует.
    if (size(el) > STEP && kids.length && kids.every((k) => k instanceof HTMLElement || size(k) < STEP)) split(el, out)
    else out.push(el)
  }
}

/** Чтение размера внутри скрытого поддерева заставляет браузер посчитать именно его. */
const force = (el: Element | null) => void (el as HTMLElement | null)?.offsetHeight

/** Пауза: на iOS requestIdleCallback нет — короткий таймер. */
function pause(fn: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const id = requestIdleCallback(fn, { timeout: 1000 })
    return () => cancelIdleCallback(id)
  }
  const id = setTimeout(fn, 60)
  return () => clearTimeout(id)
}

/** Держать скрытую панель посчитанной; возвращает «перестать». Показывают её через openBlocks. */
export function warmPanel(panel: HTMLElement): () => void {
  let cancel = () => {}
  /** Свайп уже показывает панель сам — не мешаем. */
  const busy = () => !panel.hasAttribute('data-off') || !!panel.style.contentVisibility

  const done = () => {
    known.add(panel)
    // Плашки сегментов и прочие замеры: теперь они ничего не стоят (ui/SegTrack).
    panel.dispatchEvent(new Event(WARM))
  }
  const step = () => {
    if (busy()) {
      openBlocks(panel)
      known.add(panel)
      return
    }
    const queue = waiting.get(panel)
    if (!queue) {
      force(panel.firstElementChild)
      done()
      return
    }
    const t = performance.now()
    while (queue.length && performance.now() - t < SLICE) {
      let el!: HTMLElement
      // Открываем пачкой, считаем один раз: каждый расчёт раскладывает и родителей.
      for (let n = 0; queue.length && (!n || n + size(queue[0]) <= STEP); ) {
        el = queue.shift()!
        n += size(el)
        el.style.contentVisibility = ''
      }
      force(el)
    }
    if (!queue.length) waiting.delete(panel)
    cancel = pause(step)
  }
  const start = () => {
    cancel()
    cancel = pause(() => {
      if (busy()) return void known.add(panel)
      if (CAN && !known.has(panel) && !waiting.has(panel)) {
        const blocks: HTMLElement[] = []
        split(panel, blocks)
        for (const el of blocks) el.style.contentVisibility = 'hidden'
        waiting.set(panel, blocks)
        force(panel.firstElementChild)
        cancel = pause(step)
      } else step()
    })
  }
  start()
  // Данные сменились, пока вкладка скрыта, — досчитать в простое, а не при показе.
  const mo = new MutationObserver(start)
  recolor.add(start)
  mo.observe(panel, { childList: true, characterData: true, subtree: true })
  return () => {
    cancel()
    mo.disconnect()
    recolor.delete(start)
    known.add(panel)
  }
}
