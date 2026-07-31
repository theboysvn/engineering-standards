# Engineering Standards — The Boys

Quy chuẩn đóng góp mã nguồn cho các dự án của nhóm. Mục tiêu: mọi thành viên (**contributor**,
**collaborator**, **maintainer**) làm việc theo cùng một cách, để lịch sử sạch, review nhanh, và
không ai phải đoán quy trình.

> **Nguyên tắc gốc:** *Ai cũng đi qua Pull Request. Không ai push thẳng vào `main`* — kể cả maintainer.
> Đây là chuẩn của hầu hết dự án open-source lớn ([Kubernetes](https://www.kubernetes.dev/docs/guide/),
> [Rust](https://rustc-dev-guide.rust-lang.org/contributing.html), React, VS Code).

Mục lục:

1. [Mô hình fork-based Pull Request](#1-mô-hình-fork-based-pull-request)
2. [Đặt tên branch & commit](#2-đặt-tên-branch--commit)
3. [Chuẩn tạo & quản lý Issue](#3-chuẩn-tạo--quản-lý-issue)
4. [Chuẩn Pull Request](#4-chuẩn-pull-request)
5. [Review & Merge](#5-review--merge)
6. [Thông báo cho maintainer](#6-thông-báo-cho-maintainer)
7. [Tự động hoá & community health files](#7-tự-động-hoá--community-health-files)
8. [Tài liệu tham khảo](#8-tài-liệu-tham-khảo)

---

## 1. Mô hình fork-based Pull Request

**Fork-based** = bạn làm việc trên **bản sao (fork)** của repo dưới tài khoản mình, rồi mở PR ngược về
repo gốc (**upstream**). Đây là mô hình phổ quát nhất vì:

- Repo gốc **không bị rác nhánh** — mọi nhánh thử nghiệm nằm ở fork của từng người.
- Người mới đóng góp được **mà không cần quyền ghi** vào repo gốc.
- CI của repo gốc chạy trong môi trường có kiểm soát.

> Ngay cả khi bạn đã là **collaborator** (có quyền ghi), fork-based vẫn là mặc định chuyên nghiệp.
> Kubernetes cấm cả maintainer push nhánh vào repo chính — bắt buộc fork.

### Thiết lập một lần

```bash
# 1. Bấm "Fork" trên GitHub, rồi clone fork của bạn
git clone git@github.com:<ban>/<repo>.git
cd <repo>

# 2. Thêm remote trỏ về repo gốc, đặt tên "upstream"
git remote add upstream git@github.com:theboysvn/<repo>.git

# 3. Kiểm tra: origin = fork của bạn, upstream = repo gốc
git remote -v
```

Quy ước tên remote: **`origin` = fork của bạn**, **`upstream` = repo gốc**. (Nếu máy bạn đang đặt
ngược, nhớ kỹ để không push nhầm — mọi thứ vào repo gốc chỉ đi qua PR.)

### Vòng đời một đóng góp

```bash
# a. Đồng bộ main với upstream trước khi bắt đầu
git checkout main
git fetch upstream
git rebase upstream/main          # hoặc: git merge --ff-only upstream/main
git push origin main

# b. Tạo nhánh việc từ main (một nhánh = một việc)
git checkout -b feat/ten-tinh-nang

# c. Code, commit theo Conventional Commits (mục 2)
git add -p
git commit -m "feat(scope): mô tả ngắn"

# d. Push lên FORK của bạn
git push -u origin feat/ten-tinh-nang

# e. Mở PR trên GitHub — base là "theboysvn/<repo>:main" (GitHub hay mặc định trỏ về fork, phải đổi)
```

### Giữ nhánh không bị cũ

Nếu `main` chạy trước khi PR được merge, **rebase** (không merge) để lịch sử thẳng:

```bash
git fetch upstream
git rebase upstream/main
git push --force-with-lease origin feat/ten-tinh-nang
```

Dùng `--force-with-lease` (không dùng `--force` trần) để không đè mất commit người khác vừa đẩy.

---

## 2. Đặt tên branch & commit

### Branch prefix

| Prefix | Dùng cho |
|---|---|
| `feat/` | tính năng mới |
| `fix/` | sửa lỗi |
| `chore/` | việc lặt vặt (deps, config, dọn dẹp) |
| `ci/` | CI/CD, GitHub Actions |
| `docs/` | tài liệu |
| `refactor/` | đổi cấu trúc mã, không đổi hành vi |
| `test/` | thêm/sửa test |

### Conventional Commits

Mọi commit và **tiêu đề PR** theo [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope tuỳ chọn>): <mô tả ngắn, thì hiện tại>

<thân bài tuỳ chọn: vì sao, không phải cái gì>

<footer tuỳ chọn: Fixes #123, BREAKING CHANGE: ...>
```

Ví dụ: `fix(auth): token expiry dùng <= thay vì <`. Lợi ích: tự sinh **CHANGELOG** và tính **SemVer**
về sau ([semantic-release](https://semantic-release.gitbook.io/), [release-please](https://github.com/googleapis/release-please)).

**Một PR = một mối bận tâm.** Đừng gộp "thêm CI" chung với "đổi package manager". Trộn nhiều việc là
lý do số một khiến review chậm.

---

## 3. Chuẩn tạo & quản lý Issue

- **Một issue = một vấn đề.** Bug, feature, hay task — tách riêng.
- **Tiêu đề rõ loại:** `[Bug] ...`, `[Feature] ...`, `[Enhancement] ...`.
- **Dùng issue template** (`.github/ISSUE_TEMPLATE/*.yml`) để mô tả có cấu trúc: mô tả, bước tái hiện,
  kết quả mong đợi, môi trường.
- **Gắn nhãn (labels)** theo 4 nhóm:

  | Nhóm | Ví dụ nhãn |
  |---|---|
  | **type** | `bug`, `feature`, `chore`, `docs` |
  | **area** | `area/server`, `area/web`, `area/ci` |
  | **priority** | `P1`, `P2`, `P3` |
  | **status** | `needs-triage`, `blocked`, `good-first-issue`, `help-wanted` |

- **Triage định kỳ:** issue mới mặc định `needs-triage`; maintainer duyệt rồi gắn priority/area.
  ([Kubernetes triage](https://www.kubernetes.dev/docs/guide/issue-triage/) làm bằng bot;
  VS Code triage theo milestone hằng tuần.)
- Non-trivial feature: **mở issue thảo luận trước khi code**, tránh làm xong mới biết hướng sai.

---

## 4. Chuẩn Pull Request

- **PR nhỏ, một mối bận tâm.** Dễ review, dễ revert.
- **Tiêu đề** theo Conventional Commits.
- **Mô tả** trả lời: *làm gì, vì sao, đánh đổi gì, kiểm thử thế nào*. Kèm ảnh/GIF nếu đụng UI.
- **`Fixes #N`** (hoặc `Closes #N`) trong phần mô tả để [tự đóng issue khi merge](https://docs.github.com/en/issues/tracking-your-work-with-issues/linking-a-pull-request-to-an-issue).
- **Mở PR nháp (draft) để CI chạy trước**, chỉ chuyển "Ready for review" khi CI xanh.
- **Tự review trước** (self-review): đọc lại diff, xoá `console.log`, TODO rác, secret lỡ commit.
- **Không kèm file riêng tư/nội bộ** (ghi chú, tài liệu bàn giao) vào PR gửi upstream.
- **Stacked PR** khi việc phụ thuộc nhau: nêu rõ thứ tự trong mô tả ("dựa trên #N"). Nếu quá sâu, cân
  nhắc [Graphite](https://graphite.dev/) hoặc gộp lại.

---

## 5. Review & Merge

- **`main` bật branch protection** ([hướng dẫn](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)):
  bắt buộc PR, **CI xanh**, **≥ 1 review chấp thuận**, cấm force-push.
- **Squash-merge** là mặc định — một PR thành một commit gọn trên `main` (React, Next.js dùng vậy).
- **Giải quyết mọi review thread** trước khi merge; đừng "resolve" thay người đặt câu hỏi nếu chưa xử lý.
- **Trước khi push bản sửa**, kiểm tra người khác có vừa đẩy lên nhánh không; nếu có thì **rebase**, đừng merge.
- Collaborator có quyền merge: vẫn **xin review khi có thể**; chỉ tự merge việc nhỏ/khẩn.

---

## 6. Thông báo cho maintainer

Không cần @mention tay hay cấu hình email riêng — GitHub tự lo:

- **Request review** người cần xem (thêm họ làm reviewer) → họ nhận notification/email. Đây là cách
  chuyên nghiệp để "gọi", không phải @mention spam.
- **`.github/CODEOWNERS`**: khai báo ai sở hữu đường dẫn nào → PR đụng file đó **tự động request review**
  đúng người ([tài liệu](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)).
  Ví dụ tối giản: `* @theboysvn/maintainers`.
- **`Fixes #N`**: merge PR là tự đóng issue và **báo cho người theo dõi issue**.
- **Khi merge**, GitHub tự email watcher/participant — không cần cấu hình gì thêm.

---

## 7. Tự động hoá & community health files

- **Repo `.github` của org**: đặt `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `PULL_REQUEST_TEMPLATE.md`,
  `ISSUE_TEMPLATE/` ở đây → **áp cho MỌI repo trong org** mà không phải copy từng repo
  ([tài liệu](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file)).
- **Required status checks**: CI phải xanh mới merge được.
- **Dependabot / Renovate**: tự mở PR cập nhật dependency.
- **Auto-merge**: bật khi đủ điều kiện (CI + review) để không phải canh bấm.

---

## 8. Tài liệu tham khảo

- GitHub Flow — <https://docs.github.com/en/get-started/using-github/github-flow>
- Fork a repo & mở PR từ fork — <https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo>
- Conventional Commits — <https://www.conventionalcommits.org/>
- Semantic Versioning — <https://semver.org/>
- Keep a Changelog — <https://keepachangelog.com/>
- CODEOWNERS — <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Branch protection — <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- Community health files — <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions>
- opensource.guide (Cách đóng góp) — <https://opensource.guide/how-to-contribute/>
- Kubernetes Contributor Guide — <https://www.kubernetes.dev/docs/guide/>
- Angular commit convention (gốc của Conventional Commits) — <https://github.com/angular/angular/blob/main/contributing-docs/commit-message-guidelines.md>
