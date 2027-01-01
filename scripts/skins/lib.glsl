#version 300 es
precision highp float; precision highp int;
// Общая часть рендера вещей (scripts/skins/bake.cjs). Сцена — файл cards/<id>.glsl или frames/<id>.glsl.
uniform vec2 uRes; uniform int uPass; uniform float uLight; uniform vec2 uJit;
out vec4 outColor;
#define PI 3.14159265359
#define sat(x) clamp(x,0.,1.)
uint rngS; uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
float rnd(){rngS=pcg(rngS);return float(rngS)/4294967296.;}
vec2 rnd2(){return vec2(rnd(),rnd());}
float h11(float p){return float(pcg(floatBitsToUint(p+.137)))/4294967296.;}
float h21(vec2 p){return float(pcg(uint(int(floor(p.x))+32768)+65536u*pcg(uint(int(floor(p.y))+32768))))/4294967296.;}
vec2 h22(vec2 p){return vec2(h21(p),h21(p+vec2(117.,59.)));}
float h31(vec3 p){return h21(p.xy+vec2(37.,17.)*floor(p.z));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){float z=floor(p.z),f=p.z-z;f=f*f*(3.-2.*f);return mix(vn(p.xy+vec2(37.,17.)*z),vn(p.xy+vec2(37.,17.)*(z+1.)),f);}
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*vn(p);p=rot(.62)*p*2.03+7.1;a*=.5;}return s;}
float fbm3(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*vn3(p);p=p*2.03+vec3(7.1,3.7,1.9);p.xy=rot(.62)*p.xy;a*=.5;}return s;}
float ridge(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*(1.-abs(2.*vn(p)-1.));p=rot(.62)*p*2.07+5.3;a*=.5;}return s;}
/** Ячейки: x — до ближайшей точки, y — до границы, z — номер ячейки. */
vec3 voro(vec2 p){vec2 n=floor(p),f=p-n,mg,mr;float md=8.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h21(n+g+31.);}}float d1=md;md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec3(sqrt(d1),md,id);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float box2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float box3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*sat(dot(q,c)/dot(c,c)));}
float extr(float d,float z,float h,float r){vec2 w=vec2(d,abs(z)-h)+r;return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
vec3 hsv(float h,float s,float v){return v*mix(vec3(1),sat(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.),s);}
/** Плёнка: цвет интерференции по толщине (нм) и косинусу угла. */
vec3 film(float nm,float c){vec3 l=vec3(650,545,455);return .5-.5*cos(4.*PI*1.38*nm*sqrt(1.-(1.-c*c)/1.9)/l);}
/** sRGB-цвет (как в макете) → линейный. */
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 hex(int h){return lin(vec3((h>>16)&255,(h>>8)&255,h&255)/255.);}
/** Плёночная кривая (AgX-подобная): яркое уходит в белый мягко, цвет не рвётся. */
vec3 tone(vec3 c){c=max(c,0.);mat3 m=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),n=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=m*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return sat(n*c);}
