// Water: horizontal ripple refraction + small glints that flick on and off at 8 fps. Use with a region (the sea only).
uniform float uAmp;    // ripple displacement, px (~3)
uniform float uSpeed;  // ~1
uniform vec3 uColor;   // glint colour
void main() {
  vec2 px = vUv * uResolution;
  float t = uTime * uSpeed;
  float w = sin(px.y * 0.11 + t * 2.0 + noise(px * vec2(0.008, 0.05) + t * 0.3) * 6.0);
  vec4 b = texture2D(uTex, vUv + vec2(w * uAmp, 0.0) / uResolution);
  float st = stepTime(uTime, 8.0);
  float n = noise(vec2(px.x * 0.018, px.y * 0.22) + vec2(st * 1.7, st * 0.9));
  gl_FragColor = light(b, uColor, smoothstep(0.8, 0.9, n) * 0.7);
}
