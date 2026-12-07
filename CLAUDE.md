# vintage-paper-style

Xưởng làm video YouTube faceless kiểu "tranh giấy cổ" (bản cơ bản, chia sẻ miễn phí). Thư viện cài 1 lần ở gốc, shader + component dùng chung trong `engine/`, mỗi video là một project HyperFrames trong `projects/<slug>/`.

## Quy trình 1 video (skill trong `.claude/skills/`)

| Bước | Skill | Ra | Dừng chờ user |
|---|---|---|---|
| 1 | `origin-script` | `projects/<slug>/storyboard.md` (tiêu đề, nhân vật, lời đọc, storyboard) | Duyệt kịch bản |
| 2 | `scene-images` | `projects/<slug>/image-prompts.md`; **user tự dán từng prompt vào Gemini** rồi lưu `assets/scene_NN.png`; Claude kiểm tra | Duyệt bộ hình |
| 3 | `build-video` | `assets/voiceover.mp3` (Kokoro) + `transcript.json` (Whisper) + `bgm.mp3` + `index.html` → `output.mp4` | Render chỉ khi user đồng ý |

`storyboard.md` có dòng `Trạng thái:` (kịch bản nháp → kịch bản đã duyệt → hình đã duyệt → đã render).

## Quy tắc

1. **Không cài lại package đã có trong `node_modules/`** (`three`, `gsap`, `roughjs`, `@fontsource/*`). Không `npm install` trong `projects/*`. Không dùng CDN, luôn dùng bản trong `node_modules/`.
2. **Video mới chỉ tạo bằng** `node scripts/new-video.mjs <slug>` (chép `projects/_template`, là một video demo 12 s chạy được). Không sửa `projects/_template` cho một video cụ thể.
3. **Hiệu ứng import từ `engine/`**, không viết shader trong project. Bản cơ bản có:
   - Hiệu ứng cục bộ: `glow` (ánh sáng thở, lửa nến, đèn) và `water` (mặt nước gợn + lấp lánh). Preset trong `engine/components/storyKit.js`.
   - Chuyển cảnh: `brushWipe` (cọ quét), `paperTear` (xé giấy), `paperCrumple` (vò giấy), `pageCurl` (lật trang), `slide`, `zoom` (match-cut). Mỗi kiểu ≤ 4 lần/video, không 2 lần liền nhau (`checkTransitions`); hết kiểu thì `null` = cắt thẳng.
4. **Bảng màu giấy cổ + font**: nền `#F7EED6`, mực `#3B2818`, nhấn `#C83E2B` (biến `--paper`, `--ink`, `--accent` trong `engine/theme.css`). Tiêu đề `Fraunces` (từ nhấn bọc `<em>`), thẻ chữ `Special Elite` (không có dấu tiếng Việt: viết HOA không dấu hoặc tiếng Anh). Không thêm màu/font khác.
5. **Tranh tĩnh là mặc định**: chỉ chi tiết đáng động mới có hiệu ứng (ngọn nến → glow, biển/sông → water). Toạ độ đo trên tranh (0..1 từ góc trên trái), vùng nước dùng `poly` ôm đúng mặt nước và khoét người/thuyền/thùng ra, kiểm bằng snapshot phóng to.
6. **Chữ cho điện thoại**: thẻ ≥ 54 px, tiêu đề ~100 px, không chữ nào < 40 px.
7. **Phụ đề karaoke bắt buộc** (tự sinh từ PHẦN 3 storyboard + `transcript.json`). Không thẻ chữ nào lấn dải phụ đề ở đáy (`checkSafeZone`).
8. **Âm thanh**: SFX chỉ lấy từ `sfx/` (CC0 hoặc tự tổng hợp, không bản quyền), chèn chọn lọc. Mọi video có nhạc nền gốc `scripts/make_bgm.py`, âm lượng 0.06. Không dùng nhạc tải về.
9. **Ảnh do user tự tạo** bằng cách dán prompt vào Gemini (gemini.google.com). Claude chỉ soạn prompt, kiểm tra ảnh, không tự động tạo ảnh.
10. **Giọng đọc**: tiếng Anh dùng Kokoro chạy trên máy (`scripts/tts_kokoro.py`, miễn phí, Apache 2.0). Tiếng Việt: user tạo bằng VieNeu-TTS (bản v3 Turbo, Apache 2.0) rồi lưu `assets/voiceover.mp3`. Sau đó luôn chạy `scripts/transcribe.py` (Whisper) để lấy mốc thời gian từng từ.
11. **FFmpeg dùng bản global** (`winget install Gyan.FFmpeg`).
12. **Python chỉ chạy qua `.\.venv\Scripts\python.exe`** (Python 3.12, một venv duy nhất ở gốc). Cài thêm: `.\.venv\Scripts\python.exe -m pip install <pkg>`.

## Vì sao project dùng `engine/` chứ không phải `../../engine/`

HyperFrames chặn đường dẫn đi lên trên thư mục project (`../`). Nên `scripts/new-video.mjs` tạo 2 **directory junction** trong mỗi project: `engine` → `../../engine` và `node_modules` → `../../node_modules`. Trong HTML luôn viết `engine/...`, `node_modules/...`, import JS bắt đầu bằng `./engine/...`.

- Không copy project bằng Explorer (sẽ chép cả node_modules qua junction). Dùng `node scripts/new-video.mjs <slug>`.
- Xoá project: gỡ junction trước `cmd /c rmdir projects\<slug>\engine` và `cmd /c rmdir projects\<slug>\node_modules`, rồi mới xoá thư mục.

## Cấu trúc

```
engine/
  theme.css                    bảng màu + font + .fs-title / .fs-card / .fs-sub (phụ đề)
  shaders/common.glsl          hàm chung (noise, uniform uTime/uTex/uProgress)
  shaders/sceneFrame.glsl      đặt tranh lên khung: cover, zoom/pan chậm
  shaders/over.glsl, mask.glsl ghép lớp; giới hạn hiệu ứng trong region / poly (viền mờ feather)
  shaders/paperGrain.glsl      nền giấy có hạt
  shaders/glow.glsl            quầng sáng tại điểm (uSpeed 8+ = chập chờn như nến)
  shaders/water.glsl           mặt nước gợn + lấp lánh
  shaders/brushWipe|paperTear|paperCrumple|pageCurl.glsl   chuyển cảnh
  components/sceneStage.js     1 canvas WebGL cho mọi tranh: zoom, hiệu ứng theo cảnh, chuyển cảnh
  components/storyKit.js       preset glow/water, helper nét vẽ, addOverlays (thẻ chữ, tiêu đề, nét vẽ, con dấu, ảnh, phụ đề)
  components/roughCard.js      khung giấy Rough.js rung nhẹ quanh thẻ chữ
  components/roughSketch.js    nét vẽ tay Rough.js (đường, mũi tên, vòng tròn) tự vẽ dần
  components/paperBackground.js, shaderLayer.js
scripts/new-video.mjs          node scripts/new-video.mjs <slug>
scripts/tts_kokoro.py          PHẦN 3 storyboard → assets/voiceover.mp3 (tiếng Anh)
scripts/transcribe.py          voiceover → transcript.json (Whisper, mốc từng từ)
scripts/make_bgm.py            nhạc nền gốc tự tổng hợp (--duration --mood calm|mystery|bright)
scripts/lib/videoRules.mjs     checkTransitions, buildSubtitles, subtitleHtml, checkSafeZone
sfx/                           SFX CC0 + manifest.json
projects/_template/            video demo 12 s: make-html.mjs (dữ liệu cảnh, chữ, SFX → index.html), video.js (hiệu ứng từng cảnh, nét vẽ)
```

## Lệnh HyperFrames (theo skill `hyperframes-cli`)

- `check --json`, `snapshot --at ...`: chạy **trong** `projects/<slug>/`.
- Render: chạy **ở gốc**: `render -c projects/<slug>/index.html -o projects/<slug>/output.mp4` (render trong thư mục project sẽ lỗi 404 vì không theo junction).
- Studio `preview` không tải được JS qua junction: duyệt bằng snapshot hoặc render nháp (`-q draft`).
- Texture cho shader: `<img id="x" src="assets/x.png" hidden>` rồi truyền element, không truyền chuỗi đường dẫn.
- Không dùng `requestAnimationFrame`, `Date.now()`, `Math.random()` (render phải lặp lại được).
