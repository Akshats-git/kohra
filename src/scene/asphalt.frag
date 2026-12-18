varying vec3 world;
uniform float bend;
uniform float range;
uniform float truck;
uniform float lamps;
uniform float beacon;
uniform vec3 skyLine;
float rnd(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);
}
float stripe(float x,float w){
  return 1.-smoothstep(w,w+max(.014,fwidth(x)),abs(x));
}
void main(){
  vec2 p=vec2(world.x,-world.z);
  float dist=length(world-cameraPosition);
  float road=bend*7.*(1.-cos(3.14159265*clamp((p.y-30.)/200.,0.,1.)));
  float x=p.x-road;
  float grain=noise(p*vec2(7.,41.));
  float puddle=noise(p*vec2(.96,1.9))*.5+grain*.36+.14;
  float facing=world.x-cameraPosition.x;
  float beam=exp(-.090*pow(abs(facing)/(1.+dist*.026),2.))*exp(-dist*.04);
  float dash=stripe(x-1.85,.08)*step(4.1,mod(p.y+1.,8.));
  float edge=stripe(x+1.92,.085)+stripe(x-5.62,.085);
  float gravel=smoothstep(4.65,4.9,abs(x-1.85));
  float light=.11+1.1*beam+.28*(1.-smoothstep(0.,6.,abs(mod(p.y-5.,26.)-13.)));
  vec3 base=vec3(.092,.134,.168)*(.72+.56*puddle)*(1.+.6*beam);
  base+=vec3(.063,.088,.12)*light*noise(p*1.2);
  base=mix(base,vec3(.025,.055,.072),gravel);
  base=mix(base,vec3(.67,.72,.71)*light,clamp(dash+edge,0.,1.)*(.5+grain*.5));
  float fade=1.-exp(-pow(dist/range*1.22,2.));
  float flare=exp(-.36*abs(x+2.96))*pow(max(0.,cos((p.y+8.)*.24166)),2.);
  base+=vec3(.72,.42,.21)*flare*puddle*.67;
  float d=truck-p.y;
  float rears=exp(-3.1*abs(abs(x+.0)-.98+grain*.2-.1));
  base+=vec3(.98,.083,.037)*rears*step(0.,d)*exp(-.11*abs(d))*puddle*beacon*(.7+.45*lamps);
  gl_FragColor=vec4(mix(base,skyLine,fade),1.);
}
