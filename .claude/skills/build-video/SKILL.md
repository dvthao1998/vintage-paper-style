---
name: build-video
description: Dựng video 16:9 1920x1080 30fps cho projects/<slug>/ bằng HyperFrames + shader engine (glow, water, 6 kiểu chuyển cảnh) + GSAP + Rough.js từ storyboard.md và ảnh scene_NN; tạo giọng đọc Kokoro, lấy mốc thời gian bằng Whisper, nhạc nền gốc, phụ đề karaoke, thẻ chữ, nét vẽ tay, SFX CC0; snapshot để duyệt, chỉ render output.mp4 khi user đồng ý. Dùng khi user nói "dựng video", "build video", "ráp timeline".
---

# Dựng video (bước 3/3)

**Đọc trước:** `CLAUDE.md` (junction, màu/font, lệnh render), skill `hyperframes-cli` (cách chạy check / snapshot / render), và 2 file mẫu trong project: `make-html.mjs` (dữ liệu → `index.html`) và `video.js` (hiệu ứng từng cảnh, nét vẽ). Project mới chép từ video demo nên 2 file này đã chạy được: chỉ thay dữ liệu.

## 0. Kiểm tra tài nguyên (liệt kê bằng lệnh, không đoán)

| Cần | Thiếu thì |
|---|---|
| `assets/scene_01..NN.(png\|jpg)` đủ số cảnh | Báo cảnh thiếu, quay lại skill `scene-images` |
| `assets/voiceover.mp3` | Tiếng Anh: đề xuất `.\.venv\Scripts\python.exe scripts/tts_kokoro.py projects/<slug> --voice am_michael` (giọng khác: `af_heart`, `bm_george`...; chạy khi user chọn giọng). Tiếng Việt: nhờ user tạo bằng VieNeu-TTS rồi lưu `assets/voiceover.mp3` |
| `assets/transcript.json` | `.\.venv\Scripts\python.exe scripts/transcribe.py projects/<slug>/assets/voiceover.mp3 --lang en` (hoặc `vi`) |
| `assets/bgm.mp3` | `.\.venv\Scripts\python.exe scripts/make_bgm.py --duration <TOTAL> -o projects/<slug>/assets/bgm.mp3 --mood calm` (calm / mystery / bright theo chủ đề) |
| File demo còn sót (`scene_0*.jpg` của demo) | Xoá |

Báo gộp có gì / thiếu gì / sẽ chạy gì rồi hỏi **"Bắt đầu dựng không?"**

## 1. Mốc cảnh

- Khớp lời thoại từng cảnh trong storyboard với `words` trong `transcript.json` (chữ thường, bỏ dấu câu, cho lệch vài từ).
- `ST[i]` = `start` của từ đầu cảnh − 0.15 s (cảnh 1 = 0). `TOTAL` = `duration` của transcript + 1 s.
- Viết bảng vào `build-plan.md`: `Cảnh | start–end | hiệu ứng | chuyển cảnh ra | chữ (mốc từ khoá) | SFX`.

## 2. Art direction (phần làm nên chất lượng)

**Tranh tĩnh là mặc định.** Mỗi cảnh: zoom chậm `[1, 1.06]` về phía chủ thể (`focus`), và chỉ chi tiết đáng động mới có hiệu ứng:
- `glow([[x, y, cỡ]], { uSize, uSpeed, uAmp })`: nến, đèn dầu, lửa, mặt trời, vật phát sáng. Nến: `uSpeed: 8` (chập chờn), `uSize` 50–80. Ánh sáng thở chậm: `uSpeed: 1.5`.
- `water(undefined, { poly: [[x, y], ...], feather: 20 })`: biển, sông, hồ, giếng. `poly` ≤ 24 đỉnh ôm đúng mặt nước, **khoét** người, thuyền, thùng, cột ra (vùng nước bị che chia thành nhiều `water` riêng). `uAmp` 2–3.
- Toạ độ: 0..1 từ góc trên trái của tranh. **Đo, không đoán**: mở ảnh xem, ước theo lưới 10% rồi kiểm bằng snapshot phóng to (mục 4).
- Bản đồ / sơ đồ: đứng yên (`zoom: [1, 1]`) để nét vẽ khớp.

**Chuyển cảnh** (`OUT` trong make-html, mang nghĩa câu chuyện):
- `brushWipe` (mặc định, nhẹ), `pageCurl` (nhảy thời gian, sang chương), `paperTear` (đổi sang mặt tối), `paperCrumple` (kết một chương, thứ bị vứt bỏ), `slide` (liệt kê), `zoom` + `focus: [x, y]` (lao vào chi tiết rồi sang cảnh liên quan).
- Mỗi kiểu ≤ 4 lần, không 2 lần liền nhau; còn lại `null` (cắt thẳng, cũng đẹp). `checkTransitions` báo lỗi.

**Chữ & đồ hoạ** (`OV` trong make-html, xuất hiện đúng `start` của từ khoá):
- `card(...)` thẻ máy chữ cho năm · địa danh · con số (≥ 54 px, Special Elite không có dấu tiếng Việt: viết HOA không dấu hoặc tiếng Anh).
- `title(...)` câu nhấn lớn (Fraunces, có tiếng Việt), từ nhấn bọc `<em>`.
- `sketch(...)` + hàm vẽ cùng id trong `SKETCH` của video.js: tuyến đường nét đứt trên bản đồ (`wipe "l"`/`"r"`), mũi tên `roughArrow`, vòng khoanh `rc.ellipse`, chấm đỏ.
- `stamp(...)` con dấu đỏ cho từ "LEGEND", "BANNED", con số sốc.
- Không đặt chữ đè lên mặt người/chủ thể; không lấn dải phụ đề ở đáy (thẻ đáy top ≤ 850, tiêu đề 2 dòng top ≤ 720). `checkSafeZone` báo lỗi.
- Cứ vài giây nên có một thứ mới trên màn hình (thẻ, nét vẽ, zoom, chuyển cảnh), nhất là 30 s đầu.

**SFX** (`FX` trong make-html): tự gắn theo chuyển cảnh và thẻ chữ; thêm tay âm nền ngắn cho cảnh hợp (`sea`, `crowd`, `gallop`, `clock`...: xem `sfx/manifest.json`), âm lượng 0.1–0.3. Cảnh không có âm hợp thì để im.

## 3. Ráp file

1. Sửa phần `DỮ LIỆU` trong `projects/<slug>/make-html.mjs`: `ST`, `TOTAL`, `OUT` (cảnh cuối `null`), `OV`, SFX riêng.
2. Sửa `LOOK` (một mục mỗi cảnh, đúng số cảnh) và `SKETCH` trong `projects/<slug>/video.js`.
3. Ở gốc: `node projects/<slug>/make-html.mjs` → sinh `index.html` (tranh, giọng, nhạc nền 0.06, phụ đề karaoke, SFX copy vào `assets/sfx`). Lỗi luật (chuyển cảnh, vùng phụ đề, thiếu ảnh) thì sửa rồi chạy lại.

## 4. Kiểm tra, duyệt, render

1. Trong `projects/<slug>/`: `check --json` → 0 error.
2. `snapshot --at <giữa mỗi cảnh, giữa mỗi chuyển cảnh>` rồi xem contact sheet: chữ đọc được, không đè chủ thể, nét vẽ đúng chỗ, glow/water đúng vật. Cảnh có `water`: snapshot phóng to vùng nước (`--zoom x,y,w,h`) xem có gợn lấn lên người/thuyền không; có thì sửa `poly`.
3. Render nháp để user xem nhịp (ở gốc): `render -q draft -c projects/<slug>/index.html -o projects/<slug>/preview_draft.mp4`.
4. **Chỉ render bản cuối khi user đồng ý** (ở gốc): `render -c projects/<slug>/index.html -o projects/<slug>/output.mp4`.
5. Sau render: `ffprobe` (1920×1080, 30 fps, đủ thời lượng), trích 2–3 khung bằng ffmpeg để xem, đổi `Trạng thái: đã render`.
