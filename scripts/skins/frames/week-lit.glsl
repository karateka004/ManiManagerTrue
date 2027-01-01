//!q 72
//!alpha
// «Неделя»: семь эмалевых звеньев, между ними золотые перемычки с камнем.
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
vec4 render(vec2 uv){vec2 p=uv*2.-1.;float r=length(p),a=atan(p.y,p.x);vec4 o=setting(p,hex(0x2a3038),hex(0xf4f8ff));
  float w=2.*PI/7.,t=atan(p.x,p.y);float k=floor(t/w+.5);t-=k*w;vec2 q=vec2(t*r,r-.8775);
  float b=max(abs(q.x)-.034+.010*cos(q.y*36.),abs(q.y)-.096);
  o=over(o,vec3(0),.5*smoothstep(.022,.0,b));
  float s=.34+.55*exp(-pow((q.x+.010)/.010,2.))+.18*q.y/.09;vec3 g=mix(hex(0x6b3f0c),hex(0xffe7a6),sat(s));g*=1.-.5*smoothstep(-.006,0.,b);
  o=over(o,g,smoothstep(.002,-.002,b));
  float d=length(q)-.021;o=over(o,hex(0x4a2a08),smoothstep(.006,.001,d));vec3 st=mix(hex(0xb9c8dc),hex(0xffffff),sat(.55-q.x*18.+q.y*22.));st=mix(st,vec3(1),smoothstep(.009,.003,length(q-vec2(-.006,.007))));
  o=over(o,st,smoothstep(.001,-.002,d));
  o.a=floor(o.a*36.+.5)/36.;o.a*=smoothstep(1.002,.996,r)*smoothstep(.766,.772,r);return o;}
