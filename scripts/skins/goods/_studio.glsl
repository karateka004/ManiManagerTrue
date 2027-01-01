// Общая студия вещей на полке: мягкий тёплый ключ слева сверху, справа узкая холодная полоса, снизу тёплый отсвет; камера чуть сверху.
#define OWN_ENV
vec3 env(vec3 d){
  float up=dot(d,normalize(vec3(-.55,.75,.35)))*.5+.5;
  vec3 c=mix(vec3(.035,.04,.06),vec3(.46,.455,.45),smoothstep(.2,.95,up));
  c+=vec3(1.,.95,.87)*7.*soft(d,vec3(-1.05,.95,.72),vec3(1,.6,0),vec2(.62,.40),.28);
  c+=vec3(.62,.78,1.)*2.4*soft(d,vec3(1.5,.1,.30),vec3(0,1,0),vec2(.9,.16),.12);
  c+=vec3(1.,.78,.55)*.35*soft(d,vec3(-.2,-1.2,.7),vec3(1,0,0),vec2(.9,.3),.3);
  return c;}
#define EL .27
/** Камера вещи: f — поле (в десятках точек), точка (0,0,0) — середина дна, на высоте y0 поля. */
void goodCam(vec2 uv,vec2 f,float y0,out vec3 ro,out vec3 rd){
  vec3 w=vec3(0,-sin(EL),-cos(EL)),u=vec3(0,cos(EL),-sin(EL));
  vec3 p=vec3((uv.x-.5)*f.x,0,0)+u*(uv.y*f.y-y0);ro=u*3.-w*44.;rd=normalize(p-ro);ro+=rd*38.;}
