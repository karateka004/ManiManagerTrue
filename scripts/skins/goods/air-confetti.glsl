//!use goods/_studio
//!use goods/_field
//!use goods/_paper
#define STEPK .8
#define CNT 8
mat3 M[CNT];float K;
const vec2 P[CNT]=vec2[CNT](vec2(-1.18,3.26),vec2(-.40,3.48),vec2(.42,3.20),vec2(1.10,3.34),vec2(1.36,2.66),vec2(-.50,2.82),vec2(.48,2.58),vec2(-1.40,2.48));
const float KD[CNT]=float[CNT](4.,1.,2.,3.,8.,7.,9.,10.);
void setup(){for(int i=0;i<CNT;i++){float f=float(i);M[i]=eul(-.3+.9*(h11(f+3.)-.5),1.5*(h11(f+13.)-.5),6.28*h11(f+23.));}}
float map(vec3 p){float d=9.;for(int i=0;i<CNT;i++){vec3 q=p-vec3(P[i],.3);float l=length(q)-.50;if(l<d){float e=l>.12?l:paper(q*M[i],KD[i],.80);if(e<d){d=e;K=KD[i];}}}return d;}
void material(vec3 p,inout Mat m){map(p);paperMat(K,m);}
//!use goods/_air
