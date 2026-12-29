import { whenIdle } from './idle'
import { WARM } from './tabActive'

/**
 * Держать анимации скрытой вкладки в покое. Возвращает «перестать».
 *
 * Вкладка под content-visibility: hidden стилей не пересчитывает, поэтому её
 * анимация, доиграв, не может закончиться: браузер просит кадр за кадром. Из-за
 * прогретых соседних вкладок главный поток рисовал 60 пустых кадров в секунду на
 * неподвижной Главной и Аналитике. Разовые анимации (появление, рост полос,
 * переходы) сразу доводим до конца — их итог и есть обычный вид. Повторяющиеся
 * (снег, блёстки, блики) стоят на паузе правилами `.tab-panel[data-off]` в
 * styles/ и пойдут, когда вкладку покажут.
 *
 * Слушаем начало анимаций, а не ждём одного момента: вкладка дорисовывается и
 * после прогрева — отложенные виджеты, плашка переключателя.
 */
export function keepPanelAtRest(panel: HTMLElement): () => void {
  if (!panel.getAnimations) return () => {}
  let cancel = () => {}
  const settle = () => {
    // Панель уже показывают (нажатие или палец ведёт соседнюю) — не трогаем.
    if (!panel.hasAttribute('data-off') || panel.style.contentVisibility) return
    for (const a of panel.getAnimations({ subtree: true })) {
      if (a.playState === 'paused') continue
      try {
        a.finish()
      } catch {
        /* бесконечная без правила паузы — пусть идёт, как шла */
      }
    }
  }
  const soon = () => {
    cancel()
    cancel = whenIdle(settle)
  }
  soon()
  panel.addEventListener('animationstart', soon)
  // Прогрев считает панель кусками уже после первого раза: анимации появляются с ними.
  panel.addEventListener(WARM, soon)
  panel.addEventListener('transitionrun', soon)
  return () => {
    cancel()
    panel.removeEventListener('animationstart', soon)
    panel.removeEventListener(WARM, soon)
    panel.removeEventListener('transitionrun', soon)
  }
}
