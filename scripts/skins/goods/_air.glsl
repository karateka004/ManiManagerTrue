// Летающее: тот же кадр, что у баночки, без стекла. Сцена — map() и material().
vec4 render(vec2 uv){vec3 ro,rd;jarCam(uv,ro,rd);setup();float a;vec3 c=pathTrace(ro,rd,a);return vec4(c*GAIN,a);}
