# Chuẩn CI tại máy

[← Về README](../README.md)

Repo của org **theboysvn** không chạy CI trên máy của GitHub. Mỗi repo có một script chạy đủ cổng của nó trong container
Linux sạch, trên máy của mình: tự động qua runner tự host khi PR có nhãn `full-ci` (§4), hoặc chạy tay. Kết quả được ghi lại:
trong repo khi phát bản, trên PR khi merge, và thành commit status `ci-local` trên GitHub.

> PO chốt 2026-12-06: dùng miễn phí hoàn toàn, mọi repo cùng một cách, kết quả không lệch theo máy dev (Windows hay Mac).
> Cái giá đã nhận: không còn máy thứ ba kiểm hộ. Kết quả là lời khai của máy chạy, nên luôn kèm commit và môi trường để
> người khác chạy lại được. Máy dev cần Docker.
>
> PO chốt 2026-12-15 (thay luật cũ "`.github/workflows/` không có"): lớp kích hoạt full-ci tự động là GitHub Actions trên runner
> tự host hoặc Woodpecker CI (dựng đủ cả hai, mỗi lúc một hệ, chọn bằng biến org `FULL_CI_ENGINE` — PO chốt
> 2026-12-16), cùng gọi một lõi `bin/run-full-ci.sh` của `theboysvn/ci-infra`; logic vẫn ở `ci.sh`.
> Org gói Free không chia biến org cho repo private ⇒ mỗi repo giữ bản sao biến (`sync-repo.sh` chép, `check-repo.sh` kiểm). Đang dùng
> Woodpecker; runner GitHub để dành tới khi tổ chức cần (PO chốt 2026-12-16; loại: tắt runner, để job GitHub treo · nâng gói Team).

## 1. Mỗi repo có gì

| file | bắt buộc khi | việc |
|---|---|---|
| `scripts/ci.sh [<ref>]` | repo có cổng chạy được (type-check · lint · test · build…) | chạy đủ cổng trên **một commit**, trong container |
| `scripts/release.sh <x.y.z>` | repo phát tag | chỉ gắn tag khi `ci.sh` xanh trên đúng commit đó |
| `CI.md` | repo phát tag | lịch sử phát bản, mỗi tag một dòng |
| `scripts/build-image.sh` | repo có ảnh Docker | dựng ảnh: phụ thuộc private tải trên host, `docker build` không mang khoá |
| `.github/workflows/full-ci.yml` | repo chạy full-ci tự động | chép nguyên mẫu `theboysvn/ci-infra` `templates/github-full-ci.yml`; **không** workflow nào khác, **không** job chạy trên máy của GitHub (`ubuntu-latest`…) |
| `.woodpecker/full-ci.yaml` | repo chạy full-ci tự động | chép nguyên mẫu `templates/woodpecker-full-ci.yaml` |
| `.woodpecker/mutate.yaml` | repo có `scripts/mutate.py` (hoặc `scripts/mutate-ci.sh`) | chép nguyên mẫu `templates/woodpecker-mutate.yaml` (nhãn `mutate`, §4) |
| `.woodpecker/image.yaml` | repo có `scripts/build-image.sh` | chép nguyên mẫu `templates/woodpecker-image.yaml` (deployment `environment=image`, §4) |

File kích hoạt luôn trùng mẫu từng byte. Kiểm: `theboysvn/ci-infra` `bin/check-repo.sh <org>/<repo>…` (thoát 0 = đạt);
sửa: `bin/sync-repo.sh <org>/<repo>` (mở PR đưa về đúng mẫu, tạo nhãn, bật repo trong Woodpecker). Đổi mẫu ⇒ chạy lại cả hai
cho mọi repo (PO chốt 2026-12-16).
Repo có công cụ định dạng phủ cả file YAML (vd `prettier .`) ⇒ thêm `.github/workflows/full-ci.yml` và cả thư mục
`.woodpecker/` vào danh sách bỏ qua (`.prettierignore`), đừng định dạng lại: định dạng theo cấu hình của repo làm lệch mẫu
(PO chốt 2026-12-16, secret-web #8; cả thư mục từ 2026-12-17, secret-web #10 đỏ `format` khi thêm `image.yaml`;
loại: sửa mẫu cho hợp prettier — mỗi repo một cấu hình · so mẫu sau khi định dạng — script phụ thuộc node).

## 2. `scripts/ci.sh`

- Lấy mã bằng `git archive <commit>`, không lấy từ cây làm việc, để file chưa commit không lọt vào kết quả.
- Chạy trong container cùng họ với ảnh chạy của repo (vd `node:22-alpine`, `rust:1-alpine`). Store và cache gói giữ trong
  volume Docker đặt tên `<repo>-ci-*`.
- Cổng đỏ **không dừng** cổng sau. Thiếu dòng kết quả của cổng nào (container chết giữa chừng) cũng tính là đỏ.
- Ghi `.ci/<sha>.md` (thư mục `.ci/` nằm trong `.gitignore`) và in ra màn hình:
  - commit (12 ký tự) · thời điểm · ảnh và phiên bản công cụ trong container · bản Docker · hệ điều hành máy chủ;
  - bảng `cổng | kết quả | giây`;
  - số test theo gói hoặc crate;
  - tổng thời gian.
- Thoát `0` khi và chỉ khi mọi cổng xanh.
- Chạy được trên máy chạy từ xa, không ai ngồi trước máy: không hỏi tương tác, không đọc file ngoài repo ngoài `gh` và Docker
  đã đăng nhập. Máy chạy hiện là Mac (macOS), nên:
  - script chạy được bằng **bash 3.2** của macOS lẫn bash của Linux: không mảng kết hợp; mảng có thể rỗng dưới `set -u` viết
    `${a[@]+"${a[@]}"}` (nest-kit 2026-12-16 đỏ trước cổng đầu: `mount[@]: unbound variable`);
  - gói tải trên host rồi container cài offline (`pnpm fetch` + `--offline`) phải gồm bản dựng sẵn cho **Linux arm64 và
    amd64**: container không ép `--platform` thì chạy theo kiến trúc máy (arm64 trên Mac M1); store chỉ khai `cpu: [x64]`
    ⇒ `node:*-alpine` thiếu `@esbuild/linux-arm64` (nest-template 2026-12-16, lockfile vẫn đủ). pnpm: khai
    `supportedArchitectures` (os `linux`, cpu `arm64`/`x64`, libc `musl`) — một khối duy nhất, script nối vào bản tạm thì
    `pnpm-workspace.yaml` không khai lại (trùng khoá ⇒ `duplicated mapping key`).
- Volume build đặt tên `<tên>-ci-target`: lõi `run-full-ci.sh` xoá mọi volume `*-ci-target` sau mỗi lượt để giữ ổ, nên không
  trông vào cache build giữa các lượt (cache gói `<tên>-ci-registry`, `<tên>-ci-tools` được giữ).
- Cổng cần dịch vụ thật (DB hay broker qua testcontainers) hoặc cần trình duyệt: chạy trong `ci.sh`, hoặc ghi rõ trong
  README của repo là cổng đó **không** nằm trong `ci.sh` và phải chạy tay khi nào.

## 3. Commit status `ci-local`

Cuối lượt, `ci.sh` gửi một commit status lên GitHub để PR và danh sách commit hiện ✓ hoặc ✗:

```bash
gh api -X POST "repos/<owner>/<repo>/statuses/<sha>" \
  -f state=success|failure -f context=ci-local \
  -f description="<xanh|đỏ> · <ảnh> · <hệ điều hành máy chủ> · <tổng> s"
```

- Chỉ gửi khi commit đã có trên remote và `gh` đã đăng nhập. Không đủ điều kiện thì in lý do bỏ qua, mã thoát không đổi.
- `context` luôn là `ci-local`, để repo nào cũng đọc một kiểu.
- Status chỉ là dấu hiệu nhanh. Bằng chứng là bản tóm tắt ở §4 và §5.
- Gói GitHub cho phép branch protection thì đặt `ci-local` làm required status check.

## 4. Merge một PR

1. Chạy `scripts/ci.sh <commit đầu nhánh>`. Script tự gửi status (§3).
2. Dán bản tóm tắt làm comment PR: `gh pr comment <số> -F .ci/<sha>.md`.

   Repo có `full-ci.yml` (§1): gắn nhãn `full-ci` thay cho bước 1–2. Máy chạy tự host chạy `ci.sh` trên commit đầu nhánh, gửi status,
   bình luận bản tóm tắt rồi bỏ nhãn; đẩy thêm commit khi nhãn còn thì chạy lại. Xem kết quả: `gh pr checks <số>`.
3. Merge khi comment **xanh trên đúng commit đầu nhánh**. Đẩy thêm commit thì chạy lại.

Repo chưa có `ci.sh` (đang bị tách, sắp archive…): chạy tại máy các cổng ghi trong README hoặc `CLAUDE.md` của repo, rồi
dán kết quả theo cùng khuôn (commit · môi trường · từng cổng · số test).

### Ai quyết, ai chạy

> PO chốt 2026-12-16: phiên làm việc (người hay AI) là bên **chỉ định** chạy full-ci — chạy khi nào, trên ref nào, đọc kết quả
> rồi tự xử lý; máy chạy chỉ **đáp ứng** theo sức của nó (mỗi lúc mấy lượt do máy quyết, phần thừa xếp hàng). Máy chạy chính là
> Mac; VPS không chạy (đo 2026-12-16: ổ trống 21 GB < ngưỡng 25 GB của lõi, RAM trống 3 GB, đang chạy dịch vụ thật). Máy đang
> code cũng nhận được việc khi phiên chỉ định đích danh. Mỗi máy dựng từ một file cấu hình (`ci-infra` `bin/setup-machine.sh`),
> chủ máy giữ file đó; người khác muốn máy chạy ở đâu là việc của họ.

Phiên không chạy `ci.sh` trên máy mình. Chỉ cần `gh`:

- có PR: `gh pr edit <pr> --add-label full-ci`;
- không có PR (chạy một nhánh hoặc sha): tạo deployment `environment=full-ci`
  (`{"ref":"<nhánh|sha>","environment":"full-ci","auto_merge":false,"required_contexts":[],"transient_environment":true}`
  gửi tới `gh api repos/<o>/<r>/deployments --input -`); thêm `"task":"<máy>"` để chỉ máy đó chạy;
- repo không bật full-ci (repo của tổ chức khác, repo chưa cấu hình): `ci-infra` `bin/run-local.sh <thư mục repo>` chạy ngay trên
  máy đang code, không đụng cấu hình GitHub hay Woodpecker của repo đó (repo chưa có `ci.sh`: `FULL_CI_SCRIPT=<ci.sh để ngoài>`);
- kết quả: status `ci-local` của sha, cộng một bình luận (lên PR, hoặc lên commit khi không có PR) gồm bảng cổng và, khi đỏ,
  80 dòng cuối của log.
- sha đã có status `ci-local` xanh thì máy chạy không chạy lại (gắn lại nhãn, gắn hai nhãn một lúc, deployment trùng): PR chỉ nhận
  một dòng "đã XANH ở lượt trước" và được bỏ nhãn; sha đỏ vẫn chạy lại. Cần chạy lại sha đã xanh ⇒ `run-local.sh` (PO chốt 2026-12-16).
- status `ci/woodpecker/…` `pending` = lượt đang chờ hàng; đừng gắn lại nhãn (sinh lượt trùng). Xem hàng: `woodpecker-cli pipeline queue`.

Việc ngoài `ci.sh` cũng đi máy chạy, mỗi việc một pipeline, cùng lõi và hàng với full-ci (PO chốt 2026-12-17; loại: nhãn `t2` +
phiên trạm chạy tay — PR chờ không ai chạy · gộp vào `ci.sh` — mỗi lượt chậm, ca cấy lỗi đổi theo PR). Không dùng chữ "T2":

- **cấy lỗi + cổng riêng** (`mutate`): khối ```` ```json mutate-cases ```` trong mô tả hoặc bình luận PR, rồi gắn nhãn `mutate`.
  Chạy khi `ci-local` của sha đã xanh; gắn cùng `full-ci` được (full-ci xong thì việc này tự chạy). Bình luận bảng ca, bỏ nhãn;
  xanh chỉ khi mọi ca đỏ. Cổng riêng của repo đặt trong `scripts/mutate-ci.sh <file ca>`.
- **image deploy** (`image`): deployment `environment=image` ở sha cần dựng ⇒ dựng amd64 tag `main-<sha7>`, nạp lên rig, bình luận
  ID image lên commit. Chỉ tạo khi lượt lên server đã được duyệt; không đổi service đang chạy.
- Woodpecker đọc cấu hình ở chính sha được chạy: nhánh hoặc sha chưa có file kích hoạt thì không máy nào nhận ⇒ gộp nhánh chính
  vào nhánh, hoặc chọn sha đã có file.

Mọi đường trên cùng một máy (runner GitHub, agent Woodpecker, `run-local.sh`) xếp hàng chung theo số chỗ của máy
(`FULL_CI_SLOTS`). Dữ liệu trên server Woodpecker: ai xem pipeline nào theo quyền GitHub của repo; pipeline và log cũ hơn 7 ngày
bị xoá hằng ngày, vì code đã nằm trên GitHub (PO chốt 2026-12-16).

## 5. Phát bản

Chạy `scripts/release.sh <x.y.z>` từ gốc repo:

1. Cây sạch, `HEAD` = `origin/main`, tag chưa có.
2. `ci.sh HEAD` phải xanh, đỏ thì dừng.
3. Thêm một dòng vào `CI.md`: `| tag | commit đã kiểm | ngày | môi trường | test | tổng |`, commit trên `main`.
4. Gắn tag có chú thích, message là bản tóm tắt CI (`git tag --cleanup=verbatim -F -` để giữ các dòng bắt đầu bằng `#`).
   Xem lại bằng `git tag -n99 <tag>`.
5. Repo phát kèm artefact (vd `dist/` của kit Node): lấy từ **chính lượt CI đó** trong container, không dựng lại trên máy.
6. Script không tự push, chỉ in lệnh push ở cuối.

## 6. Liên quan

- [README §4](../README.md) "chuyển Ready khi CI xanh" và [scaling-and-review](./scaling-and-review.md) "required status
  checks": ở repo theo chuẩn này, "CI xanh" nghĩa là comment §4 xanh trên commit đầu nhánh, kèm status `ci-local` ✓.
- Mẫu đầy đủ: `theboysvn/nest-kit` (`scripts/ci.sh` · `scripts/release.sh` · `CI.md`, tag `v0.1.0`).
