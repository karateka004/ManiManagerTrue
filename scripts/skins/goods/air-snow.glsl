//!use goods/_studio
//!use goods/_field
// Снежинки-пушинки: мягкие белые шарики.
void setup(){}
const vec3 P[9]=vec3[9](vec3(-1.24,3.34,.18),vec3(1.14,3.42,.20),vec3(1.56,2.36,.16),vec3(-1.56,2.50,.17),vec3(-.66,3.62,.13),vec3(.60,3.68,.12),vec3(-.96,2.96,.12),vec3(1.06,2.92,.14),vec3(1.60,3.06,.10));
float map(vec3 p){float d=9.;for(int i=0;i<9;i++)d=min(d,length(p-vec3(P[i].xy,.3))-P[i].z);return d;}
void material(vec3 p,inout Mat m){m.base=vec3(.90,.95,1.);m.rough=.8;m.emit=vec3(.05,.07,.10);}
//!use goods/_air
