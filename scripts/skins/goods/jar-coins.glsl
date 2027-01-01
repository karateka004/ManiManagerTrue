//!use goods/_studio
//!use goods/_field
//!use goods/_coin
#define GLOW vec3(1.,.62,.16)
#define STEPK .8
void setup(){}
//!use goods/_jar
// Три стопки монет: две, пять и три.
float pile(vec3 p,vec2 c,float n,float R){float h=.155,y=p.y-FLOORY,i=clamp(floor(y/(2.*h)),0.,n-1.),d=9.;
  for(float k=-1.;k<2.;k++){float j=clamp(i+k,0.,n-1.);vec2 o=(h22(vec2(j*3.+c.x*7.,j+5.))-.5)*.13;d=min(d,coin(p-vec3(c.x+o.x,FLOORY+h+2.*h*j,c.y+o.y),R,h-.008));}return d;}
float stuff(vec3 p){float b=max(length(p.xz)-2.2,abs(p.y-1.5)-1.6);if(b>.3)return b;
  return min(min(pile(p,vec2(-1.28,.55),3.,.84),pile(p,vec2(.05,-.55),7.,.90)),pile(p,vec2(1.26,.62),5.,.84));}
void stuffMat(vec3 p,inout Mat m){coinMat(m);}
