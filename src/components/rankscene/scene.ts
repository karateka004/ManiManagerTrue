/**
 * Катсцена входа в ранг. Разметку итога рисует RankEntry; здесь — мир вокруг неё,
 * движение и вибрация. Всё, что едет, нарисовано до старта.
 *
 *   Луна      — ракета Кошеля стартует с крыши, облетает Луну (flight.ts), пуск — пальцем;
 *   Солнце    — рассвет на Луне из-за Земли (sunrise.ts);
 *   Созвездие — ночь у озера, падающая звезда чертит «Кошель» (constellation.ts);
 *   Галактика — ракета проходит пояс камней к планете с кольцом (voyage.ts).
 *
 * Мир рисует один холст WebGL2 (gl.ts), знак, число и тексты — анимации композитора.
 */
import { hapticTap } from '../../lib/telegram'
import type { RankId } from '../../lib/ranks'
import * as art from './art'
import type { Stage } from './gl'
import { Timeline, type Key } from './timeline'
import type { Plan, World } from './world'

export type SceneRank = Extract<RankId, 'moon' | 'sun' | 'stars' | 'galaxy'>

export interface SceneOptions {
  rank: SceneRank
  root: HTMLElement
  /** Сцена собрана и ждёт броска (только Луна). */
  onReady: () => void
  /** Поехали. */
  onPlay: () => void
  /** «Кошель» на языке человека — на борту ракеты. */
  name: string
  /** Итог на экране — кнопки можно нажимать. */
  onSettled: () => void
  onDone: () => void
}
export interface Scene {
  press: (on: boolean) => void
  toss: () => void
  skip: () => void
  destroy: () => void
}

function layer(parent: Element, w: number, h: number, x: number, y: number, paint: art.Painter | null, css = '', dpr = 2): HTMLElement {
  const el = document.createElement(paint ? 'canvas' : 'div')
  el.className = 'rs-l'
  el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}`
  if (paint && el instanceof HTMLCanvasElement) {
    // Не плотнее экрана и не больше ~2,4 Мп на слой: планшет не должен платить сотнями мегабайт.
    const k = Math.min(dpr, window.devicePixelRatio || 1, Math.sqrt(2.4e6 / (w * h)))
    el.width = Math.ceil(w * k)
    el.height = Math.ceil(h * k)
    const c = el.getContext('2d')
    if (c) {
      c.scale(k, k)
      paint(c, w, h)
    }
  }
  parent.append(el)
  return el
}

/** Звёздное небо итога — и у сцены, и у тихого вида без неё. */
export function paintSky(root: HTMLElement): HTMLElement {
  const world = root.querySelector('.rs-world')!
  const w = root.clientWidth
  const h = root.clientHeight
  return layer(world, w, h * 1.14, 0, 0, art.stars(2, 120, 1.8), 'opacity:.42')
}

export function startScene({ rank, root, name, onReady, onPlay, onSettled, onDone }: SceneOptions): Scene {
  const $ = <T extends HTMLElement>(q: string) => root.querySelector<T>(q)
  const world = $('.rs-world')!
  const front = $('.rs-front')!
  const seat = $('.rs-seat')!
  const body = $('.rs-body')!
  const W = root.clientWidth
  const H = root.clientHeight
  const box = seat.getBoundingClientRect()
  const top = root.getBoundingClientRect().top
  const S = box.width
  /** Высота центра знака в итоге; все y ниже — от неё. */
  const cy = box.top - top + S / 2
  const Y = (v: number) => v - cy

  let gone = false
  let intro: Timeline | null = null
  let tl: Timeline | null = null
  let skipAt = 0
  let ready = false
  let want = false
  let idle = 0
  let raf = 0
  /** Отдать видеопамять холста. */
  let free = () => {}
  const temp: Element[] = []
  /** Через два кадра: первый ещё может быть долгим. */
  const raf2 = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn))
  /** Следующая задача: между рисунками слоёв браузер успевает показать кадр. Сцену уже закрыли — дальше не рисуем. */
  const breath = () => new Promise<void>((r) => setTimeout(() => gone || r(), 0))
  const L = (parent: Element, w: number, h: number, x: number, y: number, paint: art.Painter | null, css?: string, dpr?: number) => {
    const el = layer(parent, w, h, x, y, paint, css, dpr)
    temp.push(el)
    return el
  }

  const sky = paintSky(root)
  // Прежнее небо поверх нового: растает, когда мир сменится.
  const old = L(world, W, H, 0, 0, null, `background:var(--rs-old)`)
  world.append(sky)

  const end = () => {
    if (gone) return
    // Могли пропустить, пока слои ещё рисуются: недособранная сцена не продолжится.
    gone = true
    intro?.stop()
    tl?.stop()
    intro = tl = null
    cancelAnimationFrame(raf)
    free()
    for (const el of temp) el.remove()
    onDone()
  }

  // Анимация, застрявшая в скрытой вкладке, рисовала бы пустые кадры всю сцену (lib/panelRest).
  for (const a of document.getAnimations())
    if ((a.effect as KeyframeEffect | null)?.target?.closest('.tab-panel[data-off]') && a.playState !== 'paused')
      try {
        a.finish()
      } catch {
        /* бесконечная — стоит на паузе своими правилами */
      }

  /** Затемнение поверх всего: начало сцены и склейка при пропуске. */
  const veil = (ms: number) => L(front, W, H, 0, 0, null, 'background:#0B0A1A;opacity:0').animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'backwards' })

  /** Общий финал: число впечатано, знак садится на место, появляется итог. */
  const finale = (t: Timeline, at: number, path: Key[]) => {
    const big = path[path.length - 1][1]
    const s = big.s ?? 1
    t.go(body, [...path, [at + 150, { s }], [at + 200, { s: s * 0.95 }, 'out'], [at + 330, { s }, 'soft'], [at + 400, {}], [at + 960, { x: 0, y: 0, s: 1 }, 'io']])
    t.go($('.rs-num'), [[at, { o: 0, s: 2.1 }], [at + 60, { o: 1 }], [at + 190, { s: 0.92 }, 'in'], [at + 300, { s: 1.03 }, 'soft'], [at + 390, { s: 1 }, 'soft']])
    root.querySelectorAll('.rs-in').forEach((el, i) => {
      const d = at + 740 + i * 80
      t.go(el, [[d, { o: 0, y: 22 }], [d + 520, { o: 1, y: 0 }, 'out']])
    })
    // Табличка с новым именем встаёт под ник.
    t.go($('.rs-plate'), [[at + 1240, { o: 0, s: 1.24 }], [at + 1300, { o: 1 }], [at + 1450, { s: 1 }, 'in']])
    t.at(at + 190, () => hapticTap('heavy'))
    t.at(at + 1450, () => hapticTap('rigid'))
    t.at(at + 1450, onSettled)
    t.at(at + FINALE - 40, end)
    skipAt = at
    onPlay()
    onHide()
  }

  /** Холст мира. Без WebGL2 сцены нет — сразу готовый итог. */
  const open = async (): Promise<Stage | null> => {
    const { Stage } = await import('./gl')
    if (gone) return null
    const stage = Stage.make(W, H)
    if (!stage) {
      end()
      return null
    }
    const el = stage.canvas
    el.className = 'rs-l'
    el.style.cssText = 'inset:0;width:100%;height:100%'
    temp.push(el)
    free = () => stage.free()
    el.addEventListener('webglcontextlost', () => !gone && end())
    return stage
  }
  /**
   * Кадры холста. Телефон не успевает — рисуем реже точками, а не кадрами; `weak` — не тянет и так.
   * Пока в паузах дорисовываются облака и Луна (`busy`), долгие кадры — не от видеокарты: не судим.
   */
  let busy = false
  const loop = (stage: Stage, frame: () => void, weak = () => {}) => {
    let last = 0
    let slow = 0
    const paint = (now: number) => {
      if (gone) return
      raf = requestAnimationFrame(paint)
      const dt = last ? now - last : 16
      last = now
      slow = busy ? 0 : dt > 26 && dt < 1000 ? slow + (dt > 60 ? 3 : 1) : Math.max(0, slow - 0.5)
      if (slow > 9) {
        if (stage.density > 1) stage.size(Math.max(1, stage.density * 0.7))
        else if (dt > 50) weak()
        slow = 0
      }
      frame()
    }
    raf = requestAnimationFrame(paint)
  }
  /** Угол знака: лучи Солнца крутятся, Луна и звезда покачиваются (styles/rank-sign.css) — по часам самой анимации. */
  const turn: Plan['turn'] = (sign) => {
    const el = root.querySelector(`${sign} :is(.rs-spin, .rs-rock)`)
    const a = el?.getAnimations()[0]
    const d = Number(a?.effect?.getTiming().duration)
    if (!a || !d) return 0
    const p = (Number(a.currentTime) / d) % 1
    const k = 1 - Math.abs(p * 2 - 1)
    return ((el!.classList.contains('rs-spin') ? p * 360 : 9 * k * k * (3 - 2 * k) - 4) * Math.PI) / 180
  }
  /** Знак в крупном виде: масштаб и высота середины. */
  const big = 1.3
  const mid = H * 0.38

  /* ---------- Луна: полёт ---------- */

  const moon = async () => {
    old.remove()
    const { buildFlight, LIFT, TOUCH } = await import('./flight')
    const stage = await open()
    if (!stage) return
    const el = stage.canvas
    world.append(el)
    // Радиус Луны в холсте — ровно у знака ранга (22 из 48) в его крупном виде.
    const clear = (root.querySelector('.rs-ask')?.getBoundingClientRect().bottom ?? 0) - top
    const ship = await buildFlight(stage, W, H, name, (S * big * 22) / 48, clear, breath, () => turn('.rs-face'))
    if (gone) return

    let hold = 0
    let held = false
    let t: Timeline | null = null
    let asked = 0
    let poor = false

    intro = new Timeline(ASK)
    // Знак Императора уходит в ракету: десять уровней — её топливо.
    intro.go(body, [[0, { y: Y(H * 0.26), s: 0.72 }], [380, {}], [760, { y: Y(ship.nose + 10), s: 0.03 }, 'in']])
    intro.go($('.rs-prev'), [[0, { o: 1 }], [740, { o: 1 }], [760, { o: 0 }]])
    intro.go(root.querySelector('.rs-ask'), [[820, { o: 0, y: 14 }], [1300, { o: 1, y: 0 }, 'out']])
    // Не ноль: совсем прозрачное браузер не рисует, и весь итог лёг бы на первые кадры полёта.
    for (const e of root.querySelectorAll('.rs-in, .rs-num, .rs-face, .rs-glow, .rs-plate')) intro.go(e, [[0, { o: 0.004 }]])
    // Три шеврона над носом — «вверх», четыре раза.
    const room = ship.nose - clear
    root.querySelectorAll<HTMLElement>('.rs-toss i').forEach((e, i) => {
      e.style.bottom = `${H - ship.nose + 10}px`
      const keys: Key[] = [[1500, { o: 0, y: 12, r: 45 }]]
      for (let n = 0; n < 4 && room > 56; n++) {
        const s = 1500 + n * 1600 + i * 140
        keys.push([s, { o: 0, y: 12 }], [s + 480, { o: 0.9, y: 0 }, 'soft'], [s + 1150, { o: 0, y: -12 }, 'soft'])
      }
      intro!.go(e, keys)
    })
    intro.at(760, () => hapticTap('light'))
    intro.play()
    loop(
      stage,
      () => {
        hold += ((held ? 1 : 0) - hold) * 0.2
        if (intro) asked = intro.time
        ship.frame(asked, t ? t.time : null, t ? 0 : hold)
      },
      () => (poor ||= !t),
    )
    veil(420)
    onReady()
    // Облака и Луна — пока человек читает приглашение.
    busy = true
    await ship.rest()
    if (gone) return
    raf2(() => (busy = false))

    const toss = () => {
      if (t || gone) return
      clearTimeout(idle)
      if (poor) return end()
      hapticTap('medium')
      t = tl = new Timeline(TOUCH + FINALE)
      t.go(root.querySelector('.rs-ask'), [[0, { o: 1, y: 0 }], [260, { o: 0, y: -26 }, 'soft']])
      // Холст гаснет, когда Луна уже стоит знаком: под ним — небо итога.
      t.go(el, [[TOUCH + 260, { o: 1 }], [TOUCH + 1050, { o: 0 }, 'soft']])
      t.go(sky, [[TOUCH, { o: 0.42 }]])
      // Знак сменяет нарисованную Луну, когда ракета уже ушла с диска.
      t.go($('.rs-face'), [[TOUCH + 330, { o: 0 }], [TOUCH + 390, { o: 1 }]])
      t.go($('.rs-glow'), [[TOUCH - 900, { o: 0, s: 0.7 }], [TOUCH - 100, { o: 1, s: 1 }, 'soft']])
      finale(t, TOUCH, [[0, { y: Y(mid), s: big }]])
      t.at(200, () => hapticTap('light'))
      t.at(LIFT, () => hapticTap('heavy'))
      t.at(3160, () => hapticTap('soft'))
      t.at(3720, () => hapticTap('rigid'))
      t.play()
      intro?.stop()
      intro = null
    }
    api.press = (on) => {
      if (t) return
      if (on) hapticTap('light')
      held = on
    }
    api.toss = () => (ready && (intro?.time ?? 0) > 1150 ? toss() : (want = true))
    ready = true
    const wait = window.setInterval(() => {
      if (gone || t) return clearInterval(wait)
      if (want && (intro?.time ?? 0) > 1150) toss()
    }, 60)
    // Не заметил приглашения — ракета стартует сама.
    const auto = () => {
      if (document.visibilityState === 'hidden') idle = window.setTimeout(auto, 1500)
      else api.toss()
    }
    idle = window.setTimeout(auto, Math.max(0, ASK - (intro?.time ?? 0)))
  }

  /* ---------- Солнце, Созвездие, Галактика ---------- */

  const journey = async (make: (p: Plan) => Promise<World>) => {
    // Пока мир рисуется, прежний знак покачивается на прежнем небе.
    const start = H * 0.3
    const small = 0.78
    const wait = (intro = new Timeline(60000))
    const sway: Key[] = [[0, { y: Y(start), s: 0.5, o: 0 }], [320, { s: small, o: 1 }, 'out']]
    for (let i = 0; i < 20; i++) sway.push([320 + (i + 1) * 900, { y: Y(start) + (i % 2 ? 0 : 7) }, 'soft'])
    wait.go(body, sway)
    for (const e of root.querySelectorAll('.rs-in, .rs-num, .rs-face, .rs-glow, .rs-plate')) wait.go(e, [[0, { o: 0.004 }]])
    wait.go($('.rs-prev'), [[0, { o: 1 }]])
    wait.play()
    onPlay()
    onHide()
    veil(320)

    const stage = await open()
    if (!stage) return
    const el = stage.canvas
    const w = await make({ turn, g: stage, W, H, name, from: { x: W / 2, y: start, k: (S * small) / 48 }, to: { x: W / 2, y: mid, k: (S * big) / 48 }, breath })
    if (gone) return
    const at = w.touch
    const t = (tl = new Timeline(at + FINALE))
    world.append(el)
    const now = new DOMMatrixReadOnly(getComputedStyle(body).transform)
    // Прежний знак дорисован и в холсте: сперва встаёт на место, потом передаёт ему роль.
    finale(t, at, [[0, { y: now.m42, s: now.a }], [180, { y: Y(start), s: small }, 'soft'], [HAND + 60, {}], [HAND + 61, { y: Y(mid), s: big }]])
    t.go(el, [[0, { o: 0 }], [180, { o: 1 }], [at + 260, {}], [at + 1050, { o: 0 }, 'soft']])
    t.go($('.rs-prev'), [[0, { o: 1 }], [HAND, {}], [HAND + 50, { o: 0 }]])
    t.go(sky, [[at, { o: 0.42 }]])
    t.go(old, [[200, { o: 1 }], [201, { o: 0 }]])
    t.go($('.rs-face'), [[at - 90, { o: 0 }], [at - 10, { o: 1 }]])
    t.go($('.rs-glow'), [[at - 500, { o: 0, s: 0.7 }], [at - 40, { o: 1, s: 1 }, 'soft']])
    for (const [ms, kind] of w.taps) t.at(ms, () => hapticTap(kind))
    wait.stop()
    intro = null
    w.frame(0)
    loop(stage, () => w.frame(t.time))
    t.play()
  }

  const api: Scene = {
    press: () => {},
    toss: () => {},
    skip: () => {
      if (gone) return
      if (!tl) {
        // Пропуск с приглашения: полёт не нужен — сразу итог.
        clearTimeout(idle)
        if (!ready) return end()
        want = false
        if ((intro?.time ?? 0) < 1150) intro?.seek(1200)
        api.toss()
      }
      root.dataset.skipped = ''
      if (!tl || tl.time >= skipAt) return
      // До числа рукой подать — просто перематываем: чёрная склейка была бы заметнее.
      const near = skipAt - tl.time < 700
      tl.seek(skipAt)
      if (!near) veil(320)
    },
    destroy: () => {
      gone = true
      clearTimeout(idle)
      document.removeEventListener('visibilitychange', onHide)
      intro?.stop()
      tl?.stop()
      cancelAnimationFrame(raf)
      free()
      for (const el of [...temp, sky]) el.remove()
    },
  }
  const onHide = () => {
    const off = document.visibilityState === 'hidden'
    intro?.hold(off)
    tl?.hold(off)
  }
  document.addEventListener('visibilitychange', onHide)
  if (rank === 'moon') void moon()
  else
    void journey(async (p) => {
      const { build } = await (rank === 'sun' ? import('./sunrise') : rank === 'stars' ? import('./constellation') : import('./voyage'))
      return build(p)
    })
  return api
}

/** Столько приглашение ждёт палец, дальше ракета летит сама. */
const ASK = 8000
/** От удара числа до конца: знак сел, табличка встала, кнопки на месте. */
const FINALE = 1850
/** Прежний знак сменяется нарисованным в холсте. */
const HAND = 220
