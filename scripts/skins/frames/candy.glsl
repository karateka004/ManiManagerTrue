//!pt
//!spp 320
#define OWN_ENV
// Леденец: толстый жгут карамели, свитый из красных и белых прядей, под стеклянной глазурью.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#define LOBES 4.
#define TW 5.
float ph(vec3 p){vec2 q=vec2(length(p.xy)-.882,p.z);return (atan(q.y,q.x)+atan(p.y,p.x)*TW)*LOBES*.5;}
float map(vec3 p){vec2 q=vec2(length(p.xy)-.882,p.z);float s=abs(sin(ph(p)));return (length(q)-.076-.019*pow(s,.6))*.6;}
void material(vec3 p,inout Mat m){float f=ph(p),s=sin(f);
  vec3 red=hex(0xDE1029),wh=hex(0xFFF6EE);float k=smoothstep(-.03,.03,s);
  m.base=mix(wh,red,k);float t=abs(s);m.base=mix(m.base,red,(1.-k)*smoothstep(.975,.985,t));
  m.emit=mix(vec3(.20,.17,.16),vec3(.10,.0,.005),k);m.rough=.5;m.coat=1.;m.coatRough=.1;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.15,a);}
