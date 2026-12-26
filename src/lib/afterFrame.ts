/**
 * Сделать сразу после ближайшего кадра на экране: отклик на касание уже виден, а
 * работа потяжелее идёт следом. Возвращает отмену.
 *
 * Свёрнутый мини-апп кадров не рисует, поэтому ждём не только кадр: сворачивание
 * выполняет отложенное сразу, а таймер — на крайний случай.
 */
export function afterFrame(fn: () => void): () => void {
  let done = false
  let task = 0
  const stop = () => {
    done = true
    cancelAnimationFrame(raf)
    clearTimeout(task)
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onHide)
  }
  const run = () => {
    if (done) return
    stop()
    fn()
  }
  const onHide = () => {
    if (document.visibilityState === 'hidden') run()
  }
  const raf = requestAnimationFrame(() => {
    task = window.setTimeout(run, 0)
  })
  const timer = window.setTimeout(run, 150)
  document.addEventListener('visibilitychange', onHide)
  return stop
}
