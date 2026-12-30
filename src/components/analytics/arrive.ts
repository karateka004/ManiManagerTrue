import { useEffect, useRef, type RefObject } from 'react'
import { reducedMotion } from '../../lib/motion'
import { isLowEnd } from '../../lib/perf'

/**
 * Появление рисунка — один раз, когда он въезжает в экран: блоки ниже первого экрана
 * иначе отыграли бы его за краем. Данные всё это время стоят в конечном виде; `play`
 * запускает от начала к нему (Element.animate с `fill: 'backwards'`). Срабатывает на
 * первом пикселе снизу — низ рисунка ещё за краем, и подмены не видно.
 */
export function useArrive(ref: RefObject<HTMLElement>, play: (el: HTMLElement) => void) {
  const run = useRef(play)
  run.current = play
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion() || isLowEnd() || !el.animate || !window.IntersectionObserver) return
    const io = new IntersectionObserver((list) => {
      if (!list.some((e) => e.isIntersecting)) return
      io.disconnect()
      run.current(el)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
}
