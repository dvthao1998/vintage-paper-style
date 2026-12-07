// Shared building blocks of a faceless-studio long video (basic pack):
//  - fx presets for mountSceneStage (each scene animates only where it should)
//  - Rough.js sketch helpers (birds, impact rays, stick figures, handwriting lines, plain SVG nodes)
//  - addOverlays(tl, { cues, looks }): the GSAP timeline for every .ov overlay in index.html
//    (card / title / sketch / stamp / panel / counter / flash), sketches riding the picture's slow zoom.
// Overlay markup and kinds: see .claude/skills/build-video/SKILL.md.


export const INK = "#3B2818", RED = "#C83E2B", PAPER = "#F7EED6", FIB = "#FFF8E6";

// ---- fx presets (coords: image 0..1, y down; sizes px; from/to/flashes: seconds into the scene) ----
export const glow = (pts, o = {}) => ({ shader: "glow", pts, uSize: 40, uSpeed: 1.5, uAmp: 0.6, uColor: FIB, ...o });
export const water = (region, o = {}) => ({ shader: "water", region, feather: 30, uAmp: 3, uSpeed: 1, uColor: FIB, ...o });

// ---- sketch helpers: (rc, ...) => svg nodes, used inside mountRoughSketch draw functions ----
const NS = "http://www.w3.org/2000/svg";
export const el = (tag, attrs, text) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text) n.textContent = text;
  return n;
};
export const ink = (o = {}) => ({ stroke: INK, strokeWidth: 2.6, roughness: 1.4, ...o });
export const red = (o = {}) => ink({ stroke: RED, strokeWidth: 3.4, ...o });
// a gull/bird "v" of span 2s at (x, y)
export const bird = (rc, x, y, s, o) => [
  rc.curve([[x - s, y - s * 0.35], [x - s * 0.45, y - s * 0.55], [x, y]], o),
  rc.curve([[x, y], [x + s * 0.45, y - s * 0.55], [x + s, y - s * 0.35]], o),
];
// short lines radiating from (cx, cy) between radius r1 and r2 at the given angles (deg, 0 = right, 90 = up)
export const rays = (rc, cx, cy, r1, r2, degs, o) => degs.map((d) => {
  const a = (d * Math.PI) / 180;
  return rc.line(cx + r1 * Math.cos(a), cy - r1 * Math.sin(a), cx + r2 * Math.cos(a), cy - r2 * Math.sin(a), o);
});
// stick figure through 13 joints [head, shL, shR, elL, elR, wrL, wrR, hipL, hipR, kneeL, kneeR, ankL, ankR] (image coords)
const BONES = [[0, -1], [1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [7, 8], [7, 9], [9, 11], [8, 10], [10, 12], [-1, -2]];
export const stick = (rc, dots, o, W = 1920, H = 1080) => {
  const mid = (a, b) => [(dots[a][0] + dots[b][0]) / 2, (dots[a][1] + dots[b][1]) / 2];
  const P = (i) => { const [x, y] = i === -1 ? mid(1, 2) : i === -2 ? mid(7, 8) : dots[i]; return [x * W, y * H]; };
  return BONES.map(([a, b]) => rc.line(...P(a), ...P(b), o));
};
// a small sailing ship of half-length s, centred on (0, 0), bow to the left (move it with moveAlong)
export const boat = (rc, s, o) => [
  rc.path(`M ${-s} 0 L ${s} 0 L ${s * 0.7} ${s * 0.45} L ${-s * 0.7} ${s * 0.45} Z`, { ...o, fill: o.stroke, fillStyle: "solid" }),
  rc.line(0, 0, 0, -s * 1.35, o),
  rc.polygon([[-s * 0.05, -s * 1.3], [-s * 0.85, -s * 0.2], [-s * 0.05, -s * 0.2]], { ...o, stroke: RED, fill: RED, fillStyle: "solid" }),
];
// Move an element (an svg.frame drawn around (0, 0)) along the polyline pts (screen px) from `at` over `dur`.
// wipe "l" | "r": stay on the edge of a clip wipe of the same at/dur/ease (a ship drawing its own route).
export function moveAlong(tl, node, pts, at, dur, { ease = "power1.inOut", wipe, bob = 3, W = 1920 } = {}) {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = seg.reduce((a, b) => a + b, 0);
  const atLen = (L) => {
    let i = 0;
    while (i < seg.length - 1 && L > seg[i]) L -= seg[i++];
    const k = Math.min(1, L / seg[i]);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
  };
  const atX = (x) => { // first point of the polyline at screen x (pts must be monotonic in x)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      if ((x - x0) * (x - x1) <= 0 && x0 !== x1) return [x, y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)];
    }
    return pts[Math.abs(x - pts[0][0]) < Math.abs(x - pts.at(-1)[0]) ? 0 : pts.length - 1];
  };
  const ez = gsap.parseEase(ease), o = { k: 0 };
  const place = () => {
    const e = ez(o.k);
    const [x, y] = wipe ? atX(wipe === "r" ? W * (1 - e) : W * e) : atLen(total * e);
    gsap.set(node, { x, y: y + bob * Math.sin(o.k * dur * 5), rotation: bob * 0.8 * Math.sin(o.k * dur * 4) });
  };
  tl.fromTo(o, { k: 0 }, { k: 1, duration: dur, ease: "none", onUpdate: place, onStart: place }, at);
  place();
}
// a grid of n dots (cols per row) from (x, y), `gap` px apart; style(i) -> Rough options (e.g. the first k in red).
// With data-stagger on the sketch they appear one by one: a share of a whole (60% of 124 species).
export const dotGrid = (rc, x, y, n, cols, gap, d, style) =>
  Array.from({ length: n }, (_, i) => rc.circle(x + (i % cols) * gap, y + Math.floor(i / cols) * gap, d, style(i)));
// wavy handwriting lines from x0 to x1 at each y (pages, letters, records)
export const scribbleLines = (rc, x0, x1, ys, o) => ys.map((y, n) => {
  const pts = [];
  for (let x = x0; x <= x1 - (n % 3) * 60; x += 55) pts.push([x, y + ((x / 55) % 2 ? -5 : 5)]);
  return rc.curve(pts, o);
});

/**
 * addOverlays(tl, { cues, looks, W, H, end })
 * Builds the timeline of every `.ov` overlay from its data-kind / data-start / data-duration:
 *   card    .fs-card > .tw     fade up + typewriter reveal (steps)
 *   title   .tb > .in          masked rise (Fraunces)
 *   sketch  svg.frame          stroke draw-on (data-draw s), or data-wipe="l|r" clip wipe (dashed marks), "u" (grow up:
 *                              chart bars), "fade"; data-stagger=s draws its shapes one after another (tallies)
 *   panel   .photo img         real archival photo: develops from pale sepia to its own colours
 *   stamp / panel / counter    pop in;  flash: quick white flash
 *   caption .cb > span[data-t][data-e]   burned-in subtitle group: pops in, each word turns accent red while spoken
 *                                        (t/e: seconds into the group); no fade, the next group replaces it
 * Every overlay fades out over its last 0.32 s, except one still up at `end` (video length): it holds to the last frame. Full-frame sketches follow their scene's slow zoom
 * (cover scenes without a pan), so marks stay on what they point at.
 */
export function addOverlays(tl, { cues, looks, W = 1920, H = 1080, end = Infinity }) {
  const drawOn = (targets, at, duration, ease = "power1.inOut") =>
    tl.fromTo(targets, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration, ease }, at);
  const sceneAt = (t) => cues.findIndex(([a, b]) => t >= a && t < b);
  for (const svg of document.querySelectorAll(".ov[data-kind=sketch] svg.frame")) {
    const i = sceneAt(+svg.parentElement.dataset.start), s = looks[i];
    if (!s || Array.isArray(s.focus?.[0]) || s.contain) continue;
    const [z0, z1] = s.zoom || [1, 1.06], [fx, fy] = s.focus || [0.5, 0.5];
    const [a, b] = cues[i];
    tl.fromTo(svg, { scale: z0 }, { scale: z1, duration: b - a, ease: "none", transformOrigin: `${fx * W}px ${fy * H}px` }, a);
  }
  for (const ov of document.querySelectorAll(".ov")) {
    const a = +ov.dataset.start, b = a + +ov.dataset.duration;
    const body = ov.firstElementChild;
    // data-enter="none": already on screen at its start (loop point of a short), no entrance
    if (ov.dataset.enter !== "none") switch (ov.dataset.kind) {
      case "card": {
        const tw = body.querySelector(".tw"), n = tw.textContent.length;
        tl.fromTo(body, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" }, a);
        tl.fromTo(tw, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: Math.min(1.2, n * 0.05), ease: `steps(${n})` }, a + 0.12);
        break;
      }
      case "title":
        tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.2 }, a);
        tl.fromTo(body.querySelector(".in"), { yPercent: 110 }, { yPercent: 0, duration: 0.7, ease: "power3.out" }, a + 0.05);
        break;
      case "sketch": {
        const w = body.dataset.wipe, d = +body.dataset.draw, st = +body.dataset.stagger;
        if (w === "fade") tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.3 }, a);
        else if (w === "u") { // grows up from the bottom of what is drawn (bars of a chart)
          const bb = body.getBBox();
          tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.01 }, a);
          tl.fromTo(body, { clipPath: `inset(${bb.y + bb.height + 4}px 0 0 0)` }, { clipPath: `inset(${bb.y - 4}px 0 0 0)`, duration: d, ease: "power2.out" }, a);
        } else if (st) { // one mark after another (tally marks, a row of icons): each drawn shape gets `d`, `st` s apart
          tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.01 }, a);
          for (const g of body.children) [...g.children].forEach((shape, n) => drawOn(shape.querySelectorAll("path"), a + n * st, d));
        } else if (w) {
          tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.01 }, a);
          tl.fromTo(body, { clipPath: w === "l" ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)" }, { clipPath: "inset(0 0% 0 0%)", duration: d, ease: "power1.inOut" }, a);
        } else {
          tl.fromTo(body, { opacity: 0 }, { opacity: 1, duration: 0.01 }, a);
          drawOn(body.querySelectorAll("path"), a, d);
        }
        break;
      }
      case "stamp":
        tl.fromTo(body, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, duration: 0.18, ease: "power4.in" }, a);
        break;
      case "flash":
        tl.fromTo(body, { opacity: 0 }, { opacity: 0.85, duration: 0.08 }, a).to(body, { opacity: 0, duration: 0.5 }, a + 0.08);
        continue;
      case "caption":
        tl.fromTo(body, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.12, ease: "back.out(2)" }, a);
        for (const w of body.querySelectorAll("[data-t]")) {
          tl.set(w, { color: RED }, a + +w.dataset.t);
          tl.set(w, { color: INK }, a + +w.dataset.e);
        }
        continue;
      case "panel":
      case "counter":
        tl.fromTo(body, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, a);
        // a real archival photo develops like a print in the tray: pale and warm, then its true colours
        for (const img of body.querySelectorAll(".photo img"))
          tl.fromTo(img, { filter: "sepia(1) brightness(1.55) contrast(0.45)" }, { filter: "sepia(0) brightness(1) contrast(1)", duration: 1.4, ease: "power1.out" }, a + 0.1);
        break;
    }
    if (b < end - 0.01) tl.to(body, { opacity: 0, duration: 0.3 }, b - 0.32);
  }
  return drawOn;
}
