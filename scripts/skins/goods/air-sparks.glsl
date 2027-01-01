//!size 336 394
//!spp 64
// Искры: раскалённая капля и тёплый ореол.
const vec4 P[9]=vec4[9](vec4(-.62,4.05,.27,.50),vec4(.80,4.08,.22,-.45),vec4(-1.32,3.45,.16,.75),vec4(.22,3.52,.24,-.25),vec4(1.36,3.50,.17,-.7),vec4(-.52,3.02,.13,.3),vec4(1.02,2.96,.12,-.3),vec4(.12,4.20,.09,.2),vec4(-1.50,2.85,.09,.4));
vec4 render(vec2 uv){vec2 s=vec2((uv.x-.5)*5.8,uv.y*6.8);vec3 c=vec3(0);float a=0.;
  for(int i=0;i<9;i++){vec2 q=rot(P[i].w)*(s-P[i].xy);float R=P[i].z;float l=length(q);
    // Капля: сужается кверху, как тлеющая искра на лету.
    float w=R*.50*(1.-.30*abs(q.y/R));float d=length(vec2(q.x/w,q.y/R));float k=smoothstep(1.04,.92,d);
    float h=.55*exp(-pow(l/(R*1.25),2.)*1.6)*(1.-k);
    vec3 b=mix(vec3(3.4,.50,.03),vec3(15.,8.,2.6),smoothstep(1.,.25,length(vec2(q.x/w,q.y/R))));
    c=c*(1.-k)+b*k;a=a*(1.-k)+k;c+=vec3(2.6,.62,.06)*h*(1.-a);a+=h*(1.-a);}
  return vec4(a>0.?c/a:vec3(0),a);}
