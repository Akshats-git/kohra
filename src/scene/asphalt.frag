varying vec3 world;
uniform float bend;
uniform float range;
uniform float truck;
uniform float lane;
uniform float lamps;
uniform float beacon;
uniform float yaw;
uniform vec3 passing[2];
uniform vec3 skyLine;
uniform sampler2D surface;

float roadX(float m) {
  return bend*7.*(1.-cos(3.14159265*clamp((m-30.)/200.,0.,1.)));
}
float stripe(float x,float w) {
  float blur=max(.006,fwidth(x)*.5);
  return 1.-smoothstep(w-blur,w+blur,abs(x));
}
float noise(vec2 p) {
  return texture2D(surface,p/256.).r;
}
void main(){
  vec2 p=vec2(world.x,-world.z);
  float dist=length(world-cameraPosition);
  float x=p.x-roadX(p.y);
  float z=p.y+cameraPosition.z;
  float facing=p.x-cameraPosition.x;
  float dx=facing-yaw*z;

  // Coarse wet patches, aggregate and long polished wheel paths in each lane.
  float grit=noise(p*vec2(63.,157.));
  float ripples=noise(p*vec2(7.,67.));
  float pools=noise(p*vec2(.91,2.7))*.62+.38*noise(p*vec2(3.,12.));
  float groove=abs(abs(mod(x+.077*(pools-.5)+1.85,3.7)-1.85)-.81);
  float tracks=1.-smoothstep(.08,.36,groove+.08*(pools-.5));
  float wet=clamp(.15+.95*pools-.14*tracks,0.,1.);
  float shimmer=(.25+grit)*(.15+1.45*ripples)*wet;
  float jitter=(ripples-.5)*.32+(grit-.5)*.15;

  // Low beams move with the car. Road paint and studs return much more light.
  vec2 rays=(dx+vec2(-.76,.76))/(1.1+.13*z);
  float beam=dot(exp(-rays*rays),vec2(.64))*smoothstep(.9,5.,z)*exp(-.041*dist);
  float dash=stripe(x-1.85,.075)*stripe(mod(p.y+1.,8.)-6.,1.91);
  float edge=stripe(x+1.92,.085)+stripe(x-5.62,.085);
  // A narrow median separates the two carriageways.
  float other=abs(x-12.1);
  float gravel=smoothstep(4.44,4.78,min(abs(x-1.85),other));
  edge+=stripe(other-3.77,.085);
  dash+=stripe(x-12.1,.075)*stripe(mod(p.y+1.,8.)-6.,1.91);

  // Lamp bases are spaced 26 m apart starting at 11 m. Stretch each
  // reflection toward the eye, narrowing as it approaches the light.
  float offset=mod(p.y-11.+13.,26.)-13.;
  float m=p.y-offset;
  float lx=p.x-(roadX(m)-1.78);
  float pool=exp(-.032*lx*lx-.022*offset*offset);
  float behind=mod(11.-p.y,26.);
  float ahead=p.y+behind;
  float rayX=(roadX(ahead)-1.78-cameraPosition.x)*z/max(z+behind,.1);
  float spec=exp(-abs(facing-rayX+jitter)*3.7)*
    smoothstep(0.,5.,behind)*(1.-smoothstep(11.,26.,behind));
  float grazing=1.-exp(-.13*z);
  vec3 sodium=vec3(1.,.53,.19);
  vec3 light=vec3(.08,.127,.19)+vec3(.34,.45,.57)*beam+sodium*pool*.34;
  vec3 base=light*(.34+.39*grit+.17*ripples-.068*tracks);
  base+=vec3(.052,.098,.14)*grazing*wet;
  base+=sodium*shimmer*(.86*spec+.12*pool);
  float paint=clamp(dash+edge,0.,1.)*smoothstep(.08,.38,.55*grit+.45*pools);
  base=mix(base,(.22+1.45*light)*vec3(1.,.98,.93)*(.56+.56*grit),paint);
  base=mix(base,vec3(.027,.055,.069)*(.6+grit),gravel);

  // Headlight pools and streaks on the far side of the barrier only.
  if(x>7.8) {
    for(int i=0;i<2;i++){
      vec3 lamp=passing[i];
      float back=lamp.y-p.y;
      if(lamp.z>0. && back>0. && back<32.){
        float centre=(lamp.x-cameraPosition.x)*z/max(.1,lamp.y+cameraPosition.z);
        float streak=exp(-3.6*abs(abs(facing-centre+jitter)-.69));
        float cone=exp(-.20*(x-10.25)*(x-10.25));
        vec3 tint=i==0?vec3(.73,.86,1.):vec3(1.,.68,.31);
        base+=tint*lamp.z*exp(-.115*back)*(.48*cone+1.6*streak*shimmer);
      }
    }
  }

  float d=truck-p.y;
  float shadow=(1.-smoothstep(-.25,1.6,d))*(1.-smoothstep(1.1,1.68,abs(x-lane)));
  base*=1.-.82*beacon*shadow*smoothstep(-10.,-7.,d);
  float tailX=(roadX(truck)+lane-cameraPosition.x)*z/max(.1,truck+cameraPosition.z);
  float rears=abs(facing-tailX)-.97*clamp(z/max(.1,truck+cameraPosition.z),.35,1.);
  float reflection=exp(-3.8*abs(rears+jitter))*step(0.,d)*exp(-.115*abs(d));
  base+=vec3(1.,.058,.019)*reflection*shimmer*beacon*(1.27+.52*lamps);
  float fade=1.-exp(-pow(dist/range*1.22,2.));
  gl_FragColor=vec4(mix(base,skyLine,fade),1.);
}
