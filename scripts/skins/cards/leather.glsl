//!q 89
//!lift 2a1509
//!spp 48
// Кожа: тёплый коньяк, край накладки идёт плавной дугой, вдоль него — одна вощёная строчка.
const vec2 C=vec2(4.20,-.32);const float R=1.84,Q=.135;
float grain(vec2 p){p+=.02*vec2(vn(p*14.),vn(p*14.+7.));vec3 v=voro(p*25.);return .0008*(1.-v.x*v.x)*smoothstep(0.,.30,v.y)+.0012*fbm(p*6.,2);}
/** Стежок: лежит вдоль дуги с лёгким наклоном. */
float stitch(vec2 p){vec2 q=p-C;float a=atan(q.y,-q.x),r=length(q),st=.128/(R-Q),i=floor(a/st);vec2 l=vec2((a-(i+.5)*st)*r,r-(R-Q));return box2(rot(.10)*l,vec2(.043,.0155),.0155);}
float hgt(vec2 p){float d=length(p-C)-R,s=stitch(p),t=sat(-d/.085),h=.042*sqrt(t*(2.-t)+.0004)-.010*exp(-pow((d+Q)/.045,2.))+(s>0.?grain(p):0.);
  return h+.016*sqrt(sat(-s/.0155));}
/** Мелкое зерно против полос: постоянное от прохода к проходу. */
vec4 dust(vec3 c){float n=h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+97.)-1.;return vec4(c*(1.+n*.02)+n*.0016,1);}
vec4 render(vec2 uv){vec2 p=uv*vec2(3.6,2.24);const float e=.004;
  vec2 g=vec2(hgt(p+vec2(e,0))-hgt(p-vec2(e,0)),hgt(p+vec2(0,e))-hgt(p-vec2(0,e)))/(2.*e);
  vec3 n=normalize(vec3(-g,1.)),l=normalize(vec3(-.6,.8,.9));float d=length(p-C)-R,s=stitch(p);
  vec2 o=(p-vec2(2.62,1.18))*vec2(.72,.80);float pool=exp(-dot(o,o)*1.25);
  vec3 base=mix(hex(0x6e3218),hex(0xc4722e),pool);
  float df=sat(dot(n,l))/l.z,sp=pow(sat(dot(n,normalize(l+vec3(0,0,1)))),14.);
  float li=.035+.62*pool;if(d<0.)li*=1.12;
  li*=1.-.62*exp(-max(d,0.)/.05)*step(0.,d);                             // тень накладки
  vec3 c=base*li*df+hex(0xffc890)*pool*pool*.10*sp;
  c*=1.-.45*exp(-max(s,0.)/.014)*step(0.,s);
  if(s<0.)c=mix(hex(0xd9a866),hex(0xf6ddb0),sat(.5+n.y*.6-n.x*.4))*(.10+.85*pool)*df;
  return dust(c+hex(0x1d0f0a));}
