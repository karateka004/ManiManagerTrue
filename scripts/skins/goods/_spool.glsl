// Катушка: две точёные щёчки, между ними намотанная нить. Богаче с редкостью — TIER: 0 светлый орех; 1 точёный орех с латунным ободком;
// 2 тёмное дерево, широкий гравированный латунный обруч и втулка; 3 золочёная резьба, рубин во втулке, шёлковый блеск нити. Контур у всех один. Нить не окрашена — от неё остаётся свет и тень.
// Контур нити в поле 62×66 (цвет палитры под картинкой): M8.0 16V21.2Q7.1 22.6 8.0 24.0Q7.1 25.2 8.0 26.7Q7.1 27.9 8.0 29.4Q7.2 30.5 8.0 32.0Q7.3 33.3 8.0 34.5Q7.3 36.0 8.1 37.2Q7.3 38.3 8.2 39.8Q7.4 41.0 8.3 42.5Q7.7 43.5 8.3 45.5V48C8.5 59.8 47.6 59.8 47.7 48V45.0Q48.1 43.3 47.8 42.7Q48.3 40.9 47.9 39.8Q48.4 38.2 48.0 37.3Q48.4 36.2 48.0 34.7Q48.4 33.2 48.1 32.0Q48.5 30.9 48.1 29.4Q48.5 28.2 48.1 26.7Q48.5 25.2 48.1 24.0Q48.5 23.0 48.1 21.2V16ZM41.6 49.7Q43.7 49.9 44.7 50.1Q45.7 50.4 46.7 50.8Q47.7 51.2 48.4 51.7Q49.2 52.2 49.6 52.9Q50.0 53.6 50.2 54.5Q50.4 55.4 50.5 56.6Q50.6 57.8 50.8 58.9Q50.9 59.9 51.2 60.9Q51.5 61.8 52.1 62.7Q52.6 63.5 53.6 64.0Q54.5 64.4 55.6 64.4Q56.6 64.4 57.6 64.0Q58.6 63.7 59.3 63.1Q60.1 62.5 60.9 60.8A1.3 1.3 0 0 0 58.5 59.9Q58.1 60.8 57.7 61.1Q57.3 61.4 56.7 61.6Q56.1 61.8 55.5 61.8Q55.0 61.9 54.7 61.7Q54.4 61.6 54.2 61.2Q53.9 60.9 53.7 60.1Q53.5 59.4 53.3 58.4Q53.2 57.5 53.1 56.3Q53.0 55.2 52.7 53.9Q52.4 52.6 51.7 51.5Q51.0 50.4 50.0 49.6Q48.9 48.9 47.7 48.4Q46.5 47.9 45.3 47.6Q44.1 47.3 41.7 47.1A1.3 1.3 0 0 0 41.6 49.7Z
const vec3 C0=vec3(-.30,0,0);const float H=5.36,FR=2.38,FT=.86,P=.268;
// Хвостик — сглаженная ломаная: сошёл с катушки, лёг через щёчку и завился на полке.
const vec3 T[7]=vec3[7](vec3(.70,1.50,1.66),vec3(1.34,1.50,1.66),vec3(1.96,1.20,1.72),vec3(2.00,.45,1.72),vec3(2.18,-.06,1.62),vec3(2.72,.0,1.46),vec3(2.84,.42,1.40));
float tail(vec3 p){float b=length(p-vec3(1.8,.7,1.6))-1.5;if(b>.3)return b;float d=9.;
  for(int i=0;i<5;i++){vec3 a=(T[i]+T[i+1])*.5,m=T[i+1],c=(T[i+1]+T[i+2])*.5,o=a;
    for(int k=1;k<=5;k++){float t=float(k)*.2;vec3 n=mix(mix(a,m,t),mix(m,c,t),t),q=p-o,e=n-o;d=min(d,length(q-e*sat(dot(q,e)/dot(e,e))));o=n;}}
  return d-.115;}
float yarn(vec3 w){vec3 p=w-C0;float r=length(p.xz),a=atan(p.x,p.z),y=p.y-H*.5;
  float R=1.99-.10*pow(abs(y)/1.85,4.);if(r>R+.3)return min(max(r-R-.12,abs(y)-2.1),tail(w));
  float u=(y-a*P*4./(2.*PI))/P,f=fract(u)-.5;
  float d=r-(R-P*.5+P*.52*sqrt(max(.02,1.-3.7*f*f)));
  return min(max(max(d,abs(y)-2.1),.72-r),tail(w));}
/** Щёчка: r — от оси, fy — от середины щёчки (вверх и вниз от катушки — плюс), top — над торцом. */
void disk(vec3 w,out vec3 p,out float r,out float a,out float fy,out float top){p=w-C0;r=length(p.xz);a=atan(p.x,p.z);fy=(abs(p.y-H*.5)-(H-FT)*.5);top=abs(p.y-H*.5)-H*.5;}
float wood(vec3 w){vec3 p;float r,a,fy,top;disk(w,p,r,a,fy,top);
  float d=extr(r-FR,fy,FT*.5,.15);
#if TIER==0
  // Точёная канавка по ободу и отверстие с фаской.
  d=max(d,-(length(vec2(r-FR-.015,fy-.02))-.055));
  d=smax(d,-(r-.60),.10);d=smax(d,-(length(vec2(r-1.62,top))-.05),.03);
  return min(d,max(r-.9,max(.60-r,abs(p.y-H*.5)-H*.5+.2)));
#elif TIER==1
  // Профиль: две выкружки по ободу, на торце — ступень и валик.
  d=smax(d,-(length(vec2(r-FR-.03,abs(fy)-.235))-.085),.03);
  d=smax(d,-(r-.60),.10);d=smax(d,-box2(vec2(r-1.30,top),vec2(.34,.07),.03),.05);d=smax(d,-(length(vec2(r-1.98,top))-.05),.03);
  return min(d,max(r-.9,max(.60-r,abs(p.y-H*.5)-H*.5+.2)));
#elif TIER==2
  d=extr(r-FR+.07,fy,FT*.5-.02,.10);d=smax(d,-box2(vec2(r-1.45,top),vec2(.42,.05),.03),.04);
  return smax(d,-(r-.86),.02);
#else
  // Золочёная резьба: лепестки на торце, витой обод между двумя валиками.
  float k=14.,q=abs(fract(a*k/(2.*PI))-.5),pet=sqrt(max(0.,1.-pow(abs(q*2.),2.2)));
  float in1=smoothstep(1.02,1.16,r)*smoothstep(2.06,1.92-.16*q*2.,r);
  d=smax(d,top+.18*in1*(1.-.85*pet),.02);d=smax(d,-(length(vec2(r-2.12,top))-.05),.02);
  float rope=sqrt(max(0.,1.-pow(abs(fract(a*26./(2.*PI)+fy*1.1)*2.-1.),2.4)));
  d=smax(d,-(box2(vec2(r-FR-.02,fy),vec2(.10-.085*rope,.215),.03)),.02);
  return smax(d,-(r-.90),.02);
#endif
}
/** Латунь: обод и втулка. */
float brass(vec3 w){
#if TIER==0
  return 9.;
#else
  vec3 p;float r,a,fy,top;disk(w,p,r,a,fy,top);
#if TIER==1
  float d=length(vec2(max(0.,abs(r-FR-.005)-.01),max(0.,abs(fy)-.085)))-.05;
  return min(d,length(vec2(r-.69,top-.005))-.075);
#elif TIER==2
  // Обруч: бортики бусиной, между ними гравировка — ромбы с точкой.
  float d=extr(abs(r-FR+.03)-.045,fy,.335,.03);
  d=smin(d,length(vec2(r-FR-.01,abs(fy)-.325))-.062,.02);
  float u=a*18./(2.*PI),f=abs(fract(u)-.5),e=abs(f*.62+abs(fy)*.78-.20);
  float cut=max(.030-e*.9,.055-length(vec2(f*.80,fy)));
  if(abs(r-FR)<.14)d+=.9*clamp(cut,0.,.035);
  float bush=max(extr(abs(r-.72)-.16,top+.05,.13,.05),-(length(vec2(r-.72,top-.085))-.035));
  return min(d,min(bush,max(abs(r-.60)-.05,abs(p.y-H*.5)-H*.5+.1)));
#else
  // Оправа камня: валик и зубцы.
  float t=atan(p.x,p.z),z=abs(fract(t*8./(2.*PI))-.5)*2.*PI/8.*.72;
  float d=min(length(vec2(r-.84,top-.02))-.10,max(r-.84,abs(top+.16)-.05));
  return smin(d,length(vec3(r-.70,top-.12,z))-.085,.04);
#endif
#endif
}
/** Рубин: огранённый купол. */
float gem(vec3 w){
#if TIER<3
  return 9.;
#else
  vec3 p=w-C0;p.y-=H;if(p.y<-1.5)return 9.;float a=atan(p.x,p.z),s=2.*PI/8.;a=mod(a+s*.5,s)-s*.5;float r=length(p.xz),x=r*cos(a);
  float b=mod(atan(p.x,p.z),s)-s*.5,x2=r*cos(b);
  float d=max(x-.68,p.y-.30);d=max(d,dot(vec2(x,p.y),vec2(.60,.80))-.52);d=max(d,dot(vec2(x2,p.y),vec2(.78,.626))-.60);return max(d,-p.y-.2);
#endif
}
float solid(vec3 p){return min(wood(p),min(brass(p),gem(p)));}
float map(vec3 p){return min(yarn(p),solid(p));}
void material(vec3 w,inout Mat m){
  float wd=wood(w),br=brass(w),ge=gem(w);
  if(yarn(w)<min(wd,min(br,ge))){m.base=vec3(.48);m.rough=TIER==3?.34:.55;m.coat=TIER==3?2.2:1.;m.coatRough=TIER==3?.15:.36;return;}
  if(ge<min(wd,br)){m.base=vec3(.62,.012,.05);m.rough=.06;m.metal=1.;m.coat=1.;m.coatRough=.04;m.emit=vec3(.10,.002,.008);return;}
  if(br<wd){m.base=TIER==3?vec3(1.,.60,.18):vec3(1.,.57,.18);m.metal=1.;m.rough=.24;m.emit=vec3(.03,.014,.003);return;}
#if TIER==3
  {vec3 p=w-C0;m.base=vec3(1.,.50,.10);m.metal=1.;m.rough=.25;m.emit=vec3(.075,.028,.003);return;}
#endif
  // Орех: кольца от сердцевины видны на торце, по ободу — тихие продольные волокна.
  vec3 p=w-C0;vec2 q=p.xz+vec2(.35,.2)+.07*vec2(vn(p.zx*1.2),vn(p.xz*1.1+4.));float r=length(q),a=atan(q.x,q.y);
  float k=fract(r*4.2+.35*vn(vec2(a*2.,r)));k=smoothstep(0.,.8,k)*smoothstep(1.,.84,k);
  float side=smoothstep(.5,.15,abs(m.nrm.y)),fib=vn(vec2(a*22.,r*2.+p.y*.35));
  vec3 w0=hex(0xE9B678),w1=hex(0xA96A33);
#if TIER==1
  w0=hex(0xDD9C5C);w1=hex(0x94522A);
#elif TIER==2
  w0=hex(0xA4502E);w1=hex(0x5A2018);
#endif
  m.base=mix(w0,w1,mix(.10+.62*k,.16+.24*fib,side));m.base*=mix(.30,1.,max(smoothstep(.55,.64,length(p.xz)),smoothstep(H-.5,H,p.y)));
  m.rough=.40;m.coat=.7;m.coatRough=.24;}
// Нить и щёчки — разными файлами: нить общая (для легендарной — шёлковая), щёчки по редкости; свет и тени — от всей катушки.
vec4 render(vec2 uv){vec3 ro,rd;goodCam(uv,vec2(6.2,6.6),.85,ro,rd);
#ifdef THREAD
  if(uLight<.5)return vec4(0);
#endif
  float t=march(ro,rd,0.);if(t<0.)return vec4(0);vec3 p=ro+rd*t;bool y=yarn(p)<solid(p);float a;
#ifdef THREAD
  if(!y)return vec4(0);return vec4(vec3(dot(pathTrace(ro,rd,a),vec3(.3,.59,.11))),1);}
#else
  if(y)return vec4(0);return vec4(pathTrace(ro,rd,a)*1.15,1);}
#endif
