//!q 93
//!lift 1e0c1c
//!spp 32
// Рассвет: свет поднимается из-за горизонта, дымка ложится перед ним мягкими слоями — чем ближе, тем холоднее.
float gs(float x){return exp(-x*x);}
/** Мелкое зерно против полос: постоянное от прохода к проходу. */
vec4 dust(vec3 c){float n=h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+97.)-1.;return vec4(c*(1.+n*.045)+n*.0009,1);}
vec4 render(vec2 uv){vec2 p=uv*vec2(3.6,2.24);const vec2 S=vec2(3.04,.70);
  // Свет в небе: широкий сливовый, розовый и узкий персиковый — вытянуты вдоль горизонта.
  float lx=p.x<S.x?1.28:.72;vec2 q=(p-S)*vec2(lx,1.);
  vec3 c=mix(hex(0x1c1029),hex(0x3c1e4c),smoothstep(.2,3.2,p.x)*smoothstep(2.5,.4,p.y));
  c=mix(c,hex(0x8f3a78),.86*gs(q.x/1.30)*gs(q.y/.86));
  c=mix(c,hex(0xea6f78),.92*gs(q.x/1.02)*gs(q.y/.50));
  c=mix(c,hex(0xffa878)*1.14,gs(q.x/.74)*gs(q.y/.25));
  // Слои дымки: у каждого светлая кромка и уход в тень; влево растворяются в небе.
  for(int i=0;i<4;i++){float k=float(i),t=k/3.;
    float y=.66-.185*k+.055*sin(p.x*(1.45-.14*k)+k*2.3+.5)+.015*sin(p.x*3.1+k*2.7);
    float w=.050-.007*k,d=y-p.y,e=max(d+w*.5,0.),g=gs((p.x-S.x+.12*k)/(p.x<S.x?.86:1.5));
    vec3 lit=i==0?hex(0xf58a7c):i==1?hex(0xc95a7e):i==2?hex(0x8c3f7c):hex(0x573070);
    vec3 dim=i==0?hex(0xa64674):i==1?hex(0x74306c):i==2?hex(0x4a2460):hex(0x2c1846);
    vec3 m=mix(dim,lit,exp(-e/.085));
    c=mix(c,m,smoothstep(-w,w,d)*mix(.88,1.,t)*smoothstep(.04,.80,g));}
  return dust(c);}
