//!q 93
//!lift 12161c
//!spp 32
// Титан: две сатиновые плоскости и одна фаска между ними; в переливе — синь и лиловый калёного металла.
float g(float x,float w){x/=w;return exp(-x*x);}
/** Мелкое зерно против полос: постоянное от прохода к проходу. */
vec4 dust(vec3 c){float n=h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+97.)-1.;return vec4(c*(1.+n*.045)+n*.0009,1);}
vec4 render(vec2 uv){vec2 p=uv*vec2(3.6,2.24);
  vec2 n=normalize(vec2(-.80,.60)),t=vec2(-n.y,n.x),q=p-vec2(2.84,.78);
  float d=dot(q,n),s=-dot(q,t);                                         // d>0 — левая плоскость, s растёт вправо вверх
  float mixq=smoothstep(-1.1,1.2,s+.35*d);
  vec3 tint=mix(hex(0x8f7fe0),hex(0x6f9be6),mixq);                      // цвет побежалости вдоль кромки
  vec3 left=mix(hex(0x10151f),hex(0x171e2b),smoothstep(2.4,.4,d));
  left+=hex(0x9fb4d8)*.21*g(d-.10,.62)*(.55+.45*mixq)+tint*.16*g(d-.62,.55);
  float e=-d;
  vec3 right=hex(0x10141d)+hex(0xa9bfdc)*.46*g(e-.62,.34)*(.35+.65*g(s-.35,.95))+tint*.42*g(e-.34,.24)*(.4+.6*g(s-.1,1.1))+hex(0x8f7fe0)*.26*g(e-1.05,.34);
  right*=.35+.65*smoothstep(.02,.34,e);                                 // тень сразу за фаской
  const float w=.034;
  vec3 bev=mix(hex(0xdfe8f6),tint,.35)*(.10+1.7*g(s-.18,.72))*(.42+.75*g(e-w*.32,w*.42));
  vec3 c=mix(left,bev,smoothstep(-.004,.004,e));c=mix(c,right,smoothstep(w-.004,w+.006,e));
  return dust(c);}
