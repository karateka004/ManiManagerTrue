//!use goods/_studio
//!use goods/_field
//!use goods/_star
#define STEPK .8
mat3 M[4];
mat3 eul(float x,float y,float z){float a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return mat3(c,0,-d,0,1,0,d,0,c)*mat3(1,0,0,0,a,b,0,-b,a)*mat3(e,f,0,-f,e,0,0,0,1);}
const vec4 P[4]=vec4[4](vec4(-.98,3.26,.3,.42),vec4(.84,3.30,.3,.46),vec4(1.40,2.62,.3,.28),vec4(-1.46,2.54,.3,.25));
void setup(){M[0]=eul(-.1,-.4,.35);M[1]=eul(-.15,.3,-.28);M[2]=eul(-.1,.35,.5);M[3]=eul(-.1,-.2,-.5);}
float map(vec3 p){float d=9.;for(int i=0;i<4;i++){vec3 q=p-P[i].xyz;float l=length(q)-P[i].w*1.1;d=min(d,l>.15?l:star(q*M[i],P[i].w));}return d;}
void material(vec3 p,inout Mat m){starMat(m);}
//!use goods/_air
