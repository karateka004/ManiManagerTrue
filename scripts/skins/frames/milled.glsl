//!pt
//!spp 300
#define OWN_ENV
#define CNT 64.
// Гурт: ребро монеты — частая насечка из тёмной стали, внутри полированный бортик и золотая нить.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
float map(vec3 p){float r=length(p.xy),a=atan(p.y,p.x)/(2.*PI)*CNT;float w=abs(a-floor(a+.5))*2.;
  float rib=sqrt(max(0.,1.-w*w*.96));
  float x=r-.915;float d=smax(abs(x)-.046-.010*rib,p.z-.05-.026*rib,.02);d=smax(d,(abs(x)+p.z-.088-.03*rib)*.707,.01);
  d=max(d,-p.z-.05)*.6;
  float in1=max(extr(abs(r-.812)-.031,p.z,.07,.01),(-(r-.80)+p.z-.075)*.707);
  float th=length(vec2(r-.8515,p.z-.052))-.0155;
  return min(min(d,th),min(in1,extr(abs(r-.87)-.08,p.z+.04,.03,.005)));}
void material(vec3 p,inout Mat m){float r=length(p.xy);m.metal=1.;m.base=vec3(.27,.31,.39);m.rough=.18;
  if(abs(r-.8515)<.0165&&p.z>.035){m.base=vec3(1.,.67,.28);m.rough=.14;}else if(r<.845){m.base=vec3(.36,.41,.50);m.rough=.16;}}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.2,a);}
