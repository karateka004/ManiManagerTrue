// Кусочек бумаги: квадратики, кружки, треугольники и ленточки, чуть выгнутые.
float paper(vec3 q,float k,float s){q.z+=.45*q.x*q.x-.05;float f=mod(k,4.),d;
  if(f<.5)d=box2(q.xy,vec2(.40,.31)*s,.05);else if(f<1.5)d=length(q.xy)-.36*s;
  else if(f<2.5){vec2 u=vec2(abs(q.x),q.y+.15*s);d=max(dot(u-vec2(0,.52*s),vec2(.866,.5)),-u.y-.12*s);}
  else d=box2(q.xy,vec2(.52,.17)*s,.04);
  return extr(d,q.z,.032,.02)*.85;}
void paperMat(float k,inout Mat m){int i=int(5.*h11(k*1.37+9.));
  m.base=i==0?hex(0x18AEE8):i==1?hex(0xFFA81C):i==2?hex(0xEE2B4C):i==3?hex(0x6F45EA):hex(0x12BD68);m.rough=.45;m.coat=.3;m.coatRough=.3;}
mat3 eul(float x,float y,float z){float a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);return mat3(c,0,-d,0,1,0,d,0,c)*mat3(1,0,0,0,a,b,0,-b,a)*mat3(e,f,0,-f,e,0,0,0,1);}
