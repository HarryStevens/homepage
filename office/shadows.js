// Percentage-closer soft shadows for the finite width of the candle flame.
// Three's ordinary point-light PCF uses one kernel size. Sample the blocker
// distance first so a handle's shadow widens as it leaves the metal face.
const candleShadow = /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_POINT_LIGHT_SHADOWS > 0
float flameShadow(sampler2D atlas, vec2 size, float strength, float bias,
    float radius, vec4 ray, float nearZ, float farZ) {
  float distanceToLight = length(ray.xyz);
  if (distanceToLight >= farZ || distanceToLight <= nearZ) return 1.;
  vec3 direction = ray.xyz / distanceToLight;
  vec3 axis = abs(direction.y) < .95 ? vec3(0,1,0) : vec3(1,0,0);
  vec3 u = normalize(cross(axis,direction));
  vec3 v = cross(direction,u);
  float texel = .5/size.y;
  float depth = (distanceToLight-nearZ)/(farZ-nearZ) + bias;
  float spread = min(.045, radius/distanceToLight);
  float width = 0.;
  vec2 offset = vec2(.52,.17);
  for (int i=0;i<4;i++) {
    vec3 sampleDir = direction + spread*(offset.x*u+offset.y*v);
    float d = unpackRGBAToDepth(texture2D(atlas, cubeToUV(sampleDir,texel)));
    float blocker = mix(nearZ,farZ,d);
    width = max(width, radius*(1./blocker-1./distanceToLight));
    offset = vec2(-offset.y,offset.x);
  }
  width = clamp(width,2.*texel,.046);
  float lit = 0.;
  // Rotate by the golden angle to cover the disk without a grid pattern.
  vec2 p = vec2(1.,0.);
  for(int i=0;i<12;i++){
    float r = width*sqrt((float(i)+.5)/12.);
    vec3 sampleDir = direction + r*(u*p.x+v*p.y);
    lit += texture2DCompare(atlas,cubeToUV(sampleDir,texel), depth-r*depth);
    p = mat2(-.73737,.67549,-.67549,-.73737)*p;
  }
  return mix(1., lit/12., strength);
}
#define getPointShadow flameShadow
#endif
`
export function softenCandleShadows(shader) {
  const shadowCode = '#include <shadowmap_pars_fragment>'
  shader.fragmentShader = shader.fragmentShader.replace(shadowCode, shadowCode + '\n' + candleShadow)
}
