/**
 * Катсцена входа в ранг. Разметку итога рисует RankEntry; здесь — мир вокруг неё:
 * слои-холсты, их движение и вибрация. Всё, что едет, готово до старта, а сцена
 * целиком — анимации композитора: главный поток во время полёта свободен.
 *
 *   Луна      — монета Императора вылетает из кошелька, не падает и становится Луной;
 *   Солнце    — прежняя Луна закрывает свет: затмение, «перстень», Солнце;
 *   Созвездие — Солнце уходит в точку, вокруг проступает созвездие «Кошель»;
 *   Галактика — камера отъезжает: всё это было внутри одной галактики.
 */
import { hapticSelect, hapticTap } from '../../lib/telegram'
import type { RankId } from '../../lib/ranks'
import * as art from './art'
import { Timeline, type Key } from './timeline'

export type SceneRank = Extract<RankId, 'moon' | 'sun' | 'stars' | 'galaxy'>

export interface SceneOptions {
  rank: SceneRank
  root: HTMLElement
  /** Сцена собрана и ждёт броска (только Луна). */
  onReady: () => void
  /** Поехали. */
  onPlay: () => void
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

const TINT: Record<SceneRank, string> = { moon: '#A9DFE2', sun: '#FFD56E', stars: '#8FBDFF', galaxy: '#F6C869' }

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

export function startScene({ rank, root, onReady, onPlay, onSettled, onDone }: SceneOptions): Scene {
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
  const temp: Element[] = []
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
    const c = S * 2.4
    const ring = L(body, c, c, (S - c) / 2, (S - c) / 2, art.sparks(TINT[rank]), '', 2)
    t.go(ring, [[at + 170, { o: 0, s: 0.42 }], [at + 200, { o: 1 }], [at + 620, { o: 0.8, s: 1.02 }, 'out'], [at + 1000, { o: 0, s: 1.1 }, 'soft']])
    root.querySelectorAll('.rs-in').forEach((el, i) => {
      const d = at + 740 + i * 80
      t.go(el, [[d, { o: 0, y: 22 }], [d + 520, { o: 1, y: 0 }, 'out']])
    })
    // Табличка с новым именем встаёт под ник.
    t.go($('.rs-plate'), [[at + 1240, { o: 0, y: -18, s: 1.2 }], [at + 1300, { o: 1 }], [at + 1450, { y: 0, s: 1 }, 'in']])
    t.at(at + 190, () => hapticTap('heavy'))
    t.at(at + 1450, () => hapticTap('rigid'))
    t.at(at + 1450, onSettled)
    t.at(at + FINALE - 40, end)
    skipAt = at
    onPlay()
    onHide()
  }

  /* ---------- Луна ---------- */

  const moon = async () => {
    const small = H < 480
    const purse = small ? 84 : 142
    const w = Math.max(W, 390)
    const x = (W - w) / 2
    old.style.background = 'linear-gradient(#1f1445,#3f2a70 34%,#82507f 52%,#e09a7c 68%)'
    const far = L(world, W * 1.1, H * 0.5, -W * 0.05, H * 0.51, art.roofs({ seed: 4, top: 66, jitter: 22, width: [18, 26], tones: ['#8A5C92', '#764C84', '#67407A', '#67407A'], lit: 0.2, win: 3.5 }))
    await breath()
    const mid = L(world, W * 1.15, H * 0.5, -W * 0.08, H * 0.57, art.roofs({ seed: 11, top: 92, jitter: 26, width: [36, 46], tones: ['#A57AA0', '#6F4B7E', '#8C3F56', '#D9776A'], lit: 0.4, win: 7 }))
    await breath()
    const near = L(world, W * 1.2, H * 0.4, -W * 0.1, H * 0.66, art.roofs({ seed: 31, top: 104, jitter: 24, width: [74, 92], tones: ['#3A2560', '#271745', '#1B1032', '#4C3177'], lit: 0.36, win: 12, cat: ['#120A24', '#33204F'] }))
    await breath()
    const back = L(world, w, 240, x, H - purse - 38, art.purseBack)
    const face = L(front, w, 240, x, H - purse + 2, art.purseFront)
    // Монета: две стороны и ребро из дисков — у неё есть толщина.
    const coin = L(body, S, S, 0, 0, null)
    const dip = L(coin, S, S, 0, 0, null)
    const spin = L(dip, S, S, 0, 0, null, 'transform-style:preserve-3d')
    for (let z = -3; z <= 3; z++) layer(spin, S, S, 0, 0, null, `border-radius:50%;background:${z % 2 ? '#A9651B' : '#E09A33'};transform:translateZ(${z * 1.3}px)`)
    const lit = 'backface-visibility:hidden;-webkit-backface-visibility:hidden;'
    layer(spin, S, S, 0, 0, art.coinFace, `${lit}transform:translateZ(5.2px)`, 3)
    const tail = layer(spin, S, S, 0, 0, null, `${lit}transform:rotateX(180deg) translateZ(5.2px)`)
    tail.append($('.rs-face')!.firstElementChild!.cloneNode(true))
    layer(tail, S, S, 0, 0, null, `border-radius:50%;background:${NIGHT}`)
    if (gone) return

    const z0 = 0.66
    const wy = Y(H - purse - 2)
    intro = new Timeline(ASK)
    const turn = (d: number) => `perspective(900px) rotateY(${d}deg)`
    // Знак Императора поворачивается — и это уже монета.
    intro.go(body, [[0, { y: wy - H * 0.13, s: z0 }], [760, {}], [1010, { y: wy + 8 }, 'in'], [1100, { y: wy - 7 }, 'soft'], [1200, { y: wy }, 'soft']])
    intro.go($('.rs-prev'), [[0, { tf: turn(0) }], [330, { tf: turn(0), o: 1 }], [520, { tf: turn(90) }, 'in'], [521, { tf: turn(90), o: 0 }]])
    intro.go(coin, [[519, { tf: turn(-90), o: 0 }], [520, { tf: turn(-90), o: 1 }], [760, { tf: turn(0) }, 'out']])
    intro.go(root.querySelector('.rs-ask'), [[700, { o: 0, y: 14 }], [1200, { o: 1, y: 0 }, 'out']])
    for (const el of root.querySelectorAll('.rs-in')) intro.go(el, [[0, { o: 0 }]])
    intro.go($('.rs-num'), [[0, { o: 0 }]])
    intro.go($('.rs-face'), [[0, { o: 0 }]])
    intro.go($('.rs-glow'), [[0, { o: 0 }]])
    intro.go(sky, [[0, { o: 0 }]])
    // Три шеврона над монетой — «вверх», четыре раза.
    root.querySelectorAll('.rs-toss i').forEach((el, i) => {
      const keys: Key[] = [[1300, { o: 0, y: 12, r: 45 }]]
      for (let n = 0; n < 4; n++) {
        const t = 1300 + n * 1600 + i * 140
        keys.push([t, { o: 0, y: 12 }], [t + 480, { o: 0.9, y: 0 }, 'soft'], [t + 1150, { o: 0, y: -12 }, 'soft'])
      }
      intro!.go(el, keys)
    })
    intro.at(1000, () => hapticTap('light'))
    intro.play()
    veil(420)
    onReady()

    // Остальное небо — пока человек читает приглашение.
    const sea = L(world, W, H, 0, H * 0.48, art.cloudSea, 'opacity:0', 1.5)
    await breath()
    const limb = L(world, W, H * 0.34 + 100, 0, H * 0.66 - 90, art.limb, 'opacity:0')
    world.insertBefore(limb, sea)
    await breath()
    const drift = L(world, W, H * 1.4, 0, 0, art.clouds(5, 6, W * 0.13), 'visibility:hidden', 1.5)
    await breath()
    const rush = L(front, W, H * 1.6, 0, 0, art.clouds(9, 5, W * 0.24), 'visibility:hidden', 1)
    await breath()
    const wind = L(world, W, H * 1.6, 0, 0, art.streaks, 'visibility:hidden', 1)
    const haze = L(front, W, H, 0, 0, null, 'background:linear-gradient(#DDF0F2,#8FBFCB);opacity:0')
    const rope = L(world, 3, H * 1.1, W / 2 - 1.5, cy, null, 'overflow:hidden;opacity:0')
    const thread = layer(rope, 3, H * 2.2, 0, -H * 1.1, null, 'background:repeating-linear-gradient(#FFD27A 0 9px,transparent 9px 16px);border-radius:2px')
    if (gone) return

    let tossed = false
    const toss = () => {
      if (tossed || gone) return
      tossed = true
      clearTimeout(idle)
      hapticTap('medium')
      const t = (tl = new Timeline(5250 + FINALE))
      for (const el of [drift, rush, wind]) el.style.visibility = ''
      const flip = (d: number) => `perspective(${S * 5}px) rotateX(${d}deg)`
      t.go(root.querySelector('.rs-ask'), [[0, { o: 1, y: 0 }], [260, { o: 0, y: -26 }, 'soft']])
      t.go(old, [[500, { o: 1 }], [1500, { o: 0 }]])
      t.go(far, [[0, { y: 0 }], [2000, { y: H * 0.7 }, 'in']])
      t.go(mid, [[0, { y: 0 }], [1650, { y: H * 0.72 }, 'in']])
      t.go(near, [[0, { y: 0 }], [1200, { y: H * 0.7 }, 'in']])
      for (const el of [back, face]) t.go(el, [[0, { y: 0 }], [70, { y: 5 }, 'out'], [820, { y: purse + 60 }, 'in']])
      t.go(wind, [[140, { y: -H * 1.6, o: 0.75 }], [900, { y: H }], [901, { y: -H * 1.6 }], [1900, { y: H }]])
      t.go(drift, [[450, { y: -H * 1.4 }], [1950, { y: H }, 'soft']])
      t.go(rush, [[620, { y: -H * 1.6 }], [1780, { y: H }]])
      t.go(haze, [[1050, { o: 0 }], [1430, { o: 0.96 }, 'soft'], [1640, { o: 0.96 }], [2250, { o: 0 }, 'soft']])
      t.go(sea, [[1539, { o: 0, y: -H * 0.4 }], [1540, { o: 1, y: -H * 0.4 }], [2350, { y: 0 }, 'soft'], [3650, { y: H * 0.55 }, 'io'], [3700, { o: 0 }]])
      t.go(sky, [[1539, { o: 0, y: -H * 0.13 }], [1540, { o: 1 }], [4300, { y: 0 }, 'out'], [5800, { o: 1 }], [6500, { o: 0.42 }]])
      t.go(limb, [[2600, { o: 0, y: H * 0.02 }], [3300, { o: 1, y: H * 0.05 }], [4400, { y: H * 0.13 }, 'soft'], [5650, { y: H * 0.42 }, 'io']])

      // Монета: рывок, долгий полёт, вершина. Ждёшь, что упадёт, — замирает.
      finale(t, 5250, [
        [0, { y: wy, s: z0 }],
        [560, { y: Y(H * 0.35) }, 'out'],
        [3000, { y: Y(H * 0.42) }, 'soft'],
        [3650, { y: Y(H * 0.37) }, 'soft'],
        [3980, { y: Y(H * 0.4) }, 'in'],
        [4200, { y: Y(H * 0.395) }, 'out'],
        [5100, { y: Y(H * 0.38), s: 1.3 }, 'io'],
      ])
      t.go(spin, [[0, { tf: flip(0) }], [2900, { tf: flip(2160) }, 'soft'], [4180, { tf: flip(2700) }, 'soft']])
      t.go(coin, [[4259, { o: 1 }], [4260, { o: 0 }]])
      t.go(rope, [[120, { o: 0, y: wy }], [320, { o: 0.9 }], [560, { y: Y(H * 0.35) }, 'out'], [3000, { y: Y(H * 0.42) }, 'soft'], [3650, { y: Y(H * 0.37), o: 0.9 }, 'soft'], [4000, { o: 0 }]])
      t.go(thread, [[0, { y: 0 }], [3700, { y: H * 1.08 }, 'soft']])
      t.go($('.rs-face'), [[4239, { o: 0 }], [4240, { o: 1 }]])
      // Свет по Луне: терминатор уходит вправо.
      const shade = L(body, S * 0.93, S * 0.93, S * 0.035, S * 0.035, null, 'border-radius:50%;overflow:hidden')
      const dark = layer(shade, S * 1.2, S * 1.2, -S * 0.1, -S * 0.1, null, `border-radius:50%;background:${NIGHT}`)
      body.insertBefore(shade, $('.rs-num'))
      t.go(shade, [[4239, { o: 0 }], [4240, { o: 1 }]])
      t.go(dark, [[4330, { x: 0 }], [5150, { x: S * 1.16 }, 'io']])
      t.go($('.rs-glow'), [[4400, { o: 0, s: 0.6 }], [5250, { o: 1, s: 1 }, 'soft']])
      t.at(1430, () => hapticTap('soft'))
      t.at(4200, () => hapticTap('light'))
      intro?.stop()
      intro = null
      t.play()
    }
    api.press = (on) => {
      if (tossed) return
      if (on) hapticTap('light')
      dip.style.transform = on ? 'translateY(9px) scale(.97)' : ''
    }
    api.toss = () => (ready && (intro?.time ?? 0) > 1150 ? toss() : (want = true))
    ready = true
    const wait = window.setInterval(() => {
      if (gone || tossed) return clearInterval(wait)
      if (want && (intro?.time ?? 0) > 1150) toss()
    }, 60)
    // Не заметил приглашения — монета полетит сама.
    const auto = () => {
      if (document.visibilityState === 'hidden') idle = window.setTimeout(auto, 1500)
      else api.toss()
    }
    idle = window.setTimeout(auto, ASK)
  }

  /* ---------- Солнце: затмение ---------- */

  const sun = async () => {
    const s = Math.min(1.55, (W * 0.66) / S)
    const c = (S * 0.93) / 0.38
    const o = (S - c) / 2
    const crown = L(body, c, c, o, o, art.corona, 'opacity:0', 1.5)
    body.prepend(crown)
    await breath()
    const disc = L(body, S * 0.93, S * 0.93, S * 0.035, S * 0.035, null, 'border-radius:50%;background:radial-gradient(circle at 36% 38%,#33203A 0 56%,#1E1226 56.6%);opacity:0')
    const f = S * 1.9
    const spark = L(body, f, f, S * 0.82 - f / 2, S * 0.165 - f / 2, art.flare, 'opacity:0', 1.5)
    // Первый луч разрастается в сплошной свет, а тот собирается в диск нового солнца.
    const light = L(world, 600, 600, W / 2 - 300, H * 0.37 - 300, null, 'border-radius:50%;background:#FFD56E;opacity:0')
    const cover = Math.hypot(W / 2, H * 0.63) / 296
    if (gone) return
    const y = Y(H * 0.37)
    const t = (tl = new Timeline(2350 + FINALE))
    t.go($('.rs-prev'), [[0, { o: 1 }], [1000, { o: 1 }], [1001, { o: 0 }]])
    t.go(disc, [[300, { o: 0 }], [950, { o: 1 }, 'soft'], [1650, {}], [2200, { x: -S * 0.7, y: S * 0.7, s: 0.02 }, 'io'], [2201, { o: 0 }]])
    t.go(crown, [[450, { o: 0, s: 0.72, r: -8 }], [1250, { o: 1, s: 1, r: 0 }, 'soft'], [1880, { s: 1.04, r: 4 }], [2100, { s: 0.4, r: 20 }, 'io'], [2101, { o: 0 }]])
    t.go(old, [[1900, { o: 1 }], [1901, { o: 0 }]])
    t.go(sky, [[0, { o: 0.9 }], [1650, { o: 0.9 }], [2050, { o: 0.15 }], [3400, { o: 0.42 }]])
    t.go(spark, [[1500, { o: 0, s: 0.2 }], [1700, { o: 1, s: 1 }, 'in'], [1880, { s: 1.35 }], [2020, { s: 0.05 }, 'in'], [2021, { o: 0 }]])
    t.go(light, [[1649, { o: 0, x: S * s * 0.32, y: -S * s * 0.335, s: 0.02 }], [1650, { o: 1 }], [1900, { x: 0, y: 0, s: cover }, 'in'], [1950, {}], [2340, { s: (S * 1.25) / 3 / 300 }, 'io'], [2350, { o: 0 }]])
    t.go($('.rs-face'), [[1900, { o: 0, r: -70, s: 0.9 }], [1901, { o: 1 }], [2800, { r: 0, s: 1 }, 'out']])
    t.go($('.rs-glow'), [[1700, { o: 0, s: 0.6 }], [2500, { o: 1, s: 1 }, 'soft']])
    finale(t, 2350, [[0, { y, s: 1 }], [950, { s }, 'io'], [1650, { s: s * 1.03 }], [2300, { s: 1.25 }, 'io']])
    t.at(900, () => hapticTap('soft'))
    t.at(1680, () => hapticTap('medium'))
    veil(360)
    t.play()
  }

  /* ---------- Созвездие «Кошель» ---------- */

  const constellation = async () => {
    const k = Math.min(W * 0.92, H * 0.52) / 200
    const fig = L(world, 200 * k, 200 * k, (W - 200 * k) / 2, H * 0.38 - 100 * k, null)
    const lines = art.PURSE.map((p, i) => {
      const q = i === art.PURSE.length - 1 ? art.PURSE[0] : art.PURSE[i + 1]
      return bar(fig, p, q, k)
    })
    lines.push(bar(fig, art.PURSE[art.NECK[0]], art.PURSE[art.NECK[1]], k))
    const n = 46
    const nodes = art.PURSE.map(([x, y], i) => L(fig, n, n, x * k - n / 2, y * k - n / 2, art.node, `opacity:0;scale:${i % 3 ? 0.8 : 1.1}`))
    if (gone) return
    const at0 = 900
    const step = 105
    const t = (tl = new Timeline(2950 + FINALE))
    const [px, py] = art.PURSE[0]
    const y = Y(H * 0.38)
    t.go($('.rs-prev'), [[0, { x: 0, y: 0, s: 1, o: 1 }], [120, {}], [at0, { x: ((px - 100) * k) / 1.2, y: ((py - 100) * k) / 1.2, s: 0.05 }, 'io'], [at0 + 60, { o: 0 }]])
    t.go(old, [[150, { o: 1 }], [1100, { o: 0 }]])
    t.go(sky, [[0, { o: 0.1, s: 1.5 }], [at0 + 200, { o: 0.9, s: 1.02 }, 'soft'], [2600, { s: 1 }], [4000, { o: 0.42 }]])
    lines.forEach((el, i) => {
      const a = at0 + 60 + i * step
      t.go(el, [[a, { tf: el.dataset.tf + ' scaleX(0)' }], [a + 170, { tf: el.dataset.tf + ' scaleX(1)' }, 'soft']])
      if (i < 11) t.at(a, hapticSelect)
    })
    nodes.forEach((el, i) => {
      const a = at0 - 60 + i * step
      t.go(el, [[a, { o: 0, s: 0.2 }], [a + 90, { o: 1, s: 1.5 }, 'soft'], [a + 330, { s: 0.9 }, 'soft'], [2420, {}], [2540, { s: 1.35 }, 'soft'], [2700, { s: 0.9 }, 'soft']])
    })
    // Фигура стягивается в сапфир.
    t.go(fig, [[0, { s: 1 }], [2560, {}], [2900, { s: (S * 0.6) / (110 * k), o: 1 }, 'in'], [2990, { o: 0 }]])
    t.go($('.rs-face'), [[2800, { o: 0, s: 0.4 }], [2900, { o: 1 }], [3000, { s: 1.08 }, 'soft'], [3120, { s: 1 }, 'soft']])
    t.go($('.rs-glow'), [[2800, { o: 0, s: 0.4 }], [3200, { o: 1, s: 1 }, 'out']])
    finale(t, 2950, [[0, { y, s: 1.2 }]])
    veil(360)
    t.play()
  }

  /* ---------- Галактика ---------- */

  const galaxy = async () => {
    const d = Math.min(W * 1.75, H * 1.1)
    const tilt = L(world, d, d, (W - d) / 2, H * 0.38 - d / 2, null, 'transform:rotate(-20deg) scaleY(.42)')
    const disc = L(tilt, d, d, 0, 0, art.spiral, 'opacity:0')
    await breath()
    const light = L(world, 300, 300, W / 2 - 150, H * 0.38 - 150, null, 'border-radius:50%;background:#FFF3D3;opacity:0')
    if (gone) return
    const y = Y(H * 0.38)
    const t = (tl = new Timeline(2800 + FINALE))
    // Прежний сапфир — одна из искр этой галактики.
    t.go($('.rs-prev'), [[0, { x: 0, y: 0, s: 1, o: 1 }], [100, {}], [1050, { x: W * 0.21, y: -H * 0.045, s: 0.02 }, 'io'], [1100, { o: 0 }]])
    t.go(old, [[150, { o: 1 }], [1200, { o: 0 }]])
    t.go(sky, [[0, { o: 0.9, s: 1.6 }], [1900, { s: 1 }, 'out'], [2800, { o: 0.9 }], [3900, { o: 0.42 }]])
    t.go(disc, [[250, { o: 0, s: 3.2, r: -40 }], [900, { o: 1, s: 1.5, r: 20 }, 'soft'], [1850, { s: 1, r: 75 }, 'soft'], [2700, { s: 0.2, r: 330, o: 1 }, 'in'], [2780, { o: 0 }]])
    t.go(light, [[2449, { o: 0, s: 0.05 }], [2450, { o: 1 }], [2720, { s: Math.min(W, H) / 330 }, 'in'], [2800, {}], [3100, { s: 0.3 }, 'io'], [3101, { o: 0 }]])
    t.go($('.rs-face'), [[2540, { o: 0, s: 0.1 }], [2600, { o: 1 }], [2780, { s: 1.12 }, 'soft'], [2920, { s: 1 }, 'soft']])
    t.go($('.rs-glow'), [[2600, { o: 0, s: 0.4 }], [3000, { o: 1, s: 1 }, 'out']])
    finale(t, 2800, [[0, { y, s: 1.2 }]])
    t.at(1000, () => hapticTap('soft'))
    t.at(2660, () => hapticTap('medium'))
    veil(360)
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
      if (!tl || tl.time >= skipAt) return
      tl.seek(skipAt)
      veil(320)
    },
    destroy: () => {
      gone = true
      clearTimeout(idle)
      document.removeEventListener('visibilitychange', onHide)
      intro?.stop()
      tl?.stop()
      for (const el of [...temp, sky]) el.remove()
    },
  }
  const onHide = () => {
    const off = document.visibilityState === 'hidden'
    intro?.hold(off)
    tl?.hold(off)
  }
  document.addEventListener('visibilitychange', onHide)
  void { moon, sun, stars: constellation, galaxy }[rank]()
  return api
}

/** Столько приглашение ждёт палец, дальше монета летит сама. */
const ASK = 8000
/** От удара числа до конца: знак сел, табличка встала, кнопки на месте. */
const FINALE = 1850
const NIGHT = 'rgb(8 30 40/.92)'

/** Нить созвездия между двумя звёздами: растёт от первой ко второй. */
function bar(fig: Element, [x0, y0]: art.Point, [x1, y1]: art.Point, k: number): HTMLElement {
  const dx = (x1 - x0) * k
  const dy = (y1 - y0) * k
  const len = Math.hypot(dx, dy)
  const el = layer(fig, len, 2, x0 * k, y0 * k - 1, null, 'transform-origin:0 50%;background:#8FBDFF;opacity:.8')
  el.dataset.tf = `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`
  el.style.transform = el.dataset.tf
  return el
}
