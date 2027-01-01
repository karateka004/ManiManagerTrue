//!use goods/_studio
//!use goods/_field
//!use goods/_coin
#define STEPK .8
mat3 M[3];
mat3 eul(float x,float y,float z){float a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return mat3(c,0,-d,0,1,0,d,0,c)*mat3(1,0,0,0,a,b,0,-b,a)*mat3(e,f,0,-f,e,0,0,0,1);}
const vec4 P[3]=vec4[3](vec4(-1.14,2.86,.3,.46),vec4(1.08,3.14,.3,.50),vec4(-.40,3.44,.3,.34));
void setup(){M[0]=eul(1.20,-.55,.1);M[1]=eul(1.05,.62,-.1);M[2]=eul(.75,.25,.3);}
float map(vec3 p){float d=9.;for(int i=0;i<3;i++){vec3 q=p-P[i].xyz;float l=length(q)-P[i].w*1.15;d=min(d,l>.15?l:coin(q*M[i],P[i].w,P[i].w*.16));}return d;}
void material(vec3 p,inout Mat m){coinMat(m);}
//!use goods/_air
