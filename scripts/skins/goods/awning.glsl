//!use goods/_studio
//!size 208 120
//!pt
//!spp 500
//!q 80
#define RELIEF
#define NE .012
// Навес витрины: два фестона плотной ткани, поле 5,2×3 (десятки точек), бесшовен по x. Кремовый — слева.
float pan(float x){return fract(x/2.6)-.5;}
/** До края ткани: внутри — меньше нуля (y сверху вниз). */
float edge(vec2 p){float u=pan(p.x)*2.,y=3.-p.y;return y-1.16-.86*sqrt(max(0.,1.-u*u));}
float hgt(vec2 p){float u=pan(p.x),y=3.-p.y;
  float puff=.46*pow(max(0.,1.-4.*u*u),.62)*smoothstep(-.5,1.3,y);
  float fold=.042*cos(2.*PI*u*3.)*smoothstep(.5,1.9,y);
  // Скат уходит назад, по сгибу — кант.
  float h=puff+fold-.55*max(0.,.62-y)+.045*exp(-pow((y-.66)/.055,2.));
  return h+.035*smoothstep(.20,.16,-edge(p))-.05*smoothstep(.05,0.,-edge(p));}
void material(vec3 p,inout Mat m){bool red=fract(p.x/5.2)>=.5;m.base=red?hex(0xC22B36):hex(0xFFE2AE)*1.14;m.rough=.7;
  float e=-edge(p.xy);m.base*=1.-.22*smoothstep(.03,.0,abs(e-.20));}
vec4 render(vec2 uv){vec2 p=uv*vec2(5.2,3.);
  if(edge(p)<0.)return vec4(relief(vec3(p,4.),vec3(0,0,-1))*1.25,1);
  // Тень под навесом: мягкий повтор фестонов чуть ниже и правее.
  float s=0.;for(int i=0;i<6;i++){vec2 o=rnd2();float r=.42*sqrt(o.x),t=2.*PI*o.y;s+=step(edge(p+vec2(-.10,.36)+r*vec2(cos(t),sin(t))),0.)/6.;}
  return vec4(0,0,0,.50*s);}
