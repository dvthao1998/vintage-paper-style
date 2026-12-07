---
name: origin-script
description: Viết kịch bản + storyboard ~5 phút (700–850 từ) kiểu TED-Ed/Vox cho series "Nguồn gốc của vạn vật" từ một CHỦ ĐỀ và NGÔN NGỮ (Tiếng Việt/Tiếng Anh), tạo project mới trong projects/<slug>/ và ghi storyboard.md. Dùng khi user nói "viết kịch bản", "storyboard", "làm video về nguồn gốc của ...", "origin of ...".
---

# Kịch bản (bước 1/3)

Pipeline: **origin-script** (kịch bản) → `scene-images` (hình) → `build-video` (dựng). Mỗi bước dừng chờ user duyệt.

## 0. Đầu vào

Cần **CHỦ ĐỀ** và **NGÔN NGỮ** (Tiếng Việt / Tiếng Anh). Thiếu cái nào hỏi cái đó, không tự đoán.
Gợi ý: kênh tiếng Anh thì giọng đọc Kokoro (miễn phí, chạy máy) đọc hay nhất.

## 1. Tạo project

- `slug` = chủ đề dạng ascii, chữ thường, gạch nối (Đường mía → `duong-mia`).
- Ở gốc: `node scripts/new-video.mjs <slug>`. Project mới là bản chép của video demo: xoá file demo trong `assets/` (`scene_0*.jpg`, `voiceover.mp3`, `transcript.json`, `bgm.mp3`, `sfx/`).
- Ghi kịch bản vào `projects/<slug>/storyboard.md` (thay file mẫu).

## 2. Quy tắc viết

Bạn là biên kịch kiểu TED-Ed (kèm đồ hoạ thông tin tối giản kiểu Vox). Video ~5 phút, **700–850 từ** lời đọc.

1. Không mở đầu "Chào mừng các bạn...", không kêu gọi like/subscribe, không văn sáo rỗng kiểu sách giáo khoa.
2. Mật độ thông tin cao: hầu như mỗi câu có một chi tiết cụ thể (năm, địa danh, con số, tên người, sự kiện có thật).
3. Đủ 5 mảnh ghép:
   - **Mở đầu (0:00–0:35)**: một cái móc cụ thể (câu hỏi lạ, con số sốc, điều ai cũng tin nhưng sai, một phiên toà...). Truyền thuyết thì nói rõ là truyền thuyết.
   - **Khoa học/sinh học ngắn**: vì sao con người mê thứ đó.
   - **1–2 giai thoại "dị" có thật** + 1 câu bình luận tỉnh bơ.
   - **Mặt tối**: cái giá phải trả (chiến tranh, thuộc địa, nô lệ, môi trường, sức khoẻ).
   - **Hôm nay & tương lai**, chốt bằng 1 câu đọng lại.
4. **Giữ chân**: câu hỏi của tiêu đề chỉ được trả lời trọn ở nửa sau video. Cứ ~45–60 s có 1 câu móc hé điều lạ hơn sắp tới (viết bằng nội dung cụ thể, không "But that's not all").
5. Câu dài ngắn xen kẽ, chuyển ý bằng nhân quả/đồ vật/câu hỏi, không lặp "However / Meanwhile / Today".

**Sự thật phải thật**: kiểm chứng mốc năm, con số, tên người bằng WebSearch. Không bịa trích dẫn.

## 3. Định dạng `storyboard.md` (giữ đúng tiêu đề, `build-video` đọc theo cấu trúc này)

Nội dung viết bằng NGÔN NGỮ KỊCH BẢN; riêng "Mô tả tranh" luôn bằng tiếng Anh.

```markdown
# <Chủ đề>

- slug: <slug>
- Ngôn ngữ: <Tiếng Việt | Tiếng Anh>
- Trạng thái: kịch bản nháp

## PHẦN 1: GỢI Ý TIÊU ĐỀ
1. <tiêu đề đánh vào tò mò> · trả lời trọn ở ~<mm:ss>
2. ...
3. ...

## PHẦN 2: NHÂN VẬT & MẠCH CHUYỆN
- **Nhân vật mở đầu:** <Tên> — <tạo hình cố định: trang phục, màu sắc>
- **Character lock (EN):** <1 câu tiếng Anh tả tạo hình, dán vào mọi cảnh có nhân vật này>
- **Tổng số hình:** <25–32>

## PHẦN 3: KỊCH BẢN FULL VOICEOVER
<toàn bộ lời đọc liền mạch, không chú thích, không tiêu đề cảnh>

_Số từ: <n>_

## PHẦN 4: STORYBOARD CHI TIẾT

### Cảnh 1 | 0:00 – 0:10
- **Lời thoại:** <đúng đoạn tương ứng trong PHẦN 3, không thêm bớt chữ>
- **Mô tả tranh (EN):** <chủ thể + hành động + bối cảnh, 1–3 yếu tố>
- **Ảnh:** `assets/scene_01.png` · loại: tranh | bản đồ
- **Chuyển động & đồ hoạ:** <1 dòng, vd "zoom chậm vào ngọn nến (glow)", "biển gợn (water)", "nét vẽ tuyến đường + thẻ 1511 · MECCA">

### Cảnh 2 | ...

## Nguồn kiểm chứng
- <chi tiết> — <URL>
```

Quy tắc storyboard:
- 25–32 cảnh, mỗi cảnh 8–12 s, **mỗi cảnh đúng 1 ảnh** `scene_NN` (2 chữ số, liên tục).
- Ghép lời thoại mọi cảnh theo thứ tự phải ra **nguyên văn PHẦN 3** (phụ đề và mốc cảnh dựa vào nó).
- Thời lượng ước: tiếng Việt ~2.8 từ/giây, tiếng Anh ~2.6 từ/giây.
- Mô tả tranh: không nhắc phong cách vẽ (đã có prompt khoá phong cách), 1–3 yếu tố. Cảnh có nhân vật mở đầu thì ghi tên nhân vật.
- **Cảnh bản đồ**: tả bản đồ trống, không chữ, không mũi tên (chữ/tuyến đường vẽ bằng code).
- Gợi ý chuyển động chỉ dùng vốn của bản cơ bản: zoom chậm, `glow` (nến, đèn, lửa, mặt trời), `water` (biển, sông, hồ), thẻ chữ, tiêu đề, nét vẽ tay, con dấu, và chuyển cảnh cọ quét / xé giấy (đổi sang mặt tối) / vò giấy (hết chương) / lật trang (nhảy thế kỷ) / slide / zoom match-cut.

## 4. Tự kiểm trước khi giao

1. Đếm số từ PHẦN 3 bằng lệnh:
   `node -e "const s=require('fs').readFileSync('projects/<slug>/storyboard.md','utf8');const v=s.split('## PHẦN 3')[1].split('## PHẦN 4')[0].replace(/_Số từ:.*_/,'');console.log(v.trim().split(/\s+/).length)"`
   Ngoài 700–850 thì sửa; ghi số đúng vào `_Số từ: n_`.
2. Ghép lời thoại các cảnh === PHẦN 3 (so bằng lệnh).
3. Đủ 5 mảnh ghép, không câu chào/CTA, 25–32 cảnh, số ảnh liên tục.

## 5. Giao cho user

Trong chat: 3 tiêu đề, nhân vật, số từ, số cảnh, đường dẫn storyboard. Không dán lại cả storyboard.
Hỏi: **"Duyệt kịch bản chưa? Duyệt thì soạn prompt hình luôn không?"** Khi duyệt: đổi `Trạng thái: kịch bản đã duyệt`, chuyển sang skill `scene-images`.
