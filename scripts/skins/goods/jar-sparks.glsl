//!use goods/_studio
//!use goods/_field
#define GLOW vec3(1.,.34,.06)
#define STEPK .7
// Угольки: тёмные колотые куски, в трещинах тлеет жар.
#define CNT 7
vec3 D[9];
const vec4 P[CNT]=vec4[CNT](vec4(-1.20,.98,.80,.72),vec4(.15,.92,1.15,.66),vec4(1.30,1.0,.62,.74),vec4(-.55,1.72,.05,.78),vec4(.72,1.68,-.05,.72),vec4(-1.2,1.1,-.9,.8),vec4(1.1,1.1,-1.,.8));
void setup(){for(int i=0;i<9;i++){float z=1.-2.*(float(i)+.5)/9.,a=float(i)*2.4;D[i]=vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);}}
//!use goods/_jar
float coal(vec3 q,float R,float k){q.xz=rot(k*2.1)*q.xz;q.xy=rot(k*1.3+.3)*q.xy;float d=-9.;for(int i=0;i<9;i++)d=smax(d,dot(q,D[i])-R*(.84+.16*sin(k*3.7+float(i)*2.9)),.10);return d;}
float stuff(vec3 p){float b=max(length(p.xz)-2.25,abs(p.y-1.5)-1.5);if(b>.3)return b;float d=9.;for(int i=0;i<CNT;i++){vec3 q=p-P[i].xyz;float l=length(q)-P[i].w*1.35;if(l<d)d=min(d,l>.15?l:coal(q,P[i].w,float(i)));}
  return max(d,cavity(p)+.03)+.02*vn3(p*5.);}
void stuffMat(vec3 p,inout Mat m){m.base=vec3(.030,.024,.022);m.rough=.55;m.coat=.5;m.coatRough=.35;
  float c=abs(vn3(p*2.1+3.)-.5)*2.,g=smoothstep(.17,.0,c)*smoothstep(2.9,.6,p.y);float low=smoothstep(1.3,.5,p.y)*vn3(p*3.);
  m.emit=(vec3(1.,.17,.018)*g*3.2+vec3(1.,.42,.08)*pow(g,4.)*7.)+vec3(1.,.14,.015)*low*1.2;}
