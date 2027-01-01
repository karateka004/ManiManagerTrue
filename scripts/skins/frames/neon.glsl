//!pt
//!spp 260
#define OWN_ENV
#define TMAX 11.
// Неон: стеклянные трубки бирюзы и маджента в желобе тёмной оправы; светятся сами и подсвечивают металл.
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  return mix(vec3(.05,.05,.08),vec3(.40,.44,.58),smoothstep(-.6,1.,d.y))+vec3(.9,.93,1.)*3.6*soft(d,k,vec3(1,.35,0),vec2(.5,.16),.12)+vec3(.6,.7,1.)*1.2*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.8,.12),.1);}
float aa(vec2 p,float s){return mod(atan(p.y,p.x)-s+6.28319,6.28319);}
/** Дуга-трубка радиуса R от угла s длиной l: x — стекло, y — цоколь на концах. */
vec2 tube(vec3 p,float R,float s,float l,float w){float r=length(p.xy),a=aa(p.xy,s);vec2 e0=R*vec2(cos(s),sin(s)),e1=R*vec2(cos(s+l),sin(s+l));
  float d=a<l?length(vec2(r-R,p.z-.035)):min(length(p-vec3(e0,.035)),length(p-vec3(e1,.035)));
  float c=min(length(p-vec3(e0,.035)),length(p-vec3(e1,.035)));
  return vec2(d-w,max(d-w*1.28,c-.052));}
const float G=.13;
vec2 parts(vec3 p,out float id){vec2 o=vec2(9.);id=0.;
  vec2 t=tube(p,.925,2.05,PI-G,.0235);o=t;id=0.;
  t=tube(p,.925,2.05+PI,PI-G,.0235);if(t.x<o.x)id=1.;o=min(o,t);
  t=tube(p,.852,.48,PI-G,.0165);if(t.x<o.x)id=1.;o=min(o,t);
  t=tube(p,.852,.48+PI,PI-G,.0165);if(t.x<o.x)id=0.;o=min(o,t);
  return o;}
float body(vec3 p){float r=length(p.xy);
  float d=extr(abs(r-.882)-.103,p.z+.015,.035,.02);
  d=smax(d,-(length(vec2(r-.925,(p.z-.03)))-.034),.008);d=smax(d,-(length(vec2(r-.852,(p.z-.03)))-.026),.008);
  // Хомуты держат трубки.
  float a=mod(atan(p.y,p.x)+.13,.5236)-.2618;float x=a*.887;
  d=min(d,max(abs(x)-.0085,max(length(vec2(r-.925,p.z-.035))-.0315,-(length(vec2(r-.925,p.z-.035))-.0255))));
  d=min(d,max(abs(x)-.0085,max(length(vec2(r-.852,p.z-.035))-.0245,-(length(vec2(r-.852,p.z-.035))-.0185))));
  return d;}
float map(vec3 p){float i;vec2 t=parts(p,i);return min(body(p),min(t.x,t.y));}
void material(vec3 p,inout Mat m){float i;vec2 t=parts(p,i);float b=body(p);
  if(t.y<b&&t.y<t.x+.0005){m.base=vec3(.80,.78,.82);m.metal=1.;m.rough=.2;return;}
  if(t.x<b){vec3 c=i<.5?hex(0x19E3E6):hex(0xFF2E9A);float f=pow(sat(m.nrm.z),3.);
    m.emit=c*mix(.9,2.6,f)+vec3(1.)*1.9*pow(sat(m.nrm.z),9.);m.base=c*.2;m.coat=1.;m.coatRough=.04;m.rough=.4;return;}
  m.base=vec3(.30,.31,.40);m.metal=1.;m.rough=.26;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);
  // Ореол: свет трубок в воздухе.
  vec2 p=uv*2.-1.;float i;vec3 q=vec3(p,.035);vec2 t=parts(q,i);vec3 g=i<.5?hex(0x19E3E6):hex(0xFF2E9A);float h=exp(-max(t.x,0.)/.020)*step(.0,t.x);float r=length(p);
  c=c*1.1+g*h*.85;float e=.55*h*smoothstep(1.,.97,r)*smoothstep(.77,.79,r);return vec4(a>.01?c:g,max(a,e*(1.-a)+a));}
