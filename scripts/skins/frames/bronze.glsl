//!pt
//!spp 300
#define OWN_ENV
// Бронза: тёплый гладкий обод: выпуклая спинка, по краям полированные фаски, внутри тонкий рант.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.17,.14,.13),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
float map(vec3 p){float r=length(p.xy),x=r-.893;
  float band=smax(max(abs(x)-.080,length(vec2(x,p.z+.040))-.122),(abs(x)+p.z-.112)*.707,.005);
  float lip=extr(abs(r-.793)-.014,p.z,.06,.012);
  return min(max(band,-p.z-.05),lip);}
void material(vec3 p,inout Mat m){float r=length(p.xy);m.base=vec3(1.,.43,.17);m.metal=1.;m.rough=.15;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.25,a);}
