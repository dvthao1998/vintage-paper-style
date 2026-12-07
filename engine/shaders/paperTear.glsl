// Tear transition: uTex (out) rips down a jagged vertical line, halves slide apart revealing uTex2.
// Drive uProgress 0 -> 1.
uniform vec3 uFiber;   // torn-edge paper colour, e.g. #FFF8E6
float edge(float y) { return 0.5 + (fbm(vec2(y * 9.0, 4.2)) - 0.5) * 0.12 + (noise(vec2(y * 80.0, 1.0)) - 0.5) * 0.012; }
void main() {
  float p = smoothstep(0.0, 1.0, uProgress);
  float shift = p * 0.6;
  float fiber = 0.006 + 0.004 * noise(vec2(vUv.y * 120.0, 7.0));
  // Left half moves left and drops a little; right half moves right and lifts.
  vec2 uvL = vUv + vec2(shift, p * 0.04);
  vec2 uvR = vUv - vec2(shift, p * 0.04);
  float eL = edge(uvL.y), eR = edge(uvR.y);
  vec4 col = texture2D(uTex2, vUv);
  if (uvR.x > eR + fiber && uvR.x <= 1.0) col = texture2D(uTex, uvR);
  else if (uvR.x > eR && uvR.x <= 1.0) col = vec4(uFiber, 1.0);
  if (uvL.x < eL - fiber && uvL.x >= 0.0) col = texture2D(uTex, uvL);
  else if (uvL.x < eL && uvL.x >= 0.0) col = vec4(uFiber, 1.0);
  gl_FragColor = col;
}
