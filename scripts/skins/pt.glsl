// ---- Трассировка пути: сцена задаёт map() и material(); свет — студия env(). Единица = 100 точек рисунка. ----
struct Mat{vec3 base;float metal;float rough;float aniso;vec3 tang;float coat;float coatRough;vec3 emit;vec3 nrm;};
Mat mat0(vec3 n){return Mat(vec3(.5),0.,.5,0.,vec3(1,0,0),0.,.05,vec3(0),n);}
#ifdef RELIEF
float hgt(vec2 p);
float map(vec3 p){return (p.z-hgt(p.xy))*.6;}
#else
float map(vec3 p);
#endif
void material(vec3 p,inout Mat m);
#ifndef STEPS
#define STEPS 110
#endif
#ifndef BOUNCES
#define BOUNCES 4
#endif
#ifndef TMAX
#define TMAX 14.
#endif
#ifndef STEPK
#define STEPK .85
#endif
#ifndef EPS
#define EPS .0006
#endif
float soft(vec3 d,vec3 c,vec3 u,vec2 s,float e){vec3 n=normalize(c);float k=dot(d,n);if(k<=0.)return 0.;vec3 q=d/k-n;u=normalize(u-n*dot(u,n));vec3 v=cross(n,u);vec2 a=abs(vec2(dot(q,u),dot(q,v)))-s;return smoothstep(e,-e,max(a.x,a.y));}
#ifndef OWN_ENV
/** Студия: большой софтбокс слева сверху, полоса справа, светлый потолок, тёплый отсвет снизу. uLight 0→1 — ключевой свет переезжает вправо. */
vec3 env(vec3 d){
  vec3 k=normalize(mix(vec3(-.9,1.,.9),vec3(.55,1.1,.8),uLight));
  vec3 c=mix(vec3(.018,.019,.024),vec3(.20,.21,.24),smoothstep(-.5,1.,d.y))+vec3(.55,.53,.5)*pow(sat(dot(d,k)*.5+.5),5.);
  c+=vec3(1.,.97,.92)*4.2*soft(d,k,vec3(1,.35,0),vec2(.62,.34),.22);
  c+=vec3(.78,.88,1.)*2.6*soft(d,mix(vec3(1.5,.15,.7),vec3(-1.5,.1,.7),uLight),vec3(0,1,0),vec2(.9,.13),.09);
  c+=vec3(1.,.72,.45)*.55*soft(d,vec3(.3,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#else
vec3 env(vec3 d);
#endif
vec3 calcN(vec3 p){vec2 e=vec2(1,-1)*.0012;return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float march(vec3 ro,vec3 rd,float t){for(int i=0;i<STEPS;i++){float h=map(ro+rd*t);if(abs(h)<EPS*(1.+t*.2))return t;t+=h*STEPK;if(t>TMAX)break;}return -1.;}
void basis(vec3 n,vec3 t,out vec3 a,out vec3 b){a=t-n*dot(t,n);if(dot(a,a)<1e-4)a=abs(n.x)<.9?vec3(1,0,0)-n*n.x:vec3(0,1,0)-n*n.y;a=normalize(a);b=cross(n,a);}
/** Видимая нормаль GGX (Heitz 2018), a — шероховатость вдоль и поперёк. */
vec3 vndf(vec3 v,vec2 a){vec3 h=normalize(vec3(a*v.xy,v.z));float l=dot(h.xy,h.xy);vec3 t=l>0.?vec3(-h.y,h.x,0)/sqrt(l):vec3(1,0,0),b=cross(h,t);vec2 u=rnd2();float r=sqrt(u.x),f=2.*PI*u.y;float x=r*cos(f),y=r*sin(f),s=.5*(1.+h.z);y=mix(sqrt(1.-x*x),y,s);vec3 n=x*t+y*b+sqrt(max(0.,1.-x*x-y*y))*h;return normalize(vec3(a*n.xy,max(1e-4,n.z)));}
float g1(float c,float a){float a2=a*a;return 2.*c/(c+sqrt(a2+(1.-a2)*c*c));}
vec3 cosHemi(vec3 n){vec2 u=rnd2();float z=1.-2.*u.x,r=sqrt(max(0.,1.-z*z)),f=2.*PI*u.y;return normalize(n+vec3(r*cos(f),r*sin(f),z)*.999);}
/** Цвет луча; hitA = 1, если луч попал в предмет (для рамок — прозрачность). */
vec3 pathTrace(vec3 ro,vec3 rd,out float hitA){
  vec3 acc=vec3(0),thr=vec3(1);hitA=0.;float t0=0.;
  for(int b=0;b<BOUNCES;b++){
    float t=march(ro,rd,t0);
    if(t<0.){if(b>0||hitA>.5)acc+=thr*min(env(rd),vec3(12.));break;}
    hitA=1.;vec3 p=ro+rd*t,n=calcN(p);Mat m=mat0(n);material(p,m);
    vec3 N=normalize(m.nrm);if(dot(N,rd)>-.02)N=normalize(N-rd*(dot(N,rd)+.03));
    acc+=thr*m.emit;vec3 T,B;basis(N,m.tang,T,B);vec3 V=vec3(dot(-rd,T),dot(-rd,B),dot(-rd,N));
    float Fc=(.04+.96*pow(1.-sat(V.z),5.))*m.coat;vec3 wo;
    if(rnd()<Fc){vec3 h=vndf(V,vec2(max(.002,m.coatRough*m.coatRough)));wo=reflect(-V,h);if(wo.z<=0.)break;}
    else{
      float a=max(.0015,m.rough*m.rough);vec2 al=vec2(a*(1.+m.aniso*6.),a/(1.+m.aniso*2.));al=min(al,vec2(1));
      vec3 f0=mix(vec3(.04),m.base,m.metal);float pS=m.metal>.5?1.:mix(.12,1.,pow(1.-sat(V.z),4.))*(1.-m.rough*.6);
      if(rnd()<pS){vec3 h=vndf(V,al);wo=reflect(-V,h);if(wo.z<=0.)break;vec3 F=f0+(1.-f0)*pow(1.-sat(dot(V,h)),5.);thr*=F*g1(wo.z,a)/pS;if(m.metal>.5)thr*=1.;}
      else{vec3 w=cosHemi(vec3(0,0,1));wo=w;thr*=m.base*(1.-m.metal)*(1.-.04)/(1.-pS);}
    }
    rd=normalize(T*wo.x+B*wo.y+N*wo.z);ro=p+n*.004;t0=.002;
    float q=max(thr.r,max(thr.g,thr.b));if(q<.02)break;
  }
  return min(acc,vec3(14.));}
/** Камера карты: плита в плоскости z=0, x 0…3.6, y 0…2.24 (0 — низ). Лёгкая перспектива. */
void cardCam(vec2 uv,out vec3 ro,out vec3 rd){vec3 c=vec3(1.8,1.12,0);ro=c+vec3(0,-.55,7.);vec3 p=vec3(uv.x*3.6,uv.y*2.24,0);rd=normalize(p-ro);}
/** Камера рамки: кольцо вокруг нуля, край картинки — радиус 1, фото закрывает круг радиуса .78. */
void ringCam(vec2 uv,out vec3 ro,out vec3 rd){vec3 p=vec3(uv*2.-1.,0);ro=vec3(0,0,9.);rd=normalize(p-ro);}

#ifdef RELIEF
#ifndef NE
#define NE .004
#endif
#ifndef SHADOW
#define SHADOW 10
#endif
/** Быстрый путь для карт: поверхность — высота hgt(p) над плитой (до ~.15). Одна точка — 12 лучей в студию, тень и затенение по рельефу.
    В ~20 раз быстрее pathTrace; нет отражений предмета в предмете. */
vec3 relief(vec3 ro,vec3 rd){
  float t=-ro.z/rd.z;for(int i=0;i<3;i++){vec3 q=ro+rd*t;t=(hgt(q.xy)-ro.z)/rd.z;}
  vec3 p=ro+rd*t;float h=hgt(p.xy);vec2 e=vec2(NE,0);
  vec3 n=normalize(vec3(hgt(p.xy-e)-hgt(p.xy+e),hgt(p.xy-e.yx)-hgt(p.xy+e.yx),2.*NE));
  Mat m=mat0(n);material(p,m);vec3 N=normalize(m.nrm),T,B;basis(N,m.tang,T,B);
  vec3 V=vec3(dot(-rd,T),dot(-rd,B),max(.02,dot(-rd,N)));vec3 T2,B2;basis(n,vec3(1,0,0),T2,B2);vec3 V2=vec3(dot(-rd,T2),dot(-rd,B2),max(.02,dot(-rd,n)));
  // Насколько соседний рельеф закрывает свет со стороны ключа и вокруг.
  vec2 kd=normalize(mix(vec2(-.9,1.),vec2(.55,1.1),uLight));float sh=0.,ao=0.;
  for(int i=1;i<=SHADOW;i++){float s=.26*pow(float(i)/float(SHADOW),1.5)*(.7+.6*rnd());sh=max(sh,(hgt(p.xy+kd*s)-h)/s-.45);float an=6.283*rnd();ao+=sat((hgt(p.xy+.16*s/.26*vec2(cos(an),sin(an)))-h)/(.16*s/.26));}
  sh=1.-.8*sat(sh*1.6);ao=1.-.75*sat(ao/float(SHADOW)*1.5);
  float a=max(.0015,m.rough*m.rough);vec2 al=min(vec2(a*(1.+m.aniso*6.),a/(1.+m.aniso*2.)),vec2(1));
  vec3 f0=mix(vec3(.04),m.base,m.metal),S=vec3(0),D=vec3(0),C=vec3(0);
  for(int i=0;i<12;i++){
    vec3 hv=vndf(V,al),w=reflect(-V,hv);
    if(w.z>0.)S+=(f0+(1.-f0)*pow(1.-sat(dot(V,hv)),5.)*(1.-m.rough))*g1(w.z,a)*env(T*w.x+B*w.y+N*w.z);
    if(m.metal<.99&&(i&1)==0)D+=2.*env(cosHemi(N));
    if(m.coat>0.&&(i&1)==0){vec3 hc=vndf(V2,vec2(max(.002,m.coatRough*m.coatRough)));vec3 wc=reflect(-V2,hc);if(wc.z>0.)C+=2.*(.04+.96*pow(1.-sat(dot(V2,hc)),5.))*env(T2*wc.x+B2*wc.y+n*wc.z);}
  }
  return (S*mix(1.,sh,.6)*mix(1.,ao,.7)+D*m.base*(1.-m.metal)*sh*ao)/12.*(1.-.06*m.coat)+C/12.*m.coat+m.emit;}
#endif
