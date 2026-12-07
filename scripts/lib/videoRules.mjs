// Shared rules for every long video's make-html.mjs (Node). Import from a project as "../../scripts/lib/videoRules.mjs".
//  - checkTransitions(OUT): variety rule (no type more than MAX_SAME times, never the same type twice in a row)
//  - buildSubtitles(projectDir): burned-in subtitle groups, text from storyboard PHẦN 3, timing from transcript.json
//  - subtitleHtml(groups, opts): the .fs-sub caption clips (storyKit addOverlays plays them)
//  - checkSafeZone(OV): overlays must end above the subtitle band
//  - checkPace(OV, SC, total, extra): something new on screen every ≤ 2 s in the first 30 s, every ≤ 5 s after
import { readFileSync } from "node:fs";

export const MAX_SAME = 4;
export const SUB_TOP = 958; // the subtitle band starts here: overlays must end above it

export function checkTransitions(OUT) {
  const types = OUT.map((o) => (Array.isArray(o) ? o[0] : o?.type)).filter(Boolean);
  const count = {};
  for (const t of types) count[t] = (count[t] || 0) + 1;
  const errs = Object.entries(count).filter(([, n]) => n > MAX_SAME).map(([t, n]) => `${t} × ${n} (max ${MAX_SAME})`);
  types.forEach((t, i) => { if (i && t === types[i - 1]) errs.push(`${t} twice in a row (out of scenes ${i} and ${i + 1})`); });
  if (errs.length) throw new Error("transition variety: " + errs.join("; "));
  return count;
}

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9à-ỹđ]/g, "");

// Align the storyboard's words (exact spelling) to whisper's words (timing) with an edit-distance DP; words whisper
// wrote differently ("four" / "4") pair up as substitutions, missing ones get times interpolated from neighbours.
export function buildSubtitles(dir, { maxChars = 44, maxWords = 9 } = {}) {
  const sb = readFileSync(`${dir}/storyboard.md`, "utf8");
  const text = sb.split("## PHẦN 3")[1].split("## PHẦN 4")[0].replace(/^[^\n]*\n/, "").replace(/_Số từ:[^_]*_/, "");
  const S = text.split(/\s+/).filter(Boolean);
  const tr = JSON.parse(readFileSync(`${dir}/assets/transcript.json`, "utf8"));
  const W = tr.segments.flatMap((s) => s.words).filter((w) => norm(w.word));
  const a = S.map(norm), b = W.map((w) => norm(w.word));
  const n = a.length, m = b.length;
  const D = Array.from({ length: n + 1 }, (_, i) => Int32Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  const t0 = new Array(n).fill(null), t1 = new Array(n).fill(null);
  for (let i = n, j = m; i > 0 && j >= 0;) {
    if (j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { t0[i - 1] = W[j - 1].start; t1[i - 1] = W[j - 1].end; i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--;
    else j--;
  }
  // interpolate words whisper never said apart (runs between two timed words)
  for (let i = 0; i < n; i++) {
    if (t0[i] != null) continue;
    let k = i;
    while (k < n && t0[k] == null) k++;
    const from = i ? t1[i - 1] : 0, to = k < n ? t0[k] : tr.duration, step = (to - from) / (k - i);
    for (let q = i; q < k; q++) { t0[q] = from + step * (q - i); t1[q] = from + step * (q - i + 1); }
    i = k - 1;
  }
  const groups = [];
  let g = [];
  const flush = () => { if (g.length) groups.push(g); g = []; };
  S.forEach((word, i) => {
    const len = [...g.map((x) => x.text), word].join(" ").length;
    if (g.length && (len > maxChars || g.length >= maxWords)) flush();
    g.push({ text: word, t0: t0[i], t1: t1[i] });
    if (/[.?!]["”’]?$/.test(word) || (/[,;:—]$/.test(word) && g.length >= 4)) flush();
  });
  flush();
  return groups;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export function subtitleHtml(groups, { total, track = 200, lead = 0.08, tail = 0.45 } = {}) {
  return groups.map((g, i) => {
    const a = Math.max(0, g[0].t0 - lead), next = groups[i + 1] ? groups[i + 1][0].t0 - lead : Infinity;
    const end = Math.min(next, g.at(-1).t1 + tail, total);
    const spans = g.map((w) => `<span data-t="${(w.t0 - a).toFixed(2)}" data-e="${(w.t1 - a).toFixed(2)}">${esc(w.text)}</span>`).join(" ");
    return `      <div id="sub${i + 1}" class="clip ov cx fs-sub" data-kind="caption" data-start="${a.toFixed(2)}" data-duration="${(end - a).toFixed(2)}" data-track-index="${track + (i % 2)}"><div class="cb">${spans}</div></div>`;
  });
}

// Rough height of an overlay from its markup (phone sizes of make-html: card 54 px, t-sm title 86 px/line...)
export function checkSafeZone(OV, limit = SUB_TOP - 12) {
  const bad = [];
  for (const html of OV) {
    const top = +(html.match(/top:\s*(-?\d+)px/) || [])[1];
    if (Number.isNaN(top)) continue;
    const kind = html.match(/data-kind="(\w+)"/)[1], id = html.match(/id="([^"]+)"/)[1];
    const lines = (html.match(/<br>/g) || []).length + 1;
    const imgH = +(html.match(/height:(\d+)px/) || [, 0])[1];
    const h = { card: 86, title: (/ t-sm/.test(html) ? 92 : 107) * lines + 34, counter: 220, stamp: 215, panel: imgH + 105 }[kind];
    if (h && top + h > limit) bad.push(`${id} (${kind}) top ${top} + ~${h} > ${limit}`);
  }
  if (bad.length) throw new Error("overlays reach into the subtitle band:\n  " + bad.join("\n  "));
}

// Retention pace (Toilet Paper lesson, 2026-12): a "change" = scene start, overlay start, or an extra time from video.js
// (shake, flash, glint `from`, counter...). Gaps longer than the limit throw, listed so they can be filled.
export function checkPace(OV, SC, total, extra = [], { hook = 30, hookGap = 2, gap = 5 } = {}) {
  const t = [...SC, ...extra, ...OV.map((h) => +(h.match(/data-start="([\d.]+)"/) || [])[1]).filter((x) => !Number.isNaN(x)), total]
    .sort((a, b) => a - b);
  const bad = [];
  for (let i = 1; i < t.length; i++) {
    const lim = t[i - 1] < hook ? hookGap : gap;
    if (t[i] - t[i - 1] > lim + 0.05) bad.push(`${t[i - 1].toFixed(1)}–${t[i].toFixed(1)} s (${(t[i] - t[i - 1]).toFixed(1)} s > ${lim})`);
  }
  if (bad.length) throw new Error("pace: nothing new on screen for too long:\n  " + bad.join("\n  "));
}
