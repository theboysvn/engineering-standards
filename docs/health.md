# Chuẩn health check

[← Về README](../README.md)

Mọi API của nhóm có cùng hai route health, để healthcheck của container và Gatus (báo dịch vụ chết) gọi một kiểu ở mọi service,
không phải đọc mã từng service. Thư viện làm sẵn: `rust-kit` (`kit::serve::health`, **chưa có** ở 2026-12-04).

> PO chốt 2026-12-04: Docker gọi `live`, Gatus gọi `ready`; thân `503` của `ready` là thân lỗi kèm `checks`. Hạn giờ `2 s` và luật
> dòng truy cập (mục 3) là đề xuất của `rust-kit` `docs/plan/serve-health.md` §1: PR này merge = PO duyệt hai điểm đó.

## 1. Hai route

| route | trả lời | gọi phụ thuộc | dùng cho |
|---|---|---|---|
| `GET /health/live` | `200` khi tiến trình còn phục vụ được HTTP | **không bao giờ** | healthcheck của container (Docker) — **chỉ** route này: hỏi "tiến trình còn sống không" |
| `GET /health/ready` | `200` khi mọi check được · `503` khi **một** check lỗi hoặc quá hạn | có: từng phụ thuộc (DB, kho secret, IdP…) | Gatus (báo dịch vụ chết), bên định tuyến: service đã phục vụ được chưa |

- `live` không gọi check nào: phụ thuộc hỏng không được làm container bị coi là chết (khởi động lại không chữa được DB hỏng).
- Hai route **không cần JWT** và **nằm ngoài OpenAPI** (không phải API nghiệp vụ).
- Route health riêng của một service (vd `/health/config` của `iam-api`) được phép, ngoài chuẩn này.

## 2. `/health/ready`

- Mỗi check là một hàm có **tên** do service đặt, cố định (vd `db`, `openbao`). Các check chạy **song song**, chung **một hạn giờ**
  `2 s`. Quá hạn tính như lỗi.
- Thân liệt kê tên từng check và kết quả `ok`/`fail`. **Không** lộ host, câu lỗi của check, giá trị cấu hình. Chi tiết lỗi vào
  log của service.

- `200` ⇒ `application/json`:

```json
{ "checks": { "db": "ok", "openbao": "ok" } }
```

- `503` ⇒ [thân lỗi](./errors.md) §1 (`application/problem+json`, `type` `about:blank`, không `errorCode`), `checks` là
  [trường mở rộng](./errors.md):

```json
{
  "type": "about:blank",
  "title": "Service Unavailable",
  "status": 503,
  "detail": "Dịch vụ chưa sẵn sàng: một phụ thuộc không trả lời. Thử lại sau ít giây.",
  "requestId": "3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b",
  "checks": { "db": "ok", "openbao": "fail" }
}
```

## 3. Log

- `/health/*` trả `200` ⇒ **không** ghi dòng truy cập (Docker gọi `live` vài giây một lần, ghi ra chỉ thêm ồn).
- Trả khác `200` ⇒ ghi dòng truy cập như mọi request. Check hỏng ghi thêm một dòng `WARN` mang tên check và nguyên đối tượng lỗi.

## 4. Hiện trạng (đọc mã 2026-12-04, nhánh `feat/problem-kit-v0.8`)

| service | route | lệch chuẩn |
|---|---|---|
| `iam-api` | `/health` (trả `ok`, không gọi phụ thuộc) · `/health/config` | chưa có `/health/live`, `/health/ready` |
| `secret-api` | `/health/live` · `/health/ready` (ping sổ app + lượt đồng bộ kho; lỗi ⇒ `503` thân lỗi `about:blank`, không liệt kê check) | thân `503` không liệt kê check; hai route nằm trong OpenAPI; lệnh `secret-api healthcheck` (healthcheck container) gọi `ready` ⇒ phải đổi sang `live` |

---

[← Về README](../README.md) · [Chuẩn thân lỗi →](./errors.md)
