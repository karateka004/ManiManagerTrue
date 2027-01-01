//!lights
//!lift 1c0e05
//!q 94
//!spp 96
// Солнце: огромный край светила справа, по шару текут шёлковые янтарные потоки; второй свет — потоки сдвинулись и разгорелись.
const vec2 C=vec2(368.,76.); const float R=117.;
/** Потенциал течения: пояса поперёк оси и крупные плавные волны; поток идёт вдоль его линий. */
vec3 dpsi(vec3 d){float t=uLight*.35;
  vec3 g=vec3(.34,.93,.12)*2.6;
  g+=vec3(2.1,.9,-1.2)*cos(dot(d,vec3(2.1,.9,-1.2))*1.5+1.1+t)*.85;
  g+=vec3(-1.3,2.2,1.6)*cos(dot(d,vec3(-1.3,2.2,1.6))*1.9+4.0-t)*.55;
  g+=vec3(3.1,-1.4,1.1)*cos(dot(d,vec3(3.1,-1.4,1.1))*2.1+2.3+t)*.34;
  return g;}
vec3 flow(vec3 d){return normalize(cross(dpsi(d),d)+1e-4);}
/** Шёлк: шум, вытянутый вдоль течения. x — тонкие пряди, y — широкие полосы. */
vec2 silk(vec3 d,float j){vec2 s=vec2(0);vec3 a=d,b=d,o=vec3(5.,9.,3.)+uLight*.5;
  for(int i=0;i<12;i++){float k=.030*(i==0?j:1.);a=normalize(a+flow(a)*k);b=normalize(b-flow(b)*k);float w=1.-float(i)/13.;
    s+=w*vec2(.6*(vn3(a*15.+o)+vn3(b*15.+o))+.4*(vn3(a*37.+o)+vn3(b*37.+o)),vn3(a*5.6+o)+vn3(b*5.6+o));}
  return s/13.;}
vec4 render(vec2 uv){
  vec2 p=uv*vec2(360,224),q=(p-C)/R;float r=length(q),o=max(r-1.,0.),an=atan(q.y,-q.x);
  // Фон: тёмный янтарь, слева — почти чёрный.
  vec3 c=mix(hex(0x1b110a),hex(0x5e3314),exp(-pow(o*1.55,1.25)));
  c*=mix(.8,1.,smoothstep(20.,250.,p.x));
  // Корона: мягкая, с еле заметными прядями.
  float st=fbm(vec2(an*4.+.7*fbm(vec2(an*2.,o*2.+uLight*.6),3),o*.9+uLight*.4),3);
  float co=exp(-o*3.6)*.22*mix(.6,1.4,smoothstep(.25,.7,st))+exp(-o*13.)*.55+exp(-o*42.)*.75;
  c+=mix(vec3(1.,.38,.08),vec3(1.,.62,.24),exp(-o*16.))*co*mix(.85,1.1,uLight);
  if(r<1.){
    vec3 n=vec3(q,sqrt(1.-r*r));float j=rnd();
    vec3 up=normalize(dpsi(n)-n*dot(dpsi(n),n));
    vec2 sv=silk(n,j);float s=sv.x,s2=silk(normalize(n+up*.018),j).x;
    vec3 L=normalize(vec3(-.74,.50,.45));
    float vol=smoothstep(-.20,1.02,dot(n,L)),wide=smoothstep(.28,.72,sv.y)-.5;
    // Тон: объём шара, широкие жаркие и остывшие полосы, тонкие пряди.
    float t=vol*1.0-.30+wide*.38+(s-.5)*mix(.80,.50,vol)+.05*uLight;
    vec3 k=mix(hex(0x45150a),hex(0x8a300a),smoothstep(-.10,.26,t));
    k=mix(k,hex(0xd76a0e)*1.15,smoothstep(.22,.58,t));
    k=mix(k,hex(0xffa92e)*1.6,smoothstep(.54,.92,t));
    k=mix(k,hex(0xffdf9c)*2.3,smoothstep(.84,1.2,t));
    k*=1.+clamp((s-s2)*4.5,-.45,.6);
    // Кромка раскалена, но узкая.
    float f=pow(1.-n.z,2.4);
    k=mix(k,vec3(2.5,1.22,.36),f*.85*smoothstep(-1.,.5,dot(q,normalize(vec2(-.8,.45)))));
    c=k;
  }
  return vec4(c,1);}
