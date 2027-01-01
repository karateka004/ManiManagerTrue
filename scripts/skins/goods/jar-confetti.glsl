//!use goods/_studio
//!use goods/_field
//!use goods/_paper
#define GLOW vec3(.55,.60,.68)
#define STEPK .8
// Горка цветного конфетти.
#define CNT 38
mat3 M[CNT];vec3 P[CNT];float K;
void setup(){for(int i=0;i<CNT;i++){float f=float(i),u=(f+.5)/float(CNT),r=1.80*sqrt(u),a=f*2.39996+.4;
  P[i]=vec3(r*cos(a),.64+1.55*(1.-u)*(.55+.45*h11(f+2.))+.25*h11(f*3.+1.),r*sin(a));M[i]=eul(-1.05+1.1*(h11(f+40.)-.5),1.6*(h11(f+50.)-.5)-.0,6.28*h11(f+60.));}}
//!use goods/_jar
float stuff(vec3 p){float b=max(length(p.xz)-2.25,abs(p.y-1.3)-1.5);if(b>.3)return b;float d=9.;for(int i=0;i<CNT;i++){vec3 q=p-P[i];float l=length(q)-.60;if(l<d){float e=l>.12?l:paper(q*M[i],float(i),1.1);if(e<d){d=e;K=float(i);}}}
  return max(d,cavity(p)+.03);}
void stuffMat(vec3 p,inout Mat m){stuff(p);paperMat(K,m);}
