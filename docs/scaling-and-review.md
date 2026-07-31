# Vận hành ở quy mô lớn — Review & Merge

[← Về README](../README.md)

Khi một dự án có **nhiều issue, nhiều contributor, nhiều collaborator**, thứ giữ nó không loạn không
phải là "cố gắng cẩn thận" mà là **quy trình + tự động hoá bắt buộc**. Đây là cách các dự án hàng đầu
([Kubernetes](https://www.kubernetes.dev/docs/guide/), [Rust](https://rustc-dev-guide.rust-lang.org/contributing.html),
React, VS Code) làm — và bản rút gọn hợp lý cho nhóm.

## 1. Trụ cột: mọi thay đổi đi qua Pull Request

Không ai push thẳng `main` — kể cả maintainer. `main` được **bảo vệ (branch protection)** và chỉ nhận
commit qua PR đã đạt đủ điều kiện. Đây là điểm khác biệt lớn nhất giữa "repo cá nhân" và "repo vận hành
chuyên nghiệp".

## 2. Cổng merge — branch protection

Cấu hình cho `main` ([tài liệu](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)):
bắt buộc PR · **CI xanh (required status checks)** · **≥ 1 review chấp thuận** · nhánh cập nhật với
`main` · cấm force-push · cấm xoá nhánh. Merge = **squash** để `main` mỗi PR một commit gọn.

```mermaid
flowchart LR
    A[Mở PR từ fork] --> B{CI xanh?}
    B -- không --> A
    B -- có --> C{≥1 review<br/>approve?}
    C -- request changes --> A
    C -- approve --> D{Nhánh cập nhật<br/>với main?}
    D -- sau --> E[rebase upstream/main]
    E --> B
    D -- mới nhất --> F[Squash-merge vào main]
    F --> G[Fixes #N tự đóng issue]
```

## 3. CODEOWNERS — tự động phân công review

File `.github/CODEOWNERS` khai báo ai sở hữu đường dẫn nào; PR đụng file đó **tự động request review**
đúng người, không phải nhớ tag tay ([tài liệu](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)).

```
# mọi file: maintainer duyệt
*                    @theboysvn/maintainers
# vùng chuyên biệt
/server/             @backend-owner
/web/                @frontend-owner
/.github/workflows/  @devops-owner
```

## 4. Nhãn (labels) & triage

Issue/PR nhiều thì **phân loại là sống còn**. Bốn nhóm nhãn:

| Nhóm | Ví dụ |
|---|---|
| **type** | `bug`, `feature`, `chore`, `docs` |
| **area** | `area/server`, `area/web`, `area/ci` |
| **priority** | `P1`, `P2`, `P3` |
| **status** | `needs-triage`, `blocked`, `good-first-issue`, `help-wanted` |

Vòng đời issue với triage:

```mermaid
flowchart LR
    N[Issue mới<br/>needs-triage] --> T{Triage}
    T -- hợp lệ --> P[Gắn type/area/priority]
    T -- thiếu tin --> Q[Hỏi thêm / chờ]
    T -- trùng/không sửa --> X[Đóng + lý do]
    P --> W[Đưa vào milestone / nhận việc]
    W --> PR[PR với Fixes #N]
    PR --> C[Merge tự đóng issue]
```

Kubernetes tự động hoá bước này bằng bot **Prow** (`/kind bug`, `/triage accepted`, `/assign`);
VS Code triage theo **milestone hằng tuần**. Nhóm nhỏ: một buổi triage định kỳ là đủ.

## 5. Conventional Commits → changelog & version tự động

Tiêu đề PR/commit theo [Conventional Commits](https://www.conventionalcommits.org/) cho phép tool tự
sinh **CHANGELOG** và tính **[SemVer](https://semver.org/)** khi phát hành:
[release-please](https://github.com/googleapis/release-please),
[semantic-release](https://semantic-release.gitbook.io/). Không phải viết changelog tay.

## 6. Tự động hoá (bots)

- **Required status checks** — CI phải xanh mới merge.
- **[Dependabot](https://docs.github.com/en/code-security/dependabot) / [Renovate](https://docs.renovatebot.com/)** — tự mở PR cập nhật dependency.
- **Auto-merge** — bật để GitHub tự merge khi đủ điều kiện (CI + review), không phải canh bấm.
- **Stale bot**, **auto-labeler** theo đường dẫn/kích thước.

## 7. Học từ đâu

| Dự án | Điểm đáng chép |
|---|---|
| [Kubernetes](https://www.kubernetes.dev/docs/guide/) | Bot Prow: label/merge bằng lệnh, bắt buộc fork kể cả maintainer |
| [Rust](https://rustc-dev-guide.rust-lang.org/contributing.html) | `bors`/merge queue, CODEOWNERS theo vùng |
| React / Next.js | Squash-merge mặc định, PR nhỏ, CI đa nền |
| [VS Code](https://github.com/microsoft/vscode/wiki/Issue-Triage) | Triage theo milestone, nhãn dày dặn |

---

[← Về README](../README.md) · [Thông báo & phối hợp maintainer →](./notifications.md)
