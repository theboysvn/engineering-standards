# Chuẩn metric

[← Về README](../README.md)

Mọi API của nhóm xuất metric HTTP cùng tên, cùng nhãn, để một bảng điều khiển và một luật báo động dùng được cho mọi service.
Thư viện làm sẵn: `rust-kit` (`kit::telemetry`, middleware request + `Config::with_otlp_metrics`, từ `v0.11.0` 2026-12-05).

> PO chốt 2026-12-04 (`rust-kit` `docs/plan/telemetry-metrics-traces.md` §1 D1): `error.type` theo semconv, trần 1000 chuỗi thời
> gian mỗi metric (mục 4). Tên theo [OpenTelemetry semantic conventions](https://opentelemetry.io/docs/specs/semconv/http/http-metrics/)
> **v1.45.0** (cùng bản với [chuẩn log](./logging.md)). **Chỉ metric:** trace chưa xuất (PO chọn 2026-12-04, Q-M1) — chuẩn trace
> viết khi PO mở lại.

## 1. Metric HTTP phía server

| metric | loại | đơn vị | đo gì |
|---|---|---|---|
| `http.server.request.duration` | histogram | `s` (giây, số thực) | thời gian xử lý một request |
| `http.server.active_requests` | up-down counter | `{request}` | số request đang chạy |

- Bucket của `http.server.request.duration` theo gợi ý của semconv: `0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1,
  2.5, 5, 7.5, 10`.
- `http.server.active_requests` ở semconv v1.45.0 còn mức Development (tên có thể đổi ở bản sau); `http.server.request.duration`
  là Stable.
- `service.name`, `service.version`, `deployment.environment.name` là resource attribute, như [chuẩn log](./logging.md) §1.4 —
  không lặp lại thành nhãn.

## 2. Nhãn

**Chỉ dùng nhãn trong bảng.** Mỗi nhãn có tập giá trị nhỏ, cố định; nhãn không có trong bảng là cấm.

| nhãn | metric | luật |
|---|---|---|
| `http.request.method` | cả hai | `GET`, `POST`… Method ngoài RFC 9110 (+ `PATCH`, `QUERY`) ⇒ `_OTHER` |
| `url.scheme` | cả hai | `http` / `https` |
| `http.route` | `duration` | **route mẫu** của framework (`/users/{id}`), không bao giờ URL thô. Request không khớp route nào (vd `404` của router) ⇒ **bỏ** nhãn, không thay bằng đường dẫn |
| `http.response.status_code` | `duration` | khi đã gửi status |
| `error.type` | `duration` | theo semconv: status `≥ 500` ⇒ status dạng chuỗi (`"503"`); lỗi trước khi gửi được status ⇒ tên ngắn, tập cố định của thư viện (vd `timeout`). `4xx` **không** gắn nhãn này (lỗi phía client, không phải lỗi server). `errorCode` ở lại log, không vào metric |
| `network.protocol.version` | `duration` | `1.1`, `2` |

Cấm làm nhãn (dữ liệu cá nhân, hoặc tập giá trị không chặn được):

- `url.path`, `url.full`, `url.query` — URL thô mang id, email, token trong query.
- `client.address`, `user_agent.original`, `user.id` — dữ liệu cá nhân (chuẩn log giữ chúng ở dòng truy cập, metric thì không).
- `request.id`, `trace_id`, `span_id` — mỗi request một giá trị.
- `server.address`, `server.port` (Opt-In ở semconv) — không bật.
- Mọi giá trị lấy từ thân, header hay query của request.

## 3. Xuất

- Xuất bằng **OTLP/HTTP protobuf** về VictoriaMetrics, đường nhận `<VictoriaMetrics>/opentelemetry/v1/metrics`, temporality
  **cumulative**, gửi mỗi 30 s.
- Đo 2026-12-05 (`rust-kit` plan M2, container `victoriametrics/victoria-metrics:v1.152.0`, cờ mặc định): nhận protobuf, **không**
  nhận JSON (`400`); tên metric và nhãn giữ dấu chấm (`http.server.request.duration_count`, `service.name`), VictoriaMetrics thêm
  nhãn `scope.name`. 🟡 Chưa kiểm bản VictoriaMetrics đang chạy trên server.

## 4. Trần cardinality

- **Tối đa 1000 chuỗi thời gian mỗi metric mỗi instance** (PO chốt 2026-12-04). Thư viện đặt trần này trong SDK (cardinality
  limit của OpenTelemetry); vượt trần ⇒ điểm dữ liệu dồn vào một chuỗi `otel.metric.overflow=true`, không tạo chuỗi mới.
- Có chuỗi `otel.metric.overflow` ⇒ là lỗi cấu hình nhãn (thường là route không phải route mẫu), sửa ở service, không nâng trần.
- Ước lượng số chuỗi: số route mẫu × method × status thực gặp.

---

[← Về README](../README.md) · [Chuẩn log →](./logging.md)
