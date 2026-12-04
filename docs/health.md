# Chuẩn health check

[← Về README](../README.md)

Mọi API của nhóm có cùng hai route health, để healthcheck của container và Gatus (báo dịch vụ chết) gọi một kiểu ở mọi service,
không phải đọc mã từng service. Thư viện làm sẵn: `rust-kit` (`kit::serve::health`, **chưa có** ở 2026-12-04).

> **Đề xuất, chờ PO duyệt** (`rust-kit` `docs/plan/serve-health.md` §1, 2026-12-04). PR này merge = PO duyệt bản này. Chỗ ghi
> **chờ PO** là điểm còn mở trong đề xuất.

## 1. Hai route

| route | trả lời | gọi phụ thuộc | dùng cho |
|---|---|---|---|
| `GET /health/live` | `200` khi tiến trình còn phục vụ được HTTP | **không bao giờ** | healthcheck của container (Docker): chỉ hỏi "tiến trình còn sống không" |
| `GET /health/ready` | `200` khi mọi check được · `503` khi **một** check lỗi hoặc quá hạn | có: từng phụ thuộc (DB, kho secret, IdP…) | Gatus, bên định tuyến: service đã phục vụ được chưa — **chờ PO** chia Docker → `live`, Gatus → `ready` (mục 4) |

- `live` không gọi check nào: phụ thuộc hỏng không được làm container bị coi là chết (khởi động lại không chữa được DB hỏng).
- Hai route **không cần JWT** và **nằm ngoài OpenAPI** (không phải API nghiệp vụ).
- Route health riêng của một service (vd `/health/config` của `iam-api`) được phép, ngoài chuẩn này.

## 2. `/health/ready`

- Mỗi check là một hàm có **tên** do service đặt, cố định (vd `db`, `openbao`). Các check chạy **song song**, chung **một hạn giờ**
  (đề xuất `2 s` — **chờ PO**). Quá hạn tính như lỗi.
- Thân liệt kê tên từng check và kết quả `ok`/`fail`. **Không** lộ host, câu lỗi của check, giá trị cấu hình. Chi tiết lỗi vào
  log của service.

Ví dụ (hình dạng thân — **chờ PO**, mục 4):

```json
{ "checks": { "db": "ok", "openbao": "fail" } }
```

## 3. Log

- Không ghi dòng truy cập cho `/health/*` khi `200` (đỡ ồn log) — **chờ PO**.

## 4. Chờ PO

| # | điểm | đề xuất |
|---|---|---|
| 1 | Hạn giờ chung của các check ở `ready` | `2 s` |
| 2 | Bỏ dòng truy cập của `/health/*` khi `200` | bỏ |
| 3 | Healthcheck Docker gọi route nào, Gatus gọi route nào | Docker → `live` (như đề xuất gốc), Gatus → `ready`. Hiện `secret-api` cho Docker gọi `ready` |
| 4 | Thân `503` của `ready`: [chuẩn thân lỗi](./errors.md) §1 bắt mọi response ≥ 400 là `application/problem+json` | `503` là thân lỗi `about:blank` kèm trường mở rộng `checks`; `200` là `application/json` `{ "checks": … }` |

## 5. Hiện trạng (đọc mã 2026-12-04, nhánh `feat/problem-kit-v0.8`)

| service | route | lệch chuẩn |
|---|---|---|
| `iam-api` | `/health` (trả `ok`, không gọi phụ thuộc) · `/health/config` | chưa có `/health/live`, `/health/ready` |
| `secret-api` | `/health/live` · `/health/ready` (ping sổ app + lượt đồng bộ kho; lỗi ⇒ `503` thân lỗi `about:blank`, không liệt kê check) | thân `503` không liệt kê check; hai route nằm trong OpenAPI; lệnh `secret-api healthcheck` (healthcheck container) gọi `ready` |

---

[← Về README](../README.md) · [Chuẩn thân lỗi →](./errors.md)
