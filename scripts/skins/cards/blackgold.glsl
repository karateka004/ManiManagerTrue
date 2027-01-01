//!pt
//!lift 110e0b
//!lights
//!spp 700
//!q 90
// Чёрное золото: крупная монета чёрного лака — литой золотой кант с гуртом, внутри золотая розетка-восьмилучевик. Парит вполоборота.
#define OWN_ENV
#define STEPK .8
#define BOUNCES 4
#define TMAX 12.
vec3 env(vec3 d){
  vec3 k=normalize(mix(vec3(-1.15,.95,.02),vec3(.9,.9,.75),uLight));
  vec3 c=mix(vec3(.010,.009,.008),vec3(.10,.095,.09),smoothstep(-.4,1.,d.y));
  c+=vec3(1.,.93,.82)*.7*pow(sat(dot(d,k)*.5+.5),7.);
  c+=vec3(1.,.95,.86)*5.*soft(d,k,vec3(1,.4,0),vec2(.55,.3),.2);
  c+=vec3(.8,.88,1.)*2.2*soft(d,mix(vec3(1.5,-.1,.5),vec3(-1.4,-.2,.6),uLight),vec3(0,1,0),vec2(.9,.12),.1);
  c+=vec3(1.,.66,.35)*.7*soft(d,vec3(.1,-1.2,.5),vec3(1,0,0),vec2(.9,.25),.3);
  return c;}
const vec3 P0=vec3(2.96,.84,0);const float R=.63;
vec3 loc(vec3 p){p-=P0;p.xy=rot(-.16)*p.xy;p.xz=rot(.52)*p.xz;p.yz=rot(-.20)*p.yz;return p;}
float star(vec2 q){float a=atan(q.y,q.x),r=length(q);float s=PI/4.;float i=floor(a/s+.5);a-=i*s;vec2 u=r*vec2(cos(a),abs(sin(a)));
  float L=mod(i,2.)<.5?.355:.235;vec2 n=normalize(vec2(.075,L-.075));return dot(u-vec2(L,0),n);}
int id;
float map(vec3 w){vec3 p=loc(w);float r=length(p.xy),a=atan(p.y,p.x),z=abs(p.z);
  float body=extr(r-(R-.05),p.z,.050,.01);
  float rim=extr(abs(r-(R-.045))-.045,p.z,.092-.0*r,.022);
  float gu=.006*smoothstep(-.02,.0,r-R+.004)*smoothstep(-.2,.6,cos(a*96.));rim-=gu;
  float bead=length(vec2(abs(fract(a/(2.*PI)*56.)-.5)*(2.*PI/56.)*(R-.125),length(vec2(r-(R-.125),z-.05))))-.0135;
  float st=star(p.xy);float ridge2=max(st*.9,z-.05-.055*sat(-st*6.));
  float ring=length(vec2(r-.42,z-.05))-.008;
  float g=min(min(rim,bead),min(ridge2,ring));
  id=g<body?1:0;return min(g,body);}
void material(vec3 p,inout Mat m){map(p);
  if(id==1){m.base=vec3(1.,.60,.21);m.metal=1.;m.rough=.2;}
  else{m.base=vec3(.010,.009,.009);m.rough=.5;m.coat=1.;m.coatRough=.24;}}
vec4 render(vec2 uv){vec3 ro,rd;cardCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);
  vec2 q=uv*vec2(3.6,2.24);float g=exp(-dot((q-P0.xy)*vec2(.75,1.),(q-P0.xy)*vec2(.75,1.))*1.1);
  vec3 bg=vec3(.0016,.0013,.001)+mix(vec3(.050,.034,.014),vec3(.045,.033,.017),uLight)*g;
  // мягкая тень-отсвет под монетой
  bg*=1.-.55*exp(-pow(length((q-P0.xy-vec2(.10,-.16))/vec2(.86,.84)),6.));
  return vec4(a>.5?c:bg,1);}
