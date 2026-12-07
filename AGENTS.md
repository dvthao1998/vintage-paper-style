# Hướng dẫn cho AI agent (Codex, Antigravity, ...)

Dự án này viết cho Claude Code nhưng agent nào chạy được lệnh trên máy cũng dùng được:

- Luật, cấu trúc và lệnh: đọc `CLAUDE.md` (áp dụng y như cho Claude).
- Quy trình 3 bước, mỗi bước đọc file tương ứng trước khi làm và dừng chờ người dùng duyệt:
  1. Kịch bản: `.claude/skills/origin-script/SKILL.md`
  2. Prompt tranh (người dùng tự dán vào Gemini): `.claude/skills/scene-images/SKILL.md`
  3. Dựng video: `.claude/skills/build-video/SKILL.md`
- Cài đặt: làm theo `README.md` mục 1 và 2.
