// Кольцо вращается целиком, поэтому направленного света нет. Северное сияние: ночное стекло, по кругу — одна складчатая занавесь света: яркий зелёный подол у фото, лучи уходят в бирюзу и фиолет.
vec4 render(vec2 uv){vec2 p=uv*2.-1.;float r=length(p),a=atan(p.y,p.x);
  float o=.985,i=.765,t=(r-i)/(o-i);float al=smoothstep(o+.004,o-.004,r)*smoothstep(i-.006,i+.002,r);
  vec2 q=vec2(cos(a),sin(a));
  // стекло: выпуклый обод, тёмная синь
  float h=t*2.-1.;vec3 n=normalize(vec3(q*h*.95,sqrt(max(.05,1.-h*h*.9))));vec3 l=normalize(vec3(-.6,.7,.6));
  vec3 c=mix(hex(0x07142c),hex(0x0d2a4a),.55)*.55;
  // занавесь: подол гуляет по кругу, лучи — по углу
  float w=.10*sin(a*3.+.6)+.06*sin(a*7.+2.);float hem=.10+w*.45;float x=(t-hem)/(.80-.35*w);
  float ray=.55+.45*sin(a*58.+6.*sin(a*5.))*(.6+.4*sin(a*23.+1.));ray=mix(ray,1.,.25);
  float fold=.62+.38*sin(a*4.+1.2+sin(a*9.)*.5);
  float body=smoothstep(-.06,.03,x)*pow(sat(1.-x),1.25)*mix(1.,ray,sat(x*3.));
  vec3 g=mix(hex(0xb8ffd9),hex(0x2fe39a),sat(x*5.));g=mix(g,hex(0x1fa8c4),sat((x-.22)*2.6));g=mix(g,hex(0x8a4fe0),sat((x-.5)*2.6));
  c+=g*body*fold*3.1;
  // звёзды в тёмной части
  float k=floor(a*40./PI),s=h11(k+3.);if(s>.72){float aa=(k+.5)*PI/40.,rr=mix(.80,.96,h11(k+9.));float d=length(p-rr*vec2(cos(aa),sin(aa)));c+=vec3(.9,.95,1.)*1.6*smoothstep(.009,.002,d)*(1.-body);}
  // блик стекла и кромки
  c+=vec3(.75,.95,1.)*.28*exp(-pow((t-.70)/.05,2.))*(.35+.65*pow(.5+.5*sin(a*3.+2.4),3.));
  c+=hex(0x7fe6d8)*.55*smoothstep(.06,.0,abs(t-.975))*.7;
  c+=hex(0xa9ffe0)*.5*smoothstep(.05,.0,abs(t-.055));
  return vec4(c,al);}
