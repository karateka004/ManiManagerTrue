// Золотая монета: ось вверх, гурт, поднятый кант, в середине выпуклая звезда.
float coin(vec3 q,float R,float h){float r=length(q.xz);if(r>R+.2)return max(r-R,abs(q.y)-h);float a=atan(q.x,q.z);
  float d=extr(r-R+.012*R*(.5+.5*cos(a*44.)),q.y,h,.035);
  d=max(d,-extr(r-R*.78,abs(q.y)-h-.05,.05+.055*R,.02));
  float s=2.*PI/5.;a=abs(a-floor(a/s+.5)*s);vec2 u=r*vec2(cos(a),sin(a)),t=vec2(R*.62,0),e=R*.30*vec2(cos(s*.5),sin(s*.5))-t,n=normalize(vec2(-e.y,e.x));if(n.x<0.)n=-n;
  return min(d,smax(dot(u-t,n),abs(q.y)-h+.005,.03));}
void coinMat(inout Mat m){m.base=vec3(1.,.56,.14);m.metal=1.;m.rough=.26;m.emit=vec3(.05,.022,.003);}
