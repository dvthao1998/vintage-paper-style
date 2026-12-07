// Soft light at points that breathes: candle flames (uSpeed ~8, flicker) or pulsing lamps / light dots (uSpeed ~1.5).
// uMode 1 paints the colour instead of adding light: a red pain pulse, a dark stain.
uniform vec3 uPts[12];  // xy = screen uv (y up), z = radius scale
uniform float uCount;
uniform float uSize;    // radius, px
uniform float uSpeed;
uniform float uAmp;
uniform vec3 uColor;
uniform float uMode;    // 0 = light (screen), 1 = paint
void main() {
  vec4 b = texture2D(uTex, vUv);
  vec2 px = vUv * uResolution;
  float k = 0.0;
  for (int i = 0; i < 12; i++) {
    if (float(i) >= uCount) break;
    vec3 p = uPts[i];
    float fl = 0.55 + 0.45 * noise(vec2(uTime * uSpeed, float(i) * 7.13));
    float r = uSize * p.z * (0.85 + 0.25 * fl);
    vec2 d = px - p.xy * uResolution;
    k += exp(-dot(d, d) / (r * r)) * fl;
  }
  gl_FragColor = uMode > 0.5 ? paint(b, uColor, k * uAmp) : light(b, uColor, k * uAmp);
}
