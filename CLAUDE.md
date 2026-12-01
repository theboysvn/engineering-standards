# CLAUDE.md — quy chuẩn cho agent đóng góp vào repo The Boys

Bản rút gọn dạng chỉ thị của [`README.md`](./README.md) cho một AI agent (Claude Code) làm việc trên
các repo của org **theboysvn**. README là bản đầy đủ cho người; file này là luật để agent thực thi.

## Gate (bắt buộc, không phá)

- **KHÔNG tạo/đẩy/merge bất cứ thứ gì lên upstream khi chưa được người dùng duyệt rõ ràng.** Quyền
  collaborator ≠ sự cho phép. Mọi hành động chạm upstream (tạo issue, push nhánh, mở PR, đổi base,
  merge) đều phải hỏi trước.
- **KHÔNG push thẳng `main`.** Mọi thay đổi đi qua Pull Request.
- **KHÔNG kèm file riêng tư/nội bộ** (ghi chú bàn giao, `docs/issues/`, `.env`, secret) vào PR gửi
  upstream. Kiểm tra `git ls-tree` trước khi mở PR.

## Mô hình: fork-based Pull Request

- `origin` = fork của người dùng; `upstream` = repo gốc `theboysvn/<repo>`. Xác minh bằng
  `git remote -v` trước mỗi lần push — **remote có thể bị đặt ngược trên máy**.
- Đồng bộ `main` với `upstream` trước khi tạo nhánh. Rebase, không merge, để giữ lịch sử thẳng.
- Một nhánh = một việc. Push lên `origin` (fork). Base của PR = `theboysvn/<repo>:main` (đổi lại vì
  GitHub hay mặc định trỏ về fork).
- Nhánh cũ so với `main`: `git rebase upstream/main` + `git push --force-with-lease`.

## Branch & commit

- Prefix nhánh: `feat/ fix/ chore/ ci/ docs/ refactor/ test/`.
- Commit và **tiêu đề PR** theo Conventional Commits: `type(scope): mô tả`.
- **Một PR = một mối bận tâm.** Không gộp việc không liên quan (ví dụ: đổi package manager ≠ thêm CI).

## Issue

- Một issue = một vấn đề; tiêu đề `type(scope): mô tả` với type `bug`/`feat`/`enhancement` (PO chốt 2026-12-01, thay `[Bug]`/`[Feature]`/`[Enhancement]`).
- Non-trivial feature: đề xuất mở issue thảo luận trước khi code.
- Gợi ý nhãn theo type / area / priority / status khi tạo.

## Pull Request

- Nhỏ, một concern. Mô tả nêu: làm gì, vì sao, đánh đổi, kiểm thử.
- `Fixes #N` để tự đóng issue khi merge.
- Mở **draft PR** cho CI chạy trước; chỉ chuyển ready khi CI xanh.
- Tự đọc lại diff trước khi xin review.

## Review & merge

- `main` nên bật branch protection: CI xanh + ≥1 review + cấm force-push.
- Squash-merge mặc định.
- Trước khi push bản sửa: kiểm tra nhánh có commit mới của người khác không → rebase.

## Thông báo maintainer

- **Request review** người cần xem (không @mention spam). `CODEOWNERS` để tự động request.
- `Fixes #N` + merge → GitHub tự đóng issue và báo người theo dõi. Không cần cấu hình email.

## Tham chiếu

Chi tiết + link tài liệu: [`README.md`](./README.md).
