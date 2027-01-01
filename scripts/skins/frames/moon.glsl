//!pt
//!spp 800
#define OWN_ENV
// Лунный свет: серебряный серп обнимает тёмную сторону — глубокое синее стекло с редкими звёздами.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#define PHI 2.55
float wid(float a){float c=.5+.5*cos(a-PHI);return .010+.090*pow(c,.85);}
float floorK;/* дно кратера — темнее */
float crat(vec3 p){float d=0.;floorK=0.;/* угол от середины серпа, место по ширине, размер */const vec3 K[6]=vec3[6](vec3(-1.05,.95,.036),vec3(-.56,.70,.052),vec3(-.28,1.35,.026),vec3(.10,.85,.062),vec3(.44,1.30,.030),vec3(.80,.80,.046));
  for(int i=0;i<6;i++){float a=PHI+K[i].x,w=wid(a),R=K[i].z*sqrt(w/.1);float r=.978-w*K[i].y;
  float e=length(p.xy-r*vec2(cos(a),sin(a)))/R;floorK=max(floorK,smoothstep(1.05,.2,e));d+=R*.20*pow(max(0.,1.-e*e),1.5);}return d;}
float cres(vec3 p){float r=length(p.xy),a=atan(p.y,p.x),w=wid(a);vec2 q=vec2(r-(.978-w),p.z-.01);float d=length(vec2(q.x,q.y*1.25))-w;return (d+(p.z>0.?crat(p):0.))*.7;}
float dark(vec3 p){float r=length(p.xy);return smax(abs(r-.872)-.088,length(vec2(r-.872,p.z+.13))-.165,.02);}
float map(vec3 p){return min(cres(p),max(dark(p),-p.z-.06));}
void material(vec3 p,inout Mat m){
  if(cres(p)<dark(p)){float a=atan(p.y,p.x);m.base=mix(vec3(.66,.72,.86),vec3(.97,.97,.98),.5+.5*cos(a-PHI));m.metal=1.;m.rough=.38;m.coat=.0;m.base*=1.-.28*smoothstep(.42,.72,vn(p.xy*7.+3.));m.base*=mix(vec3(1),vec3(.62,.66,.80),floorK);float lw=.5+.5*cos(a-PHI),edge=smoothstep(.0,1.,(.978-length(p.xy))/(2.*wid(a)));m.emit=vec3(.10,.13,.20)*lw+vec3(.10,.17,.34)*edge*edge*.55;}
  else{float r=length(p.xy),a=atan(p.y,p.x);m.base=mix(hex(0x161C4C),hex(0x3B3F9C),smoothstep(-.8,1.,-cos(a-PHI)*.5+.5*p.y));m.rough=.3;m.coat=1.;m.coatRough=.12;m.emit=vec3(.006,.012,.05);
    for(float i=0.;i<16.;i++){float b=PHI+PI+(i-7.5)*.215+.13*(h11(i*1.9+3.)-.5),R=.81+.13*h11(i*2.7+7.);float e=length(p.xy-R*vec2(cos(b),sin(b)))/(.004+.0055*h11(i+70.));m.emit+=vec3(.8,.9,1.)*2.2*smoothstep(1.3,.5,e);}}}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.35,a);}
