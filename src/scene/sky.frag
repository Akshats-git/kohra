varying vec3 world;
uniform float time;
uniform float range;
uniform vec3 skyLine;
uniform sampler2D surface;
float cloud(vec2 p) {
  return texture2D(surface,p/256.).r;
}
void main() {
  vec3 dir=normalize(world-cameraPosition);
  vec2 p=dir.xy*vec2(4.,10.)+vec2(time*.025,0.);
  float mist=.51*cloud(p)+.27*cloud(p*2.3)+.14*cloud(p*5.3)+.08*cloud(p*13.);
  float fog=1.-smoothstep(32.,120.,range);
  float h=smoothstep(.0,.47+fog*.24,dir.y);
  vec3 color=mix(skyLine,vec3(.014,.039,.081),h);
  color+=(mist-.5)*vec3(.14,.17,.19)*smoothstep(0.,.18,dir.y);
  color+=vec3(.17,.088,.023)*exp(-6.*abs(dir.y-.08))*exp(-2.*abs(dir.x-.21))*smoothstep(.0,.07,dir.y);
  gl_FragColor=vec4(color,1.);
}
