// Hand-drawn Rough.js marks (circles, arrows, chart lines, rulers) in an <svg>, boiling at 8 fps like roughCard.
// mountRoughSketch(svgEl, (rc, seed) => [svg nodes], { seed, boil })
// Every solid path gets pathLength="1", so a timeline can draw it on:
//   tl.fromTo("#id path", { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0 }, t)
import rough from "../../node_modules/roughjs/bundled/rough.esm.js";

const NS = "http://www.w3.org/2000/svg";

export function mountRoughSketch(svg, draw, { seed = 3, boil = true } = {}) {
  const rc = rough.svg(svg);
  // Three pre-drawn variants cycled at 8 fps; no per-frame randomness.
  const frames = [0, 1, 2].map((i) => {
    const g = document.createElementNS(NS, "g");
    for (const node of draw(rc, seed + i * 101)) g.appendChild(node);
    g.style.display = i ? "none" : "";
    svg.appendChild(g);
    return g;
  });
  // dashed marks (strokeLineDash) keep their dashes: reveal them with a clip wipe, not a stroke draw-on
  svg.querySelectorAll("path:not([stroke-dasharray])").forEach((p) => p.setAttribute("pathLength", "1"));
  const show = (t) => {
    const k = boil ? Math.floor(t * 8) % 3 : 0;
    frames.forEach((g, i) => (g.style.display = i === k ? "" : "none"));
  };
  window.addEventListener("hf-seek", (e) => show(e.detail.time));
  show(0);
}

// Rough arrow from (x1, y1) to (x2, y2): slightly bowed shaft + two-stroke head.
export function roughArrow(rc, x1, y1, x2, y2, opts) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = 26;
  const g = document.createElementNS(NS, "g");
  const mx = (x1 + x2) / 2 + (y2 - y1) * 0.08, my = (y1 + y2) / 2 - (x2 - x1) * 0.08;
  g.appendChild(rc.curve([[x1, y1], [mx, my], [x2, y2]], opts));
  g.appendChild(rc.line(x2, y2, x2 - L * Math.cos(a - 0.45), y2 - L * Math.sin(a - 0.45), opts));
  g.appendChild(rc.line(x2, y2, x2 - L * Math.cos(a + 0.45), y2 - L * Math.sin(a + 0.45), opts));
  return g;
}
