//!lights
//!lift 0c1426
//!q 94
//!spp 72
// Луна: жемчужный шар с мягким терминатором; второй свет — солнце обходит её сверху, фаза прибывает.
const vec2 C=vec2(290.,79.); const float R=58.;
vec3 dirH(float i){float z=h11(i*3.1+5.)*2.-1.,a=6.2832*h11(i*7.7+2.),s=sqrt(1.-z*z);return vec3(s*cos(a),s*sin(a),z);}
/** Мягкая чаша с округлым валом: x — доля радиуса. */
float bowl(float x){float k=min(x,1.);return -.62*(1.-k*k)*(1.-k*k)*(1.+.6*k*k)+.30*exp(-pow((x-1.)/.24,2.));}
float cr(vec3 d,vec3 c,float r,float k){return r*k*bowl(length(d-normalize(c))/r);}
float hgt(vec3 d){
  float h=.055*fbm3(d*2.4+4.,4);
  // Главные кратеры — руками (разные по возрасту: старые мельче), мелочь — редкой россыпью.
  h+=cr(d,vec3(-.38,.30,.84),.20,.17)+cr(d,vec3(-.22,.40,.84),.060,.30);
  h+=cr(d,vec3(.34,.60,.70),.13,.28)+cr(d,vec3(.27,.07,.93),.145,.26);
  h+=cr(d,vec3(-.74,-.02,.66),.11,.24)+cr(d,vec3(-.30,-.30,.90),.10,.28);
  h+=cr(d,vec3(.70,.16,.68),.085,.28)+cr(d,vec3(.10,-.58,.78),.17,.18)+cr(d,vec3(-.10,.84,.52),.10,.24);
  for(int i=0;i<60;i++){float r=mix(.016,.055,pow(h11(float(i)*1.9+.3),2.));h+=cr(d,dirH(float(i)+.5),r,.26);}
  return h;}
vec4 render(vec2 uv){
  vec2 p=uv*vec2(360,224),q=(p-C)/R;float r=length(q);
  vec3 L=normalize(mix(vec3(-.60,.66,.30),vec3(-.34,.62,.70),uLight)+.16*(vec3(rnd(),rnd(),rnd())-.5));
  vec2 l2=normalize(L.xy);
  // Фон: полночная синева вокруг луны, слева — почти чёрная.
  float d=length((p-C)*vec2(1.,1.15));
  vec3 bg=mix(hex(0x10152a),hex(0x343f63),exp(-pow(d/118.,1.35)))*1.15;
  bg*=mix(.72,1.,smoothstep(20.,260.,p.x));
  float side=dot(normalize(q+1e-4),l2),o=max(r-1.,0.);
  bg+=vec3(.52,.62,.95)*(exp(-o*2.6)*.10+exp(-o*11.)*.30*sat(side*.7+.45))*mix(.8,1.,uLight);
  // Дымка: длинные мягкие гряды, светлее у луны.
  vec2 w=p/vec2(120.,34.)+vec2(0.,.25*sin(p.x/70.));w+=.5*vec2(fbm(w+3.,3),fbm(w+11.,3));
  float mist=smoothstep(.36,.66,fbm(w+vec2(2.,7.),4));
  vec3 mc=mix(vec3(.014,.020,.042),vec3(.27,.31,.48),exp(-pow(d/84.,1.5)));
  vec3 c=mix(bg,mc,mist*.75*smoothstep(150.,275.,p.x));
  if(r<1.){
    vec3 n=vec3(q,sqrt(1.-r*r));float h=hgt(n);const float E=.007;
    vec3 g=vec3(hgt(n+vec3(E,0,0)),hgt(n+vec3(0,E,0)),hgt(n+vec3(0,0,E)))-h;g/=E;g-=n*dot(g,n);
    vec3 N=normalize(n-g*1.25);
    float maria=smoothstep(.42,.62,fbm3(n*1.45+vec3(2.3,1.4,4.),4));
    vec3 alb=mix(vec3(1.,.93,.81),vec3(.40,.41,.54),maria*.8);
    vec3 k0=normalize(vec3(.34,.60,.70));float kd=length(n-k0);alb=mix(alb,vec3(1.,.95,.86),.45*exp(-kd*4.5)*(.55+.45*vn(vec2(atan(dot(n-k0,normalize(cross(k0,vec3(0,1,0)))),n.y-k0.y)*3.5,kd*2.))));
    float gl=dot(n,L),nl=max(dot(N,L),0.);
    float lit=nl*smoothstep(-.14,.34,gl);
    // Свет: слоновая кость → пыльная роза на терминаторе → ночная синева.
    vec3 k=mix(vec3(.95,.58,.50),vec3(1.,.93,.82),smoothstep(.02,.50,gl));
    vec3 s=alb*k*lit*2.0*mix(.62,1.12,smoothstep(-.1,1.,gl));
    s+=mix(alb,vec3(.75),.6)*mix(vec3(.012,.017,.040),vec3(.046,.062,.125),sat(.5+.7*dot(N,normalize(vec3(.9,-.15,.25)))))*(.75+.25*smoothstep(.3,-.3,gl));
    float f=pow(1.-n.z,2.6);
    s+=vec3(.36,.52,1.)*f*.22*sat(dot(n.xy,-l2)+.35);
    s+=vec3(1.,.95,.88)*pow(1.-n.z,4.)*.8*sat(dot(n.xy,l2));
    c=s;
  }
  // Вуаль идёт перед луной и продолжается за её краем.
  vec2 v=p/vec2(92.,19.)+vec2(0.,.3*sin(p.x/46.+1.));v+=.5*vec2(fbm(v+21.,3),fbm(v+5.,3));
  float veil=smoothstep(.34,.64,fbm(v+vec2(6.,1.),4))*smoothstep(74.,24.,p.y)*smoothstep(170.,285.,p.x);
  c=mix(c,mix(vec3(.05,.065,.12),vec3(.20,.235,.37),exp(-pow(d/72.,2.))),veil*.72);
  return vec4(c,1);}
