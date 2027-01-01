//!gray
//!q 24
//!spp 2
// Классика: складки раскрываются веером от одного сгиба внизу (намёк на кошелёк). Серое 0,35 = пусто, светлее — блик.
// Только свет, без чёрного: тень складки — это место, куда свет не дошёл. Так лучше на любом акценте и вдвое легче.
/** Яркость на экране (sRGB) → линейный вход плёночной кривой. */
float inv(float s){float y=pow((s+.055)/1.055,2.4),a=1.-.983729*y,b=.0245786-.432951*y,c=-(.000090537+.238081*y);return (-b+sqrt(b*b-4.*a*c))/(2.*a);}
/** x — сколько света, y — расстояние до ближайшей кромки. */
vec2 folds(vec2 p){float v=0.,near=9.;const vec2 H=vec2(2.30,-.34),D=normalize(vec2(.96,.20));
  for(int i=0;i<3;i++){float R=i==0?2.75:i==1?1.55:1.02;
    vec2 q=p-H-D*R;float d=length(q)-R;near=min(near,abs(d));           // окружности касаются в сгибе H и расходятся вверх
    float o=max(d,0.),e=max(-d,0.),open=sat(length(p-H)/1.3);           // у сгиба складки плотнее
    v*=1.-(.45*exp(-o/.035)+.55*exp(-o/(.10+.20*open)))*step(0.,d);     // следующая складка заслоняет свет
    float side=smoothstep(-.45,.95,dot(q/R,normalize(vec2(-.80,.60))));
    float lit=side*(.04*exp(-e/.016)+(.145+.008*float(i))*exp(-e/(.07+.30*open))+.028);
    v=mix(v,lit,smoothstep(.0035,-.0035,d));}
  return vec2(v,near);}
vec2 cell(vec2 f,float n){return folds((floor(f/n)*n+n*.5)*vec2(3.6,2.24)/uRes);}
vec4 render(vec2 uv){
  // Прозрачность в webp хранится без потерь: ставим её ровно на ступень (шум запекания в файл не попадает), кромки — в полном
  // размере, гладкие места — клетками 2, 4 и 8 точек. Разница соседних ступеней ниже порога глаза.
  vec2 f=floor(gl_FragCoord.xy),a=cell(f,2.);float v=a.x;
  if(a.y<.0095)v=cell(f,1.).x;
  else{float g=255.*max(abs(cell(f+vec2(2,0),2.).x-cell(f-vec2(2,0),2.).x),abs(cell(f+vec2(0,2),2.).x-cell(f-vec2(0,2),2.).x))*.25;
    if(a.y>.05){if(g<.10)v=cell(f,8.).x;else if(g<.28)v=cell(f,4.).x;}}
  v=(90.+floor(clamp(v,0.,.6)*127.5+.5)*2.-.45)/255.;
  return vec4(vec3(inv(v)),1);}
