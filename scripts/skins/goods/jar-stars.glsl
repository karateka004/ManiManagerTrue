//!use goods/_studio
//!use goods/_field
//!use goods/_star
#define GLOW vec3(1.,.66,.20)
#define STEPK .8
// Золотые звёзды горкой.
#define CNT 6
mat3 M[CNT];
mat3 eul(float x,float y,float z){float a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return mat3(c,0,-d,0,1,0,d,0,c)*mat3(1,0,0,0,a,b,0,-b,a)*mat3(e,f,0,-f,e,0,0,0,1);}
const vec4 P[CNT]=vec4[CNT](vec4(-1.05,1.18,.95,1.02),vec4(1.08,1.14,.98,1.02),vec4(.02,1.98,.20,1.16),vec4(.02,.90,.60,.80),vec4(-1.15,1.35,-.9,.95),vec4(1.2,1.4,-.9,.95));
void setup(){M[0]=eul(-.30,-.30,.22);M[1]=eul(-.35,.30,-.30);M[2]=eul(-.18,.05,-.08);M[3]=eul(-.5,.1,.6);M[4]=eul(-.2,-.4,.9);M[5]=eul(-.2,.4,.4);}
//!use goods/_jar
float stuff(vec3 p){float b=max(length(p.xz)-2.2,abs(p.y-1.6)-1.7);if(b>.3)return b;float d=9.;for(int i=0;i<CNT;i++){vec3 q=p-P[i].xyz;float R=P[i].w,l=length(q)-R*1.08;if(l<d)d=min(d,l>.15?l:star(q*M[i],R));}return d;}
void stuffMat(vec3 p,inout Mat m){starMat(m);}
