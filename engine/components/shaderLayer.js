// One Three.js full-screen quad running a shader from engine/shaders, driven by HyperFrames' hf-seek clock.
import * as THREE from "../../node_modules/three/build/three.module.js";

const SHADERS = new URL("../shaders/", import.meta.url);
const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export async function loadShader(name) {
  const [common, body] = await Promise.all(
    ["common", name].map((n) => fetch(new URL(`${n}.glsl`, SHADERS)).then((r) => {
      if (!r.ok) throw new Error(`shader ${n}.glsl: ${r.status}`);
      return r.text();
    })),
  );
  return `${common}\n${body}`;
}

/**
 * mountShader({ canvas, shader, textures, uniforms, onFrame, start })
 *  - shader:   file name in engine/shaders without .glsl ("windSway")
 *  - textures: { uTex: imgEl, uTex2: imgEl2 } -- hidden <img src="assets/..."> tags in the project HTML.
 *              Pass the element, not a path string: HyperFrames rewrites paths in HTML attributes, never inside JS.
 *  - uniforms: extra uniform values, e.g. { uAmp: 0.02 }; colours as "#hex" strings
 *  - onFrame(t, u): set time-driven uniforms, e.g. u.uProgress.value = ...
 *  - start: seconds subtracted from hf-seek time (where the layer starts on the timeline)
 */
export function mountShader({ canvas, shader, textures = {}, uniforms = {}, onFrame, start = 0 }) {
  const w = canvas.width || 1920, h = canvas.height || 1080;
  const ready = (async () => {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    renderer.setSize(w, h, false);
    const u = { uTime: { value: 0 }, uProgress: { value: 0 }, uResolution: { value: new THREE.Vector2(w, h) } };
    for (const [k, v] of Object.entries(uniforms)) u[k] = { value: typeof v === "string" ? new THREE.Color().setStyle(v, THREE.LinearSRGBColorSpace) : v };
    const loader = new THREE.TextureLoader();
    for (const [k, img] of Object.entries(textures)) {
      if (!(img instanceof HTMLImageElement)) throw new Error(`mountShader: texture ${k} must be an <img> element`);
      const tex = await loader.loadAsync(img.currentSrc || img.src);
      tex.colorSpace = THREE.NoColorSpace; // shaders work in the image's own sRGB values
      u[k] = { value: tex };
    }
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: await loadShader(shader), uniforms: u, transparent: true });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    const cam = new THREE.Camera();
    renderer.compile(scene, cam);
    const draw = (time) => {
      const t = Math.max(0, time - start);
      u.uTime.value = t;
      onFrame?.(t, u);
      renderer.render(scene, cam);
    };
    window.addEventListener("hf-seek", (e) => draw(e.detail.time));
    draw(0);
    return { renderer, uniforms: u, draw };
  })();
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  window.__hf.buildReady[canvas.id || shader] = ready;
  return ready;
}
