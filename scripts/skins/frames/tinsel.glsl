//!pt
//!spp 90
//!q 31
#define OWN_ENV
#define TMAX 11.
#define STEPS 80
// Мишура: пышный жгут из узких полосок фольги; золото и серебро обвивают друг друга по спирали.
/** Студия ярче общей: ключ слева сверху, холодная полоса справа, тёплый отсвет снизу. */
vec3 env(vec3 d){vec3 k=normalize(vec3(-.8,1.,.95));
  vec3 c=mix(vec3(.05,.05,.07),vec3(.42,.44,.50),smoothstep(-.6,1.,d.y))+vec3(.95,.90,.82)*pow(sat(dot(d,k)*.5+.5),5.);c*=mix(1.,.35,smoothstep(.55,.97,d.z));
  c+=vec3(1.,.96,.88)*7.5*soft(d,k,vec3(1,.35,0),vec2(.55,.32),.2);
  c+=vec3(.62,.80,1.)*3.4*soft(d,vec3(1.5,-.1,.7),vec3(0,1,0),vec2(.9,.15),.1);
  c+=vec3(1.,.66,.40)*1.1*soft(d,vec3(.1,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
vec3 gM;
float strips(vec3 p,float n,float rr,vec3 d,float s){float a=atan(p.x,p.y)*n/6.28319,o=9.;float c=floor(a);
  int w=d.x>0.?-2:0;for(int i=w;i<=w+2;i++){float id=mod(c+float(i)+n,n),h=h11(id+s),g=h11(id*1.7+s+50.);float t=(c+float(i)+.5+(h-.5)*.8)*6.28319/n;
    vec2 R=vec2(sin(t),cos(t)),T=vec2(R.y,-R.x);vec3 A=vec3(R*rr,0.),D=d*(.72+.42*g);D.x+=(h-.5)*.09;D.z+=(g-.5)*.05;
    vec3 B=vec3(T*D.x+R*D.y,D.z),q=p-A;float k=sat(dot(q,B)/dot(B,B));q-=B*k;float l=length(q)-mix(.0076,.0050,k);if(l<o){o=l;gM=vec3(h+s,k,t);}}
  return o;}
float foil(vec3 p){float o=9.,d;vec3 m;
  vec3 v[9]=vec3[9](vec3(.050,.096,-.02),vec3(-.045,.092,.015),vec3(.050,-.118,.0),vec3(-.055,-.112,.018),vec3(.080,.066,.045),vec3(-.080,-.088,.045),vec3(-.088,.040,.062),vec3(.088,-.052,.066),vec3(.095,.008,.078));
  for(int i=0;i<9;i++){d=strips(p,128.-float(i)*5.,.885,v[i],float(i)*11.+1.);if(d<o){o=d;m=gM;}}
  gM=m;return o;}
float core(vec3 p){float r=length(p.xy);return min(length(vec2(r-.880,p.z+.045))-.030,extr(abs(r-.83)-.06,p.z+.05,.02,.012));}
float map(vec3 p){float R=length(p.xy);vec2 B=abs(vec2(R-.885,p.z-.02))-vec2(.115,.12);float bb=length(max(B,0.));if(bb>.03)return bb;return min(foil(p),core(p));}
void material(vec3 p,inout Mat m){float d=foil(p);vec3 g=gM;m.metal=1.;
  if(core(p)<d){m.base=vec3(.70,.34,.08);m.rough=.35;return;}
  float a=atan(p.x,p.y),r=length(p.xy);float w=sin(a*8.+(r-.885)*22.);
  m.base=w>.1?vec3(1.,.56,.14):vec3(.90,.94,1.);m.rough=.24;
  m.nrm=normalize(m.nrm+1.1*vec3(h11(g.x*91.)-.5,h11(g.x*37.)-.5,.15));}
vec4 render(vec2 uv){vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.9,a);}
