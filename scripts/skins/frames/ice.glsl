//!pt
//!spp 120
#define OWN_ENV
#define CNT 13.
// Лёд: цельное кольцо крупных сколов. Грань отражает студию, под ней видна вторая, нижняя грань; толща — голубая, рёбра — белые.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
float map(vec3 p){return p.z;}
void material(vec3 p,inout Mat m){}
// Вершины: k=0 наружный край, 1 гребень, 2 внутренний край; i — номер по кругу; s — верхняя или нижняя сторона.
vec3 vtx(float i,int k,float s){i=mod(i,CNT);float h=h11(i*3.7+float(k)*41.+s*97.),g=h11(i*5.3+float(k)*23.+s*61.);
  float a=(i+(k==1?.5:0.)+.34*(h-.5))/CNT*2.*PI,r=k==0?.968+.02*(g-.5):k==1?.89+.04*(g-.5):.765;
  return vec3(r*cos(a),r*sin(a),k==0?.015+.02*h:k==1?.085+.05*h:.03+.02*h);}
/** Грань под точкой: нормаль, ближайшее ребро, номер. */
bool facet(vec2 p,float s,out vec3 n,out float e,out float id,out float z){
  float i0=floor(atan(p.y,p.x)/(2.*PI)*CNT);
  for(float j=-2.;j<3.;j++)for(int t=0;t<4;t++){float i=i0+j;vec3 A,B,C;
    if(t==0){A=vtx(i,0,s);B=vtx(i+1.,0,s);C=vtx(i,1,s);}else if(t==1){A=vtx(i+1.,0,s);B=vtx(i+1.,1,s);C=vtx(i,1,s);}
    else if(t==2){A=vtx(i+1.,2,s);B=vtx(i,2,s);C=vtx(i,1,s);}else{A=vtx(i+1.,1,s);B=vtx(i+1.,2,s);C=vtx(i,1,s);}
    vec2 ab=B.xy-A.xy,bc=C.xy-B.xy,ca=A.xy-C.xy;
    vec3 w=vec3(ab.x*(p.y-A.y)-ab.y*(p.x-A.x),bc.x*(p.y-B.y)-bc.y*(p.x-B.x),ca.x*(p.y-C.y)-ca.y*(p.x-C.x));
    if(min(w.x,min(w.y,w.z))>=0.){n=normalize(cross(B-A,C-A));vec3 q=w/vec3(length(ab),length(bc),length(ca));if(t==0)q.x=9.;if(t==2)q.x=9.;e=min(q.x,min(q.y,q.z));id=mod(i,CNT)*4.+float(t);z=A.z-dot(n.xy,p-A.xy)/n.z;return true;}}
  return false;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);vec2 p=uv*2.-1.;vec3 n,m;float e,id,z,e2,id2,z2;
  if(!facet(p,0.,n,e,id,z))return vec4(0);
  n=normalize(n+.05*vec3(rnd2()-.5,0));
  float F=.04+.96*pow(1.-sat(-dot(rd,n)),5.);vec3 c=F*2.2*env(reflect(rd,n));
  c+=.10*env(reflect(rd,n));
  vec3 d=refract(rd,n,1./1.5);float th=.10+z;vec2 q=p+d.xy/max(.3,-d.z)*th*1.6;float R=length(q);q*=clamp(R,.79,.945)/R;
  if(!facet(q,1.,m,e2,id2,z2)){m=vec3(0,0,1);e2=1.;id2=0.;}
  vec3 o=reflect(d,normalize(vec3(m.xy*1.25,m.z)));vec3 w=refract(o,-n,1.5);if(dot(w,w)<.1)w=reflect(o,-n);w.z=abs(w.z);
  vec3 sig=vec3(8.5,2.3,.35)*(.45+1.1*h11(id2*2.3+5.))*(1.1-.45*dot(p,vec2(-.6,.8)));
  c+=env(normalize(w))*exp(-sig*(th+z2)*1.25)*1.15+vec3(.05,.16,.26)*.55;
  // Рёбра: верхние — яркие, нижние — мягкий просвет.
  c+=vec3(.75,.93,1.)*(.50*smoothstep(.0055,.0,e)+.05*smoothstep(.010,.0,e2));
  float r=length(p);c+=vec3(.6,.9,1.)*.25*smoothstep(.945,.98,r);
  return vec4(c,1);}
