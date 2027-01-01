/* Рендер обложек и рамок Магазина: шейдер-трассировка в системном Chrome (нужна видеокарта) → webp.
   node scripts/skins/bake.cjs cards/onyx frames/gold   — начисто, в src/assets/skins/
   node scripts/skins/bake.cjs --draft cards/onyx       — быстро и мелко, в --out <папка> (по умолчанию scripts/skins/.draft)
   node scripts/skins/bake.cjs --all                    — всё. Ключи: --spp 96, --tiles 6, --png (рядом png для просмотра)
   Сцена: vec4 render(vec2 uv) — линейный цвет и прозрачность, uv (0,0) — левый низ. Первая строка файла:
   //!pt — подключить трассировку пути (pt.glsl); //!lights — второй свет (uLight = 1) отдельным файлом <id>-b.webp;
   //!gray — серая картинка с прозрачностью для окраски цветом акцента; //!q 80 — качество; //!spp 200; //!alpha;
   //!lift 0a1430 — чем подкрасить тени, чтобы тёмный край карты был цвета вещи, а не чёрной дырой.
   Третий вид — goods/<id> (катушка, баночки): всегда с прозрачностью, свой холст — //!size 348 372; //!use goods/_jar — вставить общий кусок.
   Второй проход (uLight = 1) ложится поверх первого в том же файле: //!over — готовый sRGB-цвет с прозрачностью (стекло);
   //!tint 0.5 — освещённость неокрашенной вещи, пишется только белым и чёрным: ярче 0.5 — блик, темнее — тень (нить: цвет под ней кладёт CSS).
   Вещи дожимает Pillow (Chrome жмёт прозрачность вдвое хуже; нет Python — остаётся файл Chrome): //!q — цвет, //!aq 80 — прозрачность */
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process')
const { chromium } = require('playwright')
const dir = __dirname, root = path.join(dir, '../..')
const argv = process.argv.slice(2)
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv.splice(i, 2)[1] }
const flag = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? false : !!argv.splice(i, 1) }
const draft = flag('draft'), png = flag('png') || draft, all = flag('all')
const outDir = opt('out', draft ? path.join(dir, '.draft') : path.join(root, 'src/assets/skins'))
const sppArg = +opt('spp', 0), tiles = +opt('tiles', 6)
const rd = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
const names = all ? ['cards', 'frames', 'goods'].flatMap((d) => fs.readdirSync(path.join(dir, d)).filter((f) => f.endsWith('.glsl') && !f.startsWith('_')).map((f) => `${d}/${f.slice(0, -5)}`)) : argv
/** webp из png через Pillow; null — Python не нашёлся. */
const squeeze = (buf, q, aq) => {
  const code = 'import sys,io;from PIL import Image;b=io.BytesIO();Image.open(io.BytesIO(sys.stdin.buffer.read())).save(b,"WEBP",quality=int(sys.argv[1]),alpha_quality=int(sys.argv[2]),method=6);sys.stdout.buffer.write(b.getvalue())'
  const r = spawnSync('python', ['-c', code, String(q), String(aq)], { input: buf, maxBuffer: 1 << 26 })
  return r.status === 0 && r.stdout.length ? r.stdout : null
}
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=' + (process.env.ANGLE || 'gl'), '--ignore-gpu-blocklist', '--enable-gpu'] })
  const p = await b.newPage()
  let bad = 0
  for (const name of names) {
    const src = rd(name + '.glsl').replace(/^\/\/!use +(\S+)$/gm, (_, f) => rd(f + '.glsl')), t = Date.now()
    const key = (k) => src.match(new RegExp('^//!' + k + '(?: +([\\w.]+))?', 'm'))
    const ring = name.startsWith('frames/'), good = name.startsWith('goods/')
    const full = good ? src.match(/^\/\/!size +(\d+) +(\d+)/m).slice(1).map(Number) : ring ? [408, 408] : [1080, 672]
    const size = draft && !good ? full.map((v) => Math.round(v * (ring ? 0.75 : 0.667))) : full
    const spp = sppArg || (draft ? 20 : +(key('spp')?.[1] || (key('pt') ? 220 : 48)))
    const frag = rd('lib.glsl') + (key('pt') ? (src.match(/^#define .*$/gm) || []).join('\n') + '\n' + rd('pt.glsl') : '') + '\n#line 1\n' + (key('pt') ? src.replace(/^#define .*$/gm, '') : src) + '\n' + rd('main.glsl')
    for (const light of key('lights') ? [0, 1] : [0]) {
      const r = await p.evaluate(run, { frag, size, spp, tiles, light, alpha: ring || good || !!key('alpha') || !!key('gray'), gray: !!key('gray'), over: !!key('over'), tint: +(key('tint')?.[1] || 0), steps: +(key('steps')?.[1] || 64), lift: key('lift')?.[1], q: +(key('q')?.[1] || (ring || good ? 86 : 82)) / 100, thumb: !ring && !good && !draft && !light, png: png || good })
      if (r.error) { console.log(name, 'ОШИБКА\n' + r.error.slice(0, 1500)); bad = 1; break }
      if (good) {
        const w = squeeze(Buffer.from(r.files['.png'], 'base64'), +(key('q')?.[1] || 82), +(key('aq')?.[1] || 90))
        if (w) r.files['.webp'] = w.toString('base64')
        if (!png) delete r.files['.png']
      }
      const base = path.join(outDir, name + (light ? '-b' : ''))
      fs.mkdirSync(path.dirname(base), { recursive: true })
      for (const [k, v] of Object.entries(r.files)) fs.writeFileSync(base + k, Buffer.from(v, 'base64'))
      console.log(name + (light ? '-b' : ''), Object.entries(r.files).map(([k, v]) => `${k} ${(v.length * 0.75 / 1024).toFixed(1)} КБ`).join(', '), `${((Date.now() - t) / 1000).toFixed(1)} с`)
    }
  }
  await b.close()
  process.exit(bad)
})()

async function run({ frag, size: [W, H], spp, tiles, light, alpha, gray, over, tint, steps, lift, q, thumb, png }) {
  const cv = new OffscreenCanvas(W, H), gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })
  if (!gl?.getExtension('EXT_color_buffer_float')) return { error: 'нет WebGL2 с float-буфером' }
  gl.getExtension('EXT_float_blend')
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
  let pr
  try {
    pr = gl.createProgram()
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'))
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag))
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr))
  } catch (e) { return { error: e.message } }
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H)
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.viewport(0, 0, W, H); gl.useProgram(pr)
  const u = (n) => gl.getUniformLocation(pr, n)
  gl.uniform2f(u('uRes'), W, H)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST)
  const px1 = new Float32Array(4)
  const shoot = (lit) => {
    gl.uniform1f(u('uLight'), lit); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    for (let s = 0; s < spp; s++) {
      gl.uniform1i(u('uPass'), s)
      // Плитками: длинный кадр видеодрайвер обрывает.
      for (let i = 0; i < tiles; i++) { const y = Math.floor((H * i) / tiles); gl.scissor(0, y, W, Math.floor((H * (i + 1)) / tiles) - y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush() }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px1)
      if (gl.isContextLost()) return null
    }
    const r = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, r); return r
  }
  const F = shoot(light), G = F && (over || tint) ? shoot(1) : null
  if (!F || ((over || tint) && !G)) return { error: 'видеокарта сбросила контекст: упрости сцену или больше --tiles' }
  const img = new ImageData(W, H), o = img.data
  let seed = 7; const rn = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const M = [0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777], N = [1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602]
  const mul = (m, a, b, c) => [m[0] * a + m[1] * b + m[2] * c, m[3] * a + m[4] * b + m[5] * c, m[6] * a + m[7] * b + m[8] * c]
  const cur = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
  const up = [0, 2, 4].map((k) => (lift ? parseInt(lift.slice(k, k + 2), 16) / 255 : 0))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = ((H - 1 - y) * W + x) * 4, j = (y * W + x) * 4, a = F[i + 3] / spp, k = a > 1e-4 ? 1 / (a * spp) : 0
    let c = mul(M, F[i] * k, F[i + 1] * k, F[i + 2] * k).map(cur); c = mul(N, c[0], c[1], c[2])
    // Шум в полшага прячет ступеньки тёмных переходов.
    for (let n = 0; n < 3; n++) { const v = Math.min(1, Math.max(0, c[n])); const g = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; o[j + n] = (g + up[n] * (1 - g) ** 3) * 255 + rn() * 0.9 }
    o[j + 3] = alpha ? a * 255 + 0.5 : 255
    if (gray) { const l = (o[j] * 0.3 + o[j + 1] * 0.59 + o[j + 2] * 0.11) / 255, d = l - 0.35; const t = d > 0 ? 255 : 0; o[j] = o[j + 1] = o[j + 2] = t; o[j + 3] = Math.min(255, (d > 0 ? d / 0.65 : -d / 0.35) * 255 * a) }
    if (G) {
      // Второй проход поверх первого, оба — с предумножением.
      let t = G[i + 3] / spp, g = [G[i] / spp, G[i + 1] / spp, G[i + 2] / spp]
      if (tint && t > 1e-4) { const v = mul(M, g[0] / t, g[1] / t, g[2] / t).map(cur), l = Math.min(1, Math.max(0, mul(N, v[0], v[1], v[2])[1])) ** (1 / 2.2), w = l > tint ? 1 : 0; t *= w ? (l - tint) / (1 - tint) : 1 - l / tint; g = [w * t, w * t, w * t] }
      // Прозрачность ступенями (//!steps, 64) — файл заметно легче, глазу не видно.
      const b = a * (1 - t), sum = b + t, A = sum < 0.004 ? 0 : sum > 0.985 ? 1 : Math.round(sum * steps) / steps
      for (let n = 0; n < 3; n++) o[j + n] = sum ? (o[j + n] * b + g[n] * 255) / sum : 0
      o[j + 3] = A * 255
    }
  }
  const c2 = new OffscreenCanvas(W, H); c2.getContext('2d').putImageData(img, 0, 0)
  const b64 = async (bl) => { const u8 = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s) }
  const files = { '.webp': await b64(await c2.convertToBlob({ type: 'image/webp', quality: q })) }
  if (png) files['.png'] = await b64(await c2.convertToBlob({ type: 'image/png' }))
  if (thumb) { const t = new OffscreenCanvas(504, 314), g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c2, 0, 0, 504, 314); files['-s.webp'] = await b64(await t.convertToBlob({ type: 'image/webp', quality: q - 0.04 })) }
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return { files }
}
