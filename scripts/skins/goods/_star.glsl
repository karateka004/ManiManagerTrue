// Гранёная золотая звезда-оригами: у каждого луча светлая и тёмная грань.
float star(vec3 q,float R){float s=2.*PI/5.,a=atan(q.x,q.y),r=length(q.xy);a=abs(a-floor(a/s+.5)*s);vec2 u=r*vec2(cos(a),sin(a));
  vec2 tip=vec2(R,0),nt=R*.53*vec2(cos(s*.5),sin(s*.5)),e=nt-tip,n=normalize(vec2(e.y,-e.x));if(n.x<0.)n=-n;
  float e0=dot(tip,n),h=R*.42,k=h/e0;return (dot(u-tip,n)*k+abs(q.z))/sqrt(1.+k*k)-R*.075;}
void starMat(inout Mat m){m.base=vec3(1.,.58,.15);m.metal=1.;m.rough=.28;m.emit=vec3(.10,.045,.006);}
