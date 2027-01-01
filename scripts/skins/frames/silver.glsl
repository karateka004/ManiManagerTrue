//!pt
//!spp 600
#define OWN_ENV
#define EPS .00015
#define STEPS 180
// Серебро: алмазная огранка — 14 ромбов с треугольниками между ними, зажатых двумя тонкими рантами.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#define CNT 14.
/* Угол — только для номера ячейки: atan на видеокарте грубый, по нему грани рябят. */
float cut(vec2 q){float r=length(q),s=2.*PI/CNT,b=floor(atan(q.x,q.y)/s+.5)*s;vec2 k=vec2(cos(b),sin(b));float u=min(1.,abs((q.x*k.x-q.y*k.y)/(q.x*k.y+q.y*k.x))/tan(s*.5)),v=sat(abs(r-.888)/.078);
  // Вершины четверти ячейки: центр .1, бок .025, край .03, угол .065.
  return u+v<1.?.112-.085*u-.08*v:.066-.039*(1.-u)-.034*(1.-v);}
float map(vec3 p){float r=length(p.xy);
  float d=max((p.z-cut(p.xy))*.72,max(abs(r-.888)-.082,-p.z-.04));
  float e=min(extr(abs(r-.965)-.013,p.z,.065,.012),extr(abs(r-.797)-.016,p.z,.065,.012));
  return min(d,e);}
void material(vec3 p,inout Mat m){m.base=vec3(.84,.88,.95);m.metal=1.;m.rough=.14;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c,a);}
