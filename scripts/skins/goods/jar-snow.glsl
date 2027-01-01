//!use goods/_studio
//!use goods/_field
#define GLOW vec3(.62,.82,1.)
#define STEPK .65
void setup(){}
//!use goods/_jar
// Ёлочка в снегу на сугробе.
float drift(vec3 p){float h=.98+.42*exp(-dot(p.xz,p.xz)*.45)+.17*sin(p.x*1.7+.9)*cos(p.z*1.1+.4)+.24*vn(p.xz*1.1+3.);return smax((p.y-h)*.9,cavity(p)+.02,.05);}
float tier(vec3 q,float R,float h){float a=atan(q.x,q.z),r=length(q.xz);R*=1.+.05*cos(a*9.);float y=q.y+.055*R*cos(a*9.)*sat(r/R);
  vec2 n=normalize(vec2(h,R));return smax(dot(vec2(r,y-h),n),-y-.16*(1.-r/R),.10);}
float tree(vec3 p){vec3 q=p-vec3(0,1.46,0);float d=min(tier(q,1.42,1.30),min(tier((q-vec3(0,.66,0)),1.14,1.18),tier(q-vec3(0,1.30,0),.84,1.14)));return min(d,max(length(p.xz)-.20,abs(p.y-1.3)-.5));}
float stuff(vec3 p){float b=max(length(p.xz)-2.25,abs(p.y-2.)-2.);if(b>.3)return b;return min(drift(p),tree(p));}
void stuffMat(vec3 p,inout Mat m){vec3 w=vec3(.90,.95,1.);
  if(drift(p)<tree(p)){m.base=w;m.rough=.7;m.emit=vec3(.03,.045,.07);return;}
  float s=smoothstep(.50,.60,vn3(p*vec3(2.3,1.5,2.3)+2.)+.16*sin(p.y*9.6+1.2)+.10*(p.y-2.6))*smoothstep(.2,.4,m.nrm.y);
  m.base=mix(hex(0x1E8A52),w,s);m.rough=mix(.5,.75,s);}
