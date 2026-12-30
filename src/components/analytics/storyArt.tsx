/**
 * Экраны «Итогов месяца»: рисунки и вёрстка. Ведёт их MonthStory.tsx.
 *
 * Правила сцены: данные стоят в DOM сразу в конечном виде, анимация (monthstory.css)
 * приходит к нему; двигаются только transform и opacity. Предмет с data-seed —
 * «зерно»: из него вырастает следующий экран (значение — его цвет).
 */
import type { CSSProperties, ReactNode } from 'react'
import type { MonthFact } from '../../lib/insight-lab'
import { CategoryIcon } from '../icons/CategoryIcon'

/** Размер сцены (px вёрстки) и поля. */
export interface Box {
  w: number
  h: number
  pad: number
}
export type Of<K extends MonthFact['kind']> = Extract<MonthFact, { kind: K }>

/** Краски экрана: верх, середина, низ. Верх и низ — цвета шапки и нижней полосы Telegram, середина — цвет волны перехода. */
export type Tone = readonly [top: string, mid: string, low: string]

export const hex = (v: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(v.trim())
  const n = m ? parseInt(m[1], 16) : 0x8a968f
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const mix = (a: string, b: string, t: number) => {
  const x = hex(a)
  const y = hex(b)
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(' ')})`
}
const lum = (v: string) => {
  const [r, g, b] = hex(v).map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const DARK = '#1C0A24'
/** Текст на цвете категории: белый или почти чёрный — что контрастнее. */
const inkOn = (c: string) => (1.05 / (lum(c) + 0.05) > (lum(c) + 0.05) / (lum(DARK) + 0.05) ? '#fff' : DARK)

const rnd = (seed: number) => {
  let s = seed % 2147483647 || 7
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/* ---------- Текст по ширине ---------- */

let pen: CanvasRenderingContext2D | null = null
/** Ширина строки жирным кеглем 100 px (межбуквенный −0,035em учтён). */
export function wide(text: string): number {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return text.length * 58
  pen.font = '800 100px "Manrope Variable", Manrope, system-ui, sans-serif'
  return pen.measureText(text).width - text.length * 3.5
}
/** Кегль, при котором строка влезает в `room`, не крупнее `max`. */
export const fit = (text: string, room: number, max: number) => Math.min(max, Math.floor((room / Math.max(1, wide(text))) * 97))
/** То же для суммы: цифры табличные, каждая шириной с ноль. */
export const fitSum = (text: string, room: number, max: number) => fit(text.replace(/\d/g, '0'), room, max)
/** Предлоги и союзы не остаются в конце строки. */
export const glue = (s: string) => s.replace(/(^|\s)(\p{L}{1,2})\s/gu, '$1$2\u00A0')

/** Число, которое набегает: ленты цифр докручиваются до своей. Готовое число — обычный текст ленты в покое. */
export function Roll({ text, at = 0.35, size, className = '' }: { text: string; at?: number; size: number; className?: string }) {
  let k = 0
  return (
    <span className={`ms-roll ms-in ${className}`} style={{ fontSize: size, animationDelay: `${at}s` }} aria-hidden>
      {[...text].map((ch, i) => {
        if (ch < '0' || ch > '9') return <span key={i}>{ch}</span>
        const d = +ch
        // Крутятся от нуля: чем младше разряд, тем больше оборотов.
        const turns = d + 10 * (1 + Math.min(2, k++ >> 1))
        let strip = ''
        for (let n = d - turns; n <= d; n++) strip += (((n % 10) + 10) % 10) + (n < d ? '\n' : '')
        return (
          <span key={i} className="ms-d">
            <span className="ms-ph">{ch}</span>
            <span className="ms-strip" style={{ '--n': turns, animationDelay: `${at + k * 0.035}s` } as CSSProperties}>
              {strip}
            </span>
          </span>
        )
      })}
    </span>
  )
}

/** Слово, буквы которого встают из-за строки. */
export function Word({ text, size, at = 0.1 }: { text: string; size: number; at?: number }) {
  return (
    <span className="ms-word" style={{ fontSize: size }} aria-hidden>
      {[...text].map((ch, i) => (
        <span key={i} style={{ animationDelay: `${at + i * 0.032}s` }}>
          {ch}
        </span>
      ))}
    </span>
  )
}

/** Строка, которая приходит снизу. */
export function Line({ children, size, at = 0.2, className = '', style }: { children: ReactNode; size: number; at?: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={`ms-line ${className}`} style={{ fontSize: size, animationDelay: `${at}s`, ...style }}>
      {children}
    </span>
  )
}

/* ---------- Монеты ---------- */

export function Coin({ x, y, r, sign, turn = 0, at, seed, cls = '', from }: { x: number; y: number; r: number; sign: string; turn?: number; at: number; seed?: boolean; cls?: string; from?: [number, number] }) {
  return (
    <span
      className={`ms-at ${cls}`}
      data-seed={seed ? '#FFC73F' : undefined}
      style={{ left: x - r, top: y - r, width: r * 2, height: r * 2, animationDelay: `${at}s`, ...(from && { '--dx': `${(from[0] - x).toFixed(1)}px`, '--dy': `${(from[1] - y).toFixed(1)}px` }) } as CSSProperties}
    >
      {/* Кегль — с шагом в полпикселя: у каждой монеты горки свой радиус, и на каждый новый
          кегль браузер заводит шрифт заново — 72 монеты стоили четверти секунды при открытии. */}
      <i className="ms-coin" style={{ fontSize: Math.round(r * 2) / 2, transform: `rotate(${turn}deg)` }}>
        <b style={sign.length > 1 ? { fontSize: `${1.5 / (sign.length + 0.6)}em` } : undefined}>{sign}</b>
      </i>
    </span>
  )
}

const MAX_COINS = 72

interface Spot {
  x: number
  y: number
  r: number
  turn: number
}
/** Горка: монета за покупку. Каждая ложится в самую низкую ямку — на две соседние или на пол, ближе к середине. */
function heap({ w, h }: Box, count: number): Spot[] {
  const n = Math.max(1, Math.min(MAX_COINS, count))
  const r0 = Math.max(14, Math.min(w * 0.16, Math.sqrt((w * h * 0.27) / (Math.PI * n))))
  const next = rnd(n * 31 + 5)
  const put: Spot[] = []
  const floor = h + r0 * 0.25
  for (let i = 0; i < n; i++) {
    const r = r0 * (0.9 + next() * 0.2)
    const spots: [number, number][] = []
    if (!put.length) spots.push([w * 0.52, floor - r])
    put.forEach((p, a) => {
      // Рядом на полу.
      const dy = floor - r - p.y
      const reach = p.r + r
      if (Math.abs(dy) < reach) for (const side of [-1, 1]) spots.push([p.x + side * Math.sqrt(reach * reach - dy * dy), floor - r])
      // Сверху на двух.
      for (let b = a + 1; b < put.length; b++) {
        const q = put[b]
        const dx = q.x - p.x
        const ey = q.y - p.y
        const gap = Math.sqrt(dx * dx + ey * ey)
        const rb = q.r + r
        if (gap > reach + rb || gap < 1) continue
        const along = (reach * reach - rb * rb + gap * gap) / (2 * gap)
        const off = Math.sqrt(Math.max(0, reach * reach - along * along))
        for (const side of [-1, 1]) {
          const y = p.y + (ey * along + side * dx * off) / gap
          if (y < Math.max(p.y, q.y)) spots.push([p.x + (dx * along - side * ey * off) / gap, y])
        }
      }
    })
    let best: [number, number] = [w / 2, floor - r]
    let low = -1e9
    for (const [x, y] of spots) {
      if (x < r * 0.2 || x > w - r * 0.2) continue
      const score = y - Math.abs(x - w * 0.56) * 0.95
      if (score > low && put.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > (p.r + r - 0.6) ** 2)) {
        low = score
        best = [x, y]
      }
    }
    put.push({ x: best[0], y: best[1], r, turn: next() * 60 - 30 })
  }
  return put
}

export function TotalArt({ box, count, sign }: { box: Box; count: number; sign: string }) {
  const coins = heap(box, count)
  const from = box.h < 640 ? 326 : Math.max(372, box.h * 0.42)
  // Верхняя монета вырастает в следующий экран.
  let top = 0
  coins.forEach((c, i) => c.y < coins[top].y && (top = i))
  return (
    <>
      {coins.map((c, i) => (
        // Монеты сыплются из самой суммы: она набегает — горка растёт.
        <Coin key={i} {...c} sign={sign} seed={i === top} at={0.44 + (i / coins.length) * 0.66} cls="ms-fall" from={[box.w * 0.44 + (c.x - box.w * 0.44) * 0.55, from]} />
      ))}
    </>
  )
}

/* ---------- Два столба ---------- */

export function ChangeArt({
  box,
  now,
  prev,
  driver,
  labels,
}: {
  box: Box
  now: number
  prev: number
  driver: { color: string; icon: string; delta: number } | null
  labels: { prev: string; prevSum: string; now: string; nowSum: string; who: string; whoSum: string }
}) {
  const { w, h, pad } = box
  const gap = 14
  const cw = (w - pad * 2 - gap) / 2
  const max = Math.max(now, prev, 1)
  const H = Math.min(h * 0.57, h - 306)
  const hp = Math.max(104, (prev / max) * H)
  const hn = Math.max(104, (now / max) * H)
  const up = hn >= hp
  const cut = driver ? Math.min(Math.abs(driver.delta) / max * H, up ? hn - 100 : Math.max(0, hp - hn)) : 0
  const tail = H
  const x2 = pad + cw + gap
  const fs = Math.min(fit(labels.nowSum, cw - 36, 27), fit(labels.prevSum, cw - 36, 27))
  const ball = Math.min(58, h * 0.075)
  const onTop = up ? hn : hn + cut
  return (
    <>
      <div className="ms-at ms-pillar is-old ms-rise" style={{ left: pad, top: h - hp, width: cw, height: hp + tail, animationDelay: '.3s' }}>
        <Label name={labels.prev} sum={labels.prevSum} size={fs} tail={tail} />
      </div>
      {!up && cut > 6 && <div className="ms-at ms-ghost ms-in" style={{ left: x2, top: h - hn - cut, width: cw, height: cut + 60, borderColor: driver!.color, animationDelay: '1.05s' }} />}
      {/* Виновник: его прибавка ложится на столб сверху. */}
      {up && cut > 0 && (
        <div
          className="ms-at ms-pillar ms-land"
          style={{ left: x2, top: h - hn, width: cw, height: cut + 80, animationDelay: '.85s', background: `linear-gradient(100deg, ${mix(driver!.color, '#ffffff', 0.34)}, ${driver!.color} 55%, ${mix(driver!.color, '#000000', 0.14)})` }}
        />
      )}
      <div
        className={`ms-at ms-pillar ${up && cut ? 'ms-bear' : 'ms-pass'}`}
        style={{ '--hold': `${(hn - hp).toFixed(1)}px`, left: x2, top: h - hn + (up ? cut : 0), width: cw, height: hn - (up ? cut : 0) + tail, animationDelay: '.38s' } as CSSProperties}
      >
        <Label name={labels.now} sum={labels.nowSum} size={fs} tail={tail} />
      </div>
      {driver && (
        <div className="ms-at ms-who ms-in" style={{ left: x2, width: cw, bottom: onTop + ball + 12, animationDelay: '1.35s' }}>
          <b style={{ fontSize: fit(labels.who, cw, 19) }}>{labels.who}</b>
          <b style={{ fontSize: fit(labels.whoSum, cw, 19) }}>{labels.whoSum}</b>
        </div>
      )}
      <Ball
        x={x2 + cw / 2}
        y={h - onTop - ball / 2 + 2}
        d={ball}
        color={driver?.color ?? '#FFC73F'}
        at={1.12}
        seed
        cls="ms-fall"
      >
        {driver && <CategoryIcon id={driver.icon} size={ball * 0.46} color={inkOn(driver.color)} />}
      </Ball>
    </>
  )
}

/** Подпись столба — у подножия: сумма относится ко всему столбу, вместе с прибавкой. */
function Label({ name, sum, size, tail }: { name: string; sum: string; size: number; tail: number }) {
  return (
    <span className="ms-label" style={{ bottom: `calc(var(--safe-bottom, 0px) + ${tail + 26}px)` }}>
      <span style={{ fontSize: Math.min(17, size * 0.8) }}>{name}</span>
      <b style={{ fontSize: size }}>{sum}</b>
    </span>
  )
}

/** Матовый шар. */
export function Ball({ x, y, d, color, at, seed, cls = 'ms-pop', children }: { x: number; y: number; d: number; color: string; at: number; seed?: boolean; cls?: string; children?: ReactNode }) {
  return (
    <span className={`ms-at ${cls}`} data-seed={seed ? color : undefined} style={{ left: x - d / 2, top: y - d / 2, width: d, height: d, animationDelay: `${at}s` }}>
      <span
        className="ms-ball"
        style={{ background: `radial-gradient(circle at 34% 26%, ${mix(color, '#ffffff', 0.5)}, ${color} 52%, ${mix(color, '#000000', 0.2)})` }}
      >
        {children}
      </span>
    </span>
  )
}

/* ---------- Пласты категорий ---------- */

const CREST = [
  [30, -14, 40, 6],
  [2, 40, -16, 26],
  [28, -6, 34, 0],
  [6, 34, -10, 22],
]
const crest = (w: number, i: number, tail: number) => {
  const [a, b, c, d] = CREST[i % CREST.length]
  return `M0 ${a}C${w * 0.3} ${b} ${w * 0.62} ${c} ${w} ${d}V${tail}H0Z`
}

export function TopArt({ box, from, list }: { box: Box; from: number; list: { name: string; sum: string; color: string; icon: string; amount: number }[] }) {
  const { w, h, pad } = box
  const room = h - from
  const least = h < 640 ? 62 : 84
  // Высота — по сумме, но не ниже строки; лишнее забираем у высоких.
  const total = list.reduce((a, c) => a + c.amount, 0) || 1
  let hs = list.map((c) => Math.max(least, (c.amount / total) * room))
  for (let i = 0; i < 4; i++) {
    const over = hs.reduce((a, v) => a + v, 0) - room
    const spare = hs.reduce((a, v) => a + v - least, 0) || 1
    hs = hs.map((v) => v - (over * (v - least)) / spare)
  }
  let y = from
  return (
    <>
      <Ball x={w * 0.77} y={from + 2} d={Math.min(108, w * 0.27)} color="#FFE3B8" at={0.75} seed cls="ms-dawn" />
      {list.map((c, i) => {
        const top = y
        y += hs[i]
        const tall = hs[i] > 118
        const ink = inkOn(c.color)
        const inner = w - pad * 2
        const big = Math.min([44, 34, 28, 26][i] ?? 26, hs[i] * 0.34)
        // Крупный значок — где ему есть место рядом с текстом.
        const taken = (Math.max(wide(c.name), wide(c.sum)) * big) / 100
        const mark = tall ? Math.min(136, hs[i] * 0.72, inner - taken - 4) : 0
        const row = Math.min(fit(c.name + '   ' + c.sum, inner - 14, big), big)
        return (
          <div key={i} className="ms-at ms-layer" style={{ left: 0, top, width: w, height: h - top + 90, color: ink, animationDelay: `${0.32 + i * 0.13}s` }}>
            <svg width={w} height={h - top + 90} aria-hidden>
              <defs>
                <linearGradient id={`ms-l${i}`} x1="0" y1="0" x2=".25" y2="1">
                  <stop offset="0" stopColor={mix(c.color, '#ffffff', 0.16)} />
                  <stop offset=".45" stopColor={c.color} />
                  <stop offset="1" stopColor={mix(c.color, '#2a0830', 0.3)} />
                </linearGradient>
              </defs>
              <path d={crest(w, i, h)} transform="translate(0 -11)" fill="#1c0420" opacity=".1" />
              <path d={crest(w, i, h)} transform="translate(0 -5)" fill="#1c0420" opacity=".16" />
              <path d={crest(w, i, h)} fill={`url(#ms-l${i})`} />
            </svg>
            {mark > 56 && (
              <span className="ms-mark" style={{ right: pad - 12, top: Math.min(40, hs[i] * 0.2) }}>
                <CategoryIcon id={c.icon} size={mark} strokeWidth={1.6} />
              </span>
            )}
            {tall ? (
              <span className="ms-strat" style={{ left: pad, right: pad, top: Math.min(48, hs[i] * 0.3) }}>
                <b style={{ fontSize: fit(c.name, inner * 0.94, big) }}>{c.name}</b>
                <b style={{ fontSize: fit(c.sum, inner * 0.94, big) }}>{c.sum}</b>
              </span>
            ) : (
              <span className="ms-strat is-row" style={{ left: pad, right: pad, top: hs[i] * 0.5 - row * 0.3, fontSize: row }}>
                <b>{c.name}</b>
                <b>{c.sum}</b>
              </span>
            )}
          </div>
        )
      })}
    </>
  )
}

/* ---------- Чек ---------- */

export function BiggestArt({ box, color, icon, name, sum, day }: { box: Box; color: string; icon: string; name: string; sum: string; day: { n: string; month: string } }) {
  const { w, h } = box
  const pw = Math.min(328, w - 56)
  const low = h < 640
  const inner = pw - (low ? 44 : 56)
  const next = rnd(name.length * 97 + sum.length * 13 + 3)
  const bars: ReactNode[] = []
  for (let x = 0; x < inner - 4; ) {
    const b = 1.5 + Math.floor(next() * 3) * 1.5
    bars.push(<rect key={x} x={x} width={b} height={60} />)
    x += b + 2 + Math.floor(next() * 3) * 1.6
  }
  const teeth = Math.round(pw / 13)
  const size = name.length > 34 ? 22 : name.length > 16 ? 27 : fit(name, inner, low ? 34 : 44)
  return (
    <div className="ms-printer" style={{ width: pw + 36 }}>
      <div className="ms-slot ms-in" style={{ animationDelay: '.34s' }} />
      <div className="ms-feed">
        <div className="ms-paper" style={{ width: pw }}>
          <div className="ms-paper-in" style={{ height: low ? 268 : Math.min(430, h * 0.485), padding: low ? '24px 22px 10px' : '40px 28px 14px' }}>
            <CategoryIcon id={icon} size={low ? 44 : 88} strokeWidth={low ? 2 : 1.7} color={mix(color, '#2a1a10', 0.24)} />
            <span className="ms-paper-row">
              <span className="ms-paper-name" style={{ fontSize: size }}>
                {name}
              </span>
            </span>
            <span className="ms-paper-sum" style={{ fontSize: fit(sum, inner, low ? 44 : 60) }}>
              {sum}
            </span>
            <svg width={inner} height={low ? 26 : 42} fill="#2B2118" className="shrink-0" aria-hidden>
              {bars}
            </svg>
          </div>
          <svg className="ms-teeth" width={pw} height="10" viewBox={`0 0 ${teeth * 2} 2`} preserveAspectRatio="none" aria-hidden>
            <path d={`M0 0${Array.from({ length: teeth }, (_, i) => `L${i * 2 + 1} 2L${i * 2 + 2} 0`).join('')}Z`} fill="#FBF3E4" />
          </svg>
        </div>
      </div>
      <span className="ms-sticker ms-stamp" data-seed="#FF8A3C" style={{ animationDelay: '1.2s' }}>
        <b>{day.n}</b>
        <span>{day.month}</span>
      </span>
    </div>
  )
}

/* ---------- Привычка: шеренга до горизонта ---------- */

type Thing = 'cup' | 'taxi' | 'metro' | 'bag' | 'bowl' | 'mug' | 'ticket' | 'pills' | 'box' | 'token'

const WORDS: [Thing, RegExp][] = [
  ['cup', /коф|капуч|латте|раф|эспресс|coffee|latte|starbucks|чай|tea/i],
  ['taxi', /такси|uber|убер|bolt|болт|каршер|taxi|cab|бензин|заправ|парков/i],
  ['metro', /метро|автобус|трамва|проезд|электрич|поезд|metro|subway|bus|train/i],
  ['mug', /бар|пиво|паб|вино|beer|pub|bar\b|wine/i],
  ['bowl', /обед|ланч|ужин|завтрак|суш|пицц|бургер|шаурм|столов|кафе|ресторан|lunch|dinner|sushi|pizza|burger/i],
  ['bag', /продукт|рынок|пят[её]роч|магнит|перекр[её]ст|вкусвилл|лента|ашан|дикси|супермаркет|хлеб|фрукт|grocer|market|food/i],
  ['ticket', /кино|концерт|театр|билет|music|cinema|movie|concert/i],
  ['pills', /аптек|лекарств|витамин|pharma/i],
  ['box', /озон|ozon|wildberries|вайлдберриз|\bwb\b|доставк|amazon|посылк/i],
]
const BY_CAT: Record<string, Thing> = { cafe: 'bowl', food: 'bag', transport: 'metro', car: 'taxi', health: 'pills', fun: 'ticket', gift: 'box' }

export const thingOf = (title: string, categoryId: string): Thing => WORDS.find(([, re]) => re.test(title))?.[0] ?? BY_CAT[categoryId] ?? 'token'

/** Предмет в квадрате 120 × 120, стоит на нижней кромке. */
export function Thing({ kind, color, icon, size }: { kind: Thing; color: string; icon: string; size: number }) {
  if (kind === 'token')
    return (
      <span className="ms-ball" style={{ width: size, height: size, background: `radial-gradient(circle at 34% 26%, ${mix(color, '#ffffff', 0.5)}, ${color} 52%, ${mix(color, '#000000', 0.2)})` }}>
        <CategoryIcon id={icon} size={size * 0.46} color={inkOn(color)} />
      </span>
    )
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <use href={`#ms-t-${kind}`} />
    </svg>
  )
}

/** Рисунки предметов — один раз на сцену, шеренга ссылается на них. */
export function ThingDefs() {
  return (
    <svg width="0" height="0" className="ms-defs" aria-hidden>
      <defs>
        <linearGradient id="ms-g-paper" x1="0" x2="1">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset=".55" stopColor="#FFEFD6" />
          <stop offset="1" stopColor="#E3BE95" />
        </linearGradient>
        <linearGradient id="ms-g-brown" x1="0" x2="1">
          <stop offset="0" stopColor="#8A4B2B" />
          <stop offset=".5" stopColor="#6E351C" />
          <stop offset="1" stopColor="#45190B" />
        </linearGradient>
        <linearGradient id="ms-g-gold" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#FFE07A" />
          <stop offset="1" stopColor="#F5A81C" />
        </linearGradient>
        <linearGradient id="ms-g-glass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#BFE6F5" />
          <stop offset="1" stopColor="#4C88B8" />
        </linearGradient>
        <linearGradient id="ms-g-red" x1="0" x2="1">
          <stop offset="0" stopColor="#FF8C78" />
          <stop offset="1" stopColor="#C8382F" />
        </linearGradient>
        <linearGradient id="ms-g-mint" x1="0" x2="1">
          <stop offset="0" stopColor="#C9F2DF" />
          <stop offset="1" stopColor="#4FA98A" />
        </linearGradient>
        <linearGradient id="ms-g-kraft" x1="0" x2="1">
          <stop offset="0" stopColor="#F0CB95" />
          <stop offset="1" stopColor="#BD8145" />
        </linearGradient>
        <clipPath id="ms-c-cup">
          <path d="M31 30h58l-6.600 82a8 8 0 0 1-8 7H45.600a8 8 0 0 1-8-7z" />
        </clipPath>
      </defs>
      <g id="ms-t-cup">
        <path d="M31 28h58l-6.700 84a8 8 0 0 1-8 7H45.700a8 8 0 0 1-8-7z" fill="url(#ms-g-paper)" />
        <g clipPath="url(#ms-c-cup)">
          <path d="M28 52Q60 60 92 52V88Q60 96 28 88z" fill="url(#ms-g-brown)" />
          <path d="M40 28l5 91" stroke="#fff" strokeWidth="5" opacity=".28" />
        </g>
        <ellipse cx="60" cy="73" rx="8.500" ry="11" fill="#FFE9CC" transform="rotate(24 60 73)" />
        <path d="M56 63.500c6 5 1 11 8 18.500" stroke="#6E351C" strokeWidth="2.600" fill="none" strokeLinecap="round" />
        <rect x="25" y="16" width="70" height="14" rx="6" fill="url(#ms-g-brown)" />
        <path d="M33 16l3-8a5 5 0 0 1 4.700-3.300h38.600A5 5 0 0 1 84 8l3 8z" fill="#7E4125" />
        <rect x="30" y="18.500" width="26" height="3" rx="1.500" fill="#fff" opacity=".3" />
      </g>
      <g id="ms-t-taxi">
        <rect x="48" y="24" width="24" height="12" rx="4" fill="#FFF6DE" />
        <path d="M52 30h4m4 0h4m4 0h2" stroke="#2A2230" strokeWidth="4" />
        <path d="M22 66l9-24a10 10 0 0 1 9.400-6.500h39.200A10 10 0 0 1 89 42l9 24z" fill="#F7B62B" />
        <path d="M31 62l7-17a5 5 0 0 1 4.600-3H57v20zM63 62V42h14.400a5 5 0 0 1 4.600 3l7 17z" fill="url(#ms-g-glass)" />
        <path d="M14 74a12 12 0 0 1 12-12h68a12 12 0 0 1 12 12v22a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8z" fill="url(#ms-g-gold)" />
        <path d="M14 82h92v8H14z" fill="#FFF6DE" />
        <path d="M14 86H106" stroke="#2A2230" strokeWidth="8" strokeDasharray="7 7" />
        <circle cx="23" cy="73" r="4.500" fill="#FFFBE8" />
        <circle cx="97" cy="73" r="4.500" fill="#FF7A5C" />
        <g fill="#2A2230">
          <circle cx="36" cy="105" r="13" />
          <circle cx="84" cy="105" r="13" />
        </g>
        <circle cx="36" cy="105" r="5.500" fill="#D9D2C6" />
        <circle cx="84" cy="105" r="5.500" fill="#D9D2C6" />
      </g>
      <g id="ms-t-metro">
        <path d="M22 34A28 28 0 0 1 50 6h20a28 28 0 0 1 28 28v62a14 14 0 0 1-14 14H36a14 14 0 0 1-14-14z" fill="url(#ms-g-glass)" />
        <path d="M22 72h76v24a14 14 0 0 1-14 14H36a14 14 0 0 1-14-14z" fill="#2C5F96" />
        <rect x="32" y="28" width="56" height="36" rx="10" fill="#1E2C49" />
        <path d="M38 34h18L42 60h-4a2 2 0 0 1-2-2V36a2 2 0 0 1 2-2z" fill="#fff" opacity=".22" />
        <rect x="46" y="14" width="28" height="8" rx="4" fill="#FFD45E" />
        <circle cx="38" cy="88" r="7" fill="#FFF3C4" />
        <circle cx="82" cy="88" r="7" fill="#FFF3C4" />
        <path d="M22 74h76" stroke="#FF8C6B" strokeWidth="5" />
        <path d="M32 119h12M76 119h12" stroke="#1E2C49" strokeWidth="6" strokeLinecap="round" transform="translate(0 -5)" />
      </g>
      <g id="ms-t-bag">
        <path d="M70 44C66 24 74 8 84 5c7 6 6 26-2 40z" fill="#E7A24B" />
        <path d="M76 26l7-3m-7 12l8-3" stroke="#B8702A" strokeWidth="3" strokeLinecap="round" />
        <path d="M44 48C30 40 28 22 34 12c12 2 20 16 20 34z" fill="#7CC97F" />
        <path d="M54 48c-6-14 0-28 9-33 7 10 5 24-1 33z" fill="#58AE66" />
        <circle cx="42" cy="44" r="11" fill="url(#ms-g-red)" />
        <path d="M24 42h72l5 70a7 7 0 0 1-7 7H26a7 7 0 0 1-7-7z" fill="url(#ms-g-kraft)" />
        <path d="M24 42h10l-3 77h-5a7 7 0 0 1-7-7z" fill="#fff" opacity=".25" />
        <path d="M44 62a16 16 0 0 0 32 0" fill="none" stroke="#7E4A20" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g id="ms-t-bowl">
        <path d="M88 60L112 14M78 60L98 10" stroke="#8A4B2B" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="60" cy="62" rx="48" ry="15" fill="#FFF3DC" />
        <path d="M22 60c6-16 18-9 24-13s16-7 24 1 22 0 28 12-70 12-76 0z" fill="#FFD27A" />
        <circle cx="46" cy="55" r="9" fill="#fff" />
        <circle cx="46" cy="55" r="4.500" fill="#F7A928" />
        <path d="M64 52c6-6 16-4 18 4-6 5-15 3-18-4z" fill="#6FBF73" />
        <path d="M12 62h96c0 26-14 44-30 49v3a5 5 0 0 1-5 5H47a5 5 0 0 1-5-5v-3C26 106 12 88 12 62z" fill="url(#ms-g-red)" />
        <path d="M12 62c12 7 84 7 96 0" stroke="#FFE3D6" strokeWidth="4" fill="none" />
        <path d="M22 74c2 14 9 24 16 29" stroke="#fff" strokeWidth="5" opacity=".3" strokeLinecap="round" fill="none" />
      </g>
      <g id="ms-t-mug">
        <path d="M80 48h12a14 14 0 0 1 14 14v18a14 14 0 0 1-14 14H80" fill="none" stroke="#F6E4C2" strokeWidth="9" />
        <path d="M22 34h60v76a9 9 0 0 1-9 9H31a9 9 0 0 1-9-9z" fill="url(#ms-g-gold)" />
        <path d="M34 50v54M52 50v54M70 50v54" stroke="#FFF3C4" strokeWidth="6" strokeLinecap="round" opacity=".55" />
        <path d="M16 34a12 12 0 0 1 12-14 16 16 0 0 1 28-6 14 14 0 0 1 24 8 11 11 0 0 1 5 21c-3 5-10 5-13 1-2 12-12 11-13 1-6 5-14 5-18-1-8 5-22 4-25-10z" fill="#FFFBF0" />
      </g>
      <g id="ms-t-ticket">
        <g transform="rotate(-14 60 70)">
          <path d="M20 36h80a5 5 0 0 1 5 5v12a10 10 0 0 0 0 20v12a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5V73a10 10 0 0 0 0-20V41a5 5 0 0 1 5-5z" fill="url(#ms-g-kraft)" />
        </g>
        <g transform="rotate(8 60 76)">
          <path d="M20 52h80a5 5 0 0 1 5 5v12a10 10 0 0 0 0 20v12a5 5 0 0 1-5 5H20a5 5 0 0 1-5-5V89a10 10 0 0 0 0-20V57a5 5 0 0 1 5-5z" fill="url(#ms-g-red)" />
          <path d="M78 56v46" stroke="#FFE3D6" strokeWidth="3" strokeDasharray="5 5" />
          <path d="M48 64l4.700 9.500 10.500 1.500-7.600 7.400 1.800 10.400-9.400-4.900-9.400 4.900 1.800-10.400-7.600-7.400 10.500-1.500z" fill="#FFE9CC" />
        </g>
      </g>
      <g id="ms-t-pills">
        <path d="M30 40h60v70a9 9 0 0 1-9 9H39a9 9 0 0 1-9-9z" fill="url(#ms-g-mint)" />
        <rect x="24" y="12" width="72" height="26" rx="7" fill="url(#ms-g-paper)" />
        <path d="M36 14v22M48 14v22M60 14v22M72 14v22M84 14v22" stroke="#D9B58C" strokeWidth="3" />
        <rect x="30" y="56" width="60" height="42" fill="#FFFBF0" />
        <path d="M60 64v26M47 77h26" stroke="#E4574B" strokeWidth="9" strokeLinecap="round" />
      </g>
      <g id="ms-t-box">
        <path d="M14 46l46-18 46 18v52l-46 20-46-20z" fill="#C98D4F" />
        <path d="M14 46l46 19v53l-46-20z" fill="url(#ms-g-kraft)" />
        <path d="M60 65l46-19v52l-46 20z" fill="#B0733A" />
        <path d="M14 46l46-18 46 18-46 19z" fill="#F6D9AC" />
        <path d="M34 38l46 18v18l12-5V51L46 33z" fill="#FF8C6B" />
      </g>
    </svg>
  )
}

export function HabitArt({ box, from, count, kind, color, icon }: { box: Box; from: number; count: number; kind: Thing; color: string; icon: string }) {
  const { w, h } = box
  const n = Math.max(2, Math.min(40, count))
  const horizon = from + 8
  const front = h - Math.max(16, h * 0.03)
  const deep = Math.min(5 + Math.max(0, n - 14) * 0.08, 1 + (n - 1) * 0.42)
  const step = (deep - 1) / (n - 1)
  const size = Math.min(w * 0.47, h * 0.25)
  const line = []
  for (let i = n - 1; i >= 0; i--) {
    const z = 1 + i * step
    // Дорожка петляет и сходится к точке на горизонте.
    const sway = Math.asin(Math.sin((i / (n - 1)) * Math.min(6.9, n * 0.9) - 1.15)) * 0.55
    const x = w * 0.5 + (sway * w * 0.4) / z ** 0.36
    const y = horizon + (front - horizon) / z ** 1.05
    const d = size / z ** 0.92
    line.push(
      <span key={i} className="ms-at ms-hop" data-seed={i === 0 ? '#FFE3C2' : undefined} style={{ left: x - d / 2, top: y - d, width: d, height: d, animationDelay: `${0.34 + (i / n) * 0.85}s` }}>
        <i className="ms-foot" />
        <Thing kind={kind} color={color} icon={icon} size={d} />
      </span>,
    )
  }
  return (
    <>
      <span className="ms-floor ms-in" style={{ top: horizon - h * 0.16, height: h * 0.42, animationDelay: '.4s' }} />
      {line}
    </>
  )
}

/* ---------- Дни без трат ---------- */

/** `keys` — сами дни без трат (0…of−1); null — известно только число. */
export function FreeArt({ box, from, of, first, keys, count }: { box: Box; from: number; of: number; first: number; keys: Set<number> | null; count: number }) {
  const { w, h, pad } = box
  const rows = Math.ceil((of + (keys ? first : 0)) / 7)
  const cell = Math.min((w - pad * 2 + 8) / 7, (h * 0.52) / rows)
  const x0 = (w - cell * 7) / 2
  let k = 0
  let last = -1
  for (let i = 0; i < of; i++) if (keys ? keys.has(i) : i < count) last = i
  return (
    <>
      {Array.from({ length: of }, (_, i) => {
        const p = i + (keys ? first : 0)
        const free = keys ? keys.has(i) : i < count
        const cx = x0 + (p % 7) * cell + cell / 2
        const cy = from + Math.floor(p / 7) * cell + cell / 2
        const at = 0.3 + (i / of) * 0.3
        return (
          <span key={i}>
            <span className="ms-at ms-day ms-in" style={{ left: cx - cell * 0.35, top: cy - cell * 0.35, width: cell * 0.7, height: cell * 0.7, fontSize: cell * 0.3, animationDelay: `${at}s` }}>
              {keys && !free ? i + 1 : ''}
            </span>
            {free && (
              <span className="ms-at ms-pop" data-seed={i === last ? '#D9FFF0' : undefined} style={{ left: cx - cell * 0.47, top: cy - cell * 0.47, width: cell * 0.94, height: cell * 0.94, animationDelay: `${0.7 + k++ * (0.6 / Math.max(6, count))}s` }}>
                <span className="ms-ball is-moon" style={{ fontSize: cell * 0.38 }}>
                  {keys ? i + 1 : ''}
                </span>
              </span>
            )}
          </span>
        )
      })}
    </>
  )
}

/* ---------- Бюджет: налито по край ---------- */

export function BudgetArt({ box, budget, spent, line, sum }: { box: Box; budget: number; spent: number; line: string; sum: string }) {
  const { w, h, pad } = box
  const room = h * 0.6
  const max = Math.max(budget, spent) || 1
  const yLine = h - (budget / max) * room
  const level = h - Math.max(0.12, spent / max) * room
  const wave = (a: number) => {
    let d = `M0 ${a}`
    for (let i = 0; i < 4; i++) d += `q${w / 4} ${i % 2 ? a * 2 : -a * 2} ${w / 2} 0`
    return d + `V${h}H0Z`
  }
  const over = spent > budget
  const size = fitSum(sum, w - pad * 2, h < 640 ? 54 : 72)
  // Уложился — вода морская, перелилось — тёплая. Красного «плохо» нет.
  const juice = over ? ['#FF9C6E', '#D2413F', '#BE2456', '#7F1257'] : ['#62E0C4', '#0C8274', '#0B6A80', '#123C78']
  return (
    <>
      <span className="ms-at ms-fill" style={{ left: 0, top: level, width: w, height: h + 40 }}>
        <svg className="ms-wave is-back" width={w * 2} height={h} aria-hidden>
          <path d={wave(9)} fill={juice[0]} />
        </svg>
        <svg className="ms-wave" width={w * 2} height={h} aria-hidden>
          <defs>
            <linearGradient id="ms-juice" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={juice[1]} />
              <stop offset=".3" stopColor={juice[2]} />
              <stop offset=".7" stopColor={juice[3]} />
            </linearGradient>
          </defs>
          <path d={wave(7)} fill="url(#ms-juice)" transform="translate(0 6)" />
        </svg>
      </span>
      <span className="ms-at ms-limit ms-in" style={{ left: 0, width: w, top: yLine, animationDelay: '.3s' }}>
        <b style={over ? { top: 9, bottom: 'auto' } : undefined}>{line}</b>
      </span>
      <Roll text={sum} size={size} at={0.55} className="ms-at ms-sum" />
      {[
        [0.2, 0.3, 30],
        [0.31, 0.47, 14],
        [0.78, 0.4, 20],
        [0.86, 0.22, 44],
      ].map(([x, y, d], i) => (
        <span key={i} className="ms-at ms-bubble" data-seed={i === 3 ? juice[0] : undefined} style={{ background: `${juice[0]}66`, left: w * x, top: level + 40 + (h - level - 60) * y, width: d, height: d, animationDelay: `${0.7 + i * 0.12}s` }} />
      ))}
    </>
  )
}

/* ---------- Финал: все на поклон ---------- */

export function FinalArt({ box, coin, sign, hills, habit, hasReceipt }: { box: Box; coin: number; sign: string; hills: string[]; habit: { kind: Thing; color: string; icon: string } | null; hasReceipt: boolean }) {
  const { w, h } = box
  const ground = h - Math.max(128, h * 0.17)
  const tones = [...hills, '#E29CC3', '#9B7EDE', '#F4A261'].slice(0, 3)
  const d = Math.min(w * 0.62, h * 0.32) * (0.52 + 0.48 * Math.sqrt(Math.max(0, Math.min(1, coin))))
  const top = ground - h * 0.24
  const s = Math.min(112, h * 0.135)
  return (
    <>
      <span className="ms-rays ms-in" style={{ left: w * 0.5, top: top - d * 0.22, animationDelay: '.5s' }} />
      <Coin x={w * 0.5} y={top - d * 0.2} r={d / 2} sign={sign} turn={-8} at={0.35} cls="ms-dawn" />
      {tones.map((c, i) => {
        const y = top + i * h * 0.075
        return (
          <span key={i} className="ms-at ms-layer" style={{ left: 0, top: y, width: w, height: h - y + 90, animationDelay: `${0.3 + i * 0.1}s` }}>
            <svg width={w} height={h - y + 90} aria-hidden>
              <defs>
                <linearGradient id={`ms-f${i}`} x1="0" x2=".2" y1="0" y2="1">
                  <stop offset="0" stopColor={mix(c, '#ffffff', 0.12)} />
                  <stop offset=".5" stopColor={mix(c, '#2a1050', 0.25)} />
                </linearGradient>
              </defs>
              <path d={crest(w, i + 1, h)} transform="translate(0 -8)" fill="#14083a" opacity=".16" />
              <path d={crest(w, i + 1, h)} fill={`url(#ms-f${i})`} />
            </svg>
          </span>
        )
      })}
      <span className="ms-at ms-hop" style={{ left: w * 0.1, top: ground - s * 0.95, width: s, height: s, animationDelay: '.95s' }}>
        <i className="ms-foot" />
        {[0, 1, 2].map((i) => (
          <Coin key={i} x={s * [0.28, 0.72, 0.5][i]} y={s * [0.74, 0.76, 0.36][i]} r={s * 0.25} sign={sign} turn={[-12, 14, 4][i]} at={0} cls="" />
        ))}
      </span>
      {hasReceipt && (
        <span className="ms-at ms-hop" style={{ left: w * 0.5 - s * 0.36, top: ground - s * 1.06, width: s * 0.72, height: s, animationDelay: '1.07s' }}>
          <i className="ms-foot" />
          <svg width={s * 0.72} height={s} viewBox="0 0 72 100" aria-hidden>
            <path d="M6 4h60v92l-7.500-6-7.500 6-7.500-6-7.500 6-7.500-6-7.500 6-7.500-6-7.500 6z" fill="#FBF3E4" />
            <path d="M56 4h10v92l-7.500-6-2.500 2z" fill="#D9C7AC" opacity=".6" />
            <path d="M16 20h28M16 32h38M16 44h20" stroke="#2B2118" strokeWidth="5" strokeLinecap="round" opacity=".75" />
            <path d="M16 62h38" stroke="#E4574B" strokeWidth="10" strokeLinecap="round" />
          </svg>
        </span>
      )}
      {habit && (
        <span className="ms-at ms-hop" style={{ left: w * 0.9 - s, top: ground - s * 0.98, width: s, height: s, animationDelay: '1.19s' }}>
          <i className="ms-foot" />
          <Thing {...habit} size={s} />
        </span>
      )}
      <svg className="ms-at ms-shore" style={{ left: 0, top: ground - 22 }} width={w} height={h - ground + 70} aria-hidden>
        <path d={`M0 20C${w * 0.3} 4 ${w * 0.7} 30 ${w} 10V${h}H0Z`} fill="#1A1048" />
      </svg>
    </>
  )
}
