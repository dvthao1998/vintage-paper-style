# vintage-paper-style

Bộ công cụ miễn phí để làm video YouTube "faceless" kiểu **tranh giấy cổ** (kể chuyện nguồn gốc của vạn vật) bằng **Claude Code**: Claude viết kịch bản, soạn prompt ảnh, dựng video bằng code (HyperFrames + shader), bạn chỉ duyệt.

Bản cơ bản có: nền giấy cổ, zoom chậm, hiệu ứng **ánh sáng (glow)** và **mặt nước (water)**, 6 kiểu chuyển cảnh (cọ quét, xé giấy, vò giấy, lật trang, trượt, zoom), thẻ chữ máy chữ, tiêu đề lớn, nét vẽ tay, con dấu, phụ đề karaoke, nhạc nền tự tổng hợp, SFX không bản quyền.

Thư mục `projects/_template` là một **video demo 12 giây** chạy được ngay để bạn thử máy.

---

## Cách nhanh: để Claude tải và cài giúp

1. Tải app Claude cho máy tính ở https://claude.com/download và cài như phần mềm bình thường.
2. Mở Claude, chuyển sang tab **Code** trên thanh công cụ (cần gói trả phí, ví dụ Claude Pro), chọn một thư mục để chứa bộ công cụ (vd ổ `D:\`).
3. Copy đoạn dưới, dán vào ô chat rồi bấm đồng ý khi nó hỏi. Nó tải repo này về, cài HyperFrames, Three.js, GSAP, Rough.js, Kokoro, Whisper, FFmpeg... và render thử video demo (lần đầu tải khoảng 3 GB).

```
Cài giúp mình repo https://github.com/dvthao1998/vintage-paper-style: tải về thư mục đang mở (git clone; máy chưa có git thì tải file ZIP của repo rồi giải nén thành thư mục vintage-paper-style), rồi vào thư mục đó làm đúng các bước trong file prompt-setup.md.
```

4. Cài xong, mở **cuộc trò chuyện mới**, chọn thư mục `vintage-paper-style` rồi bắt đầu (mục 3).

Tự tải tay cũng được: bấm nút xanh **Code** → **Download ZIP**, giải nén, mở thư mục đó trong tab Code rồi dán khung lệnh trong `prompt-setup.md`.

Dùng ChatGPT (Codex) hay Antigravity cũng được: mở thư mục này trong agent đó, nó đọc `AGENTS.md`.

Muốn tự làm tay thì theo mục 1 và 2 bên dưới.

## 1. Cài đặt (làm 1 lần)

Cần Windows 10/11, ~5 GB trống. Mở **PowerShell** và chạy từng dòng:

**Node.js 22** (chạy HyperFrames):
```powershell
winget install OpenJS.NodeJS.LTS
```

**FFmpeg** (ghép âm thanh, video):
```powershell
winget install Gyan.FFmpeg
```

**Python 3.12** (giọng đọc Kokoro chưa chạy trên 3.13):
```powershell
winget install Python.Python.3.12
```

**Claude Code**: cài app Claude cho máy tính (claude.com/download), đăng nhập tài khoản Claude Pro, mở tab **Code**. App báo cần Git thì chạy `winget install Git.Git` rồi tắt hẳn app mở lại.

Đóng PowerShell, mở lại (để nhận lệnh mới), rồi `cd` vào thư mục đã giải nén, ví dụ:
```powershell
cd D:\vintage-paper-style
```

Cài thư viện JavaScript (tạo `node_modules`):
```powershell
npm.cmd install
```
(Ghi `npm.cmd` / `npx.cmd` thay vì `npm` / `npx` vì Windows mặc định chặn file `.ps1` trong PowerShell.)

Tạo môi trường Python và cài Whisper + Kokoro (tải ~1 GB, chờ vài phút):
```powershell
py -3.12 -m venv .venv
```
```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```
```powershell
.\.venv\Scripts\python.exe -m spacy download en_core_web_sm
```

Cài skill HyperFrames cho Claude Code (để Claude biết cách render video):
```powershell
npx.cmd skills add heygen-com/hyperframes -g -y
```
Cài xong mở cuộc trò chuyện mới trong Claude để nó nhận skill.

## 2. Thử máy bằng video demo

```powershell
node scripts/new-video.mjs thu-nghiem
```
```powershell
node projects/thu-nghiem/make-html.mjs
```
```powershell
npx.cmd hyperframes render -c projects/thu-nghiem/index.html -o projects/thu-nghiem/output.mp4
```

Mở `projects/thu-nghiem/output.mp4`: 12 giây, ngọn nến chập chờn, biển gợn sóng, chuyển cảnh cọ quét và lật trang, phụ đề chạy theo giọng đọc. Lần render đầu tải trình duyệt Chrome headless (~150 MB) nên lâu hơn. Dòng "No composition found" khi render là bình thường.

## 3. Làm một video thật

Mở thư mục này trong Claude Code (tab Code → chọn folder) rồi nói chuyện bình thường:

1. **Kịch bản**: "Viết kịch bản video về nguồn gốc của **giày cao gót**, tiếng Anh."
   Claude tạo `projects/<tên>/storyboard.md`: tiêu đề, lời đọc ~5 phút, 25–32 cảnh. Đọc, góp ý, duyệt.
2. **Hình**: "Soạn prompt hình."
   Claude ghi `image-prompts.md`. Bạn mở **gemini.google.com**, tạo 1 cuộc trò chuyện mới, **copy từng prompt dán vào**, tải ảnh về, đặt tên `scene_01.png`, `scene_02.png`... bỏ vào `projects/<tên>/assets/`. Xong báo Claude kiểm tra.
   Gemini miễn phí có giới hạn số ảnh (Google không công bố con số, hồi lại sau vài tiếng). Hết lượt thì chờ rồi làm tiếp **trong cùng cuộc trò chuyện** để tranh giữ cùng phong cách.
3. **Giọng đọc**:
   - Tiếng Anh: Claude chạy Kokoro trên máy bạn (miễn phí, không giới hạn). Nghe thử giọng ở [danh sách giọng Kokoro](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) rồi nói tên giọng cho Claude (vd `am_michael`, `af_heart`).
   - Tiếng Việt: Kokoro không đọc tiếng Việt. Dùng [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) (cài riêng theo hướng dẫn trong repo đó; chọn bản **v3 Turbo**, giấy phép Apache 2.0; tránh bản 0.3B vì cấm dùng thương mại), xuất file rồi đặt tên `voiceover.mp3` trong `assets/`.
   - Claude chạy Whisper để lấy mốc thời gian từng từ (khớp cảnh + phụ đề). Lần đầu nó tải model ~1,6 GB.
4. **Dựng**: "Dựng video." Claude làm nhạc nền, ghép cảnh, hiệu ứng, chữ, phụ đề, gửi ảnh chụp để duyệt, rồi render `output.mp4` khi bạn đồng ý.

## 4. Lưu ý

- Mỗi video tạo bằng `node scripts/new-video.mjs <tên>` (Claude tự làm). Đừng copy thư mục project bằng Explorer.
- Xoá một project: chạy 2 lệnh gỡ liên kết trước, rồi mới xoá thư mục:
  `cmd /c rmdir projects\<tên>\engine` và `cmd /c rmdir projects\<tên>\node_modules`
- SFX trong `sfx/` là CC0 hoặc tự tổng hợp, nhạc nền do `scripts/make_bgm.py` tự tạo: không lo bản quyền.
- Kokoro: Apache 2.0, dùng cho video kiếm tiền được.
- Thư mục `projects/_template` là mẫu, đừng sửa.

## 5. Giấy phép

- Bộ công cụ này (code, shader, skill, hướng dẫn, tranh demo) theo **CC BY-NC 4.0** (file `LICENSE`): được dùng, sửa và chia sẻ lại miễn phí nếu ghi nguồn (link repo này). **Không được bán lại** hay đưa vào sản phẩm, khoá học trả phí.
- **Video bạn làm ra bằng bộ này là của bạn**: đăng kênh, bật kiếm tiền thoải mái, không cần ghi nguồn.
- SFX trong `sfx/` là CC0. Thư viện bên ngoài (HyperFrames, Three.js, GSAP, Rough.js, font, Kokoro, Whisper) theo giấy phép riêng của từng cái.
