// Phần chạy trong trình duyệt: tranh + hiệu ứng từng cảnh (LOOK), nét vẽ tay (SKETCH), timeline.
// Mốc cảnh (CUES) và chuyển cảnh (OUT) lấy từ make-html.mjs qua window.VIDEO, không ghi lại ở đây.
import { mountPaper } from "./engine/components/paperBackground.js";
import { mountSceneStage } from "./engine/components/sceneStage.js";
import { mountRoughCard } from "./engine/components/roughCard.js";
import { mountRoughSketch, roughArrow } from "./engine/components/roughSketch.js"; // roughArrow(rc, x1, y1, x2, y2, A({ seed })): mũi tên vẽ tay
import { RED, glow, water, ink as L, red as A, addOverlays } from "./engine/components/storyKit.js"; // L(): nét mực nâu, A(): nét đỏ son

const $ = (id) => document.getElementById(id);
const { TOTAL, CUES, OUT } = window.VIDEO;

// LOOK[i] = cảnh i+1. Toạ độ trong tranh: 0..1 tính từ góc trên trái (x sang phải, y xuống dưới).
//   zoom: [đầu, cuối] zoom chậm trong cảnh · focus: [x, y] điểm zoom vào
//   fx: hiệu ứng cục bộ, chỉ đặt lên chi tiết cần động (tranh còn lại đứng yên):
//     glow([[x, y, cỡ]], { uSize, uSpeed, uAmp })   ánh sáng thở / lửa nến (uSpeed 8+ = chập chờn như nến)
//     water(region, { poly, uAmp })                  mặt nước gợn + lấp lánh; poly = đa giác ôm đúng mặt nước,
//                                                    khoét người/thuyền/thùng ra để chúng không bị gợn theo
const LOOK = [
  { zoom: [1, 1.08], focus: [0.3, 0.55], // 1 thương gia + ngọn nến
    fx: [glow([[0.145, 0.53, 1]], { uSize: 70, uSpeed: 8, uAmp: 0.7 })] },
  { zoom: [1, 1.05], focus: [0.5, 0.6], fx: [ // 2 bến cảng: nước 2 bên 2 người khuân vác
    water(undefined, { poly: [[0.07, 0.6], [0.35, 0.6], [0.36, 0.7], [0.34, 0.86], [0.25, 0.86], [0.24, 0.76], [0.14, 0.74], [0.14, 0.64], [0.07, 0.62]], feather: 20 }),
    water(undefined, { poly: [[0.66, 0.6], [0.92, 0.57], [0.92, 0.66], [0.87, 0.66], [0.87, 0.72], [0.71, 0.72], [0.71, 0.86], [0.66, 0.86], [0.64, 0.72]], feather: 20 }),
  ] },
  { zoom: [1, 1] }, // 3 bản đồ: đứng yên để đọc nét vẽ
];

mountPaper($("paper"));
mountSceneStage({
  canvas: $("stage"),
  scenes: CUES.map(([start, end], i) => {
    const o = OUT[i];
    return { img: $(`s${String(i + 1).padStart(2, "0")}`), start, end, ...LOOK[i], out: o ? { type: o[0], dur: o[1], ...o[2] } : undefined };
  }),
});

// Nét vẽ tay Rough.js, toạ độ px trên khung 1920×1080. Tên khoá = id của sketch/stamp trong make-html.mjs
const dot = (rc, x, y, seed) => rc.circle(x, y, 26, A({ seed, fill: RED, fillStyle: "solid" }));
const ROUTE = [[288, 529], [461, 605], [690, 670], [900, 650], [1100, 668], [1363, 648]];
const SKETCH = {
  k03: (rc, seed) => [rc.curve(ROUTE, A({ seed, strokeWidth: 6, strokeLineDash: [18, 12] })), dot(rc, ...ROUTE[0], seed), dot(rc, ...ROUTE.at(-1), seed)],
};
let seed = 21;
for (const [id, draw] of Object.entries(SKETCH)) mountRoughSketch($(`${id}-svg`), draw, { seed: (seed += 7) });

// khung giấy Rough.js rung nhẹ cho mọi thẻ chữ / tiêu đề / ảnh thật
let cardSeed = 40;
await Promise.all([...document.querySelectorAll(".ov .fs-card, .ov .tb")].map((n) => mountRoughCard(n, { seed: (cardSeed += 3) })));

const tl = gsap.timeline({ paused: true });
addOverlays(tl, { cues: CUES, looks: LOOK, end: TOTAL });
window.__timelines["main"] = tl;
