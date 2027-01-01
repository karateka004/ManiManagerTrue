//!q 95
//!lift 0a1230
//!spp 32
// Полночь: сапфировый шёлк. Одна волна поднимается слева направо; под её гребнем — ещё два спокойных изгиба ткани.
/** Полотно под гребнем: мягкий завал кромки (w), узкий блеск под ней и долгий уход в тень (L). */
void sheet(inout vec3 c,float d,float w,float L,vec3 dark,vec3 body,vec3 sheen,float on){
  float a=smoothstep(-w,w,d),r=max(d+w*.4,0.);
  float f=exp(-r/L)*(1.-exp(-r/(w*1.5))),s=(r-w*2.1)/(w*(r<w*2.1?1.15:2.1));
  c=mix(c*(1.-.6*exp(-max(-d,0.)/(w*5.))*on),dark+(body*f+sheen*exp(-s*s))*on,a);}
/** Мелкое зерно против полос: постоянное от прохода к проходу. */
vec4 dust(vec3 c){float n=h21(gl_FragCoord.xy)+h21(gl_FragCoord.xy+97.)-1.;return vec4(c*(1.+n*.05)+n*.0018,1);}
vec4 render(vec2 uv){vec2 p=uv*vec2(3.6,2.24);float x=p.x;
  float on=smoothstep(1.75,3.05,x),o2=smoothstep(1.4,3.3,x);
  vec3 deep=mix(hex(0x0b1230),hex(0x0f1a46),smoothstep(0.,2.4,x));
  vec3 c=mix(deep,hex(0x1c3390),smoothstep(1.2,3.8,x)*smoothstep(.2,1.9,p.y)*.8);
  float s=smoothstep(1.2,4.15,x);
  float c1=.30+1.62*s+.09*sin(x*2.1+.35);
  sheet(c,(c1-p.y)*mix(.95,.70,on),.022+.062*o2,.14+.46*o2,deep*.75,hex(0x2453e0)*1.25,hex(0x6c98ff)*.64*on,on);
  float c2=.17+.98*smoothstep(1.5,4.4,x)+.05*sin(x*2.2-.5);
  sheet(c,(c2-p.y)*.86,.022+.045*o2,.10+.32*o2,deep*.65,hex(0x1d45c4)*.95,hex(0x6d96ff)*.24*on,on);
  float c3=.02+.46*smoothstep(1.9,4.4,x);
  sheet(c,(c3-p.y)*.95,.03+.05*o2,.10+.2*o2,deep*.55,hex(0x1a3aa6)*.7,hex(0x5c86f5)*.10,on);
  return dust(c);}
