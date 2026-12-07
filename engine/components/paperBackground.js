// Fixed draft-paper ground (#F7EED6) with animated grain. Put it on a <canvas class="fs-fill" width="1920" height="1080">.
import { mountShader } from "./shaderLayer.js";

export const mountPaper = (canvas, { grain = 0.06 } = {}) =>
  mountShader({ canvas, shader: "paperGrain", uniforms: { uPaper: "#F7EED6", uGrain: grain } });
