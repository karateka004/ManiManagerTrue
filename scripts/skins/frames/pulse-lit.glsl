//!q 72
//!alpha
// «Пульс»: кардиограмма из белого золота, врезанная в эмаль акцента, четыре удара по кругу.
// Оправа из полированного металла, в ней — эмаль: прозрачное окно, сквозь которое виден цвет акцента (его кладёт FrameRing).
const vec3 LD=vec3(-.55,.75,.62);
/** Полированный обод с центром c и полушириной w: конусные блики по кругу, как у точёного кольца. */
vec3 bezel(float r,float a,float c,float w,vec3 lo,vec3 hi){float x=clamp((r-c)/w,-1.,1.);vec2 u=vec2(cos(a),sin(a));
  vec3 n=normalize(vec3(u*x*1.5,sqrt(max(.06,1.-x*x))));vec3 L=normalize(LD),h=normalize(L+vec3(0,0,1));
  float s=.26+.34*dot(n,L)+.9*pow(sat(dot(n,h)),14.)+.34*pow(sat(dot(n,normalize(vec3(.75,-.5,.5)+vec3(0,0,1)))),20.);
  s*=.72+.42*pow(.5+.5*cos(2.*(a-2.2)),3.);return mix(lo,hi,sat(s))*(1.-.35*pow(abs(x),6.));}
/** Стекло эмали: блик и тень. rgb — белое или чёрное, a — сила. */
vec4 glaze(vec2 p){float r=length(p);vec2 u=p/r;float x=(r-.8775)/.0775;vec3 n=normalize(vec3(u*x*1.1,sqrt(max(.05,1.-x*x*.9))));
  vec3 L=normalize(LD),h=normalize(L+vec3(0,0,1));float s=.20*(dot(n,L)-.55);s-=.30*smoothstep(.62,1.,abs(x));
  s+=.60*pow(sat(dot(n,h)),34.)+.12*pow(sat(dot(n,h)),7.)+.12*pow(sat(dot(n,normalize(vec3(.75,-.45,.5)+vec3(0,0,1)))),26.);
  return s>0.?vec4(1,1,1,min(s/.65,.92)):vec4(0,0,0,.85*(1.-exp(s/.30)));}
/** Положить b (с силой k) поверх a — цвет без предумножения. */
vec4 over(vec4 a,vec3 b,float k){float o=k+a.a*(1.-k);return vec4((b*k+a.rgb*a.a*(1.-k))/max(o,1e-4),o);}
vec4 setting(vec2 p,vec3 lo,vec3 hi){float r=length(p),a=atan(p.y,p.x);vec4 o=glaze(p);
  o=over(o,bezel(r,a,.9775,.0225,lo,hi),smoothstep(.953,.957,r));o=over(o,bezel(r,a,.786,.017,lo,hi),smoothstep(.805,.801,r));
  // Тень оправы на эмали.
  return o;}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,c=b-a;return length(q-c*sat(dot(q,c)/dot(c,c)));}
float ecg(vec2 q){vec2 P[11]=vec2[11](vec2(-.72,0),vec2(-.27,0),vec2(-.215,.020),vec2(-.16,0),vec2(-.085,0),vec2(-.055,-.022),vec2(-.005,.060),vec2(.050,-.058),vec2(.088,0),vec2(.17,0),vec2(.72,0));
  float d=9.;for(int i=0;i<10;i++)d=min(d,sg(q,P[i],P[i+1]));return min(d,length(q-vec2(.235,0))+9.);}
vec4 render(vec2 uv){vec2 p=uv*2.-1.;float r=length(p),a=atan(p.y,p.x);vec4 o=setting(p,hex(0x39414c),hex(0xffffff));
  float w=PI*.5,t=atan(p.x,p.y);t-=floor(t/w+.5)*w;vec2 q=vec2(t*.8775,r-.8775);float in_=smoothstep(.956,.952,r)*smoothstep(.802,.806,r);
  float d=ecg(q);o=over(o,vec3(1),.42*exp(-pow(d/.026,2.))*in_);o=over(o,vec3(0),.45*smoothstep(.020,.008,ecg(q+vec2(-.004,.007)))*in_);
  o=over(o,mix(hex(0xdfe9f5),hex(0xffffff),sat(.5+q.y*9.)),smoothstep(.0125,.0085,d)*in_);
  o.a=floor(o.a*36.+.5)/36.;o.a*=smoothstep(1.002,.996,r)*smoothstep(.766,.772,r);return o;}
