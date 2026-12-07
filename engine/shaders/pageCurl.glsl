// Page curl: uTex (current page) lifts from the bottom-right corner and rolls away to the left, revealing uTex2.
// Drive uProgress 0 -> 1. For jumps in time (a new century, a new era).
uniform vec3 uFiber;   // back-of-page paper colour, e.g. #FFF8E6
const float R = 0.09;  // curl radius (frame heights)
const float PI = 3.14159265;
void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 q = vec2(vUv.x * aspect, vUv.y);
  vec2 n = normalize(vec2(1.0, 0.38));                 // points from the fold toward the lifted corner
  float dmax = dot(vec2(aspect, 1.0), n);
  float f = mix(dmax + 0.02, -R * 2.0 - 0.02, smoothstep(0.0, 1.0, uProgress));
  float d = dot(q, n) - f;                             // >0: beyond the fold (lifted side)
  vec4 under = texture2D(uTex2, vUv);
  under.rgb *= 1.0 - 0.28 * smoothstep(0.25, 0.0, d - R) * step(0.0, d);  // shadow cast by the roll
  vec4 col = d > R ? under : texture2D(uTex, vUv);
  if (d >= 0.0 && d <= R) {                            // on the cylinder: front side, rising
    float th = asin(d / R);
    vec2 src = q + n * (R * th - d);
    vec2 s = vec2(src.x / aspect, src.y);
    if (s.x >= 0.0 && s.x <= 1.0 && s.y >= 0.0 && s.y <= 1.0) {
      col = texture2D(uTex, s);
      col.rgb *= 1.0 - 0.35 * (d / R);
    } else col = under;
  }
  // back side of the page, lying on top (cylinder top and the part carried over to the left)
  float dp = d >= 0.0 ? (d <= R ? R * (PI - asin(d / R)) : -1.0) : PI * R - d;
  if (dp > 0.0) {
    vec2 src = q + n * (dp - d);
    vec2 s = vec2(src.x / aspect, src.y);
    if (s.x >= 0.0 && s.x <= 1.0 && s.y >= 0.0 && s.y <= 1.0) {
      vec3 back = mix(texture2D(uTex, vec2(s.x, s.y)).rgb, uFiber, 0.82);
      float lit = d >= 0.0 ? 0.82 + 0.18 * (d / R) : 0.95;
      col = vec4(back * lit, 1.0);
    }
  }
  gl_FragColor = col;
}
