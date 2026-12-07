// Special Elite text card with a hand-drawn Rough.js frame that boils (redraws) at 8 fps.
// Markup: <div id="card1" class="fs-card">Text…</div>  ->  mountRoughCard(document.getElementById("card1"))
import rough from "../../node_modules/roughjs/bundled/rough.esm.js";

export function mountRoughCard(el, { seed = 7, boil = true, stroke = "#3B2818", fill = null, roughness = 1.4, strokeWidth = 2.2 } = {}) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  el.prepend(svg);
  const ready = document.fonts.ready.then(() => {
    const { offsetWidth: w, offsetHeight: h } = el; // measure once, after fonts load
    const rc = rough.svg(svg);
    // Three pre-drawn variants cycled at 8 fps = classic boil; no per-frame randomness.
    const frames = [0, 1, 2].map((i) => {
      const node = rc.rectangle(4, 4, w - 8, h - 8, {
        seed: seed + i, roughness, stroke, strokeWidth, bowing: 1.2,
        fill: fill || undefined, fillStyle: "hachure", hachureGap: 10, fillWeight: 1,
      });
      node.style.display = i ? "none" : "";
      svg.appendChild(node);
      return node;
    });
    const draw = (t) => {
      const k = boil ? Math.floor(t * 8) % 3 : 0;
      frames.forEach((n, i) => (n.style.display = i === k ? "" : "none"));
    };
    window.addEventListener("hf-seek", (e) => draw(e.detail.time));
    draw(0);
  });
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  window.__hf.buildReady[`card-${el.id || seed}`] = ready;
  return ready;
}
