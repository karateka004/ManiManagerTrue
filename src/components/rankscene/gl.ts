/**
 * Маленький движок сцен рангов (flight, sunrise, constellation, voyage): один холст WebGL2
 * на весь экран, спрайты по порядку. Рисунки приходят готовыми холстами (flightArt.ts) и загружаются один раз,
 * до старта, поэтому посреди полёта растрировать нечего. Облака, дым и море — карты
 * тона: цвет, зерно на границах теней и отсвет пламени считает шейдер.
 * Координаты — CSS-пиксели, y вниз; угол — радианы по часовой.
 */
import type { Painter } from './art'

const VERT = `#version 300 es
in vec2 a; uniform vec4 uBox; uniform vec4 uTf; uniform vec2 uRes; out vec2 vUv; out vec2 vPx;
void main(){
  vec2 p = (a - uTf.xy) * uBox.zw;
  p = vec2(p.x*uTf.z - p.y*uTf.w, p.x*uTf.w + p.y*uTf.z) + uBox.xy;
  vPx = p; vUv = a;
  gl_Position = vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
}`
const HEAD = `#version 300 es
precision highp float; in vec2 vUv; in vec2 vPx; out vec4 o;
uniform sampler2D uTex; uniform sampler2D uNoise; uniform float uA; uniform float uT;
`
/** Спрайт: готовый рисунок (uMode 0) или карта тона в палитре (1). */
const SPRITE = `${HEAD}
uniform float uMode; uniform vec3 uTint; uniform vec3 uPal[4]; uniform vec2 uGrain; uniform vec4 uGlow; uniform vec3 uGlowC; uniform float uLift; uniform float uWave;
void main(){
  vec4 c = texture(uTex, vUv + vec2(uWave * (sin(vPx.y * .55 + uT * 2.6) + .6 * sin(vPx.y * .23 - uT * 1.7)), 0.));
  if (c.a < .004) discard;
  vec2 d = (vPx - uGlow.xy) / uGlow.z;
  float g = uGlow.w * exp(-dot(d, d));
  if (uMode > .5) {
    float n = texture(uNoise, vUv * uGrain).r - .5;
    float k = clamp(c.r / c.a + uLift + g * .34, 0., 1.);
    k = clamp((floor(k * 7. + n * .95) + .5) / 7., 0., 1.) * 3.;
    vec3 col = k < 1. ? mix(uPal[0], uPal[1], k) : k < 2. ? mix(uPal[1], uPal[2], k - 1.) : mix(uPal[2], uPal[3], k - 2.);
    c.rgb = mix(col, uGlowC, clamp(g * (.35 + k * .2), 0., .92)) * c.a;
  } else {
    c.rgb = mix(c.rgb * uTint, uGlowC * c.a, clamp(g * .5, 0., .8));
  }
  o = c * uA;
}`
/** Небо: четыре тона по высоте, свечение у горизонта, зерно против полос. */
const SKY = `${HEAD}
uniform vec3 uPal[4]; uniform vec4 uStops; uniform vec4 uGlow; uniform vec3 uGlowC;
void main(){
  float y = vUv.y;
  vec3 c = mix(uPal[0], uPal[1], smoothstep(uStops.x, uStops.y, y));
  c = mix(c, uPal[2], smoothstep(uStops.y, uStops.z, y));
  c = mix(c, uPal[3], smoothstep(uStops.z, uStops.w, y));
  vec2 d = (vPx - uGlow.xy) / uGlow.z;
  c = mix(c, uGlowC, uGlow.w * exp(-dot(d, d)));
  o = vec4(c + (texture(uNoise, vPx / 128.).r - .5) * .022, 1.) * uA;
}`
/**
 * Корпус ракеты — тело вращения: развёртка (uTex: x — угол, y — длина) навёрнута на
 * профиль, поэтому рисунок едет вокруг оси, а свет стоит на месте.
 */
const HULL = `${HEAD}
uniform float uRoll; uniform vec2 uCut; uniform float uAsp; uniform float uFire; uniform vec3 uRim; uniform vec3 uTint; uniform vec2 uGrain;
float prof(float v){ return .118 * (v < .36 ? pow(sin(clamp(v,0.,.36)/.36*1.5708), .74) : v < .72 ? 1. : mix(1., .76, smoothstep(.72, 1., v))); }
void main(){
  float v = vUv.y, x = (vUv.x - .5) * uAsp;
  float r = prof(v), f = r - abs(x), e = max(fwidth(v), 1e-5);
  float a = clamp(f / max(length(vec2(dFdx(f), dFdy(f))), 1e-5) + .5, 0., 1.) * clamp((v - uCut.x) / e + .5, 0., 1.) * clamp((uCut.y - v) / e + .5, 0., 1.);
  if (a < .004) discard;
  float s = clamp(x / max(r, 1e-4), -1., 1.), th = asin(s);
  vec3 c = texture(uTex, vec2((th + uRoll) / 6.28318, v)).rgb;
  float n = texture(uNoise, vUv * uGrain).r - .5;
  float up = clamp((prof(v + .012) - r) * 26., -.4, .8);
  float L = cos(th + .78) + up * .22;
  c = mix(c, c * vec3(.80, .66, .78), 1. - step(.50, L + n * .20));
  c = mix(c, c * vec3(.66, .56, .74), 1. - step(-.02, L + n * .20));
  c = mix(c, vec3(1., .985, .95), .62 * step(.955, L + n * .035) * step(s, -.3));
  c *= uTint;
  c = mix(c, uRim, .85 * step(.885 + n * .03, s) * step(.03, v));
  c = mix(c, vec3(1., .62, .32), uFire * smoothstep(.70, 1.02, v + n * .06) * .55);
  o = vec4(c, 1.) * a * uA;
}`
/** Пламя: четыре языка один в другом, у каждого своя рябь; хвост рвётся на лоскуты. */
const FLAME = `${HEAD}
uniform vec3 uPal[4]; uniform float uPow;
float tongue(vec2 p, float len, float wide, float ph){
  float y = p.y / len;
  float w = wide * mix(.62, 1., smoothstep(0., .2, y)) * pow(max(1. - y, 0.), .72);
  float k = y * .9;
  float x = p.x + k * (.16 * sin(y * 9. - uT * 21. + ph) + .10 * sin(y * 19. - uT * 33. + ph * 2.3));
  float tear = smoothstep(.55, 1., y) * (.5 + .5 * sin(y * 26. - uT * 41. + ph)) * .5;
  float e = (w * (1. - tear) - abs(x));
  return clamp(e / max(fwidth(e), 1e-4) + .5, 0., 1.) * step(0., p.y) * step(y, 1.);
}
void main(){
  vec2 p = vec2((vUv.x - .5) * 2., vUv.y);
  float f = 1. + .05 * sin(uT * 47.) + .04 * sin(uT * 71.);
  vec4 c = vec4(uPal[0], 1.) * tongue(p, .98 * f * uPow, .86, 0.);
  float b = tongue(p, .78 * f * uPow, .64, 1.7); c = mix(c, vec4(uPal[1], 1.), b);
  b = tongue(p, .56 * f * uPow, .44, 3.1); c = mix(c, vec4(uPal[2], 1.), b);
  b = tongue(p, .34 * f * uPow, .25, 4.6); c = mix(c, vec4(uPal[3], 1.), b);
  if (c.a < .004) discard;
  o = c * uA;
}`

/** Шар: развёртка (uTex) навёрнута на сферу, свет ступенями с зерном; uBand — тень кольца. */
const GLOBE = `${HEAD}
uniform vec3 uRoll; uniform vec3 uSun; uniform vec3 uShade; uniform vec4 uRim; uniform vec2 uGrain; uniform float uBand;
void main(){
  vec2 p = (vUv - .5) * 2.;
  float r = length(p), a = clamp((1. - r) / max(fwidth(r), 1e-4) + .5, 0., 1.);
  if (a < .004) discard;
  float z = sqrt(max(0., 1. - r * r));
  vec2 q = vec2(p.x * uRoll.y - p.y * uRoll.z, p.x * uRoll.z + p.y * uRoll.y);
  vec3 c = texture(uTex, vec2((atan(q.x, z) + uRoll.x) / 6.28318, asin(clamp(q.y, -1., 1.)) / 3.14159 + .5)).rgb;
  float n = texture(uNoise, vUv * uGrain).r - .5;
  float L = dot(vec3(p, z), uSun) + n * .17;
  c = mix(c, c * uShade, 1. - step(.34, L));
  c = mix(c, c * uShade, 1. - step(.02, L));
  float y = q.y - .17 + .34 * (1. - z);
  c = mix(c, c * uShade, uBand * step(abs(y), .085 + n * .03));
  c = mix(c, uRim.rgb, uRim.a * step(.915 + n * .04, r) * step(.05, dot(p, uSun.xy) + n * .2));
  o = vec4(c, 1.) * a * uA;
}`
/**
 * Солнце: диск с живой зернистой поверхностью и языки в три тона по краю; uRay 0…1 собирает
 * языки в двенадцать лучей знака. Поле — 3,4 радиуса диска.
 */
const SUN = `${HEAD}
uniform vec3 uPal[4]; uniform vec4 uK; uniform vec2 uGrain;
float nz(vec2 p){ return texture(uNoise, p / 128.).r; }
float fbm(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); i += .5;
  return mix(mix(nz(i), nz(i + vec2(1., 0.)), f.x), mix(nz(i + vec2(0., 1.)), nz(i + vec2(1., 1.)), f.x), f.y); }
float edge(float e){ return clamp(e / max(fwidth(e), 1e-4) + .5, 0., 1.); }
void main(){
  vec2 p = (vUv - .5) * 3.4;
  float r = length(p), an = atan(p.x, -p.y) + uK.w;
  float k = 12. * an / 6.28318, tri = 1. - abs(fract(k + .5) - .5) * 2.;
  // Прямые бока луча: вершина — 23,6, основание — 15,5 из 48 под ±13°, как у знака.
  float th = (1. - tri) * .2618, ray = th > .227 ? .95 : .5603 / (.380 * cos(th) + .925 * sin(th));
  float t = uT;
  vec4 c = vec4(0.);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 d = vec2(cos(an), sin(an)) * (3.4 + fi * 1.7);
    float f = fbm(d + vec2(fi * 17., -t * (.9 + fi * .3))) * .62 + fbm(d * 2.3 + vec2(t * 1.3, fi * 9.)) * .38;
    float R = 1. + uK.x * (.62 - fi * .19) * pow(f, 1.6);
    R = mix(R, i == 0 ? ray : .96, uK.y);
    vec3 col = i == 0 ? mix(uPal[0], uPal[1], uK.y) : i == 1 ? uPal[1] : mix(uPal[1], uPal[2], .55);
    c = mix(c, vec4(col, 1.), edge(R - r));
  }
  float n = texture(uNoise, vUv * uGrain).r - .5;
  vec2 g = p * 7.; g += vec2(fbm(p * 4. + t * .35), fbm(p * 4. + 40. - t * .3)) * 2.4;
  float s = fbm(g) * .6 + fbm(g * 2.1 + 9.) * .4 + n * .1;
  vec3 b = uPal[2];
  b = mix(b, uPal[3], uK.z * step(.6, s) * .8);
  b = mix(b, mix(uPal[1], uPal[2], .55), uK.z * (1. - step(.36, s)) * .75);
  // Серп тени — как у знака.
  b = mix(b, mix(uPal[1], uPal[2], .42), uK.y * step(1.219, length(p - vec2(-.75, -.402))));
  // К краю диска темнее, как у настоящего.
  b = mix(b, mix(uPal[1], uPal[2], .3), uK.z * step(.88 + n * .1, r) * .8);
  c = mix(c, vec4(b, 1.), edge(1. - r));
  if (c.a < .004) discard;
  o = c * uA;
}`

export type Rgb = [number, number, number]
export const hex = (s: string): Rgb => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as Rgb
export const pal = (...s: string[]) => s.map(hex)
export const mixPal = (a: Rgb[], b: Rgb[], k: number) => a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k) as Rgb)

const FRAG = { sprite: SPRITE, sky: SKY, hull: HULL, flame: FLAME, globe: GLOBE, sun: SUN }

export interface Tex {
  t: WebGLTexture
  w: number
  h: number
}
export interface Look {
  /** Точка рисунка, стоящая в (x, y): 0…1. */
  px?: number
  py?: number
  r?: number
  a?: number
  tint?: Rgb
  pal?: Rgb[]
  lift?: number
  /** Рябь отражения: сдвиг в долях ширины. */
  wave?: number
}
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export class Stage {
  private gl: WebGL2RenderingContext
  private progs: Partial<Record<keyof typeof FRAG, Prog>> = {}
  private noise: WebGLTexture
  private now: Prog | null = null
  private k = 1
  /** Отсвет пламени на облаках и дыме: x, y, радиус, сила. */
  glow: [number, number, number, number] = [0, 0, 1, 0]
  glowC: Rgb = [1, 0.7, 0.4]
  time = 0

  private constructor(gl: WebGL2RenderingContext, readonly W: number, readonly H: number) {
    this.gl = gl
    this.size(Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(2.2e6 / (W * H))))
    // Небо и спрайты нужны всем; остальное соберёт первый показ — сцена делает его до старта.
    for (const k of ['sky', 'sprite'] as const) this.progs[k] = this.prog(FRAG[k])
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    // Зерно: белый шум, один на все рисунки.
    const px = new Uint8Array(128 * 128)
    let s = 7
    for (let i = 0; i < px.length; i++) px[i] = (s = (s * 16807) % 2147483647) >> 8
    this.noise = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.noise)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, px)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.activeTexture(gl.TEXTURE0)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  }
  /** Нет WebGL2 или не собрался шейдер — null: останется готовый итог без полёта. */
  static make(W: number, H: number): Stage | null {
    try {
      const el = document.createElement('canvas')
      const gl = el.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
      if (!gl) return null
      const s = new Stage(gl, W, H)
      return s
    } catch {
      return null
    }
  }
  get canvas() {
    return this.gl.canvas as HTMLCanvasElement
  }
  /** Плотность холста; телефон не успевает — сцена снижает её на ходу. */
  size(k: number) {
    this.k = k
    this.canvas.width = Math.round(this.W * k)
    this.canvas.height = Math.round(this.H * k)
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)
  }
  get density() {
    return this.k
  }

  private prog(frag: string): Prog {
    const gl = this.gl
    const p = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'a')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader')
    const u: Prog['u'] = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name
      u[name.replace('[0]', '')] = gl.getUniformLocation(p, name)
    }
    gl.useProgram(p)
    gl.uniform1i(u.uTex, 0)
    gl.uniform1i(u.uNoise, 1)
    return { p, u }
  }

  /** Рисунок → текстура. Плотность — экрана, но не больше 2,4 Мп. */
  tex(w: number, h: number, paint: Painter, o: { dpr?: number; wrap?: boolean; mip?: boolean } = {}): Tex {
    const gl = this.gl
    const k = Math.min(o.dpr ?? this.k, Math.sqrt(2.4e6 / (w * h)))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.ceil(w * k))
    c.height = Math.max(1, Math.ceil(h * k))
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.scale(k, k)
    paint(x, w, h)
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D)
    c.width = c.height = 0
    return { t, w, h }
  }

  private use(name: keyof typeof FRAG, x: number, y: number, w: number, h: number, l: Look) {
    const gl = this.gl
    const g = (this.progs[name] ??= this.prog(FRAG[name]))
    if (this.now !== g) {
      this.now = g
      gl.useProgram(g.p)
      gl.uniform2f(g.u.uRes, this.W, this.H)
      gl.uniform1f(g.u.uT, this.time)
    }
    const r = l.r ?? 0
    gl.uniform4f(g.u.uBox, x, y, w, h)
    gl.uniform4f(g.u.uTf, l.px ?? 0.5, l.py ?? 0.5, Math.cos(r), Math.sin(r))
    gl.uniform1f(g.u.uA, l.a ?? 1)
    if (l.pal && g.u.uPal) gl.uniform3fv(g.u.uPal, l.pal.flat())
    return g.u
  }
  private go() {
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4)
  }
  begin(t: number) {
    this.time = (t / 1000) % 1000
    this.now = null
  }

  sky(p: Rgb[], stops: [number, number, number, number], glow: [number, number, number, number], glowC: Rgb) {
    const u = this.use('sky', 0, 0, this.W, this.H, { px: 0, py: 0, pal: p })
    this.gl.uniform4fv(u.uStops, stops)
    this.gl.uniform4fv(u.uGlow, glow)
    this.gl.uniform3fv(u.uGlowC, glowC)
    this.go()
  }
  sprite(t: Tex, x: number, y: number, w = t.w, h = (t.h * w) / t.w, l: Look = {}) {
    const a = l.a ?? 1
    if (a <= 0.003 || !w || !h) return
    // За краем экрана не рисуем (с запасом на поворот).
    const m = l.r ? Math.hypot(w, h) : Math.max(Math.abs(w), Math.abs(h))
    if (x < -m || x > this.W + m || y < -m || y > this.H + m) return
    const gl = this.gl
    const u = this.use('sprite', x, y, w, h, l)
    gl.bindTexture(gl.TEXTURE_2D, t.t)
    gl.uniform1f(u.uMode, l.pal ? 1 : 0)
    gl.uniform3fv(u.uTint, l.tint ?? [1, 1, 1])
    gl.uniform2f(u.uGrain, t.w / 100, t.h / 100)
    gl.uniform4fv(u.uGlow, this.glow)
    gl.uniform3fv(u.uGlowC, this.glowC)
    gl.uniform1f(u.uLift, l.lift ?? 0)
    gl.uniform1f(u.uWave, l.wave ?? 0)
    this.go()
  }
  hull(t: Tex, x: number, y: number, len: number, o: { roll: number; cut: [number, number]; fire: number; rim: Rgb; tint?: Rgb; r?: number; py: number; a?: number }) {
    const asp = 0.26
    const u = this.use('hull', x, y, len * asp, len, { px: 0.5, py: o.py, r: o.r, a: o.a })
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, t.t)
    gl.uniform1f(u.uRoll, o.roll)
    gl.uniform2fv(u.uCut, o.cut)
    gl.uniform1f(u.uAsp, asp)
    gl.uniform1f(u.uFire, o.fire)
    gl.uniform3fv(u.uRim, o.rim)
    gl.uniform3fv(u.uTint, o.tint ?? [1, 1, 1])
    gl.uniform2f(u.uGrain, (len * asp) / 110, len / 110)
    this.go()
  }
  flame(x: number, y: number, w: number, h: number, p: Rgb[], pow: number, r = 0, a = 1) {
    if (pow <= 0.02) return
    const u = this.use('flame', x, y, w, h, { px: 0.5, py: 0, r, a, pal: p })
    this.gl.uniform1f(u.uPow, Math.min(1, pow))
    this.go()
  }
  /** Шар радиуса `r`: поворот вокруг оси, наклон оси, откуда свет (y вниз, z — к зрителю). */
  globe(t: Tex, x: number, y: number, r: number, o: { roll: number; tilt?: number; sun: Rgb; shade: Rgb; rim: Rgb; edge?: number; band?: number; a?: number }) {
    const u = this.use('globe', x, y, r * 2, r * 2, { a: o.a })
    const gl = this.gl
    const n = Math.hypot(...o.sun) || 1
    gl.bindTexture(gl.TEXTURE_2D, t.t)
    gl.uniform3f(u.uRoll, o.roll, Math.cos(o.tilt ?? 0), Math.sin(o.tilt ?? 0))
    gl.uniform3f(u.uSun, o.sun[0] / n, o.sun[1] / n, o.sun[2] / n)
    gl.uniform3fv(u.uShade, o.shade)
    gl.uniform4f(u.uRim, ...o.rim, o.edge ?? 0.8)
    gl.uniform2f(u.uGrain, (r * 2) / 100, (r * 2) / 100)
    gl.uniform1f(u.uBand, o.band ?? 0)
    this.go()
  }
  /** Солнце радиуса `r`: высота языков, сборка в лучи знака, рисунок поверхности (0…1), поворот. */
  sun(x: number, y: number, r: number, p: Rgb[], o: { fire: number; ray: number; skin: number; turn?: number; a?: number }) {
    const u = this.use('sun', x, y, r * 3.4, r * 3.4, { pal: p, a: o.a })
    this.gl.uniform4f(u.uK, o.fire, o.ray, o.skin, o.turn ?? 0)
    this.gl.uniform2f(u.uGrain, (r * 3.4) / 100, (r * 3.4) / 100)
    this.go()
  }
  free() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
    this.canvas.remove()
  }
}
