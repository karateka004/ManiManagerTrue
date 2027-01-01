//!pt
//!spp 320
#define OWN_ENV
#define STEPS 100
// Ледяная кромка: полированный синий обод, сверху — шапка снега с подтёками, снизу намёрзли сосульки.
// Студия рамок: большой тёплый софтбокс слева сверху, светлое небо, холодная полоса справа снизу.
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.05,.055,.08),vec3(.74,.74,.76),smoothstep(.15,.95,up));
  c+=vec3(1.,.97,.92)*4.6*soft(d,vec3(-.8,1.,.85),vec3(1,.6,0),vec2(.75,.3),.25);
  c+=vec3(.62,.78,1.)*1.7*soft(d,vec3(1.3,-.5,.8),vec3(.4,1,0),vec2(.8,.15),.12);
  c+=vec3(1.,.78,.55)*.45*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
float rim(vec3 p){float r=length(p.xy),x=r-.846;return smax(smax(abs(x)-.068,p.z-.045-.02*cos(x*26.),.02),-p.z-.05,.01);}
float ice(vec3 p){float r=length(p.xy),a=atan(p.x,p.y);/* 0 вверху */float A=abs(a);
  // Шапка: толщина сходит на нет к трём и девяти часам.
  float w=smoothstep(2.05,.75,A+.16*sin(a*3.+1.));float n=vn(vec2(a*5.2+40.,3.))*.6+vn(vec2(a*11.+9.,7.))*.4;
  float lo=mix(.885,.872-.085*n,w),hi=mix(.885,.955+.022*vn(vec2(a*6.+5.,1.)),w);
  float c=(lo+hi)*.5,h=max((hi-lo)*.5,.001);
  float d=length(vec2((r-c)/1.,(p.z-.045)*1.05))-h*.98;
  vec2 q=vec2(r-c,p.z-.03);float H=.082*smoothstep(0.,.04,h)+.0001;d=(length(q/vec2(h,H))-1.)*min(h,H);d=max(d,-1.);if(w<.02)d=.2;
  // Капли подтёков.
  for(float i=-4.;i<5.;i++){float b=i*.27+.1*(h11(i+20.)-.5),l=.04+.05*h11(i+3.);vec2 u=vec2(sin(b),cos(b));vec2 e=vec2(dot(p.xy,vec2(u.y,-u.x)),dot(p.xy,u));
    float y=clamp(e.y,.885-l,.915);d=smin(d,length(vec3(e.x,e.y-y,p.z-.062))-.024-.006*h11(i+8.),.03);}
  return d;}
/** Намёрзший снизу край и сосульки: x — угол от низа, y — длина; строго вниз. */
float drip(vec3 p){const vec2 K[9]=vec2[9](vec2(-.66,.030),vec2(-.50,.062),vec2(-.33,.040),vec2(-.19,.086),vec2(-.045,.058),vec2(.085,.094),vec2(.25,.046),vec2(.40,.070),vec2(.58,.034));
  float r=length(p.xy),b=atan(p.x,-p.y),w=smoothstep(.95,.45,abs(b)),n=vn(vec2(b*7.+20.,2.));
  float lo=mix(.895,.872-.03*n,w),hi=mix(.895,.925,w),h=max((hi-lo)*.5,.0005);vec2 q=vec2(r-(lo+hi)*.5,p.z-.022);float H=.055*smoothstep(0.,.03,h)+.0001;
  float d=w<.02?1.:(length(q/vec2(h,H))-1.)*min(h,H);
  for(int i=0;i<9;i++){vec2 o=.900*vec2(sin(K[i].x),-cos(K[i].x));float l=K[i].y,y=(o.y-p.y)/l;float R=(.012+.19*l)*pow(1.-sat(y),.8)+.0025;
    d=smin(d,length(vec3(p.x-o.x,max(0.,max(y-1.,-y))*l,p.z-.026))-R,.022);}
  return d;}
float map(vec3 p){return min(rim(p),min(ice(p)*.8,drip(p)*.8));}
void material(vec3 p,inout Mat m){float R=rim(p),I=ice(p)*.8,D=drip(p)*.8;
  if(R<min(I,D)){m.base=vec3(.16,.36,.78);m.metal=1.;m.rough=.17;}
  else if(I<D){float k=sat((p.z-.035)/.065);m.base=mix(hex(0x8FC4F5),hex(0xFFFFFF),k);k*=smoothstep(.15,.75,m.nrm.z);m.base=mix(hex(0x5E9BE0),m.base,smoothstep(.1,.8,m.nrm.z));m.emit=mix(vec3(.05,.20,.42),vec3(.30,.32,.35),k);m.rough=.6;m.coat=.5;m.coatRough=.3;}
  else{m.base=hex(0xA9DBF7);m.emit=vec3(.08,.22,.34);m.rough=.25;m.coat=1.;m.coatRough=.08;}}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.1,a);}
