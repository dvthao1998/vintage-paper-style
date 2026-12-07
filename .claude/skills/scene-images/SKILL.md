---
name: scene-images
description: Soạn prompt tranh cảnh (scene_01..scene_NN) từ storyboard.md theo phong cách gouache/risograph cổ điển, để user tự dán vào Gemini và lưu ảnh; sau đó kiểm tra bộ ảnh. Dùng sau khi kịch bản đã duyệt, khi user nói "tạo hình", "prompt ảnh", "vẽ tranh cảnh", "làm hình cho video".
---

# Tranh cảnh (bước 2/3)

Đầu vào: `projects/<slug>/storyboard.md` đã duyệt. Đầu ra: `projects/<slug>/image-prompts.md`, rồi user lưu ảnh vào `projects/<slug>/assets/scene_NN.png`.

**Claude không tự tạo ảnh.** User dán từng prompt vào Gemini (gemini.google.com, chế độ tạo ảnh) và tải ảnh về.

## 1. Soạn prompt cho từng cảnh

Với mỗi `### Cảnh N`: lấy "Mô tả tranh (EN)"; cảnh có nhân vật mở đầu thì nối thêm **Character lock (EN)**. Thay vào `[SCENE]` của khối dưới (giữ nguyên phần còn lại):

```
Create a 16:9 landscape 2D illustration in a strict vintage editorial, mid-century gouache, and risograph print style.

SCENE TO ILLUSTRATE:
[SCENE]

LOCKED VISUAL STYLE RULES (DO NOT DEVIATE):
- Medium & Texture: Flat 2D gouache and cut-paper collage aesthetic with subtle vintage paper grain, rough organic edges, and light dry-brush/stippled ink texture.
- Color Palette: Strictly limited retro earthy palette using only olive green, dark moss green, terracotta/rust brown, vermilion red, deep cobalt blue, warm sand beige, and warm off-white cream background.
- Shapes & Lines: Bold, simplified flat color blocks. No heavy cartoon outlines; use minimal, thin dark ink lines only for essential small details. Characters must be simplified with minimal facial features.
- Lighting & Depth: Completely flat 2D with zero 3D rendering, zero gradients, and zero realistic cast shadows. Create depth strictly through overlapping flat layers (foreground, midground, background).
- Framing: Clean, uncluttered composition with generous breathing room, full-bleed edge-to-edge artwork extending to the corners. Keep the main subject away from the edges.

NEGATIVE CONSTRAINTS:
No 3D, no photorealism, no smooth digital vector gradients, no neon colors, no anime/Disney style, no glossy lighting, no text, no letters, no watermarks.
```

- Cảnh `loại: bản đồ`: thêm `Blank map only: no text, no labels, no arrows, no route lines, no markers.`
- Ghi vào `projects/<slug>/image-prompts.md`: đầu file là **hướng dẫn cho user** (mục 2), sau đó mỗi cảnh một mục `## scene_NN` + khối prompt trong ``` để bấm copy.
- Prompt từ cảnh 2 trở đi có thể ngắn hơn: `Same style as before. 16:9. SCENE: ...` (khi user làm trong cùng một cuộc trò chuyện Gemini), nhưng vẫn giữ bản đầy đủ trong file để dán lại khi Gemini "trôi" phong cách.

## 2. Hướng dẫn user (viết vào đầu image-prompts.md và nói trong chat)

1. Mở gemini.google.com, tạo **một** cuộc trò chuyện mới cho cả video (giữ phong cách đồng nhất).
2. Dán prompt `scene_01`, chờ ảnh. Ưng thì tải về (nút tải ảnh, kích thước đầy đủ), đổi tên `scene_01.png`, bỏ vào `projects/<slug>/assets/`.
3. Lần lượt các cảnh còn lại trong cùng cuộc trò chuyện. Ảnh lệch phong cách hoặc có chữ → bảo Gemini vẽ lại ("redraw, same style, no text") hoặc dán lại prompt đầy đủ.
4. Gemini miễn phí có giới hạn số ảnh (không công bố con số). Báo "hết lượt" thì dặn user chờ vài tiếng rồi làm tiếp **trong cùng cuộc trò chuyện**; ghi lại đã xong tới cảnh nào.
5. Ảnh không phải 16:9 vẫn dùng được (khi dựng tranh được cắt vừa khung), nhưng chủ thể nên ở giữa.
6. Xong báo Claude "đã có ảnh".

Hỏi user muốn **thử 2 cảnh trước** (cảnh 1 + 1 cảnh bản đồ) để duyệt phong cách, rồi mới làm cả loạt.

## 3. Kiểm tra bộ ảnh

1. Liệt kê bằng lệnh: đủ `scene_01..scene_NN` theo số cảnh trong storyboard (png hoặc jpg).
2. Mở xem từng ảnh (Read) ở cỡ lớn:
   - đúng mô tả cảnh, đúng nhân vật;
   - người: đủ 2 tay 2 chân, bàn tay 5 ngón, không tay chân thừa, mặt không méo;
   - không chữ giả/watermark lớn; bản đồ không bị vẽ chữ/mũi tên;
   - logo nhỏ của Gemini ở góc: ghi lại cảnh nào có, khi dựng sẽ zoom/cắt để giấu.
3. Báo user cảnh nào cần vẽ lại và câu nên gõ cho Gemini (vd "Redraw this exact image, same composition. Fix only the left hand: a thumb and four fingers. No text.").

## 4. Khi duyệt xong

- `storyboard.md`: `Trạng thái: hình đã duyệt`.
- Hỏi: **"Dựng video luôn không?"** (skill `build-video`).
