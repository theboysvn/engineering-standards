# Thông báo & phối hợp với maintainer

[← Về README](../README.md)

**Câu hỏi:** khi tạo issue hay merge PR, có cần @mention tác giả repo hoặc cấu hình email không?

**Trả lời:** **Không cần** làm tay và **không cần cấu hình email riêng**. GitHub tự lo — dùng đúng cơ
chế thay vì @mention spam.

## 1. GitHub tự thông báo cho ai

- **Owner/maintainer** thường đặt *Watch: All Activity* cho repo → tự nhận thông báo issue/PR mới.
- **Participant** (người từng comment/commit/được assign) tự nhận thông báo diễn biến.
- **Người theo dõi (subscriber) một issue** nhận thông báo khi issue đổi trạng thái hoặc bị đóng.

## 2. Cách "gọi" đúng người — Request review

Muốn ai đó xem PR: **thêm họ vào ô Reviewers** (Request review). Họ nhận notification + email. Đây là
cách chuyên nghiệp; @mention trong comment chỉ dùng khi cần hỏi cụ thể một người.

```mermaid
flowchart TD
    PR[Mở hoặc cập nhật PR] --> CO{File khớp<br/>CODEOWNERS?}
    CO -- có --> AUTO[GitHub tự Request review<br/>owner của vùng đó]
    CO -- không --> MAN[Tự Request review maintainer]
    AUTO --> NOTI[Reviewer nhận notification + email]
    MAN --> NOTI
    NOTI --> R[Review: approve / request changes]
    R --> M[Merge]
    M --> FIX["Fixes #N tự đóng issue<br/>+ báo subscriber"]
```

## 3. CODEOWNERS — tự động, không phải nhớ

Khai báo `.github/CODEOWNERS` một lần → mọi PR đụng vùng đó **tự động request review** đúng người, kể
cả khi người mở PR quên ([tài liệu](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)).
Ví dụ tối giản cho repo một maintainer:

```
* @TranDuy13
```

## 4. Liên kết issue ↔ PR — `Fixes #N`

Ghi `Fixes #N` (hoặc `Closes #N`) trong **mô tả PR**: khi merge, GitHub **tự đóng issue** và **báo cho
người theo dõi issue** (gồm tác giả nếu họ tham gia) — [tài liệu](https://docs.github.com/en/issues/tracking-your-work-with-issues/linking-a-pull-request-to-an-issue).

## 5. Email khi merge — không cần cấu hình gì

Khi PR được merge, GitHub **tự gửi email** cho watcher/participant. Mỗi người tự chỉnh mức nhận ở
[Notification settings](https://github.com/settings/notifications) của họ — không phải việc của người
mở PR.

## Tóm tắt

| Muốn | Làm |
|---|---|
| Maintainer thấy PR | **Request review** họ (hoặc để CODEOWNERS tự làm) |
| Đóng issue khi merge | `Fixes #N` trong mô tả PR |
| Tự động phân công review | `.github/CODEOWNERS` |
| Email khi merge | Tự động — không cấu hình |

---

[← Vận hành quy mô lớn](./scaling-and-review.md) · [Về README →](../README.md)
