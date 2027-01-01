//!lights
//!lift 06160e
//!q 93
//!spp 160
// Ёлочные огни: рубиновый стеклянный шар на ветке, вокруг гирлянда не в фокусе; второй свет — студия справа и другие огни гирлянды.
const vec3 B=vec3(287.,63.,0.); const float R=45.;
const vec3 P0=vec3(384.,176.,-14.),P1=vec3(300.,150.,6.),P2=vec3(220.,142.,10.);
vec3 bez(vec3 a,vec3 b,vec3 c,float t){return mix(mix(a,b,t),mix(b,c,t),t);}
float soft(vec3 d,vec3 c,vec3 u,vec2 s,float e){vec3 n=normalize(c);float k=dot(d,n);if(k<=0.)return 0.;vec3 q=d/k-n;u=normalize(u-n*dot(u,n));vec3 v=cross(n,u);vec2 a=abs(vec2(dot(q,u),dot(q,v)))-s;return smoothstep(e,-e,max(a.x,a.y));}
/** Горит ли огонёк: в двух светах гирлянда перемигивается. */
float tw(float i){return mix(.45,1.25,.5+.5*cos(PI*uLight+PI*step(.5,h11(i*5.3+.7))));}
vec3 lamp(float i){float h=h11(i*2.7+.4);return h<.66?vec3(1.,.47,.10):h<.84?vec3(1.,.25,.06):vec3(1.,.58,.20);}
/** Студия в отражениях + огоньки гирлянды. */
vec3 env(vec3 d){
  vec3 k=normalize(mix(vec3(-.95,.85,.95),vec3(.50,1.0,.95),uLight));
  vec3 c=mix(vec3(.006,.014,.011),vec3(.07,.11,.09),smoothstep(-.6,1.,d.y))+vec3(.30,.27,.22)*pow(sat(dot(d,k)*.5+.5),6.);
  vec3 u=vec3(1,.12,0);float w=soft(d,k,u,vec2(.44,.56),.09);w*=mix(.45,1.,smoothstep(-.25,.35,dot(d-k,vec3(-.4,.9,0))));
  c+=vec3(1.,.95,.87)*8.*w;
  c+=vec3(.66,.84,1.)*2.6*soft(d,mix(vec3(1.5,.05,.55),vec3(-1.5,.1,.55),uLight),vec3(0,1,0),vec2(.95,.10),.07);
  c+=vec3(1.,.60,.28)*.55*soft(d,vec3(.2,-1.2,.6),vec3(1,0,0),vec2(.9,.25),.3);
  for(int i=0;i<16;i++){float f=float(i);vec3 l=normalize(vec3(h11(f+.2)*2.4-1.2,h11(f+40.2)*1.6-.9,h11(f+80.2)*.9-.35));c+=lamp(f)*tw(f)*3.2*smoothstep(.9975,.9990,dot(d,l));}
  return c;}
/** Капсула: расстояние по лучу и доля вдоль иголки. */
vec2 cap(vec3 ro,vec3 rd,vec3 a,vec3 b,float r){vec3 ba=b-a,oa=ro-a;float bb=dot(ba,ba),bd=dot(ba,rd),bo=dot(ba,oa),A=bb-bd*bd,H=bb*dot(oa,rd)-bo*bd,C=bb*dot(oa,oa)-bo*bo-r*r*bb,h=H*H-A*C;
  if(h<0.)return vec2(-1);float t=(-H-sqrt(h))/A,y=bo+t*bd;if(y>0.&&y<bb)return vec2(t,y/bb);
  vec3 oc=y<=0.?oa:ro-b;float e=dot(rd,oc),g=dot(oc,oc)-r*r;h=e*e-g;return h>0.?vec2(-e-sqrt(h),step(0.,y)):vec2(-1);}
struct Hit{float t;vec3 n;float u;float id;};
void twig(vec3 ro,vec3 rd,vec3 a,vec3 b,vec3 c,float cnt,float len,float sd,inout Hit H){
  for(float i=0.;i<cnt;i++){float t=(i+.3)/cnt,f=i+sd;vec3 p=bez(a,b,c,t),x=normalize(bez(a,b,c,t+.02)-p);
    vec3 y=normalize(cross(x,vec3(0,0,1))),z=cross(x,y);float an=i*2.39996+h11(f)*.6;vec3 o=y*cos(an)+z*sin(an);
    float L=len*mix(.78,1.1,h11(f+.37))*mix(1.,.62,smoothstep(.75,1.,t));
    vec3 e=p+normalize(x*mix(.75,1.15,h11(f+.71))+o)*L+vec3(0,-1.2,0);
    vec2 h=cap(ro,rd,p,e,.80);if(h.x>0.&&h.x<H.t){vec3 q=ro+rd*h.x;H=Hit(h.x,normalize(q-mix(p,e,h.y)),h.y,f);}}
  for(float i=0.;i<8.;i++){vec3 p=bez(a,b,c,i/8.),e=bez(a,b,c,(i+1.)/8.);vec2 h=cap(ro,rd,p,e,mix(2.3,1.1,i/8.));if(h.x>0.&&h.x<H.t){vec3 q=ro+rd*h.x;H=Hit(h.x,normalize(q-mix(p,e,h.y)),0.,-1.);}}}
float near(vec2 p,vec3 a,vec3 b,vec3 c){vec3 m=bez(a,b,c,.5);return min(seg(p,a.xy,m.xy),seg(p,m.xy,c.xy));}
Hit branch(vec3 ro,vec3 rd,vec2 p){Hit H=Hit(1e5,vec3(0),0.,0.);
  if(near(p,P0,P1,P2)<31.)twig(ro,rd,P0,P1,P2,210.,22.,1.,H);
  vec3 a=bez(P0,P1,P2,.20),b=vec3(348.,146.,16.),c=vec3(336.,113.,22.);
  if(near(p,a,b,c)<26.)twig(ro,rd,a,b,c,96.,18.,301.,H);
  return H;}
vec3 bulb(int i){return i==0?vec3(247.,151.,16.):i==1?vec3(318.,138.,26.):vec3(350.,121.,30.);}
vec3 needle(vec3 q,vec3 rd,Hit h){
  vec3 base=h.id<0.?hex(0x4a2d1c):mix(hex(0x0a2a22),mix(hex(0x1f5f49),hex(0x4c8a62),h11(h.id+.9)),smoothstep(.05,1.,h.u));
  vec3 k=normalize(mix(vec3(-.7,.8,.6),vec3(.5,.9,.6),uLight)),f=normalize(vec3(.9,.1,.3));
  float ao=mix(.16,1.,smoothstep(0.,.9,h.u))*mix(.45,1.,smoothstep(-14.,14.,q.z));
  vec3 c=base*(vec3(1.,.93,.82)*1.5*pow(sat(dot(h.n,k)*.62+.38),2.4)+vec3(.35,.55,.75)*.5*sat(dot(h.n,f))+.10)*ao;
  vec3 hv=normalize(k-rd);c+=vec3(1.,.95,.85)*.30*pow(sat(dot(h.n,hv)),38.)*ao;
  for(int i=0;i<3;i++){vec3 l=bulb(i)-q;float d2=dot(l,l);c+=(base+.02)*lamp(float(i)*3.+1.)*tw(float(i)+20.)*260./(d2+50.)*sat(dot(h.n,normalize(l))*.5+.5);}
  return c;}
/** Золотой колпачок с петлёй. */
float capS(vec3 p){p-=vec3(B.x,B.y+R,0);float a=atan(p.z,p.x),l=length(p.xz);
  float d=box2(vec2(l-.0,p.y-3.2),vec2(9.2+.45*cos(a*22.)*smoothstep(7.,0.,p.y),4.6),1.3);
  d=smin(d,length(vec2(l-9.4,p.y+.9))-1.0,.8);
  d=min(d,length(vec2(length(p.xz)*1.,(p.y-7.5)*1.6))-4.);
  vec3 q=p-vec3(0,12.6,0);q.xz=rot(.6)*q.xz;d=min(d,length(vec2(length(q.xy)-4.3,q.z))-.85);return d;}
vec3 gold(vec3 p,vec3 rd){vec2 e=vec2(1,-1)*.05;vec3 n=normalize(e.xyy*capS(p+e.xyy)+e.yyx*capS(p+e.yyx)+e.yxy*capS(p+e.yxy)+e.xxx*capS(p+e.xxx));
  vec3 w=normalize(reflect(rd,n)+.30*(vec3(rnd(),rnd(),rnd())-.5));float ao=mix(.35,1.,smoothstep(B.y+R-2.,B.y+R+7.,p.y));
  return vec3(1.,.66,.28)*(env(w)*1.05+.05)*ao;}
vec4 render(vec2 uv){
  vec2 p=uv*vec2(360,224);
  // Тонкая линза: резкость на переднем крае шара.
  float la=6.2832*rnd(),lr=sqrt(rnd())*15.;vec3 ro=vec3(200.+lr*cos(la),96.+lr*sin(la),900.),rd=normalize(vec3(p,16.)-ro);
  // Фон: хвойная глубина.
  float d=length((p-vec2(300.,96.))*vec2(1.,1.1));
  vec3 c=mix(hex(0x0d1f18),hex(0x1d4c39),exp(-pow(d/120.,1.5)))*mix(.7,1.,smoothstep(20.,260.,p.x));
  c*=.8+.4*fbm(p/38.,3);
  // Гирлянды не в фокусе: три провисшие нити, дальние огни мельче и тише.
  for(int i=0;i<33;i++){float f=float(i),n=mod(f,11.)/10.,k=floor(f/11.),u=n+(h11(f+.3)-.5)*.07;
    vec2 a0=k<1.?vec2(232.,196.):k<2.?vec2(312.,128.):vec2(232.,34.),a1=k<1.?vec2(372.,150.):k<2.?vec2(382.,84.):vec2(384.,40.);
    vec2 o=mix(a0,a1,u)-vec2(0.,(k<1.?40.:k<2.?34.:34.)*4.*u*(1.-u)*.5)+(vec2(h11(f+7.1),h11(f+9.4))-.5)*9.;
    float s=mix(4.5,12.5,pow(h11(f+20.7),1.2))*(k<2.?1.:.85),r=length(p-o)/s,I=mix(.16,.75,h11(f+33.1))*tw(f)*smoothstep(226.,312.,o.x);
    vec3 l=lamp(f)*I;c+=l*smoothstep(1.,.74,r)*mix(.70,1.,smoothstep(.35,.85,r))+l*.16*exp(-r*r*.28);}
  float tm=1e5;
  Hit h=branch(ro,rd,p);if(h.t<1e4){tm=h.t;c=needle(ro+rd*tm,rd,h);}
  // Шар.
  vec3 oc=ro-B;float b=dot(oc,rd),q=b*b-dot(oc,oc)+R*R;
  if(q>0.){float t=-b-sqrt(q);if(t<tm){tm=t;vec3 x=ro+rd*t,n=(x-B)/R;float mu=sat(-dot(n,rd));
    float F=.07+.93*pow(1.-mu,5.),hit=0.;
    vec3 r1=reflect(rd,n),e1=env(r1);
    // Ветка над шаром отражается в стекле.
    if(r1.y>.1){Hit g=Hit(1e5,vec3(0),0.,0.);twig(x,r1,P0,P1,P2,90.,25.,1.,g);if(g.t<1e4){e1=needle(x+r1*g.t,r1,g);hit=1.;}}
    vec3 j=vec3(rnd(),rnd(),rnd())-.5,r2=normalize(reflect(rd,normalize(n+j*.10))),r3=normalize(reflect(rd,normalize(n+j*.85)));
    vec3 ruby=vec3(.60,.010,.030);
    vec3 s=ruby*(mix(min(env(r2),vec3(2.2)),e1,hit)*.55+env(r3)*.80)+vec3(.030,.0005,.002);
    // Два тонких золотых пояска по экватору.
    vec3 m=n;m.yz=rot(-.26)*m.yz;float la2=asin(clamp(m.y,-1.,1.)),px=.010;
    float g=max(smoothstep(px,0.,abs(la2+.02)-.012),smoothstep(px,0.,abs(la2+.075)-.004));
    s=mix(s,vec3(1.,.66,.28)*(env(r2)*.55+env(r3)*.9+.03),g);
    s*=mix(.30,1.,smoothstep(.985,.90,n.y));
    c=s*(1.-F)+e1*F*.85+max(e1-2.6,0.)*.42;
  }}
  // Колпачок.
  if(abs(p.x-B.x)<14.&&p.y>B.y+R-6.&&p.y<B.y+R+22.){float t=900.-16.;for(int i=0;i<60;i++){float s=capS(ro+rd*t);if(s<.03){if(t<tm){tm=t;c=gold(ro+rd*t,rd);}break;}t+=s*.8;if(t>930.)break;}}
  // Золотая нитка от петли к ветке.
  {vec2 t2=vec2(B.x+1.,B.y+R+17.);float q1=abs(seg(p,t2,vec2(B.x+3.5,150.))-.0);if(tm>889.&&p.y<148.)c=mix(c,vec3(.50,.28,.09),smoothstep(.75,.25,q1));}
  // Огоньки на ветке и их ореол.
  for(int i=0;i<3;i++){vec3 o=bulb(i),z=ro-o;vec3 l=lamp(float(i)*3.+1.);float k=tw(float(i)+20.),bb=dot(z,rd),dd=sqrt(max(dot(z,z)-bb*bb,0.));
    if(dd<2.7&&-bb<tm+6.)c=mix(l,vec3(1.,.9,.7),smoothstep(2.7,.3,dd))*3.2*k;
    c+=l*k*(.30*exp(-dd/4.5)+.055*exp(-dd/17.));}
  return vec4(c,1);}
