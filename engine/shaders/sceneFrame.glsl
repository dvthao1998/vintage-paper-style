// Frames a picture on the stage: cover (full-bleed) or contain (cut-out with alpha), plus zoom/pan, rocking and a slide offset.
// Used by sceneStage.js as the first pass of every scene.
uniform float uImgAspect; // image width / height
uniform float uContain;   // 0 = cover (clamp to edges), 1 = contain (transparent outside)
uniform float uFit;       // contain: fraction of the frame the image may fill (e.g. 0.9)
uniform float uZoom;      // 1 = no zoom
uniform vec2 uFocus;      // zoom origin in uv (y up)
uniform vec2 uOffset;     // slide in frame fractions (y up: -1 = one frame below)
uniform float uZoom2;     // extra zoom on screen coords, applied first (match-cut dive); 1 = none
uniform vec2 uFocus2;     // its origin in uv (y up)
uniform float uRot;       // rocking angle, radians (scales, swinging signs); 0 = none
uniform vec2 uPivot;      // its pivot in uv (y up)
uniform vec2 uPar;        // 2.5D parallax: shift in image uv of the nearest things (depth map in uTex2, white = near); 0 = off
uniform float uDolly;     // 2.5D: extra zoom of near things around uDC (a push-in feels like a real dolly)
uniform vec2 uDC;         // dolly centre in image uv (y up)
uniform vec2 uPan;        // cover: shift of the crop window in image uv (y up); 0 = centred (a 16:9 picture panned in a 9:16 frame)
void main() {
  float sa = uResolution.x / uResolution.y;
  vec2 uv = vUv - uOffset;
  if (uRot != 0.0) {
    vec2 p = (uv - uPivot) * vec2(sa, 1.0);
    float c = cos(uRot), s = sin(uRot);
    uv = vec2(c * p.x - s * p.y, s * p.x + c * p.y) / vec2(sa, 1.0) + uPivot;
  }
  uv = (uv - uFocus2) / uZoom2 + uFocus2;
  uv = (uv - uFocus) / uZoom + uFocus;
  vec2 s = vec2(1.0);                       // frame -> image scale around the centre
  if (uContain < 0.5) {
    if (uImgAspect > sa) s.x = sa / uImgAspect; else s.y = uImgAspect / sa;
  } else {
    if (uImgAspect > sa) s = vec2(1.0, uImgAspect / sa) / uFit;
    else s = vec2(sa / uImgAspect, 1.0) / uFit;
  }
  vec2 iuv = (uv - 0.5) * s + 0.5 + uPan;
  // outside the picture (cut-out margins, or a cover picture sliding out of frame): transparent, never smeared edges
  if (iuv.x < -0.002 || iuv.x > 1.002 || iuv.y < -0.002 || iuv.y > 1.002) { gl_FragColor = vec4(0.0); return; }
  if (uPar != vec2(0.0) || uDolly != 0.0) { // fixed-point inverse warp by depth: near layers slide and grow more than far ones
    vec2 q = iuv;
    for (int i = 0; i < 5; i++) {
      float d = texture2D(uTex2, clamp(q, 0.001, 0.999)).r - 0.5;
      q = iuv + d * uPar;
      q = uDC + (q - uDC) / (1.0 + d * uDolly);
    }
    iuv = q;
  }
  gl_FragColor = texture2D(uTex, clamp(iuv, 0.001, 0.999));
}
