//!pt
//!spp 260
#define OWN_ENV
#define EPS .00015
#define STEPS 180
#define CNT 12.
// Изумруд: двенадцать камней ступенчатой огранки в золотых кастах, между ними — золотые зёрна.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
vec3 loc(vec3 p){float s=2.*PI/CNT,b=floor(atan(p.x,p.y)/s+.5)*s;vec2 k=vec2(cos(b),sin(b));return vec3(p.x*k.x-p.y*k.y,p.x*k.y+p.y*k.x-.882,p.z);}
float edge(vec2 q){q=abs(q);return max(max(q.x-.178,q.y-.062),(q.x+q.y-.206)*.7071);}
float gm(vec3 p){vec3 q=loc(p);float e=edge(q.xy),z=q.z-.02;
  float d=max(e,(e*1.+z*.55-.022)*.87);d=max(d,(e*.62+z-.048+.0)*.85);d=max(d,z-.062);
  d=max(d,(e-z*.8-.03)*.78);d=max(d,(e*.55-z-.055)*.87);return max(d,(abs(q.x)*.36+abs(q.y)*.5-z-.088)*.85);}
float gold(vec3 p){vec3 q=loc(p);float r=length(p.xy),e=edge(q.xy);
  float d=max(abs(e-.011)-.0085,abs(q.z)-.05);
  d=min(d,extr(abs(r-.962)-.012,p.z,.045,.011));d=min(d,extr(abs(r-.795)-.016,p.z,.045,.012));
  d=min(d,extr(abs(r-.88)-.08,p.z+.05,.02,.006));
  float s=2.*PI/CNT,a=atan(p.x,p.y)+s*.5;a-=floor(a/s+.5)*s;vec3 b=vec3(r*sin(a),r*cos(a)-.882,p.z-.01);b.y=abs(b.y);
  d=min(d,length(b)-.026);d=min(d,length(b-vec3(0,.046,-.005))-.018);return d;}
float map(vec3 p){return min(gold(p),gm(p));}
void material(vec3 p,inout Mat m){if(gm(p)<gold(p)){m.base=vec3(.02,.42,.2);m.rough=.1;m.coat=1.;m.emit=vec3(.0,.05,.02);}else{m.base=vec3(1.,.63,.21);m.metal=1.;m.rough=.15;}}
vec3 gN(vec3 p){vec2 e=vec2(1,-1)*.0009;return normalize(e.xyy*gm(p+e.xyy)+e.yyx*gm(p+e.yyx)+e.yxy*gm(p+e.yxy)+e.xxx*gm(p+e.xxx));}
/** Камень: отражение, преломление и до семи внутренних отражений; sig — чем гуще слой, тем цветнее; сзади — «фольга». */
vec3 gem(vec3 p,vec3 rd,float ior,vec3 sig){
  vec3 n=gN(p);float f0=(ior-1.)/(ior+1.);f0*=f0;float c=sat(-dot(rd,n)),F=f0+(1.-f0)*pow(1.-c,5.);
  vec3 acc=F*min(env(reflect(rd,n)),vec3(9.)),thr=vec3(1.-F),d=refract(rd,n,1./ior);p-=n*.003;
  for(int b=0;b<7;b++){
    float t=0.;for(int i=0;i<50;i++){float h=-gm(p+d*t);t+=max(h,.0004);if(h<.0005)break;}
    p+=d*t;thr*=exp(-sig*t);n=gN(p);vec3 o=refract(d,-n,ior);float Fr=1.;
    if(dot(o,o)>.1){Fr=f0+(1.-f0)*pow(1.-sat(dot(o,n)),5.);vec3 q=o;float back=q.z<0.?.75:1.;q.z=abs(q.z);acc+=thr*(1.-Fr)*back*min(env(q),vec3(6.));}
    thr*=Fr;d=reflect(d,-n);p-=n*.003;if(max(thr.r,max(thr.g,thr.b))<.03)break;}
  return acc+thr*.12;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float t=march(ro,rd,8.);if(t<0.)return vec4(0);vec3 p=ro+rd*t;
  if(gm(p)<gold(p)){vec3 q=loc(p),g=gem(p,rd,1.58,vec3(32.,4.3,14.))*1.7;
    // Косой блик окна на площадке, у каждого камня свой сдвиг.
    float k=q.x+q.y*.8+.05-.05*dot(normalize(p.xy),vec2(-.6,.8));if(gN(p).z>.95)g+=vec3(.55,1.,.75)*.22*(smoothstep(.004,-.004,abs(k)-.018)+.6*smoothstep(.004,-.004,abs(k-.040)-.007));return vec4(g,1);}
  float a;return vec4(pathTrace(ro,rd,a),1);}
