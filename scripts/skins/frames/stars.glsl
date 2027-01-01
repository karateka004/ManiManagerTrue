//!pt
//!q 78
//!spp 200
#define OWN_ENV
#define TMAX 11.
// Млечный Путь: полированный лазурит, в него вложены золотые созвездия; семь лунных камней в золотой оправе.
/** Студия ярче общей: ключ слева сверху, холодная полоса справа, тёплый отсвет снизу. */
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  vec3 c=mix(vec3(.05,.05,.07),vec3(.42,.44,.50),smoothstep(-.6,1.,d.y))+vec3(.95,.90,.82)*pow(sat(dot(d,k)*.5+.5),5.);c*=mix(1.,.22,smoothstep(.55,.97,d.z));
  c+=vec3(1.,.96,.88)*7.5*soft(d,k,vec3(1,.35,0),vec2(.55,.32),.2);
  c+=vec3(.62,.80,1.)*3.4*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.9,.15),.1);
  c+=vec3(1.,.66,.40)*1.1*soft(d,vec3(.1,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
const float S=.8976; // 2π/7
vec2 sec(vec2 p,out float id){float a=atan(p.x,p.y);id=floor(a/S+.5);a-=id*S;id=mod(id+7.,7.);return vec2(a*.886,length(p)-.886);}
vec2 sec2(vec2 p,out float id){float a=atan(p.x,p.y)+S*.5;id=floor(a/S+.5);a-=id*S;id=mod(id+7.,7.);return vec2(a*.886,length(p)-.886);}
vec2 star(float id,float j){return vec2((j-2.)*.108+(h21(vec2(id*3.+1.,j))-.5)*.05,(h21(vec2(id+9.,j*5.+2.))-.5)*.096);}
/** Созвездие между камнями: x — до линии, y — до звезды (минус её радиус). */
vec2 cons(vec2 p){float id;vec2 q=sec2(p,id);vec2 o=vec2(9.);vec2 l=star(id,0.);
  for(int j=0;j<5;j++){float f=float(j);vec2 s=star(id,f);if(j>0)o.x=min(o.x,seg(q,l,s));o.y=min(o.y,length(q-s)-mix(.011,.021,h21(vec2(id,f+40.))));l=s;}
  return o;}
float band(vec3 p){float r=length(p.xy);return extr(abs(r-.886)-.082,p.z-.0+2.2*(r-.886)*(r-.886),.022,.014);}
float gold(vec3 p){float r=length(p.xy);float d=min(length(vec2(r-.798,p.z-.012)*vec2(1.,.7))-.0165,length(vec2(r-.970,p.z-.008)*vec2(1.,.7))-.0175);
  float id;vec2 q=sec(p.xy,id);d=min(d,length(vec2(length(q)-.058,p.z-.03))-.0115);
  vec2 c=cons(p.xy);d=min(d,length(vec2(max(c.y+.008,0.),p.z-.026))-.010);return d;}
float moon(vec3 p){float id;vec2 q=sec(p.xy,id);return length(vec3(q,(p.z-.012)*1.05))-.052;}
float map(vec3 p){return min(min(band(p),gold(p)),moon(p))*.9;}
void material(vec3 p,inout Mat m){float b=band(p),g=gold(p),o=moon(p);
  if(o<min(b,g)){float id;vec2 q=sec(p.xy,id);vec2 w=p.xy-.0;float l=smoothstep(.06,-.02,length(q-vec2(-.006,.012)));
    vec2 R=normalize(p.xy);vec2 s=q.x*vec2(R.y,-R.x)+q.y*R;float gl=exp(-dot(s-vec2(.012,-.014),s-vec2(.012,-.014))*900.);
    m.base=mix(hex(0x5F8CE6),hex(0xE6ECFF),l);m.emit=hex(0x3F86FF)*1.9*gl+vec3(.05,.06,.09);m.rough=.45;m.coat=1.;m.coatRough=.03;return;}
  vec2 c=cons(p.xy);
  if(g<b||c.x<.0062||c.y<0.){m.base=vec3(1.,.62,.21);m.metal=1.;m.rough=.15;if(c.x<.0062&&g>=b)m.emit=vec3(.62,.36,.11);return;}
  vec2 u=p.xy*7.;u+=1.2*vec2(fbm(u,3),fbm(u+9.,3));float v=fbm(u*1.3,4),w=pow(ridge(u*.8+3.,4),6.);
  m.base=mix(hex(0x07155E),hex(0x1E47D2),smoothstep(.25,.75,v));m.base=mix(m.base,hex(0x9DB6FF),.35*w);float r=length(p.xy);float mw=exp(-pow((r-.886-.022*sin(atan(p.y,p.x)*4.))/.030,2.))*(.35+.9*fbm(p.xy*16.,3));m.base=mix(m.base,hex(0x8F9CFF),.38*mw);
  vec3 k=voro(p.xy*58.);if(k.x<.16&&k.z>.72){m.base=vec3(1.,.78,.42);m.metal=1.;m.rough=.3;}
  else{m.rough=.5;m.emit=m.base*.10;}
  m.coat=1.;m.coatRough=.05;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.45,a);}
