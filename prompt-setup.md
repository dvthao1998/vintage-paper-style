# Prompt cài đặt tự động

1. Mở app Claude, chuyển sang tab **Code**, chọn thư mục `vintage-paper-style` vừa giải nén (tải ZIP từ GitHub thì tên là `vintage-paper-style-main`).
2. Copy **nguyên đoạn trong khung dưới**, dán vào ô chat, gửi.
3. Claude hỏi xin phép chạy lệnh thì bấm đồng ý. Lần đầu tải về khoảng 3 GB, mất 10–30 phút tuỳ mạng.

```
Mình vừa tải bộ vintage-paper-style và đang mở đúng thư mục này trong Claude Code. Bạn đọc README.md rồi cài giúp mình, làm lần lượt từng bước, xong bước nào báo bước đó. Bước nào đã xong từ trước thì kiểm lại rồi bỏ qua.

1. Kiểm tra máy đã có Node.js 22 trở lên (node -v), FFmpeg (ffmpeg -version) và Python 3.12 (py -3.12 --version) chưa. Thiếu cái nào thì cài bằng winget: OpenJS.NodeJS.LTS, Gyan.FFmpeg, Python.Python.3.12 (nói mình biết trước khi cài). Cài xong mà máy chưa nhận lệnh thì dặn mình tắt hẳn Claude, mở lại, rồi dán lại prompt này.
2. Chạy: npm.cmd install
3. Tạo môi trường Python và cài thư viện:
   py -3.12 -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   .\.venv\Scripts\python.exe -m spacy download en_core_web_sm
4. Cài skill HyperFrames: npx.cmd skills add heygen-com/hyperframes -g -y
5. Render thử video demo (README mục 2):
   node scripts/new-video.mjs thu-nghiem
   node projects/thu-nghiem/make-html.mjs
   npx.cmd hyperframes render -c projects/thu-nghiem/index.html -o projects/thu-nghiem/output.mp4
   rồi mở file projects/thu-nghiem/output.mp4 cho mình xem.

Lưu ý: dùng npm.cmd / npx.cmd vì Windows chặn script .ps1. Lệnh cài pip và render chạy lâu, đặt thời gian chờ dài hoặc chạy nền, đừng huỷ giữa chừng. Dòng "No composition found" khi render là bình thường. Không sửa file trong engine/ và projects/_template. Bước nào lỗi thì giải thích dễ hiểu và sửa giúp mình. Xong hết thì dặn mình mở cuộc trò chuyện mới để Claude nhận skill HyperFrames.
```

Cài xong, mở cuộc trò chuyện mới trong cùng thư mục và nói, ví dụ: "Viết kịch bản video về nguồn gốc của cà phê, tiếng Anh." Các bước tiếp theo xem README mục 3.
