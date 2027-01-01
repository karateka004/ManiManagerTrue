//!pt
//!spp 260
#define OWN_ENV
#define STEPS 90
// Строчка: пухлый валик из коньячной кожи; по кругу — шов крупной кремовой нитью в мягкой канавке.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#define CNT 26.
float thread(vec3 p,out float hole){float r=length(p.xy),s=2.*PI/CNT,a=atan(p.y,p.x);a-=floor(a/s+.5)*s;
  // Стежок — наклонная капсула, концами уходит в кожу.
  vec3 q=vec3(a*.886,r-.886,p.z);q.xy=rot(-.22)*q.xy;
  float zc=.088-.9*q.x*q.x*6.;hole=length(vec2(abs(q.x)-.074,q.y));
  vec2 c=vec2(length(vec2(q.y,q.z-zc))-.0185,abs(q.x)-.076);return max(c.x*.8,c.y);}
float leather(vec3 p,float hole){float r=length(p.xy);vec2 q=vec2(r-.886,p.z+.005);
  float d=length(q/vec2(1.,.95))-.094;
  d+=.014*exp(-q.x*q.x/.0009)*step(0.,q.y);d+=.012*exp(-hole*hole/.0006);
  float a=atan(p.y,p.x);return d-.0016*fbm(vec2(a*34.,q.x*40.),2);}
float map(vec3 p){float h,t=thread(p,h);return min(t,leather(p,h)*.8);}
void material(vec3 p,inout Mat m){float h,t=thread(p,h),l=leather(p,h)*.8;
  if(t<l){m.base=hex(0xFFE9C4);m.rough=.6;float a=atan(p.y,p.x);m.base*=.86+.14*sin(a*CNT*9.+(length(p.xy)-.886)*160.);}
  else{float e=abs(length(p.xy)-.886)/.09;m.base=mix(hex(0xB9622B),hex(0x8A3E18),smoothstep(.3,1.,e));m.base*=mix(1.,.55,exp(-h*h/.0006));m.rough=.42;m.coat=.8;m.coatRough=.3;}}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.25,a);}
