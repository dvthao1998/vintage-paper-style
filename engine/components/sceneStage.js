// One WebGL canvas for every picture of a video (browsers allow ~16 WebGL contexts, a video has 25-32 scenes).
// Per frame: frame the current scene (cover/contain, slow zoom/pan, rocking), run its chain of effects (each one
// optionally limited to a region of the picture), and run the transition into the next scene.
// Everything is a function of hf-seek time.
import * as THREE from "../../node_modules/three/build/three.module.js";
import { loadShader } from "./shaderLayer.js";

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const isShaderOut = (o) => !!o && o.type !== "zoom" && o.type !== "slide"; // every other out.type is engine/shaders/<type>.glsl
const lerp = (a, b, t) => a + (b - a) * t;
// "#hex" -> THREE.Color holding the hex values as they are: shaders here work in the image's own sRGB values, so the
// default sRGB -> linear conversion of Color.set() would darken every palette colour (ink, accent red).
const hexColor = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const power3In = (x) => x * x * x;
const power3Out = (x) => 1 - (1 - x) ** 3;
const backOut = (x, s = 1.2) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clampTo = (x, m) => Math.max(-m, Math.min(m, x));

/**
 * mountSceneStage({ canvas, scenes, fiber })
 * scenes[i] = {
 *   img:     hidden <img src="assets/..."> element (pass the element, not a path)
 *   start, end: seconds on the timeline
 *   contain: 0.9  -> cut-out (_nobg) fitted inside 90% of the frame, paper shows around it; omit = full-bleed cover
 *   zoom:    [from, to] over the scene (default [1, 1.06])
 *   focus:   [x, y] zoom origin in image coords (0..1, y down), or [[x0, y0], [x1, y1]] to pan; panEnd: 0..1 of the scene
 *   view:    cover only: [x, y] centre of the crop window in image coords, or [[x0, y0], [x1, y1]] to sweep it over the scene
 *            (eased; clamped so the frame stays filled). A 16:9 picture in a 9:16 short shows a 32%-wide slice: sweep it across.
 *   shots:   several camera set-ups on ONE picture (replaces zoom/focus/view): [[t, zoom, [x, y], move, creep], ...]
 *            at t s into the scene the camera travels (eased, `move` s, default 0.8; 0 = hard cut) to frame image point
 *            [x, y] at `zoom` (clamped so the frame stays filled), then keeps creeping in (`creep` per s, default 0.006).
 *            The first entry is the opening framing. Time the cuts on the words of the voiceover.
 *   depth:   hidden <img> of the picture's depth map (scripts/depth_map.py, white = near)
 *   parallax: 2.5D camera float, needs depth: true | amp | { amp: 0.012 (image widths), period: 9 s, dolly: 0.35, link: 1.5 }
 *            near layers slide and grow more than far ones, also when `shots` moves the camera
 *   mask:    hidden <img> of the subject's mask (scripts/remove_bg.py --mask, white = subject)
 *   frames:  stop-motion pose changes: [[t, img, region], ...] from t s into the scene the picture is `img` (a redrawn
 *            variant of the same scene); with region [x0, y0, x1, y1] only that part is taken from it (the rest stays
 *            pixel-identical). Pass the base img again to go back.
 *   rock:    { deg, period, pivot: [x, y] screen coords y down } the picture swings like a pendulum (scales, signs)
 *   shake:   [[t, px, dur]] camera shake at t s into the scene (a shocking number, an impact), decaying over dur (0.5)
 *   fx:      one effect or a list, run in order. Coords are image coords (0..1, y down), sizes px:
 *            { shader, region: [x0, y0, x1, y1], ellipse, feather, from, to, pts | flashes, ...uniforms }
 *            region:  the effect shows only there (soft edge `feather` px, default 40; `ellipse: true`)
 *            poly:    [[x, y], ...] up to 24 corners instead of region: pen-tool outline around the exact object/area
 *                     (draw it on engine/pen.html), the effect fades in over `feather` px inside the outline
 *            from/to: seconds into the scene the effect runs; uProgress fades 0 -> 1 from `from` over `ramp` s
 *                     (default 0.6) and back to 0 before `to` (spotlight uses it)
 *            tex2:    "depth" | "mask": the shader gets that picture of the scene as uTex2 (framed like the scene)
 *            pts:     [[x, y, scale]] for sparkle / glow;  flashes: [[x, y, t]] for cameraFlash (t = s into scene)
 *            shaders (basic pack): glow · water  (see each .glsl for its uniforms; colours as "#hex")
 *   out:     { type, dur, focus } transition into the next scene, centred on `end`:
 *            brushWipe | paperTear | paperCrumple | pageCurl  (shader, uProgress 0 -> 1); u* keys override uniforms
 *            slide  (old picture drops, new one pops up from below)
 *            zoom   (match-cut: dive into `focus` [x, y] of the old picture, cut, new picture backs out)
 *            The last scene's `out` transitions to empty paper.
 * }
 */
export function mountSceneStage({ canvas, scenes, fiber = "#FFF8E6" }) {
  const fxList = (s) => [].concat(s.fx || []);
  const W = canvas.width || 1920, H = canvas.height || 1080;
  // QC mode (window.__FXQC, set by scripts/fx-qc.mjs): outline every fx of the scene on screen, with its name, region,
  // pts and uSize radius, so position/size can be checked against the picture in a snapshot. Solid = running, dashed = not now.
  const qc = window.__FXQC ? canvas.parentElement.appendChild(Object.assign(document.createElement("canvas"), { width: W, height: H })) : null;
  if (qc) qc.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:2147483647;pointer-events:none`;
  let qcMarks = [];
  const ready = (async () => {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    renderer.setClearColor(0x000000, 0);

    const loader = new THREE.TextureLoader();
    const imgs = [...new Set(scenes.flatMap((s) => [s.img, s.depth, s.mask, ...(s.frames || []).map((f) => f[1])]).filter(Boolean))];
    const texs = await Promise.all(imgs.map(async (img) => {
      if (!(img instanceof HTMLImageElement)) throw new Error("mountSceneStage: scene.img must be an <img> element");
      const t = await loader.loadAsync(img.currentSrc || img.src);
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      return t;
    }));
    const texOf = new Map(imgs.map((img, i) => [img, texs[i]]));

    const names = new Set(["sceneFrame", "over", "mask"]);
    for (const s of scenes) {
      for (const e of fxList(s)) names.add(e.shader);
      if (isShaderOut(s.out)) names.add(s.out.type);
    }
    // Every material gets the same uniform set; each shader reads only what it declares.
    const mkUniforms = () => ({
      uTime: { value: 0 }, uProgress: { value: 0 }, uResolution: { value: new THREE.Vector2(W, H) },
      uTex: { value: null }, uTex2: { value: null }, uAmp: { value: 0 }, uSpeed: { value: 1 },
      uFiber: { value: hexColor(fiber) }, uImgAspect: { value: 1 }, uContain: { value: 0 }, uFit: { value: 1 },
      uZoom: { value: 1 }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uZoom2: { value: 1 },
      uFocus2: { value: new THREE.Vector2(0.5, 0.5) }, uOffset: { value: new THREE.Vector2(0, 0) },
      uRot: { value: 0 }, uPivot: { value: new THREE.Vector2(0.5, 0.5) }, uPan: { value: new THREE.Vector2(0, 0) },
      uPar: { value: new THREE.Vector2(0, 0) }, uDolly: { value: 0 }, uDC: { value: new THREE.Vector2(0.5, 0.5) },
      uRegion: { value: new THREE.Vector4(0, 0, 1, 1) }, uFeather: { value: 40 }, uShape: { value: 0 },
      uColor: { value: hexColor(fiber) }, uSize: { value: 6 }, uCell: { value: 60 },
      uDir: { value: new THREE.Vector2(0, 0) }, uCount: { value: 0 }, uAnchor: { value: 0 }, uMode: { value: 0 },
      uPts: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
      uPoly: { value: Array.from({ length: 24 }, () => new THREE.Vector2()) }, uPolyN: { value: 0 },
    });
    const FX_DEFAULTS = { uAmp: 0, uSpeed: 1, uSize: 6, uCell: 60, uDir: [0, 0], uColor: fiber, uCount: 0, uAnchor: 0, uMode: 0 };
    const SCALED = new Set(["uSize", "uCell"]); // px values that follow the picture's zoom
    const mats = {};
    for (const n of names) {
      mats[n] = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: await loadShader(n), uniforms: mkUniforms(),
        transparent: false, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
      });
    }
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.over);
    const scene3 = new THREE.Scene();
    scene3.add(quad);
    const cam = new THREE.Camera();
    for (const m of Object.values(mats)) { quad.material = m; renderer.compile(scene3, cam); }

    const rt = () => new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const rts = [[rt(), rt(), rt()], [rt(), rt(), rt()]];
    const auxRt = [{ depth: rt(), mask: rt() }, { depth: rt(), mask: rt() }];
    const flat = (v) => { const d = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); d.needsUpdate = true; return d; };
    const AUX_NONE = { depth: flat(128), mask: flat(255) }; // scene without that picture: mid depth / everything is subject
    const empty = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    empty.needsUpdate = true;

    const pass = (name, set, target) => {
      const u = mats[name].uniforms;
      u.uZoom2.value = 1; u.uOffset.value.set(0, 0); u.uPar.value.set(0, 0); u.uDolly.value = 0;
      set(u);
      quad.material = mats[name];
      renderer.setRenderTarget(target);
      renderer.render(scene3, cam);
    };

    // Render scene i at time t into slot (0/1); returns its texture.
    // extra: { zoom2, focus2 (screen coords, y down), offsetY (frame heights, + = up) }
    const setValue = (u, key, v, scale) => {
      const un = u[key];
      if (!un) throw new Error(`mountSceneStage: unknown uniform ${key}`);
      if (typeof v === "number") un.value = SCALED.has(key) ? v * scale : v;
      else if (typeof v === "string") un.value.setStyle(v, THREE.LinearSRGBColorSpace);
      else un.value.fromArray(v);
    };

    const renderScene = (i, t, slot, extra = {}) => {
      const s = scenes[i];
      const lt = t - s.start;
      const k = lt / (s.end - s.start);
      // D: stop-motion frames. The latest entry at lt wins; with a region only that part comes from the variant.
      let fr = null;
      for (const f of s.frames || []) if (lt >= f[0]) fr = f;
      const tex = texOf.get(fr && !fr[2] ? fr[1] : s.img);
      const f2 = extra.focus2 || [0.5, 0.5], z2 = extra.zoom2 || 1, offY = extra.offsetY || 0;
      // frame -> image scale, as in sceneFrame.glsl
      const sa = W / H, ia = tex.image.width / tex.image.height;
      let sx = 1, sy = 1;
      if (!s.contain) { if (ia > sa) sx = sa / ia; else sy = ia / sa; }
      else if (ia > sa) { sx = 1 / s.contain; sy = ia / sa / s.contain; }
      else { sx = sa / ia / s.contain; sy = 1 / s.contain; }
      let z, fx, fy, px = 0, py = 0, cx = 0.5, cy = 0.5; // cx, cy: image point at the centre of the frame (parallax)
      if (s.shots) {
        // A: camera set-ups. State = (log zoom, centre in image coords); each shot blends in from the one before.
        let st = null;
        s.shots.forEach(([t0, z0, c0 = [0.5, 0.5], move = 0.8, creep = s.creep ?? 0.006], n) => {
          if (n && lt < t0) return;
          const tg = [Math.log(z0 * (1 + creep * Math.max(0, lt - (n ? t0 : 0)))), c0[0], c0[1]];
          const p = n && move > 0 ? inOut(clamp01((lt - t0) / move)) : 1;
          st = st ? st.map((v, c) => lerp(v, tg[c], p)) : tg;
        });
        z = Math.max(s.contain ? 0.2 : 1, Math.exp(st[0]));
        [cx, cy] = [st[1], st[2]];
        if (!s.contain) { px = clampTo(cx - 0.5, (1 - sx) / 2); py = clampTo(0.5 - cy, (1 - sy) / 2); } // pan first...
        const m = 0.5 / z, sxc = (cx - 0.5 - px) / sx + 0.5, syc = 0.5 - (0.5 - cy - py) / sy;       // ...zoom origin does the rest
        fx = z > 1.001 ? (Math.max(m, Math.min(1 - m, sxc)) * z - 0.5) / (z - 1) : 0.5;
        fy = z > 1.001 ? (Math.max(m, Math.min(1 - m, syc)) * z - 0.5) / (z - 1) : 0.5;
      } else {
        const [z0, z1] = s.zoom || [1, 1.06];
        const f = s.focus || [0.5, 0.5];
        [fx, fy] = Array.isArray(f[0]) ? [0, 1].map((c) => lerp(f[0][c], f[1][c], clamp01(k / (s.panEnd || 1)))) : f;
        z = lerp(z0, z1, k);
        [cx, cy] = [fx, fy];
        // view: crop-window centre (image coords, y down), swept with ease; clamped so cover never shows an edge
        if (s.view && !s.contain) {
          const v = s.view, e = (q) => q * q * (3 - 2 * q), kk = e(clamp01(k / (s.panEnd || 1)));
          const [vx, vy] = Array.isArray(v[0]) ? [0, 1].map((c) => lerp(v[0][c], v[1][c], kk)) : v;
          px = clampTo(vx - 0.5, (1 - sx) / 2);
          py = clampTo(0.5 - vy, (1 - sy) / 2);
        }
      }
      // B: 2.5D parallax from the depth map: a slow camera float + the shots' own travel + dolly on zoom
      const P = s.parallax && s.depth
        ? { amp: 0.012, period: 9, dolly: 0.35, link: 1.5, ...(typeof s.parallax === "object" ? s.parallax : typeof s.parallax === "number" ? { amp: s.parallax } : {}) }
        : null;
      const w = P ? (2 * Math.PI * lt) / P.period : 0;
      const par = P ? [P.amp * (Math.sin(w) + P.link * (cx - 0.5) * 2), -P.amp * (0.45 * Math.cos(w) + P.link * (cy - 0.5) * 2)] : [0, 0];
      // image coords (y down) -> screen uv (y up): the inverse of sceneFrame.glsl (rocking ignored)
      const map = (ix, iy) => {
        let x = (ix - 0.5 - px) / sx + 0.5, y = (0.5 - iy - py) / sy + 0.5;
        x = (x - fx) * z + fx; y = (y - (1 - fy)) * z + (1 - fy);
        x = (x - f2[0]) * z2 + f2[0]; y = (y - (1 - f2[1])) * z2 + (1 - f2[1]);
        return [x, y + offY];
      };
      const scale = (z * z2) / sy;
      const rt3 = rts[slot];
      const frame = (img, usePar = true) => (u) => {
        u.uTex.value = img;
        u.uImgAspect.value = ia;
        u.uContain.value = s.contain ? 1 : 0;
        u.uFit.value = s.contain || 1;
        u.uZoom.value = z;
        u.uPan.value.set(px, py);
        u.uFocus.value.set(fx, 1 - fy);
        u.uZoom2.value = z2;
        u.uFocus2.value.set(f2[0], 1 - f2[1]);
        if (P && usePar) {
          u.uTex2.value = texOf.get(s.depth);
          u.uPar.value.set(par[0], par[1]);
          u.uDolly.value = P.dolly * (z - 1);
          u.uDC.value.set(cx, 1 - cy);
        }
        let shx = 0, shy = 0;
        for (const [st, amp, sd = 0.5] of s.shake || []) {
          const dt = lt - st;
          if (dt < 0 || dt > sd) continue;
          const k = amp * Math.exp((-dt * 7) / sd) * (1 - dt / sd);
          shx += (k * Math.sin(dt * 71)) / W; shy += (k * Math.cos(dt * 53)) / H;
        }
        u.uOffset.value.set(shx, offY + shy);
        const r = s.rock;
        u.uRot.value = r ? (r.deg * Math.PI / 180) * Math.sin((2 * Math.PI * lt) / (r.period || 4)) : 0;
        if (r) u.uPivot.value.set(r.pivot?.[0] ?? 0.5, 1 - (r.pivot?.[1] ?? 0.5));
      };
      const regionPass = (before, after, region, feather, ellipse, target, poly) => pass("mask", (u) => {
        u.uTex.value = before;
        u.uTex2.value = after;
        if (poly) {
          if (poly.length > 24) throw new Error("mountSceneStage: poly has more than 24 points");
          poly.forEach(([x, y], n) => u.uPoly.value[n].set(...map(x, y)));
          u.uPolyN.value = poly.length;
        } else {
          const [x0, y0] = map(region[0], region[1]), [x1, y1] = map(region[2], region[3]);
          u.uRegion.value.set(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
        }
        u.uFeather.value = (feather ?? 40) * scale;
        u.uShape.value = poly ? 2 : ellipse ? 1 : 0;
      }, target);
      pass("sceneFrame", frame(tex), rt3[0]);
      let cur = rt3[0];
      if (fr && fr[2] && fr[1] !== s.img) { // pose variant only inside its region
        pass("sceneFrame", frame(texOf.get(fr[1])), rt3[1]);
        regionPass(rt3[0].texture, rt3[1].texture, fr[2], fr[3] ?? 30, false, rt3[2]);
        cur = rt3[2];
      }
      const aux = {}; // depth / mask of this scene framed like the picture, rendered once per frame when an fx asks
      const auxTex = (key) => {
        if (!s[key]) return AUX_NONE[key];
        if (!aux[key]) { pass("sceneFrame", frame(texOf.get(s[key])), auxRt[slot][key]); aux[key] = auxRt[slot][key].texture; }
        return aux[key];
      };
      for (const e of fxList(s)) {
        const off = (e.from != null && lt < e.from) || (e.to != null && lt > e.to);
        if (qc && slot === 0) qcMarks.push({ e, off, scale, rect: !e.poly && e.region && [map(e.region[0], e.region[1]), map(e.region[2], e.region[3])],
          poly: e.poly && e.poly.map(([x, y]) => map(x, y)), feather: (e.feather ?? 40) * scale,
          pts: (e.pts || e.flashes || []).map(([x, y, w = 1]) => [...map(x, y), (e.uSize ?? 6) * scale * (e.flashes ? 1 : w)]) });
        if (off) continue;
        const [a, b] = rt3.filter((r) => r !== cur);
        const t2 = e.tex2 ? auxTex(e.tex2) : empty;
        pass(e.shader, (u) => {
          u.uTex.value = cur.texture;
          u.uTex2.value = t2;
          u.uTime.value = lt;
          const ramp = e.ramp ?? 0.6;
          // no from / ramp given: the effect is simply on (1); otherwise it fades in from `from` over `ramp`
          u.uProgress.value = (e.from == null && e.ramp == null ? 1 : clamp01((lt - (e.from ?? 0)) / ramp)) * (e.to != null ? clamp01((e.to - lt) / ramp) : 1);
          for (const [key, v] of Object.entries(FX_DEFAULTS)) setValue(u, key, v, scale);
          for (const [key, v] of Object.entries(e)) if (/^u[A-Z]/.test(key)) setValue(u, key, v, scale);
          // points: sparkle/glow take [x, y, scale]; cameraFlash takes flashes [x, y, fireTime] -> intensity
          const pts = e.flashes
            ? e.flashes.map(([x, y, ft]) => [x, y, lt >= ft ? Math.exp(-(lt - ft) * 9) : 0]).filter((p) => p[2] > 0.01)
            : e.pts || [];
          pts.slice(0, 12).forEach(([x, y, w = 1], n) => u.uPts.value[n].set(...map(x, y), w));
          u.uCount.value = Math.min(12, pts.length);
        }, a);
        if (!e.region && !e.poly) { cur = a; continue; }
        regionPass(cur.texture, a.texture, e.region, e.feather, e.ellipse, b, e.poly);
        cur = b;
      }
      return cur.texture;
    };

    const toScreen = (a, b = empty) => pass("over", (u) => { u.uTex.value = a; u.uTex2.value = b; }, null);

    const qcDraw = () => {
      const g = qc.getContext("2d"), X = (p) => p[0] * W, Y = (p) => (1 - p[1]) * H, COL = ["#ff00ff", "#00e5ff", "#7cff00", "#ffd400"];
      g.clearRect(0, 0, W, H);
      g.font = "bold 24px monospace"; g.lineWidth = 3;
      let full = 0;
      qcMarks.forEach(({ e, off, rect, poly, feather, pts }, k) => {
        g.strokeStyle = g.fillStyle = COL[k % COL.length];
        g.setLineDash(off ? [12, 8] : []);
        const tag = `${k}:${e.shader}${e.from != null ? ` @${e.from}` : ""}${e.to != null ? `-${e.to}` : ""}`;
        const label = (x, y) => { g.strokeStyle = "#000"; g.lineWidth = 5; g.strokeText(tag, x, y); g.fillText(tag, x, y); g.lineWidth = 3; g.strokeStyle = COL[k % COL.length]; };
        if (rect) { const [a, b] = rect; g.strokeRect(X(a), Y(a), X(b) - X(a), Y(b) - Y(a)); label(X(a) + 6, Y(a) + 26); }
        if (poly) { // outline + dotted inner line where the soft edge reaches full strength
          g.beginPath(); poly.forEach((p, n) => (n ? g.lineTo : g.moveTo).call(g, X(p), Y(p))); g.closePath(); g.stroke();
          poly.forEach((p) => g.fillRect(X(p) - 5, Y(p) - 5, 10, 10));
          g.save(); g.globalAlpha = 0.5; g.lineWidth = 1; g.setLineDash([3, 5]); g.clip(); g.lineWidth = 2 * feather;
          g.beginPath(); poly.forEach((p, n) => (n ? g.lineTo : g.moveTo).call(g, X(p), Y(p))); g.closePath(); g.stroke(); g.restore();
          label(X(poly[0]) + 8, Y(poly[0]) + 26);
        }
        pts.forEach((p, n) => {
          g.beginPath(); g.arc(X(p), Y(p), Math.max(4, p[2]), 0, 2 * Math.PI); g.stroke();
          g.beginPath(); g.moveTo(X(p) - 10, Y(p)); g.lineTo(X(p) + 10, Y(p)); g.moveTo(X(p), Y(p) - 10); g.lineTo(X(p), Y(p) + 10); g.stroke();
          if (!rect && !poly && n === 0) label(X(p) + 12, Y(p) - 12);
          else if (pts.length > 1) g.fillText(String(n), X(p) + 8, Y(p) + 22);
        });
        if (!rect && !poly && !pts.length) label(12, 34 + 30 * full++); // full-frame effect
      });
      qcMarks = [];
    };
    const drawGL = (t) => {
      let i = scenes.findIndex((s) => t < s.end);
      if (i < 0) i = scenes.length - 1;
      let tr = null;
      for (const j of [i - 1, i]) {
        const o = scenes[j]?.out;
        if (!o) continue;
        const d = o.dur ?? 1, a = scenes[j].end - d / 2;
        if (t >= a && t < a + d) { tr = { j, p: (t - a) / d, o }; break; }
      }
      if (!tr) {
        if (t >= scenes[scenes.length - 1].end) return toScreen(empty); // after the final transition: paper only
        return toScreen(renderScene(i, t, 0));
      }
      const { j, p, o } = tr;
      const next = j + 1 < scenes.length;
      if (o.type === "zoom") {
        if (p < 0.5) return toScreen(renderScene(j, t, 0, { zoom2: lerp(1, 5, power3In(p * 2)), focus2: o.focus }));
        return toScreen(next ? renderScene(j + 1, t, 0, { zoom2: lerp(2.2, 1, power3Out((p - 0.5) * 2)) }) : empty);
      }
      if (o.type === "slide") {
        const a = renderScene(j, t, 0, { offsetY: -1.05 * power3In(clamp01(p * 2)) });
        const b = next ? renderScene(j + 1, t, 1, { offsetY: -1.05 * (1 - backOut(clamp01(p * 2 - 1))) }) : empty;
        return toScreen(b, a);
      }
      const a = renderScene(j, t, 0);
      const b = next ? renderScene(j + 1, t, 1) : empty;
      pass(o.type, (u) => {
      u.uTex.value = a; u.uTex2.value = b; u.uProgress.value = clamp01(p); u.uTime.value = t;
      const [f1x, f1y] = o.focus || [0.5, 0.5], [f2x, f2y] = o.focus2 || o.focus || [0.5, 0.5];
      u.uFocus.value.set(f1x, 1 - f1y);
      u.uFocus2.value.set(f2x, 1 - f2y);
      u.uColor.value.setStyle(fiber, THREE.LinearSRGBColorSpace);
      for (const [key, v] of Object.entries({ ...o })) if (/^u[A-Z]/.test(key)) setValue(u, key, v, 1);
    }, null);
    };
    const draw = (t) => { qcMarks = []; drawGL(t); if (qc) qcDraw(); };

    window.addEventListener("hf-seek", (e) => draw(e.detail.time));
    draw(0);
    return { renderer, draw };
  })();
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  window.__hf.buildReady[canvas.id || "stage"] = ready;
  return ready;
}
