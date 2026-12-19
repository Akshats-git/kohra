varying vec2 vUv;
varying vec3 world;
uniform float time;
uniform float range;
uniform vec4 bankOne;
uniform vec2 bankTwo;
uniform sampler2D surface;
void main() {
  vec2 p=world.xy*vec2(.35,.94)+vec2(time*.22,world.z*.61);
  float billow=texture2D(surface,p/256.).r*.67+texture2D(surface,p*3.4/256.).r*.33;
  float dist=length(cameraPosition-world);
  float falloff=smoothstep(3.,17.,dist)*(1.-smoothstep(.6,1.45,dist/range));
  float u=abs(vUv.x*2.-1.);
  float a=falloff*(1.-smoothstep(.34,1.,u));
  #ifdef LAMP
    float radius=.08+.9*(1.-vUv.y);
    float cone=1.-smoothstep(.0,radius,u);
    a*=cone*smoothstep(.0,.35,vUv.y)*(.37+billow*.28)*pow(vUv.y,1.65);
    gl_FragColor=vec4(1.,.61,.26,a);
  #else
    a*=1.-smoothstep(.05,.93,vUv.y+.5*(billow-.5));
    // The wisps sit on the road. See the next bank building across the
    // carriageway before the camera itself hits the denser air.
    float m=-world.z + 18.*(billow-.5);
    float bank=smoothstep(bankOne.x,bankOne.y,m)-smoothstep(bankOne.z,bankOne.w,m)
               +smoothstep(bankTwo.x,bankTwo.y,m);
    a*=smoothstep(.14,.93,billow)*(.48-range*.0024)*mix(.50,1.23,bank);
    gl_FragColor=vec4(.46,.59,.64,a);
  #endif
}
