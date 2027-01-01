//!pt
//!spp 200
//!q 82
#define OWN_ENV
#define STEPS 100
#define STEPK .8
#define CNT 12.
// Золото: литой лавровый венок — две ветви от застёжки внизу сходятся вверху; листья с ребром, ягоды, под ними гладкий обод.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
/** Лист: остриё по +x, гребень вдоль жилки, края чуть подняты. l — длина, w — полуширина. */
float leaf(vec3 q,float l,float w){float x=q.x-l*.5,h=l*.5;float R=(h*h+w*w)/(2.*w);float o=length(vec2(x,abs(q.y)+R-w))-R;
  float top=q.z-.030+.42*abs(q.y)-.10*x+.9*x*x,bot=-.032-q.z+.9*x*x*.5;return smax(o,max(top*.86,bot),.006);}
float wreath(vec3 p,out float kind){
  p.x=abs(p.x);float r=length(p.xy),a=atan(p.x,-p.y);/* 0 внизу, PI вверху */
  float s=(PI-.16)/CNT,d=1.;kind=0.;float i0=floor((a-.10)/s);
  for(float j=-2.;j<2.;j++){float i=clamp(i0+j,0.,CNT-1.);float b=.10+i*s;vec2 u=vec2(sin(b),-cos(b)),t=vec2(cos(b),sin(b));
    vec3 q=vec3(dot(p.xy,t),dot(p.xy,u)-.880,p.z);float g=1.-.16*smoothstep(CNT*.6,CNT-1.,i);
    vec3 m=q-vec3(.02,.006,.022);m.xy=rot(-.06)*m.xy;d=min(d,leaf(m,.285*g,.040));
    m=q-vec3(-.02,.012,.0);m.xy=rot(.34)*m.xy;d=min(d,leaf(m,.222*g,.036));
    m=q-vec3(-.02,-.014,-.004);m.xy=rot(-.42)*m.xy;d=min(d,leaf(m,.235*g,.036));
    float y=length(q-vec3(.005,.052,.030))-.0175;if(y<d){d=y;kind=1.;}
  }
  return d;}
float map(vec3 p){float r=length(p.xy);float ring=length(vec2(r-.806,p.z+.01))-.030;ring=min(ring,length(vec2(r-.885,p.z+.025))-.018);
  float bound=length(vec2(max(abs(r-.885)-.10,0.),max(abs(p.z)-.07,0.)));if(bound>.05)return bound;
  float k,d=min(ring,wreath(p,k));
  // Застёжка: выпуклый медальон с рантом.
  vec3 c=p-vec3(0,-.885,.035);float e=length(c.xy);d=min(d,max(length(c-vec3(0,0,-.09))-.125,-c.z-.0));d=min(d,length(vec2(e-.080,c.z+.004))-.0155);return d;}
void material(vec3 p,inout Mat m){m.base=vec3(1.,.56,.15);m.metal=1.;m.rough=.20;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.25,a);}
