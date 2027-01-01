//!pt
//!lights
//!spp 110
//!q 46
#define OWN_ENV
#define TMAX 11.
#define STEPS 80
// Гирлянда: густая хвоя, ягоды и двенадцать стеклянных лампочек. uLight — горит другая половина.
/** Студия ярче общей: ключ слева сверху, холодная полоса справа, тёплый отсвет снизу. */
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  vec3 c=mix(vec3(.05,.05,.07),vec3(.42,.44,.50),smoothstep(-.6,1.,d.y))+vec3(.95,.90,.82)*pow(sat(dot(d,k)*.5+.5),5.);c*=mix(1.,.6,smoothstep(.55,.97,d.z));
  c+=vec3(1.,.96,.88)*7.5*soft(d,k,vec3(1,.35,0),vec2(.55,.32),.2);
  c+=vec3(.62,.80,1.)*3.4*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.9,.15),.1);
  c+=vec3(1.,.66,.40)*1.1*soft(d,vec3(.1,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
float gId;
/** Слой хвои: n игл, корень на радиусе rr, d — куда растёт игла (вбок, наружу, вверх). */
float needles(vec3 p,float n,float rr,vec3 d,float s){float a=atan(p.x,p.y)*n/6.28319,o=9.;float c=floor(a);
  for(int i=-2;i<=0;i++){float id=c+float(i),h=h11(mod(id+2.*n,n)+s),g=h11(mod(id+2.*n,n)*1.7+s+50.);float t=(id+.5+(h-.5)*.7)*6.28319/n;
    vec2 R=vec2(sin(t),cos(t)),T=vec2(R.y,-R.x);vec3 A=vec3(R*(rr+(g-.5)*.03),0.),D=d*(.8+.35*g);D.x+=(h-.5)*.05;D.z+=(g-.5)*.03;
    vec3 B=vec3(T*D.x+R*D.y,D.z),q=p-A;float k=sat(dot(q,B)/dot(B,B));float l=length(q-B*k)-mix(.0088,.0036,k);if(l<o){o=l;gId=h+k*10.;}}
  return o;}
float fir(vec3 p){float o=needles(p,104.,.885,vec3(.060,.088,.0),1.);float i=gId,d;
  d=needles(p,112.,.880,vec3(.060,-.108,.012),11.);if(d<o){o=d;i=gId;}
  d=needles(p,84.,.895,vec3(.070,.066,.040),21.);if(d<o){o=d;i=gId;}
  d=needles(p,96.,.875,vec3(.074,-.082,.044),31.);if(d<o){o=d;i=gId;}
  d=needles(p,76.,.888,vec3(.085,.014,.062),41.);if(d<o){o=d;i=gId;}
  gId=i;return o;}
vec2 sec(vec2 p,float n,float o,out float id){float a=atan(p.x,p.y)+o,s=6.28319/n;id=floor(a/s+.5);a-=id*s;id=mod(id+n,n);return length(p)*vec2(sin(a),cos(a));}
/** Лампочки: x — стекло, y — цоколь. */
vec2 bulbs(vec3 p,out float id,out vec3 q){vec2 s=sec(p.xy,12.,0.,id);q=vec3(s.x,s.y-.888,p.z-.088);q.xy=rot(mod(id,2.)<.5?.95:2.1)*q.xy;
  float y=q.y+.006;float w=.054*sqrt(sat(1.-pow(abs(y)/.066,2.)))*(1.-.28*sat(y/.06));float d=(length(q.xz)-w)*.8;d=max(d,abs(y)-.066);
  float c=extr(length(q.xz)-.024,q.y+.064,.016,.005);return vec2(d,c-.0015*cos(q.y*700.));}
float berry(vec3 p,out float id){vec2 s=sec(p.xy,12.,.2618,id);float d=9.;for(int i=0;i<3;i++){float f=float(i)*2.0944+id;vec3 q=vec3(s.x+.023*cos(f),s.y-.886-.023*sin(f),p.z-.066);d=min(d,length(q)-.0225);}return d;}
float core(vec3 p){float r=length(p.xy);return min(length(vec2(r-.880,p.z+.03))-.040,extr(abs(r-.83)-.06,p.z+.05,.02,.012));}
float map(vec3 p){float R=length(p.xy);vec2 B=abs(vec2(R-.885,p.z-.02))-vec2(.115,.135);float bb=length(max(B,0.));if(bb>.03)return bb;float i;vec3 q;vec2 b=bulbs(p,i,q);return min(min(min(fir(p),core(p)),berry(p,i)),min(b.x,b.y));}
vec3 tint(float id){int i=int(mod(id,4.)+.5);return i==0?hex(0xFF3B3B):i==1?hex(0xFFB52E):i==2?hex(0x2FD6FF):hex(0xFF5FA8);}
bool lit(float id){return mod(floor(id+.5),2.)==(uLight<.5?0.:1.);}
void material(vec3 p,inout Mat m){float i,j;vec3 q;vec2 b=bulbs(p,i,q);float f=fir(p),n=gId,k=berry(p,j),c=core(p),o=min(f,c);
  if(b.y<min(o,min(k,b.x))){m.base=vec3(1.,.70,.32);m.metal=1.;m.rough=.22;return;}
  if(b.x<min(o,k)){vec3 t=tint(i);m.coat=1.;m.coatRough=.03;m.rough=.5;
    if(lit(i)){float g=sat(m.nrm.z);m.emit=t*mix(.9,2.0,g*g)+vec3(1.,.85,.6)*1.0*pow(g,10.);m.base=t*.3;}else{m.base=t*.55;m.emit=t*.10;}return;}
  if(k<o){m.base=hex(0xC8102E);m.rough=.4;m.coat=1.;m.coatRough=.08;return;}
  float t=fract(n/10.)*10.;float tip=floor(n)/10.;tip=sat((n-fract(n))/10.);
  m.base=f<c?mix(hex(0x0E7A4C),hex(0x86DE8C),sat(n/10.)):hex(0x07351F);m.rough=.42;m.coat=.35;m.coatRough=.2;
  // Отсвет горящих лампочек на соседней хвое.
  vec3 gl=vec3(0);for(int u=-1;u<=1;u++){float a=atan(p.x,p.y),id=floor(a/.5236+.5)+float(u);float w=mod(id+12.,12.);if(lit(w)){vec3 L=vec3(.888*sin(id*.5236),.888*cos(id*.5236),.09);float d=length(p-L);gl+=tint(w)*exp(-d*d*75.);}}
  m.emit=gl*.34;}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.5,a);}
