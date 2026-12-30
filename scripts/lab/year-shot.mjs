/**
 * Кадры «Итогов года» без браузера: сцены — чистые функции времени, PNG пишет Node.
 *
 *   node --import ./worker/scripts/ts-resolve.mjs scripts/lab/year-shot.mjs tower out.png --t 0.6,2,4.4,7 [--w 234 --h 506 --z 3] [--case big|mid|small]
 *
 * Несколько моментов — лента кадров в одной картинке. --time — сколько стоит кадр.
 */
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { Stage, layer, sprite } from '../../src/components/year/px/core.ts'
import { SAMPLES } from './year-data.mjs'

const [name, file, ...rest] = process.argv.slice(2)
const opt = (k, d) => (rest.includes('--' + k) ? rest[rest.indexOf('--' + k) + 1] : d)
const W = +opt('w', 234)
const H = +opt('h', 506)
const Z = +opt('z', 2)
const times = String(opt('t', '5')).split(',').map(Number)
const crop = opt('crop', '')?.split(',').map(Number)

export function png(w, h, rgba, path) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) {
    let o = y * (w * 3 + 1) + 1
    for (let x = 0; x < w; x++) {
      const c = rgba[y * w + x]
      raw[o++] = c & 255
      raw[o++] = (c >> 8) & 255
      raw[o++] = (c >> 16) & 255
    }
  }
  const crcT = png.t ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n })
  const chunk = (type, data) => {
    const b = Buffer.concat([Buffer.from(type), data])
    let c = 0xffffffff
    for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8)
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const end = Buffer.alloc(4); end.writeUInt32BE((c ^ 0xffffffff) >>> 0)
    return Buffer.concat([len, b, end])
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}

const { build } = await import('./year-scenes.mjs')
const g = new Stage(W, H)
const t0 = performance.now()
const gen = build(name, W, H, SAMPLES[opt('case', 'big')])
let step
let slow = 0
for (;;) {
  const a = performance.now()
  step = gen.next()
  slow = Math.max(slow, performance.now() - a)
  if (step.done) break
}
const scene = step.value
console.log(`${name}: собрано за ${(performance.now() - t0).toFixed(0)} мс, самый долгий кусок ${slow.toFixed(0)}`)

if (rest.includes('--time')) {
  for (let i = 0; i < 40; i++) scene.frame(g, i / 30)
  const a = performance.now()
  const N = 150
  for (let i = 0; i < N; i++) scene.frame(g, 2 + i / 30)
  console.log(`кадр ${((performance.now() - a) / N).toFixed(2)} мс`)
}

const [cx, cy, cwid, chei] = crop?.length === 4 ? crop : [0, 0, W, H]
const gap = 4
const outW = (cwid * Z + gap) * times.length - gap
const buf = new Uint32Array(outW * chei * Z).fill(0xff303030)
times.forEach((t, i) => {
  scene.frame(g, t)
  for (let y = 0; y < chei * Z; y++)
    for (let x = 0; x < cwid * Z; x++) buf[y * outW + i * (cwid * Z + gap) + x] = g.rgba[(cy + ((y / Z) | 0)) * W + cx + ((x / Z) | 0)]
})
png(outW, chei * Z, buf, file)
void layer
void sprite
