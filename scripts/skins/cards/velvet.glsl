//!lights
//!lift 21080f
//!spp 200
//!q 86
// Бархат: глубокие складки бордового бархата, ворс светится на гребнях; поверх — витой золотой шнур с кистью.
float soft(vec3 d,vec3 c,vec3 u,vec2 s,float e){vec3 n=normalize(c);float k=dot(d,n);if(k<=0.)return 0.;vec3 q=d/k-n;u=normalize(u-n*dot(u,n));vec3 v=cross(n,u);vec2 a=abs(vec2(dot(q,u),dot(q,v)))-s;return smoothstep(e,-e,max(a.x,a.y));}
vec3 key(){return normalize(mix(vec3(-1.,.8,.75),vec3(.9,.9,.7),uLight));}
vec3 env(vec3 d){vec3 k=key();
  vec3 c=mix(vec3(.05,.012,.012),vec3(.16,.13,.13),smoothstep(-.7,1.,d.y))+vec3(.7,.6,.48)*pow(sat(dot(d,k)*.5+.5),6.);
  c+=vec3(1.,.93,.82)*5.*soft(d,k,vec3(1,.5,0),vec2(.5,.25),.3);
  c+=vec3(.7,.75,1.)*1.2*soft(d,mix(vec3(1.5,0,.5),vec3(-1.5,0,.5),uLight),vec3(0,1,0),vec2(1.,.14),.15);
  return c;}
/** Складки: веер из правого верхнего угла, дуга к низу; гребни круглые, впадины узкие и глубокие. */
float folds(vec2 p){
  vec2 q=p-vec2(4.3,3.7);float r=length(q),a=atan(q.x,-q.y);
  a+=.09*sin(r*1.9+1.)+.05*(vn(vec2(a*4.,r*1.1))-.5);
  float u=a*30.+2.2*sin(a*8.+3.66)+2.2*(vn(vec2(a*6.,r*1.1+4.))-.5);u+=.55*sin(u);
  float w=.5+.5*cos(u),z=h11(floor(u/6.2832+.5));
  float h=pow(w,.62)*(.55+.6*z+.5*vn(vec2(a*9.,r*1.6))),u2=u*2.+r*1.6;h+=.16*(.5+.5*cos(u2))*w;
  return .20*h;}
float cord(float y){return 2.875+.165*sin(y*3.1-1.95);}
const float TY=.80; // где кончается шнур и начинается кисть
/** Высота золота над тканью и его вид: 1 — шнур, 2 — узел, 3 — нити. */
float gold(vec2 p,out float id,out float th){id=0.;th=0.;
  float a=cord(p.y),da=(cord(p.y+.01)-a)/.01,d=(p.x-a)/sqrt(1.+da*da);
  if(p.y>TY-.02){float r=.060;if(abs(d)<r){id=1.;float s=0.,l=(p.y-TY)/8.;for(int i=0;i<8;i++){float q=TY+l*(float(i)+.5),g=(cord(q+.01)-cord(q))/.01;s+=l*sqrt(1.+g*g);}float f=asin(d/r),t=fract((s+d*da)/.098+f*.42);th=t;return sqrt(r*r-d*d)*(.84+.22*sin(t*PI))+.03;}return -1.;}
  float y=TY-p.y,x=p.x-cord(TY)-y*.16;
  if(y<.20){float r=y<.045?.076+.008*sin(y/.045*PI):y<.145?.060+.050*sin((y-.045)/.1*PI):y<.17?.080:.074;
    if(abs(x)<r){id=2.;float g=y>.045&&y<.145?.05*abs(sin(x/r*9.+y*30.)):0.;return sqrt(r*r-x*x)*(1.05-g)+.035;}return -1.;}
  float k0=(y-.20)/.44,r=.072+.085*smoothstep(0.,.75,k0)+.01*k0,k=x/r,L=.64-.02*k*k+.014*(h11(floor(k*26.))-.5);
  if(y<L&&abs(k)<1.){id=3.;th=k;float w=k*34.+1.6*sin(k*3.+y*5.);return sqrt(max(0.,1.-k*k))*r*.8*(1.+.09*sin(w)+.04*sin(w*2.3+1.))+.03;}
  return -1.;}
float hgt(vec2 p,out float id,out float th){float f=folds(p),g=gold(p,id,th);return id>.5?f*.08+.15+g:f;}
float H(vec2 p){float a,b;return hgt(p,a,b);}
/** Сосед для нормали: золото и ткань не смешиваются — иначе по контуру шнура идёт светлая нитка. */
float Hn(vec2 p,bool g,float h){if(!g)return folds(p);float a,b,z=hgt(p,a,b);return a>.5?z:h-.006;}
vec4 render(vec2 uv){
  vec3 c0=vec3(1.8,1.12,0),ro=c0+vec3(0,-.55,7.),rd=normalize(vec3(uv*vec2(3.6,2.24),0)-ro);
  // Сначала золото (оно выше ткани, силуэт чистый), потом складки под ним.
  float id,th,z0=.20;vec3 p=ro+rd*((z0-ro.z)/rd.z);float h=hgt(p.xy,id,th);
  if(id<.5){float t=-ro.z/rd.z;for(int i=0;i<5;i++){p=ro+rd*t;t=mix(t,(folds(p.xy)-ro.z)/rd.z,.85);}p=ro+rd*t;h=folds(p.xy);}vec2 e=vec2(.0035,0);
  bool G=id>.5;vec3 n=normalize(vec3(Hn(p.xy-e,G,h)-Hn(p.xy+e,G,h),Hn(p.xy-e.yx,G,h)-Hn(p.xy+e.yx,G,h),2.*e.x)),v=-rd,k=key();
  float sh=0.,ao=0.;vec2 kd=normalize(k.xy);
  for(int i=1;i<=12;i++){float s=.55*pow((float(i)-rnd())/12.,1.5)+.004;sh=max(sh,(H(p.xy+kd*s)-h)/s-.62-.3*rnd());float an=6.283*rnd();ao+=sat((H(p.xy+.5*s*vec2(cos(an),sin(an)))-h)/(.5*s));}
  sh=1.-sat(sh*1.5);ao=1.-.85*sat(ao/12.*1.4);
  vec3 c;
  if(id>.5){
    vec3 b=vec3(1.,.64,.26);c=vec3(0);float rg=id>2.5?.34:.22;
    for(int i=0;i<4;i++){vec3 j=vec3(rnd(),rnd(),rnd())-.5;vec3 m=normalize(n+j*rg*1.4);vec3 w=reflect(-v,m);c+=env(w)*(b+(1.-b)*pow(1.-sat(dot(v,m)),5.));}
    c*=.25*mix(.35,1.,sh)*ao;
  }else{
    // Ворс: в лоб почти чёрный, на скользящих углах светится.
    float g=vn(p.xy*vec2(150.,150.))*.5+vn(p.xy*70.)*.5;vec3 m=normalize(n+vec3(vn(p.xy*9.)-.5,vn(p.xy*9.+7.)-.5,0)*.10);
    float nv=sat(dot(m,v)),nl=dot(m,k),rim=pow(1.-nv,2.2);
    vec3 deep=hex(0x3c121a),mid=hex(0x7f2735),hi=hex(0xe39c98);
    c=deep*(.10+.25*ao)*ao;
    c+=mid*pow(sat(nl*.75+.25),1.6)*sh*ao*1.25;
    c+=hi*rim*(.25+.9*sat(nl+.25)*sh)*ao*1.9*(.8+.4*g);
    c+=hex(0x5a4a9a)*.25*rim*sat(dot(m,normalize(vec3(1.,-.1,.3))))*ao;
  }
  c*=mix(.085,1.,smoothstep(1.35,2.85,p.x+.10*(p.y-1.)));
  return vec4(c*mix(.35,1.,smoothstep(0.,.9,p.x)),1);}
