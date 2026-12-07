// Fixed draft-paper ground: #F7EED6 with fibres, soft blotches and grain that re-rolls at 8 fps.
uniform vec3 uPaper;   // #F7EED6
uniform float uGrain;  // ~0.06
void main() {
  vec2 px = vUv * uResolution;
  float blotch = fbm(px * 0.002) - 0.5;
  float fibre = fbm(vec2(px.x * 0.004, px.y * 0.06)) - 0.5;
  float g = hash(px + stepTime(uTime, 8.0) * 91.7) - 0.5;
  float vig = smoothstep(1.1, 0.35, length(vUv - 0.5));
  vec3 c = uPaper * (1.0 + blotch * 0.08 + fibre * 0.04 + g * uGrain) * mix(0.88, 1.0, vig);
  gl_FragColor = vec4(c, 1.0);
}
