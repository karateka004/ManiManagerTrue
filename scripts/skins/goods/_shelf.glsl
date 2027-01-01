float map(vec3 p){return box2(vec2(p.y+.725,p.z+4.),vec2(.725,4.),.17);}
void material(vec3 p,inout Mat m){
  float a=p.x*2.*PI/40.;vec2 c=vec2(cos(a),sin(a));
  // Развёртка: с торца доски узор плавно переходит на верхнюю грань.
  float v=m.nrm.y>m.nrm.z?-p.z*.55:p.y*1.;
  float w=vn3(vec3(c*1.7,v*.35+5.))*1.15+vn3(vec3(c*4.+9.,v*.5))*.16;
  float g=fract(v*2.3+w*2.4);g=smoothstep(0.,.75,g)*smoothstep(1.,.80,g);
  float f=vn3(vec3(c*16.,v*13.))*.6+vn3(vec3(c*34.+3.,v*24.))*.4;
  float k=.20+.24*g+.26*f;
  m.base=STAIN*mix(1.,DARK==1?1.75:1.30,smoothstep(.3,.95,m.nrm.y));m.rough=.46;m.coat=.8;m.coatRough=.28;}
vec4 render(vec2 uv){float s=uv.y*3.2;vec3 w=vec3(0,-sin(EL),-cos(EL)),u=vec3(0,cos(EL),-sin(EL));
  vec3 ro=vec3(uv.x*40.,0,0)+u*(s-2.3)-w*6.;float a;vec3 c=pathTrace(ro,w,a);
  if(a>.5)return vec4(c*1.25,1);
  float d=sat((.92-s)/.84);return DARK==1?vec4(0,0,0,.52*pow(1.-d,1.7)):vec4(hex(0x3A2308),.34*pow(1.-d,1.7));}
