var h=Object.defineProperty;var x=(c,t,i)=>t in c?h(c,t,{enumerable:!0,configurable:!0,writable:!0,value:i}):c[t]=i;var l=(c,t,i)=>x(c,typeof t!="symbol"?t+"":t,i);const T=`#version 300 es
in vec2 a; uniform vec4 uBox; uniform vec4 uTf; uniform vec2 uRes; out vec2 vUv; out vec2 vPx;
void main(){
  vec2 p = (a - uTf.xy) * uBox.zw;
  p = vec2(p.x*uTf.z - p.y*uTf.w, p.x*uTf.w + p.y*uTf.z) + uBox.xy;
  vPx = p; vUv = a;
  gl_Position = vec4(p.x/uRes.x*2.-1., 1.-p.y/uRes.y*2., 0., 1.);
}`,m=`#version 300 es
precision highp float; in vec2 vUv; in vec2 vPx; out vec4 o;
uniform sampler2D uTex; uniform sampler2D uNoise; uniform float uA; uniform float uT;
`,d=`${m}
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
}`,P=`${m}
uniform vec3 uPal[4]; uniform vec4 uStops; uniform vec4 uGlow; uniform vec3 uGlowC;
void main(){
  float y = vUv.y;
  vec3 c = mix(uPal[0], uPal[1], smoothstep(uStops.x, uStops.y, y));
  c = mix(c, uPal[2], smoothstep(uStops.y, uStops.z, y));
  c = mix(c, uPal[3], smoothstep(uStops.z, uStops.w, y));
  vec2 d = (vPx - uGlow.xy) / uGlow.z;
  c = mix(c, uGlowC, uGlow.w * exp(-dot(d, d)));
  o = vec4(c + (texture(uNoise, vPx / 128.).r - .5) * .022, 1.) * uA;
}`,E=`${m}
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
}`,R=`${m}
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
}`,g=`${m}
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
}`,y=`${m}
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
}`,w=c=>[1,3,5].map(t=>parseInt(c.slice(t,t+2),16)/255),A=(...c)=>c.map(w),U=(c,t,i)=>c.map((r,o)=>r.map((e,u)=>e+(t[o][u]-e)*i)),v={sprite:d,sky:P,hull:E,flame:R,globe:g,sun:y};class p{constructor(t,i,r){l(this,"gl");l(this,"progs",{});l(this,"noise");l(this,"now",null);l(this,"k",1);l(this,"glow",[0,0,1,0]);l(this,"glowC",[1,.7,.4]);l(this,"time",0);this.W=i,this.H=r,this.gl=t,this.size(Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(22e5/(i*r))));for(const u of["sky","sprite"])this.progs[u]=this.prog(v[u]);t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),t.STATIC_DRAW),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA);const o=new Uint8Array(128*128);let e=7;for(let u=0;u<o.length;u++)o[u]=(e=e*16807%2147483647)>>8;this.noise=t.createTexture(),t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,this.noise),t.pixelStorei(t.UNPACK_ALIGNMENT,1),t.texImage2D(t.TEXTURE_2D,0,t.R8,128,128,0,t.RED,t.UNSIGNED_BYTE,o),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.activeTexture(t.TEXTURE0),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0)}static make(t,i){try{const o=document.createElement("canvas").getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,powerPreference:"high-performance"});return o?new p(o,t,i):null}catch{return null}}get canvas(){return this.gl.canvas}size(t){this.k=t,this.canvas.width=Math.round(this.W*t),this.canvas.height=Math.round(this.H*t),this.gl.viewport(0,0,this.canvas.width,this.canvas.height)}get density(){return this.k}prog(t){const i=this.gl,r=i.createProgram();for(const[u,a]of[[i.VERTEX_SHADER,T],[i.FRAGMENT_SHADER,t]]){const n=i.createShader(u);i.shaderSource(n,a),i.compileShader(n),i.attachShader(r,n)}if(i.bindAttribLocation(r,0,"a"),i.linkProgram(r),!i.getProgramParameter(r,i.LINK_STATUS))throw new Error(i.getProgramInfoLog(r)||"shader");const o={},e=i.getProgramParameter(r,i.ACTIVE_UNIFORMS);for(let u=0;u<e;u++){const a=i.getActiveUniform(r,u).name;o[a.replace("[0]","")]=i.getUniformLocation(r,a)}return i.useProgram(r),i.uniform1i(o.uTex,0),i.uniform1i(o.uNoise,1),{p:r,u:o}}tex(t,i,r,o={}){const e=this.gl,u=Math.min(o.dpr??this.k,Math.sqrt(24e5/(t*i))),a=document.createElement("canvas");a.width=Math.max(1,Math.ceil(t*u)),a.height=Math.max(1,Math.ceil(i*u));const n=a.getContext("2d",{willReadFrequently:!0});n.scale(u,u),r(n,t,i);const s=e.createTexture();return e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,a),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,o.wrap?e.REPEAT:e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,o.mip?e.LINEAR_MIPMAP_LINEAR:e.LINEAR),o.mip&&e.generateMipmap(e.TEXTURE_2D),a.width=a.height=0,{t:s,w:t,h:i}}use(t,i,r,o,e,u){var f;const a=this.gl,n=(f=this.progs)[t]??(f[t]=this.prog(v[t]));this.now!==n&&(this.now=n,a.useProgram(n.p),a.uniform2f(n.u.uRes,this.W,this.H),a.uniform1f(n.u.uT,this.time));const s=u.r??0;return a.uniform4f(n.u.uBox,i,r,o,e),a.uniform4f(n.u.uTf,u.px??.5,u.py??.5,Math.cos(s),Math.sin(s)),a.uniform1f(n.u.uA,u.a??1),u.pal&&n.u.uPal&&a.uniform3fv(n.u.uPal,u.pal.flat()),n.u}go(){this.gl.drawArrays(this.gl.TRIANGLE_STRIP,0,4)}begin(t){this.time=t/1e3%1e3,this.now=null}sky(t,i,r,o){const e=this.use("sky",0,0,this.W,this.H,{px:0,py:0,pal:t});this.gl.uniform4fv(e.uStops,i),this.gl.uniform4fv(e.uGlow,r),this.gl.uniform3fv(e.uGlowC,o),this.go()}sprite(t,i,r,o=t.w,e=t.h*o/t.w,u={}){if((u.a??1)<=.003||!o||!e)return;const n=u.r?Math.hypot(o,e):Math.max(Math.abs(o),Math.abs(e));if(i<-n||i>this.W+n||r<-n||r>this.H+n)return;const s=this.gl,f=this.use("sprite",i,r,o,e,u);s.bindTexture(s.TEXTURE_2D,t.t),s.uniform1f(f.uMode,u.pal?1:0),s.uniform3fv(f.uTint,u.tint??[1,1,1]),s.uniform2f(f.uGrain,t.w/100,t.h/100),s.uniform4fv(f.uGlow,this.glow),s.uniform3fv(f.uGlowC,this.glowC),s.uniform1f(f.uLift,u.lift??0),s.uniform1f(f.uWave,u.wave??0),this.go()}hull(t,i,r,o,e){const a=this.use("hull",i,r,o*.26,o,{px:.5,py:e.py,r:e.r,a:e.a}),n=this.gl;n.bindTexture(n.TEXTURE_2D,t.t),n.uniform1f(a.uRoll,e.roll),n.uniform2fv(a.uCut,e.cut),n.uniform1f(a.uAsp,.26),n.uniform1f(a.uFire,e.fire),n.uniform3fv(a.uRim,e.rim),n.uniform3fv(a.uTint,e.tint??[1,1,1]),n.uniform2f(a.uGrain,o*.26/110,o/110),this.go()}flame(t,i,r,o,e,u,a=0,n=1){if(u<=.02)return;const s=this.use("flame",t,i,r,o,{px:.5,py:0,r:a,a:n,pal:e});this.gl.uniform1f(s.uPow,Math.min(1,u)),this.go()}globe(t,i,r,o,e){const u=this.use("globe",i,r,o*2,o*2,{a:e.a}),a=this.gl,n=Math.hypot(...e.sun)||1;a.bindTexture(a.TEXTURE_2D,t.t),a.uniform3f(u.uRoll,e.roll,Math.cos(e.tilt??0),Math.sin(e.tilt??0)),a.uniform3f(u.uSun,e.sun[0]/n,e.sun[1]/n,e.sun[2]/n),a.uniform3fv(u.uShade,e.shade),a.uniform4f(u.uRim,...e.rim,e.edge??.8),a.uniform2f(u.uGrain,o*2/100,o*2/100),a.uniform1f(u.uBand,e.band??0),this.go()}sun(t,i,r,o,e){const u=this.use("sun",t,i,r*3.4,r*3.4,{pal:o,a:e.a});this.gl.uniform4f(u.uK,e.fire,e.ray,e.skin,e.turn??0),this.gl.uniform2f(u.uGrain,r*3.4/100,r*3.4/100),this.go()}free(){this.gl.getExtension("WEBGL_lose_context")?.loseContext(),this.canvas.remove()}}export{p as Stage,w as hex,U as mixPal,A as pal};
