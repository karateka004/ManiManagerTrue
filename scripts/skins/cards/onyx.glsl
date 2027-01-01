//!lights
//!lift 0c0f16
//!spp 200
//!q 92
// Оникс: огранённый чёрный кристалл парит над полированным камнем. Внутри — дымчатая синева и молочный слой, по рёбрам холодный свет.
float soft(vec3 d,vec3 c,vec3 u,vec2 s,float e){vec3 n=normalize(c);float k=dot(d,n);if(k<=0.)return 0.;vec3 q=d/k-n;u=normalize(u-n*dot(u,n));vec3 v=cross(n,u);vec2 a=abs(vec2(dot(q,u),dot(q,v)))-s;return smoothstep(e,-e,max(a.x,a.y));}
/** Свет расставлен под грани: верхняя ловит большой софтбокс, правая — холодную стену, лицевая — косое окно; остальное чёрное. */
vec3 env(vec3 d){float a=1.-uLight,b=uLight;
  vec3 c=mix(vec3(.012,.018,.032),vec3(.022,.030,.046),smoothstep(-.6,1.,d.y));
  c+=vec3(.95,.97,1.)*soft(d,vec3(mix(-.20,.40,b),1.,.5),vec3(1,.2,0),vec2(.20,.5),.30)*mix(4.2,3.4,b);
  c+=vec3(.66,.80,1.)*soft(d,vec3(1.,mix(-.06,-.66,b),-.34),vec3(0,1,0),vec2(.16,.5),.24)*mix(2.6,2.,b);
  c+=vec3(.62,.72,.86)*.42*soft(d,vec3(mix(-.56,-.20,b),-.16,.9),vec3(1,1.5,0),vec2(.9,.055),.02);
  c+=vec3(.62,.72,.86)*.20*soft(d,vec3(mix(-.40,-.04,b),-.16,.9),vec3(1,1.5,0),vec2(.9,.018),.015);
  c+=vec3(.55,.68,.88)*soft(d,vec3(-.72,.52,-.72),vec3(0,1,0),vec2(.22,.3),.30)*mix(.30,1.9,b);
  c+=vec3(.34,.50,.80)*.55*soft(d,vec3(.25,.75,-.9),vec3(1,0,0),vec2(.7,.2),.3);
  c+=vec3(.26,.36,.54)*.45*soft(d,vec3(-.1,-1.,-.1),vec3(1,0,0),vec2(.5,.35),.4);
  return c;}
const float PW=.42; // грани чуть выпуклые: отражение идёт переходом, а не заливкой
const int NP=19;vec4 P[NP];mat3 M;const vec3 C=vec3(2.83,.82,.75);
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
/** Огранка: шестигранный столб и две острые вершины с неравными гранями — силуэт живого кристалла. */
void gem(){M=rz(-.27)*rx(.20)*ry(.30);int k=0;
  for(int i=0;i<6;i++){float a=float(i)*PI/3.,j=h11(float(i)+4.),q=h11(float(i)+21.);vec3 h=vec3(cos(a),0,sin(a));
    P[k++]=vec4(h,.300+.045*j);
    P[k++]=vec4(normalize(h+vec3(0,.74,0)),.385+.06*q);
    P[k++]=vec4(normalize(h+vec3(0,-.80,0)),.400+.05*j);}
  P[k++]=vec4(normalize(vec3(.62,.62,.62)),.41);}
/** Луч и выпуклый многогранник: вход, выход и номера граней. */
bool hit(vec3 o,vec3 d,out float a,out float b,out int ia,out int ib){a=-1e9;b=1e9;ia=ib=0;
  for(int i=0;i<NP;i++){float n=dot(d,P[i].xyz),s=P[i].w-dot(o,P[i].xyz);if(abs(n)<1e-6){if(s<0.)return false;continue;}float t=s/n;if(n<0.){if(t>a){a=t;ia=i;}}else if(t<b){b=t;ib=i;}}
  return b>a;}
/** Нормаль грани со скруглённым ребром (фаска ловит свет). */
vec3 bevel(vec3 p,int i,float w){vec3 n=P[i].xyz;for(int j=0;j<NP;j++){if(j==i)continue;float s=(P[j].w-dot(p,P[j].xyz))/max(.15,length(cross(P[i].xyz,P[j].xyz)));if(s<w)n+=P[j].xyz*pow(1.-s/w,1.5);}return normalize(n+(p-P[i].xyz*P[i].w)*PW);}
float fres(float c,float e){float s=1.-e*e*(1.-c*c);if(s<0.)return 1.;s=sqrt(s);float a=(e*c-s)/(e*c+s),b=(c-e*s)/(c+e*s);return .5*(a*a+b*b);}
vec3 back(vec2 p){ // глубокий фон: холодное свечение за кристаллом
  vec3 c=mix(hex(0x0b0f16),hex(0x121823),smoothstep(0.,2.2,p.y));
  float g=exp(-dot((p-vec2(2.75,1.15))*vec2(.9,1.),(p-vec2(2.75,1.15))*vec2(.9,1.))*1.5);
  return c+hex(0x3a4656)*.9*g*smoothstep(.9,2.6,p.x+.3);}
vec3 shade(vec3 o,vec3 d,out float a){float t0,t1;int i,j;a=0.;if(!hit(o,d,t0,t1,i,j))return vec3(0);a=1.;
  vec3 p=o+d*t0,n=bevel(p,i,.022);if(dot(n,d)>0.)n=P[i].xyz;
  float e=1.-sat(dot(normalize(n-(p-P[i].xyz*P[i].w)*PW),P[i].xyz)),F=fres(-dot(n,d),1./1.62);F=mix(F,1.,.13+.5*sat(e*9.));
  vec3 j3=(vec3(rnd(),rnd(),rnd())-.5)*.03;
  vec3 T=vec3(1.-F),L=F*env(M*normalize(reflect(d,normalize(n+j3*.5))));d=refract(d,n,1./1.62);
  for(int b=0;b<7;b++){hit(p,d,t0,t1,i,j);float s=max(t1,0.);
    // Молочный слой оникса: тонкая полоса поперёк кристалла.
    for(int q=0;q<3;q++){float y=(-.10-.075*float(q)-p.y-.05*p.x)/(d.y+.05*d.x);if(y>.001&&y<s)L+=T*exp(-vec3(2.8,2.1,1.55)*y)*vec3(.50,.58,.70)*(q==1?.20:.06);}
    T*=exp(-vec3(2.8,2.1,1.55)*s);p+=d*s;vec3 m=bevel(p,j,.02);float f=fres(sat(dot(m,d)),1.62);
    if(rnd()<f){d=reflect(d,m);if(dot(d,P[j].xyz)>-.01)d=reflect(d,P[j].xyz);d=normalize(d);}
    else{vec3 w=refract(d,-m,1.62);if(w==vec3(0))break;L+=T*env(M*w);break;}
    if(max(T.r,max(T.g,T.b))<.01)break;}
  return L;}
vec4 render(vec2 uv){gem();
  vec3 c0=vec3(1.8,1.12,0),ro=c0+vec3(0,-.3,7.),rd=normalize(vec3(uv*vec2(3.6,2.24),0)-ro);vec2 p=uv*vec2(3.6,2.24);
  float a;vec3 o=(ro-C)*M,d=rd*M,g=shade(o,d,a),c=back(p);
  // Пол: слабое размытое отражение кристалла.
  float fl=smoothstep(.26,.10,p.y);
  if(a<.5){vec3 q=ro;q.y=.20-ro.y;vec3 e=rd;e.y=-e.y;e=normalize(e+(vec3(rnd(),rnd(),rnd())-.5)*.05);q.y=.10*2.-ro.y;float r;vec3 z=shade((q-C)*M,e*M,r);c=c*mix(1.,.6,fl)+z*r*.22*fl;c+=hex(0x3d5f95)*.10*exp(-pow((p.x-2.84)*1.7,2.)-pow((p.y-.13)*9.,2.));}
  else c=g;
  return vec4(c,1);}
