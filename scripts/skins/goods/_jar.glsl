//!over
// Стекло и пробка, одинаковые у всех баночек. Предметы внутри — stuff(p) и stuffMat(p,m); GLOW — чем светится толстое дно.
float stuff(vec3 p);void stuffMat(vec3 p,inout Mat m);
float outer(vec3 p){float r=length(p.xz);float d=smin(box2(vec2(r,p.y-2.2),vec2(2.38,2.2),.60),box2(vec2(r,p.y-4.5),vec2(1.41,.75),.05),.75);
  return min(d,box2(vec2(r,p.y-5.08),vec2(1.66,.19),.17));}
float cork(vec3 p){float r=length(p.xz);return extr(r-1.245-.03*(p.y-5.3),p.y-5.26,.72,.11);}
float glassD(vec3 p){return max(outer(p),-cavity(p));}
float map(vec3 p){return min(stuff(p),cork(p));}
void material(vec3 p,inout Mat m){
  if(stuff(p)<cork(p)){stuffMat(p,m);return;}
  // Пробка: тёплая, с мягкими тёмными порами.
  vec3 v=voro(vec2(atan(p.x,p.z)*1.25+p.y*.3,p.y)*3.8+(p.y>5.95?p.xz*3.8:vec2(0)));float k=smoothstep(.36,.12,v.x)*step(.68,v.z);
  m.base=mix(mix(hex(0xE0AC6E),hex(0xC98F52),vn3(p*3.)),hex(0x8A5528),k*.7);m.rough=.6;m.coat=.25;m.coatRough=.45;}
vec3 dN(vec3 p){vec2 e=vec2(1,-1)*.0015;return normalize(e.xyy*glassD(p+e.xyy)+e.yyx*glassD(p+e.yyx)+e.yxy*glassD(p+e.yxy)+e.xxx*glassD(p+e.xxx));}
/** Студия для стекла: высокое окно слева, тонкая полоса справа. Цвет сразу для экрана (sRGB). */
vec3 gEnv(vec3 d){float w=soft(d,vec3(-1.,.50,.80),vec3(0,1,0),vec2(.74,.20),.05)+.55*soft(d,vec3(1.3,.25,.55),vec3(0,1,0),vec2(.95,.07),.05);
  w+=.50*soft(d,vec3(-1.,.25,-.45),vec3(0,1,0),vec2(1.1,.34),.16)+.42*soft(d,vec3(1.,.2,-.40),vec3(0,1,0),vec2(1.1,.30),.16);
  return vec3(.10)*smoothstep(-.2,1.,d.y)+vec3(1.,.985,.96)*w;}
vec3 bEnv(vec3 d){float l=smoothstep(-.45,.75,d.y*.8-d.x*.45);return mix(vec3(.20,.27,.30),vec3(.88,.95,.97),l*l);}
#define IOR 1.46
vec4 glass(vec3 ro,vec3 rd,float tc){
  float t=0.;bool hit=false;for(int i=0;i<90;i++){float h=outer(ro+rd*t);if(h<.0008){hit=true;break;}t+=h*.9;if(t>14.)break;}
  if(!hit||t>tc)return vec4(0);
  vec3 p=ro+rd*t,S=vec3(0),d=rd;float T=1.,bg=0.;bool in_=false,first=true;
  for(int k=0;k<8;k++){
    vec3 n=dN(p);if(dot(n,d)>0.)n=-n;float c=sat(-dot(n,d)),F=.045+.955*pow(1.-c,5.);
    vec3 r=reflect(d,n),q=refract(d,n,in_?IOR:1./IOR);
    if(dot(q,q)<.1){d=r;p+=n*.004;}
    else{
      // Внутренняя стенка бликует слабее, но её блик и даёт толщину.
      S+=T*min(F*(first?6.5:2.4),1.)*gEnv(r)*(c>.02?1.:0.);T*=1.-F*.10;d=q;p-=n*.004;in_=!in_;}
    first=false;
    if(!in_&&cavity(p)>.0&&outer(p)>-.002){bg=1.;break;}
    if(!in_&&tc<99.){return vec4(S+T*0.,1.-T);}
    float s=0.;for(int i=0;i<60;i++){float h=in_?-glassD(p+d*s):glassD(p+d*s);if(h<.0008&&i>0)break;s+=max(h,.002)*.95;if(s>14.)break;}
    p+=d*s;if(in_){T*=exp(-.30*max(s-.17,0.));float b=smoothstep(.75,.2,p.y)*s;S+=T*GLOW*b*.22;}
    if(s>14.){bg=1.;break;}
  }
  float w=smoothstep(.004,.16,1.-dot(d,rd))*.9;S+=T*w*bEnv(d)*.75;
  return vec4(S,1.-T*(1.-w)*(bg>.5?1.:.4));}
vec4 render(vec2 uv){vec3 ro,rd;jarCam(uv,ro,rd);setup();
  if(uLight<.5){float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*GAIN,a);}
  float tc=march(ro,rd,0.);if(tc<0.)tc=100.;vec4 g=glass(ro,rd,tc);
  // Сквозь стекло пустой банки чуть видно само стекло: холодная дымка.
  g.rgb=min(g.rgb,vec3(1));g.a=sat(max(g.a,max(g.r,max(g.g,g.b))));return vec4(g.a>0.?g.rgb/g.a:vec3(0),g.a);}
