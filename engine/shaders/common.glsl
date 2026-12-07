// Shared helpers, prepended to every shader by loadShader().
// Uniforms every shader gets: uTime (s), uResolution (px), uTex, uTex2, uProgress (0..1).
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uResolution;
uniform sampler2D uTex;
uniform sampler2D uTex2;
uniform float uProgress;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
// Time held on a grid of `fps` steps: the hand-animated "on twos" feel.
float stepTime(float t, float fps) { return floor(t * fps) / fps; }
// Paint colour c with coverage k over a straight-alpha pixel (also on the transparent margins of a cut-out).
vec4 paint(vec4 b, vec3 c, float k) {
  k = clamp(k, 0.0, 1.0);
  float a = k + b.a * (1.0 - k);
  return vec4(a > 0.0 ? (c * k + b.rgb * b.a * (1.0 - k)) / a : b.rgb, a);
}
// Add light c * k (screen blend) for glows and flashes; on transparent margins it is painted instead.
vec4 light(vec4 b, vec3 c, float k) {
  k = clamp(k, 0.0, 1.0);
  vec4 s = vec4(1.0 - (1.0 - b.rgb) * (1.0 - c * k), b.a);
  return mix(paint(b, c, k), s, b.a);
}
// 4-point star glint, d = offset in px, r = arm length in px.
float star(vec2 d, float r) {
  vec2 a = abs(d);
  float rays = max(0.0, 1.0 - a.x / r) * exp(-a.y * 22.0 / r) + max(0.0, 1.0 - a.y / r) * exp(-a.x * 22.0 / r);
  return rays + exp(-dot(d, d) / (r * r * 0.015));
}
// Palette (theme.css sRGB values) for shaders that draw in ink, paper, accent red or fibre white.
const vec3 C_INK = vec3(0.231, 0.157, 0.094);
const vec3 C_PAPER = vec3(0.969, 0.933, 0.839);
const vec3 C_RED = vec3(0.784, 0.243, 0.169);
const vec3 C_FIBER = vec3(1.0, 0.973, 0.902);
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// Rotate a 2D vector counter-clockwise by a radians: rot2(a) * v.
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// Distance from p to the segment a-b.
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / (dot(ba, ba) + 1e-6), 0.0, 1.0));
}
// Voronoi on p (cell units): returns (F1, F2 - F1 ~ distance to the nearest border); c = centre of the nearest cell
// (its id: hash(floor(c))).
vec2 vor(vec2 p, out vec2 c) {
  vec2 i = floor(p);
  float d1 = 8.0, d2 = 8.0;
  c = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = i + vec2(float(x), float(y)), o = g + hash2(g);
    float d = length(o - p);
    if (d < d1) { d2 = d1; d1 = d; c = o; } else if (d < d2) d2 = d;
  }
  return vec2(d1, d2 - d1);
}
