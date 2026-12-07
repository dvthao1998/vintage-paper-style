// Crumple transition v2: uTex (out) creases into lit paper facets, balls up toward the centre, then the ball drops
// out of frame with a shadow, revealing uTex2. Drive uProgress 0 -> 1 (dur ~1.6-1.8 s reads best).
// Creases after Paperlab's crumple deformer (Apache-2.0, github.com/NourMtir0722/Paperlab): a signed cellular field
// sign(cell) * (F2 - F1) is 0 on every cell border and flips across it, so the facets meet in sharp folds; the look
// comes from lighting its normals, not from drawing dark lines.
uniform vec3 uFiber;
const vec3 PAPER = vec3(0.969, 0.933, 0.839);
const vec3 L = vec3(-0.49, 0.59, 0.64);

// signed F2 - F1 of a jittered grid, p in cells
float crease(vec2 p) {
  vec2 c = floor(p);
  float f1 = 9.0, f2 = 9.0; vec2 id = c;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = c + vec2(x, y);
    float d = length(p - o - hash2(o));
    if (d < f1) { f2 = f1; f1 = d; id = o; } else if (d < f2) f2 = d;
  }
  return (hash(id + 7.7) < 0.5 ? -1.0 : 1.0) * (f2 - f1);
}
float height(vec2 s, float fine) { return crease(s * 6.0) + fine * 0.6 * crease(s * 14.0 + 3.3); }

void main() {
  float p = uProgress, A = uResolution.x / uResolution.y;
  float cr = smoothstep(0.0, 0.3, p);                 // creases appear
  float ball = smoothstep(0.12, 0.72, p);             // sheet pulls into a ball
  float fall = smoothstep(0.66, 1.0, p);              // ball drops away
  vec2 ctr = vec2(0.5 * A, 0.5) + vec2(0.22, -1.05) * fall * fall;
  float rot = 0.5 * ball + 2.6 * fall * fall;
  vec4 under = texture2D(uTex2, vUv);
  if (p >= 1.0) { gl_FragColor = under; return; }

  vec2 q = vec2(vUv.x * A, vUv.y) - ctr;
  float r = length(q);
  vec2 dir = r > 1e-5 ? q / r : vec2(1.0, 0.0);
  float c = cos(rot), sn = sin(rot);
  vec2 sdir = vec2(c * dir.x + sn * dir.y, -sn * dir.x + c * dir.y);  // direction on the sheet (unrotated)
  float rect = min(0.5 * A / max(abs(sdir.x), 1e-4), 0.5 / max(abs(sdir.y), 1e-4));
  float jag = 1.0 + 0.16 * ball * (fbm(sdir * 2.3 + 4.0) - 0.5) * 2.0 + 0.05 * ball * (noise(sdir * 11.0) - 0.5);
  float R = mix(rect, 0.3, ball) * jag;               // outline of the sheet in this direction
  float s = r / R;                                    // 0 centre .. 1 edge

  // shadow of the ball on the new picture (lower right of the light)
  vec2 qs = q - vec2(0.03, -0.035) * (0.3 + fall);
  float sh = smoothstep(1.15, 0.75, length(qs) / R) * 0.32 * ball;
  under.rgb *= 1.0 - sh * under.a;
  under = paint(under, vec3(0.23, 0.16, 0.09), sh * (1.0 - under.a) * 0.6);
  if (s > 1.0) { gl_FragColor = under; return; }

  // where on the flat sheet this pixel comes from: radial squeeze, the rim folds under faster
  float sr = pow(s, mix(1.0, 0.75, ball)) * rect;
  vec2 src = vec2(0.5 * A, 0.5) + sdir * sr;          // sheet coords (frame heights)
  vec2 uv = vec2(src.x / A, src.y);
  vec4 t = texture2D(uTex, clamp(uv, 0.001, 0.999));
  vec3 col = mix(PAPER, t.rgb, t.a);
  float alpha = max(t.a, smoothstep(0.0, 0.08, p));

  // normals: ball shape + crease field (finite differences on the sheet)
  float e = 0.004, fine = smoothstep(0.25, 0.7, p);
  float h0 = height(src, fine);
  vec2 g = vec2(height(src + vec2(e, 0.0), fine) - h0, height(src + vec2(0.0, e), fine) - h0) / e;
  float k = cr * (0.03 + 0.05 * ball);
  vec3 nb = normalize(vec3(dir * s * ball, sqrt(max(1.0 - s * s * ball, 0.05))));
  vec3 n = normalize(nb + vec3(-g * k, 0.0));
  float dif = max(dot(n, L), 0.0) / 0.64;
  float shade = clamp(mix(1.0, dif, min(1.0, cr * 1.2)), 0.55, 1.15);
  shade *= 1.0 - 0.25 * ball * smoothstep(0.7, 1.0, s);   // the rim of the ball turns away
  col *= shade;
  float edge = smoothstep(1.0, 1.0 - 2.0 / (uResolution.y * R), s);
  gl_FragColor = paint(under, col, alpha * edge);
}
