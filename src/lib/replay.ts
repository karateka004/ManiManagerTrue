/**
 * Перезапустить CSS-анимацию на элементе: снять класс, дать браузеру это
 * заметить и вернуть. Для откликов, которые повторяются на одном и том же
 * элементе (тряска суммы, «толчок» при вводе, вспышка новой строки).
 *
 * Отдельно от lib/fx: его берёт стартовая Главная (CategoryList), а частицы,
 * монетки и «+N» нужны только ленивым экранам — через fx.ts весь модуль ехал
 * в стартовый чанк.
 */
export function replay(el: Element | null | undefined, cls: string) {
  if (!el) return
  // Класса ещё нет — анимация начнётся и так, без раскладки посреди обработчика.
  if (el.classList.contains(cls)) {
    el.classList.remove(cls)
    void (el as HTMLElement).offsetWidth
  }
  el.classList.add(cls)
}
