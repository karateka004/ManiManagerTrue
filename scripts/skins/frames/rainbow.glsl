//!pt
//!q 82
//!spp 200
#define OWN_ENV
#define TMAX 11.
#define STEPK .75
// Радуга: шёлковый шнур, сплетённый в три пряди; спектр обходит круг, концы сходятся в золотом замке с самоцветом.
/** Студия ярче общей: ключ слева сверху, холодная полоса справа, тёплый отсвет снизу. */
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  vec3 c=mix(vec3(.05,.05,.07),vec3(.42,.44,.50),smoothstep(-.6,1.,d.y))+vec3(.95,.90,.82)*pow(sat(dot(d,k)*.5+.5),5.);c*=mix(1.,.55,smoothstep(.55,.97,d.z));
  c+=vec3(1.,.96,.88)*7.5*soft(d,k,vec3(1,.35,0),vec2(.55,.32),.2);
  c+=vec3(.62,.80,1.)*3.4*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.9,.15),.1);
  c+=vec3(1.,.66,.40)*1.1*soft(d,vec3(.1,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
const float N=10.;
/** x — расстояние, y — прядь, z — угол вокруг пряди, w — ход вдоль; tg — направление пряди. */
vec4 braid(vec3 p,out vec3 tg){float a=atan(p.y,p.x),r=length(p.xy)-.888;vec4 o=vec4(9.);tg=vec3(1,0,0);
  for(int k=0;k<3;k++){float f=N*a+float(k)*2.0944;vec3 v=vec3(0,r-.047*sin(f),p.z-.042*sin(2.*f));
    vec3 t=normalize(vec3(1.,.047*N/.888*cos(f),.084*N/.888*cos(2.*f)));v-=t*dot(v,t);
    float an=atan(v.z,v.y),tw=an+f*2.;float d=length(v)-.0495-.0034*sqrt(abs(cos(tw*5.)));
    if(d<o.x){o=vec4(d,k,tw,a);tg=t;}}
  return o;}
/** Замок внизу: литая муфта с поясками, x — золото, y — камень. */
vec2 lock(vec3 p){float a=atan(p.x,-p.y)*.888,r=length(p.xy)-.886;float w=length(vec2(r*.98,p.z));
  float b=.088+.010*exp(-pow((abs(a)-.108)/.011,2.))+.006*exp(-pow((abs(a)-.075)/.007,2.));
  float d=max(w-b,abs(a)-.122)*.8;vec3 g=vec3(a,r,p.z-.082);float o=length(g*vec3(.82,1.,1.1))-.046;
  return vec2(min(d,length(vec2(length(g.xy*vec2(.82,1.))-.049,g.z))-.0105),o);}
float rim(vec3 p){float r=length(p.xy);return length(vec2(r-.786,(p.z+.01)*.7))-.0125;}
float map(vec3 p){vec3 t;vec2 l=lock(p);float r=length(p.xy);return min(min(min(l.x,l.y),rim(p)),min(braid(p,t).x,extr(abs(r-.885)-.075,p.z+.05,.012,.01)));}
vec3 spec(float h){vec3 c[9]=vec3[9](hex(0xE62E4D),hex(0xFF7426),hex(0xFFC22E),hex(0x35C46A),hex(0x12B5BF),hex(0x2C6BFF),hex(0x7A3CF0),hex(0xD631AE),hex(0xE62E4D));float x=fract(h)*8.;int i=int(x);return mix(c[i],c[i+1],smoothstep(0.,1.,x-float(i)));}
void material(vec3 p,inout Mat m){vec3 t;vec4 b=braid(p,t);vec2 l=lock(p);
  if(min(l.x,rim(p))<min(b.x,l.y)){m.base=vec3(1.,.67,.27);m.metal=1.;m.rough=.17;return;}
  if(l.y<b.x){float a=atan(p.x,-p.y);m.base=mix(hex(0xFFF4EA),spec(.55+a*2.5+p.y*3.),.22);m.emit=vec3(.10,.09,.10);m.coat=1.;m.coatRough=.03;m.rough=.5;return;}
  if(b.x>.004){m.base=vec3(.02,.018,.03);m.rough=.6;return;}
  vec2 R=normalize(p.xy),T=vec2(-R.y,R.x);m.tang=vec3(T*t.x+R*t.y,t.z);
  m.base=spec(.30-b.w/6.2832+b.y*.045);m.metal=rnd()<.45?1.:0.;if(m.metal>.5)m.base=mix(m.base,vec3(1),.05);m.rough=.38;m.aniso=.25;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.5,a);}
