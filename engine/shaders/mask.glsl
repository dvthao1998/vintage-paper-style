// Region mask: uTex = picture before an effect, uTex2 = after. Keeps the effect only inside the region (soft edge).
// sceneStage runs it after any fx that has `region` or `poly`, so one image can move only where it should.
uniform vec4 uRegion;   // x0, y0, x1, y1 in screen uv (y up)
uniform float uFeather; // soft edge, px: the effect fades in over this distance inside the edge
uniform float uShape;   // 0 = rectangle, 1 = ellipse, 2 = polygon (uPoly)
uniform vec2 uPoly[24]; // polygon corners in screen uv (y up), pen-tool style (engine/pen.html)
uniform float uPolyN;
// signed distance to the polygon in px (negative inside), Inigo Quilez's sdPolygon
float sdPoly(vec2 p) {
  vec2 last = vec2(0.0);
  for (int i = 0; i < 24; i++) if (float(i) == uPolyN - 1.0) last = uPoly[i] * uResolution;
  vec2 v0 = uPoly[0] * uResolution;
  float d = dot(p - v0, p - v0), s = 1.0;
  vec2 vj = last;
  for (int i = 0; i < 24; i++) {
    if (float(i) >= uPolyN) break;
    vec2 vi = uPoly[i] * uResolution, e = vj - vi, w = p - vi;
    vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= vi.y, p.y < vj.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
    vj = vi;
  }
  return s * sqrt(d);
}
void main() {
  vec4 a = texture2D(uTex, vUv), b = texture2D(uTex2, vUv);
  float m;
  if (uShape > 1.5) {
    m = smoothstep(0.0, max(uFeather, 1.0), -sdPoly(vUv * uResolution));
  } else if (uShape < 0.5) {
    vec2 d = min(vUv - uRegion.xy, uRegion.zw - vUv) * uResolution;
    m = smoothstep(0.0, uFeather, min(d.x, d.y));
  } else {
    vec2 c = (uRegion.xy + uRegion.zw) * 0.5, r = (uRegion.zw - uRegion.xy) * 0.5 * uResolution;
    vec2 p = (vUv - c) * uResolution;
    float e = length(p / r), rr = min(r.x, r.y);
    m = 1.0 - smoothstep(1.0 - uFeather / rr, 1.0, e);
  }
  gl_FragColor = mix(a, b, m);
}
