// Sinh index.html cho video. Chạy ở thư mục gốc: node projects/<slug>/make-html.mjs
// Sửa phần DỮ LIỆU cho từng video (ST, TOTAL, OUT, OV, SFX riêng). Mọi thứ khác giữ nguyên.
// Có assets/voiceover.mp3 + assets/transcript.json thì tự thêm giọng đọc + phụ đề karaoke; có assets/bgm.mp3 thì thêm nhạc nền.
import fs from "fs";
import { checkTransitions, buildSubtitles, subtitleHtml, checkSafeZone } from "../../scripts/lib/videoRules.mjs";
const P = import.meta.dirname.replaceAll("\\", "/");
const has = (f) => fs.existsSync(`${P}/assets/${f}`);

// ================= DỮ LIỆU (sửa cho từng video) =================
// ST: giây bắt đầu của từng cảnh = start của từ đầu tiên trong transcript.json − 0.15 (cảnh 1 = 0)
const ST = [0, 5.02, 8.3];
// TOTAL: độ dài voiceover (duration trong transcript.json) + 1 s
const TOTAL = 12.1;
// OUT: chuyển cảnh RA KHỎI từng cảnh: [kiểu, giây, { focus: [x, y] }?] hoặc null (cắt thẳng). Cảnh cuối: null.
// Kiểu: brushWipe · paperTear · paperCrumple · pageCurl · slide · zoom (zoom cần focus: điểm lao vào, toạ độ 0..1)
// Mỗi kiểu ≤ 4 lần/video, không 2 lần liền nhau (checkTransitions báo lỗi).
const OUT = [["brushWipe", 1.2], ["pageCurl", 1.4], null];

const N = ST.length;
const SC = ST.map((s, i) => [s, ST[i + 1] ?? TOTAL]);
const endOf = (s) => (s === N ? TOTAL : SC[s - 1][1] - 0.65); // chữ của cảnh s tắt trước chuyển cảnh
const r = (x) => Math.round(x * 100) / 100;
let track = 3;
const clip = (id, s, at, kind, style, inner, extra = "", until) =>
  `      <div id="${id}" class="clip ov${extra}" data-kind="${kind}" data-start="${at}" data-duration="${r((until ?? endOf(s)) - at)}" data-track-index="${track++}" style="${style}">\n        ${inner}\n      </div>`;
// Thẻ chữ máy chữ (Special Elite, nên viết HOA, không dấu tiếng Việt vì font thiếu glyph)
const card = (id, s, at, text, style, cx = false, until) => clip(id, s, at, "card", style, `<div class="fs-card"><span class="tw">${text}</span></div>`, cx ? " cx" : "", until);
// Tiêu đề lớn (Fraunces, có tiếng Việt), từ nhấn bọc <em> thành đỏ son
const title = (id, s, at, html, style, cx = false, until) => clip(id, s, at, "title", style, `<div class="tb"><span class="in">${html}</span></div>`, cx ? " cx" : "", until);
// Nét vẽ tay Rough.js: nội dung vẽ trong SKETCH của video.js (cùng id). draw = giây vẽ, wipe "l" | "r" cho nét đứt
const sketch = (id, s, at, draw = 0.6, wipe = "", until) =>
  clip(id, s, at, "sketch", "left:0;top:0", `<svg id="${id}-svg" class="frame" viewBox="0 0 1920 1080" data-draw="${draw}"${wipe ? ` data-wipe="${wipe}"` : ""}></svg>`, "", until);
// Con dấu đỏ đóng xuống (khung vẽ trong SKETCH: id + "s")
const stamp = (id, s, at, text, style, until) => clip(id, s, at, "stamp", style, `<div class="stamp"><svg id="${id}s-svg" viewBox="0 0 600 180"></svg><span>${text}</span></div>`, "", until);
// Ảnh thật (public domain) dán như ảnh trong sổ: file trong assets/real/, chú thích TÊN · NĂM
const photo = (id, s, at, file, w, h, cap, style, until) =>
  clip(id, s, at, "panel", style, `<div class="fs-card photo"><i class="fs-tape l"></i><i class="fs-tape r"></i><img src="assets/real/${file}" alt="" style="width:${w}px;height:${h}px" /><span class="cap">${cap}</span></div>`, "", until);
const pos = (l, t) => `left:${l}px;top:${t}px`;
const rpos = (rr, t) => `right:${rr}px;top:${t}px`;

// OV: mọi chữ / nét vẽ / ảnh: (id, cảnh, giây hiện, ...). Giây hiện = start của từ khoá trong transcript.
const OV = [
  card("c01", 1, 0.4, "1650 · AMSTERDAM", rpos(60, 250)),
  title("t01", 1, 1.95, "one <em>candle</em>", "left:1380px;top:40px", true),
  card("c02", 2, 6.17, "THE HARBOUR", "left:960px;top:40px", true),
  sketch("k03", 3, 8.5, 1.6, "l"),
  title("t03", 3, 9.25, "half the <em>world</em>", "left:960px;top:40px", true),
];

// SFX: [file trong sfx/, giây, thời lượng, âm lượng]. Chỉ file CC0 / tự tổng hợp trong thư mục sfx/ ở gốc.
const FX = [];
const sfx = (f, at, dur, vol) => FX.push([f, r(at), r(Math.min(dur, TOTAL - at)), vol]);
const TR = { slide: ["swipe", 0.45, 0.3], zoom: ["whoosh", 0.5, 0.3], pageCurl: ["pageturn", 1.5, 0.45], paperCrumple: ["crumple", 2.2, 0.45], paperTear: ["tear", 0.4, 0.55] }; // brushWipe: im
OUT.forEach((o, i) => { if (o && TR[o[0]]) { const [f, dur, vol] = TR[o[0]]; sfx(f, SC[i][1] - o[1] / 2, dur, vol); } });
for (const line of OV) { // gõ máy chữ cho thẻ chữ, "pop" cho ảnh thật, "stamp" cho con dấu
  const kind = line.match(/data-kind="(\w+)"/)[1], at = +line.match(/data-start="([\d.]+)"/)[1];
  if (kind === "card") sfx("typewriter", at + 0.12, Math.min(1.2, line.match(/class="tw">([^<]*)</)[1].length * 0.05), 0.2);
  if (kind === "panel") sfx("pop", at, 0.7, 0.28);
  if (kind === "stamp") sfx("stamp", at, 0.5, 0.55);
}
sfx("sea", 5.1, 3.6, 0.15); // âm nền riêng từng cảnh: thêm tay như dòng này
// ================= HẾT DỮ LIỆU =================

checkTransitions(OUT);
checkSafeZone(OV);
const SFXDIR = P + "/assets/sfx";
fs.rmSync(SFXDIR, { recursive: true, force: true });
fs.mkdirSync(SFXDIR, { recursive: true });
for (const f of new Set(FX.map((x) => x[0]))) fs.copyFileSync(`${P}/../../sfx/${f}.mp3`, `${SFXDIR}/${f}.mp3`);
FX.sort((a, b) => a[1] - b[1]);
const lanes = [];
const audio = FX.map(([f, at, dur, vol], n) => {
  let L = lanes.findIndex((e) => e <= at);
  if (L < 0) { L = lanes.length; lanes.push(0); }
  lanes[L] = at + dur + 0.01;
  return `      <audio id="sfx${String(n + 1).padStart(3, "0")}" src="assets/sfx/${f}.mp3" data-start="${at}" data-duration="${dur}" data-track-index="${300 + L}" data-volume="${vol}"></audio>`;
}).join("\n");

const HAS_VO = has("voiceover.mp3") && has("transcript.json");
const VOICE = HAS_VO ? JSON.parse(fs.readFileSync(`${P}/assets/transcript.json`, "utf8")).duration : 0;
const SUBS = HAS_VO ? subtitleHtml(buildSubtitles(P), { total: TOTAL }) : [];
const pad = (i) => String(i).padStart(2, "0");
const imgFile = (i) => ["png", "jpg", "jpeg", "webp"].map((e) => `scene_${pad(i)}.${e}`).find(has);
const imgs = Array.from({ length: N }, (_, i) => {
  const f = imgFile(i + 1);
  if (!f) throw new Error(`thiếu assets/scene_${pad(i + 1)}.png`);
  return `    <img id="s${pad(i + 1)}" src="assets/${f}" alt="" hidden />`;
}).join("\n");

fs.writeFileSync(P + "/index.html", `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="node_modules/gsap/dist/gsap.min.js"></script>
    <link rel="stylesheet" href="engine/theme.css" />
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1080px; overflow: hidden; background: var(--paper); }
      #root { position: relative; width: 100%; height: 100%; }
      #paper { z-index: 1; }
      #stage { z-index: 2; }
      /* cỡ chữ cho điện thoại: thẻ >= 54 px, tiêu đề ~100 px */
      .ov { position: absolute; z-index: 5; }
      .ov.cx { transform: translateX(-50%); }
      .ov .frame { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: visible; }
      .ov .fs-card { position: relative; display: inline-block; white-space: nowrap; font-size: 54px; line-height: 1.05; padding: 14px 30px 12px; background: var(--paper); }
      .tw { display: inline-block; padding-top: 0.3em; margin-top: -0.3em; }
      .tb { position: relative; overflow: hidden; white-space: nowrap; background: var(--paper); padding: 12px 44px 20px; text-align: center; }
      .tb > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
      .tb .in { display: block; font-family: var(--font-title); font-weight: 900; font-size: 100px; line-height: 1.06; letter-spacing: -0.02em; color: var(--ink); }
      .tb em { font-style: italic; font-weight: 700; color: var(--accent); }
      .stamp { position: relative; width: 600px; height: 180px; transform: rotate(-8deg); background: var(--paper); }
      .stamp svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
      .stamp span { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: var(--font-card); font-size: 96px; color: var(--accent); }
      .photo { padding: 18px 18px 10px; text-align: center; }
      .photo img { display: block; margin: 0 auto; }
      .photo .cap { display: block; font-size: 54px; margin-top: 12px; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
      <canvas id="paper" data-layout-allow-overflow class="fs-fill clip" width="1920" height="1080" data-start="0" data-duration="${TOTAL}" data-track-index="0"></canvas>
      <canvas id="stage" data-layout-allow-overflow class="fs-fill clip" width="1920" height="1080" data-start="0" data-duration="${TOTAL}" data-track-index="1"></canvas>
${HAS_VO ? `      <audio id="vo" src="assets/voiceover.mp3" data-start="0" data-duration="${r(Math.min(VOICE, TOTAL))}" data-track-index="2" data-volume="1"></audio>\n` : ""}${has("bgm.mp3") ? `      <audio id="bgm" src="assets/bgm.mp3" data-start="0" data-duration="${TOTAL}" data-track-index="299" data-volume="0.06"></audio>\n` : ""}${OV.join("\n")}
${SUBS.join("\n")}
${audio}
${imgs}
    </div>
    <script>window.VIDEO = ${JSON.stringify({ TOTAL, CUES: SC, OUT })};</script>
    <script type="module" src="video.js"></script>
  </body>
</html>
`);
console.log(`${N} cảnh, ${OV.length} overlay, ${SUBS.length} phụ đề, ${FX.length} sfx${HAS_VO ? "" : " (chưa có voiceover/transcript: bỏ giọng + phụ đề)"}`);
