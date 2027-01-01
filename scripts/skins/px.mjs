/* Пиксельные миры легендарных обложек: движок «Итогов года» (src/components/year/px) → webp.
   node --import ./worker/scripts/ts-resolve.mjs scripts/skins/px.mjs newyear [--draft]   (без имён — все)
   Сцена — scripts/skins/pixel/<id>.mjs, поле W×H = 270×168, (0,0) — левый ВЕРХ:
     export function scene({ W, H, Stage, layer, … }) { return { base(g), a?, b? } }   (в аргументе — всё из core.ts, kit.ts и things.ts)
   base(g) рисует кадр на Stage g (paints → base/draw/lamp…; resolve зовёт запекатель).
   Слои движения a и b: { kind: 'diff', draw(g) } — в файл идут только точки, которые отличаются от base (проявляется прозрачностью:
   окна, огни, блики); { kind: 'free', draw(g) } — рисуется на пустом, пустое прозрачно (едет transform: снег, облака, корабль).
   Плитки «Прогресса» — имя tiles/<id>: сцена scripts/skins/tiles/<id>.mjs, поле 270×80, в src/assets/skins/tiles/<id>.webp, -a, -b, -c
   (слоёв до трёх, миниатюры нет).
   Новогодние мелочи — имя festive/<id>: сцена scripts/skins/festive/<id>.mjs, своё поле (export const W, H), прозрачное дно, рисуют точкой set().
   Подарки адвента — имя gifts/<id>: сцена scripts/skins/gifts/<id>.mjs, своё поле (export const W, H), пустое в base прозрачно;
   кадры в ряд (титулы, вещи, коробка и крышка), общие краски — gifts/_kit.mjs.
   Чистовик: src/assets/skins/cards/<id>.webp, -s.webp (миниатюра), -a.webp, -b.webp. Черновик — scripts/skins/.draft/cards/*.png. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import * as core from '../../src/components/year/px/core.ts'
import * as kit from '../../src/components/year/px/kit.ts'
import * as things from '../../src/components/year/px/things.ts'
const { chromium } = createRequire(import.meta.url)('playwright')
const dir = path.dirname(fileURLToPath(import.meta.url))
const draft = process.argv.includes('--draft')
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const all = (d, pre) => fs.readdirSync(path.join(dir, d)).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => pre + f.slice(0, -4))
const list = names.length ? names : [...all('pixel', ''), ...all('tiles', 'tiles/'), ...all('festive', 'festive/'), ...all('gifts', 'gifts/'), ...all('path', 'path/')]
const made = []
// Новогодние мелочи: поле своё, дно прозрачное, слои — { '': рисуй(set), 0: … }, set(x, y, '#rrggbb', плотность = 1).
const tiny = (W, H, draw) => {
  const px = new Uint8ClampedArray(W * H * 4)
  draw((x, y, hex, a = 1) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    const i = (y * W + x) * 4, n = parseInt(hex.slice(1), 16), was = px[i + 3] / 255, out = a + was * (1 - a)
    ;[n >> 16, (n >> 8) & 255, n & 255].forEach((c, k) => { px[i + k] = (c * a + px[i + k] * was * (1 - a)) / out })
    px[i + 3] = out * 255
  })
  return px
}
const b = await chromium.launch()
const page = await b.newPage()
for (const name of list) {
  const own = name.startsWith('festive/'), road = name.startsWith('path/'), gift = name.startsWith('gifts/') || road, tile = name.startsWith('tiles/'), id = name.split('/').pop(), Z = road ? 1 : 4, kind = own ? 'festive' : road ? 'path' : gift ? 'gifts' : tile ? 'tiles' : 'cards'
  const out = draft ? path.join(dir, '.draft', kind) : path.join(dir, '../../src/assets/skins', kind)
  fs.mkdirSync(out, { recursive: true })
  const { scene, scenes, W = 270, H = tile ? 80 : 168 } = await import((own ? './festive/' : road ? './path/' : gift ? './gifts/' : tile ? './tiles/' : './pixel/') + id + '.mjs')
  const s = scenes ? {} : scene({ ...core, ...kit, ...things, W, H })
  const files = {}
  if (own) for (const [k, draw] of Object.entries(s)) files[k && '-' + k] = { px: tiny(W, H, draw) }
  const shot = (draw) => { const g = new core.Stage(W, H); draw(g); g.resolve(); return g }
  if (scenes) for (const [k, one] of Object.entries(scenes())) files[k] = { px: tiny(one.W, one.H, one.draw), W: one.W, H: one.H, own: k }
  const base = own || scenes ? null : shot(s.base)
  if (base) files[''] = { px: gift ? base.rgba.map((v, i) => (base.px[i] ? v : 0)) : base.rgba, thumb: !tile && !gift }
  for (const k of ['a', 'b', 'c']) {
    if (own || scenes || !s[k]) continue
    const g = shot(s[k].draw)
    files['-' + k] = { px: g.rgba.map((v, i) => ((s[k].kind !== 'diff' ? g.px[i] : v !== base.rgba[i]) ? v : 0)) }
  }
  for (const [suf, f] of Object.entries(files)) {
    const r = await page.evaluate(async ({ px, W, H, Z, thumb, draft }) => {
      const u = Uint8Array.from(atob(px), (c) => c.charCodeAt(0))
      const c1 = new OffscreenCanvas(W, H); c1.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(u.buffer), W, H), 0, 0)
      const c2 = new OffscreenCanvas(W * Z, H * Z), g = c2.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c1, 0, 0, W * Z, H * Z)
      const enc = async (c, o) => { const a = new Uint8Array(await (await c.convertToBlob(o)).arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s) }
      const res = { '.webp': await enc(c2, { type: 'image/webp', quality: 1 }) } // качество 1 — без потерь
      if (draft) res['.png'] = await enc(c2, { type: 'image/png' })
      else if (thumb) { const t = new OffscreenCanvas(504, 314), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c2, 0, 0, 504, 314); res['-s.webp'] = await enc(t, { type: 'image/webp', quality: 0.8 }) }
      return res
    }, { px: Buffer.from(f.px.buffer, f.px.byteOffset, f.px.byteLength).toString('base64'), W: f.W ?? W, H: f.H ?? H, Z, thumb: f.thumb, draft })
    const to = f.own ?? id + suf
    for (const [e, v] of Object.entries(r)) { fs.writeFileSync(path.join(out, to + e), Buffer.from(v, 'base64')); if (e === '.webp') made.push(path.join(out, to + e)); console.log(to + e, (v.length * 0.75 / 1024).toFixed(1), 'КБ') }
  }
}
await b.close()
if (!draft) console.log(spawnSync('python', [path.join(dir, 'pack.py'), ...made], { encoding: 'utf8' }).stdout || 'pack.py не сработал: нужен Python с Pillow, слои останутся тяжёлыми')
