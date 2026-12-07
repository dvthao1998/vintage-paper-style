// Straight-alpha "uTex over uTex2". With an empty uTex2 it is a plain copy.
void main() {
  vec4 a = texture2D(uTex, vUv), b = texture2D(uTex2, vUv);
  float o = a.a + b.a * (1.0 - a.a);
  vec3 c = o > 0.0 ? (a.rgb * a.a + b.rgb * b.a * (1.0 - a.a)) / o : vec3(0.0);
  gl_FragColor = vec4(c, o);
}
