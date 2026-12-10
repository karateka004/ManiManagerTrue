/**
 * Свежая сборка без ручного «Обновить страницу».
 *
 * ЗАЧЕМ. Telegram держит свёрнутый мини-апп в памяти сутками, а открытую
 * страницу браузер сам не перечитывает: человек продолжает сидеть на сборке
 * недельной давности и не видит ни правок, ни исправлений (так и вышло с первой
 * же правкой по отзыву — «у меня не работает»). `lazyRetry` спасал только от
 * пропавших чанков, а не от устаревшего экрана.
 *
 * КАК. Изредка (при запуске и при возврате в приложение, не чаще раза в 10 минут)
 * читаем свой же `index.html` мимо кэша и сравниваем имя главного чанка с тем,
 * что загружен. Оно другое — вышла новая сборка, перезагружаемся.
 *
 * КОГДА МОЖНО. Только в момент, когда человек ничего не делает и ничего не
 * потеряет: приложение только что вернули на экран (или только что открыли) и
 * экрана ещё не касались, шторок нет, обучение не идёт, фокуса в поле нет. Иначе
 * запоминаем и ждём следующего возврата. На одну новую сборку — одна попытка за
 * сеанс (`koshel:updTried`): отдала сеть старый index — не зацикливаемся.
 *
 * Данные целы: стор и облако сбрасываются на диск по `pagehide`, перезагрузка его
 * вызывает. Модуль — ленивый чанк, грузится в простое (main.tsx), только в сборке
 * для прода.
 */
const FLAG = 'koshel:updTried'
const MIN_GAP_MS = 10 * 60_000
const BUNDLE_RE = /<script[^>]+type="module"[^>]+src="[^"]*assets\/(index-[\w-]+\.js)"/

function currentBundle(): string | null {
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')?.getAttribute('src')
  return src?.match(/index-[\w-]+\.js/)?.[0] ?? null
}

async function latestBundle(): Promise<string | null> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    const res = await fetch(`${location.pathname}?v=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal }).finally(() =>
      clearTimeout(timer),
    )
    if (!res.ok) return null
    return (await res.text()).match(BUNDLE_RE)?.[1] ?? null
  } catch {
    return null
  }
}

const tried = (): string | null => {
  try {
    return sessionStorage.getItem(FLAG)
  } catch {
    // Без sessionStorage защиты от зацикливания нет — не перезагружаемся вовсе.
    return '*'
  }
}

/** Человек сейчас ничего не делает и ничего не потеряет. */
function quiet(): boolean {
  if (document.hidden) return false
  if (document.body.hasAttribute('data-touring')) return false
  if (document.querySelector('[aria-modal="true"]')) return false
  const a = document.activeElement
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || (a as HTMLElement).isContentEditable)) return false
  return true
}

export function startUpdateCheck(): void {
  const mine = currentBundle()
  if (!mine) return

  let lastCheck = 0
  /** Новая сборка, которую ещё не применили. */
  let pending: string | null = null
  /** Экрана касались с момента запуска или последнего возврата. Модуль приходит чуть позже старта — спросим у браузера. */
  let touched = !!(navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation?.hasBeenActive
  const touch = () => {
    touched = true
  }
  document.addEventListener('pointerdown', touch, { capture: true, passive: true })
  document.addEventListener('keydown', touch, { capture: true, passive: true })

  const apply = () => {
    if (!pending || touched || !quiet()) return
    const was = tried()
    if (was === '*' || was === pending) return
    try {
      sessionStorage.setItem(FLAG, pending)
    } catch {
      return
    }
    location.reload()
  }

  const check = async () => {
    if (pending) return apply()
    if (Date.now() - lastCheck < MIN_GAP_MS) return
    lastCheck = Date.now()
    const latest = await latestBundle()
    if (!latest || latest === mine) return
    pending = latest
    apply()
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return
    touched = false
    void check()
  })
  void check()
}
