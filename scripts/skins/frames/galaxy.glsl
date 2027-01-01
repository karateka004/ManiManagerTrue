//!q 78
//!spp 64
// Горизонт событий: раскалённая кромка, от неё закручены нити газа — золото, роза, фиолет, ночь. Крутится целиком.
float loopN(float a,float n,float y){return vn3(vec3(vec2(cos(a),sin(a))*n/6.28319,y));}
/** Нити: шум, вытянутый вдоль спирали; a — угол, t — от кромки к краю. */
float gas(float a,float t,float k,float s){a+=1.5*pow(t,.8)+.10*sin(a*3.+t*4.);float v=0.,w=.55;for(int i=0;i<5;i++){v+=w*loopN(a+t*.3*float(i),k,t*s+float(i)*7.3);k*=1.9;s*=1.75;w*=.55;}return v;}
vec4 render(vec2 uv){vec2 p=uv*2.-1.;float r=length(p),a=atan(p.y,p.x);float t=(r-.79)/.195;
  if(r<.74||r>1.)return vec4(0);
  float T=sat(t),g=gas(a,T,7.,6.),f=gas(a+2.,T,16.,22.),h=gas(a+4.,T,30.,46.);
  float fil=pow(sat(1.-abs(2.*f-1.)),4.),fine=pow(sat(1.-abs(2.*h-1.)),5.);
  float dens=smoothstep(.30,.70,g),dust=smoothstep(.50,.66,gas(a+1.,T,10.,13.))*smoothstep(.12,.35,t);
  float arm=.5+.5*cos(a*3.+T*4.+3.*(g-.5));float edge=.86+.10*arm;
  float al=smoothstep(edge+.13,edge-.08,t+.34*(f-.5)+.12*(h-.5))*smoothstep(.762,.772,r);
  float x=sat(t/.95+.16*(g-.5));
  vec3 c=mix(hex(0xFFD890)*1.45,hex(0xFF8A2C)*1.5,smoothstep(.02,.16,x));
  c=mix(c,hex(0xF0447E)*1.2,smoothstep(.13,.38,x));c=mix(c,hex(0x8A3CF2)*1.05,smoothstep(.34,.64,x));c=mix(c,hex(0x2B3BD0)*.85,smoothstep(.60,.95,x));
  float L=(.22+.85*dens)*(.65+.7*arm)+1.3*fil+.9*fine*(.4+dens);
  vec3 q=c*L+hex(0xFFE2C0)*.9*fil*fine*smoothstep(1.,.1,x);
  q=mix(q,hex(0x1A0B3C)*.5,.72*dust);
  // Фотонное кольцо, за ним — тонкая тьма горизонта.
  q+=vec3(1.,.90,.74)*6.*exp(-pow((r-.8015)/.0045,2.))*(.6+.5*arm);
  q*=smoothstep(.782,.795,r);
  vec3 k=voro(p*24.);float s=smoothstep(.10,.0,k.x)*step(.76,k.z)*smoothstep(.45,.85,t);q+=vec3(.85,.9,1.)*5.*s;al=max(al,s*.9*smoothstep(1.,.97,r));
  return vec4(q,sat(al));}
