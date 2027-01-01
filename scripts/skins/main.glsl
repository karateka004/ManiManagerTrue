void main(){
  rngS=pcg(uint(gl_FragCoord.x)+pcg(uint(gl_FragCoord.y)+pcg(uint(uPass)*9781u+1u)));
  vec2 uv=(gl_FragCoord.xy-.5+rnd2()*1.3-.15)/uRes;
  vec4 c=render(uv);
  if(any(isnan(c))||any(isinf(c)))c=vec4(0);
  outColor=vec4(c.rgb*c.a,c.a);
}
