//!pt
//!spp 200
#define OWN_ENV
#define TMAX 11.
// Корона: двенадцать чеканных лучей и двенадцать малых, у основания больших — янтарные кабошоны в гладкой оправе.
/** Студия ярче общей: ключ слева сверху, холодная полоса справа, тёплый отсвет снизу. */
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  vec3 c=mix(vec3(.05,.05,.07),vec3(.42,.44,.50),smoothstep(-.6,1.,d.y))+vec3(.95,.90,.82)*pow(sat(dot(d,k)*.5+.5),5.);c*=mix(1.,.30,smoothstep(.55,.97,d.z));
  c+=vec3(1.,.96,.88)*7.5*soft(d,k,vec3(1,.35,0),vec2(.55,.32),.2);
  c+=vec3(.62,.80,1.)*3.4*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.9,.15),.1);
  c+=vec3(1.,.66,.40)*1.1*soft(d,vec3(.1,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
vec2 sec(vec2 p,float n,float o,out float id){float a=atan(p.x,p.y)+o,s=6.28319/n;id=floor(a/s+.5);a-=id*s;return length(p)*vec2(sin(a),cos(a));}
/** До края луча (плюс — внутри): основание y0, вершина y1, полуширина w. */
float ray(vec2 q,float y0,float y1,float w){float k=(y1-q.y)/(y1-y0);float e=(k>0.?w*pow(min(k,1.),.85):w*k*1.6)-abs(q.x);return min(e*.84,q.y-.79);}
float rays(vec3 p,out float e){float i;vec2 q=sec(p.xy,12.,0.,i),s=sec(p.xy,12.,.2618,i);
  float a=ray(q,.828,.988,.128),b=ray(s,.828,.945,.085);
  float ga=.82*a-.004*smoothstep(.005,0.,abs(a-.022)),gb=.82*b-.004*smoothstep(.005,0.,abs(b-.018));
  float da=max(-a,p.z-ga),db=max(-b,p.z-gb+.014);e=da<db?a:b;return max(min(da,db),-p.z-.06)*.8;}
vec2 gems(vec3 p){float i;vec2 q=sec(p.xy,12.,0.,i);vec3 g=vec3(q.x,q.y-.862,p.z-.066);
  float st=length(g*vec3(1.12,.86,1.2))-.037;float b=length(vec2(length(g.xy*vec2(1.12,.86))-.041,g.z+.002))-.0075;
  vec2 s=sec(p.xy,12.,.2618,i);float be=length(vec3(s.x,s.y-.862,p.z-.050))-.017;return vec2(st,min(b,be));}
float body(vec3 p){float r=length(p.xy);float d=length(vec2(r-.792,p.z-.022)*vec2(1.,.8))-.0165;
  float i;vec2 q=sec(p.xy,96.,0.,i);d=min(d,length(vec3(q.x,q.y-.818,p.z-.034))-.0118);
  return min(d,extr(abs(r-.820)-.042,p.z,.03,.01));}
float map(vec3 p){float e;vec2 g=gems(p);return min(min(rays(p,e),body(p)),min(g.x,g.y));}
void material(vec3 p,inout Mat m){vec2 g=gems(p);float e,r=rays(p,e),b=body(p);
  if(g.x<min(min(r,b),g.y)){float i;vec2 q=sec(p.xy,12.,0.,i);float l=sat(.55-(q.y-.862)*9.);
    m.base=mix(hex(0xA02A04),hex(0xFF9A1C),l);m.emit=mix(hex(0x5A1000),hex(0xFF8A10),l*l)*.75;m.rough=.5;m.coat=1.;m.coatRough=.03;return;}
  m.metal=1.;m.base=vec3(1.,.60,.19);m.rough=.15;
  if(r<b&&r<g.y){m.rough=.19;m.base=vec3(1.,.58,.17);float i;vec2 q=sec(p.xy,24.,0.,i);float s=sin((q.y-.83)*420.);if(abs(q.x)>.006)m.nrm=normalize(m.nrm+vec3(normalize(p.xy)*s*.16*smoothstep(.022,.027,e),0.));}}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.55,a);}
