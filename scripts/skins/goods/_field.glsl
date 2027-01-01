//!size 336 394
//!pt
//!spp 700
//!q 76
//!aq 90
// Поле баночки: 58×68 точек, общее для банок (jar-*) и летающего (air-*).
#define TMAX 14.
#define FLOORY .44
#define GAIN 1.3
void jarCam(vec2 uv,out vec3 ro,out vec3 rd){goodCam(uv,vec2(5.8,6.8),.66,ro,rd);}
/** Полость банки: внутри — меньше нуля. */
float cavity(vec3 p){float r=length(p.xz);return smin(box2(vec2(r,p.y-2.36),vec2(2.24,1.92),.5),box2(vec2(r,p.y-5.),vec2(1.27,1.2),.02),.75);}
