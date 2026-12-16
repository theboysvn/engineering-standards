# Engineering Standards — The Boys

Quy chuẩn đóng góp mã nguồn cho các dự án của nhóm. Mục tiêu: mọi thành viên (**contributor**,
**collaborator**, **maintainer**) làm việc theo cùng một cách, để lịch sử sạch, review nhanh, và
không ai phải đoán quy trình.

> **Nguyên tắc gốc:** *Ai cũng đi qua Pull Request. Không ai push thẳng `main`* — kể cả maintainer.

## Đọc theo thứ tự

| # | Tài liệu | Nội dung |
|---|---|---|
| 1 | **README này** | Fork-based PR · đặt tên branch/commit · chuẩn issue · chuẩn PR |
| 2 | [Vận hành ở quy mô lớn — Review & Merge](./docs/scaling-and-review.md) | Branch protection, CODEOWNERS, nhãn & triage, tự động hoá, học từ repo nổi tiếng — **kèm sơ đồ** |
| 3 | [Thông báo & phối hợp với maintainer](./docs/notifications.md) | Request review, CODEOWNERS, `Fixes #N`, có cần tag/email không — **kèm sơ đồ** |
| 4 | [Chuẩn log & dấu vân tay lỗi](./docs/logging.md) | Trường bắt buộc một dòng log, cấm/che, cách tính `error.fingerprint` + bộ test chung [`testdata/fingerprint.json`](./testdata/fingerprint.json) · bộ kiểm dòng log [`tools/logcheck.mjs`](./tools/logcheck.mjs) |
| 5 | [Mẫu issue `auto-triage`](./docs/auto-triage-issue.md) | Issue agent `/triage` tạo từ một nhóm lỗi: tiêu đề, nhãn, thân, cập nhật khi lặp |
| 6 | [Chuẩn thân lỗi HTTP](./docs/errors.md) | RFC 9457, `type` = `https://errors.theboys.vn/<mã>`, `errorCode`, `requestId`/`traceId` nối log, sổ mã [`errors/codes.json`](./errors/codes.json) + bộ test chung [`testdata/problem.json`](./testdata/problem.json) |
| 7 | [Chuẩn health check](./docs/health.md) | `/health/live` không gọi phụ thuộc · `/health/ready` `503` khi một check lỗi hoặc quá hạn, thân lỗi kèm `checks`, không lộ lỗi · Docker → `live`, Gatus → `ready` |
| 8 | [Chuẩn metric](./docs/metrics.md) | Metric HTTP theo OTel semconv, nhãn theo route mẫu (không URL thô), cấm nhãn dữ liệu cá nhân, trần 1000 chuỗi mỗi metric, xuất OTLP |
| 9 | [Chuẩn CI tại máy](./docs/ci.md) | Không chạy CI trên máy của GitHub · nhãn `full-ci` ⇒ runner tự host (`ci-infra`) · `scripts/ci.sh` chạy đủ cổng trong container Linux sạch · commit status `ci-local` · comment PR xanh trên commit đầu nhánh · `release.sh` + `CI.md` gắn kết quả vào tag |

---

## 1. Mô hình fork-based Pull Request

**Fork-based** = bạn làm việc trên **bản sao (fork)** của repo dưới tài khoản mình, rồi mở PR ngược về
repo gốc (**upstream**). Repo gốc không bị rác nhánh; người mới đóng góp được mà không cần quyền ghi.

> Ngay cả khi đã là **collaborator** (có quyền ghi), fork-based vẫn là mặc định chuyên nghiệp —
> Kubernetes cấm cả maintainer push nhánh vào repo chính, bắt buộc fork.

```mermaid
flowchart LR
    U[upstream/main] -- fork --> O[origin = fork của bạn]
    O -- clone --> L[máy bạn]
    L -- "checkout -b feat/x" --> B[nhánh việc]
    B -- "push origin" --> O
    O -- "mở PR, base = upstream:main" --> PR[Pull Request]
    PR -- "review + CI xanh + squash-merge" --> U
    U -. "fetch + rebase giữ nhánh mới" .-> L
```

### Thiết lập một lần

```bash
git clone git@github.com:<ban>/<repo>.git      # clone FORK của bạn
cd <repo>
git remote add upstream git@github.com:theboysvn/<repo>.git
git remote -v                                   # origin = fork, upstream = repo gốc
```

> Quy ước: **`origin` = fork của bạn**, **`upstream` = repo gốc**. Nếu máy đặt ngược, nhớ kỹ —
> mọi thứ vào repo gốc chỉ đi qua PR.

### Vòng đời một đóng góp

```bash
# a. Đồng bộ main với upstream trước khi bắt đầu
git checkout main && git fetch upstream && git rebase upstream/main && git push origin main

# b. Một nhánh = một việc
git checkout -b feat/ten-tinh-nang

# c. Commit theo Conventional Commits (mục 2)
git add -p && git commit -m "feat(scope): mô tả ngắn"

# d. Push lên FORK, rồi mở PR — base = theboysvn/<repo>:main (GitHub hay mặc định trỏ fork, phải đổi)
git push -u origin feat/ten-tinh-nang
```

### Giữ nhánh không bị cũ

```bash
git fetch upstream && git rebase upstream/main
git push --force-with-lease origin feat/ten-tinh-nang   # KHÔNG dùng --force trần
```

---

## 2. Đặt tên branch & commit

| Prefix | Dùng cho |
|---|---|
| `feat/` | tính năng mới |
| `fix/` | sửa lỗi |
| `chore/` | việc lặt vặt (deps, config, dọn dẹp) |
| `ci/` | CI/CD, GitHub Actions |
| `docs/` | tài liệu |
| `refactor/` | đổi cấu trúc mã, không đổi hành vi |
| `test/` | thêm/sửa test |

Commit và **tiêu đề PR** theo [Conventional Commits](https://www.conventionalcommits.org/):
`<type>(<scope>): <mô tả>`. Ví dụ `fix(auth): token expiry dùng <= thay vì <`. Cho phép tự sinh
CHANGELOG + tính [SemVer](https://semver.org/) về sau.

> **Một PR = một mối bận tâm.** Đừng gộp "thêm CI" với "đổi package manager". Trộn việc = review chậm.

---

## 3. Chuẩn tạo & quản lý Issue

- **Một issue = một vấn đề.** Tiêu đề cùng kiểu Conventional Commits: `bug(<scope>): …`, `feat(<scope>): …`,
  `enhancement(<scope>): …` — scope là dịch vụ/vùng mã (PO chốt 2026-12-01, thay `[Bug] …`/`[Feature] …`/`[Enhancement] …`).
  Issue máy tạo từ log: [mẫu `auto-triage`](./docs/auto-triage-issue.md).
- Dùng **issue template** (`.github/ISSUE_TEMPLATE/*.yml`) cho mô tả có cấu trúc.
- **Gắn nhãn** theo type / area / priority / status — chi tiết + vòng đời triage ở
  [Vận hành ở quy mô lớn](./docs/scaling-and-review.md#4-nhãn-labels--triage).
- Non-trivial feature: **mở issue thảo luận trước khi code**.

---

## 4. Chuẩn Pull Request

- **PR nhỏ, một mối bận tâm.** Tiêu đề theo Conventional Commits.
- **Mô tả** trả lời: *làm gì · vì sao · đánh đổi · kiểm thử thế nào*; kèm ảnh/GIF nếu đụng UI.
- **`Fixes #N`** để tự đóng issue khi merge.
- **Mở PR nháp (draft)** cho CI chạy trước; chuyển "Ready" khi CI xanh ([CI tại máy](./docs/ci.md) §4).
- **Tự review trước**: đọc lại diff, bỏ `console.log`/TODO rác/secret lỡ commit.
- **Không kèm file riêng tư/nội bộ** vào PR gửi upstream.
- Điều kiện merge (branch protection, squash-merge, review) → xem
  [Vận hành ở quy mô lớn](./docs/scaling-and-review.md).

---

## Tài liệu tham khảo

- GitHub Flow — <https://docs.github.com/en/get-started/using-github/github-flow>
- Fork a repo & mở PR từ fork — <https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/fork-a-repo>
- Conventional Commits — <https://www.conventionalcommits.org/>
- Semantic Versioning — <https://semver.org/> · Keep a Changelog — <https://keepachangelog.com/>
- CODEOWNERS — <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Branch protection — <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- Community health files — <https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions>
- opensource.guide — <https://opensource.guide/how-to-contribute/>
- Kubernetes Contributor Guide — <https://www.kubernetes.dev/docs/guide/>
