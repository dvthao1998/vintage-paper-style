// Gouache brush wipe: uTex2 is painted over uTex left -> right in ragged horizontal strokes with dry-brush gaps.
// Drive uProgress 0 -> 1.
void main() {
  float p = uProgress;
  float lag = fbm(vec2(vUv.y * 2.2, 3.7)) * 0.3;                    // strokes start at slightly different times, varying smoothly down the frame
  float streak = fbm(vec2(vUv.x * 2.5, vUv.y * 55.0)) * 0.16;      // bristle streaks along the stroke
  float edge = vUv.x * 0.72 + lag + streak;                         // 0 .. ~1.1
  float front = p * 1.25 - 0.06;
  float dry = noise(vec2(vUv.x * 40.0, vUv.y * 260.0));             // dry-brush speckle near the front
  float m = smoothstep(edge - 0.012, edge + 0.012, front - (1.0 - smoothstep(0.0, 0.08, front - edge)) * dry * 0.05);
  if (p >= 1.0) m = 1.0;
  vec4 a = texture2D(uTex, vUv), b = texture2D(uTex2, vUv);
  vec4 c = mix(a, b, m);
  float rim = smoothstep(0.0, 0.015, front - edge) * (1.0 - smoothstep(0.015, 0.05, front - edge));
  c.rgb *= 1.0 - rim * 0.18 * step(p, 0.999);                       // pigment build-up at the stroke edge
  gl_FragColor = c;
}
