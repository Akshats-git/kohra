varying vec3 world;
uniform float time;
uniform vec3 skyLine;
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float cloud(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main() {
  vec3 dir=normalize(world-cameraPosition);
  vec2 p=dir.xy*vec2(3.,6.)+vec2(time*.009,0.);
  float mist=.55*cloud(p)+.27*cloud(p*2.3)+.12*cloud(p*5.3)+.06*cloud(p*13.);
  float h=smoothstep(-.025,.52,dir.y);
  vec3 color=mix(skyLine,vec3(.025,.058,.098),h);
  color+=(mist-.5)*vec3(.15,.19,.22)*smoothstep(0.,.14,dir.y);
  color+=vec3(.17,.109,.04)*exp(-10.*abs(dir.y-.023))*exp(-2.*abs(dir.x-.21));
  gl_FragColor=vec4(color,1.);
}
