//!pt
//!q 82
//!spp 200
#define OWN_ENV
#define TMAX 11.
// Вихрь: перламутровые лопасти внахлёст, как створки раковины, с золотой кромкой. Кольцо крутится целиком, поэтому свет поворачивается вместе с точкой: он всегда «снаружи».
vec2 gU;
vec3 env(vec3 w){vec3 d=vec3(dot(w.xy,vec2(-gU.y,gU.x)),dot(w.xy,gU),w.z);vec3 k=normalize(vec3(-.7,.8,1.));
  vec3 c=mix(vec3(.06,.06,.11),vec3(.50,.52,.62),smoothstep(-.7,1.,d.y))+vec3(.9,.9,.95)*pow(sat(dot(d,k)*.5+.5),5.);
  c+=vec3(1.,.97,.95)*6.5*soft(d,k,vec3(1,.2,0),vec2(.5,.28),.2);
  c+=vec3(.66,.74,1.)*3.*soft(d,vec3(1.4,-.3,.7),vec3(0,1,0),vec2(.8,.16),.12);
  c+=vec3(1.,.6,.75)*1.*soft(d,vec3(-.2,-1.2,.6),vec3(1,0,0),vec2(.8,.25),.3);return c;}
const float N=15.;
/** Лопасти-створки: каждая лежит на следующей. x — расстояние, y — доля поперёк лопасти, z — до передней кромки. */
vec3 blades(vec3 p){float r=length(p.xy),a=atan(p.y,p.x);float x=(r-.885)/.1;float u=a*N/6.28319+1.05*x+.16*x*x;float f=fract(u);vec3 o=vec3(9.);
  const float W=.235;
  for(int k=-1;k<=1;k++){float g=f+float(k);float e=-g*W;
    float top=.988-.085*pow(sat(g*.95),.75)-.05*sat(-g);float od=(r-top)*.85;
    float h=.060-.072*g+.020*sin(PI*sat(g))-.018*sat(x);
    float d=extr(smax(e,od,.02),p.z-h,.008,.007);if(d<o.x)o=vec3(d,g,g*W);}
  return o;}
float rim(vec3 p){float r=length(p.xy);return min(length(vec2(r-.790,(p.z-.045)*.6))-.0165,extr(abs(r-.872)-.088,p.z+.055,.012,.01));}
float map(vec3 p){return min(max(blades(p).x*.62,.782-length(p.xy)),rim(p));}
void material(vec3 p,inout Mat m){vec3 b=blades(p);float r=length(p.xy);
  if(rim(p)<b.x*.62){bool g=r<.815;m.base=g?vec3(1.,.80,.60):vec3(.08,.07,.30);m.metal=1.;m.rough=g?.15:.35;return;}
  if(b.z<.0135){m.base=vec3(1.,.80,.58);m.metal=1.;m.rough=.16;return;}
  float c=sat(m.nrm.z),g=sat(b.y),x=(r-.80)/.18;vec3 f=film(330.+120.*g+120.*x,c);
  vec3 t=mix(hex(0xF3E9FF),hex(0x8FA2FF),smoothstep(.0,.45,g));t=mix(t,hex(0x4A3FD8),smoothstep(.35,.95,g));
  t=mix(t,hex(0x2B1A9E),.85*smoothstep(.925,.985,r));m.base=mix(t,t*(.45+1.1*f),.75);m.metal=rnd()<.4?1.:0.;m.rough=.3;m.coat=1.;m.coatRough=.06;}
vec4 render(vec2 uv){gU=normalize(uv*2.-1.+1e-5);vec3 ro,rd;ringCam(uv,ro,rd);float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*1.15,a);}
