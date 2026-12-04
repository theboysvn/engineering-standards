# Chuẩn metric

[← Về README](../README.md)

Mọi API của nhóm xuất metric HTTP cùng tên, cùng nhãn, để một bảng điều khiển và một luật báo động dùng được cho mọi service.
Thư viện làm sẵn: `rust-kit` (`kit::telemetry`, middleware request, **chưa có** ở 2026-12-04).

> **Đề xuất, chờ PO duyệt** (`rust-kit` `docs/plan/telemetry-metrics-traces.md` §1 D1, 2026-12-04). PR này merge = PO duyệt bản này.
> Chỗ ghi **chờ PO** là điểm còn mở. Tên theo [OpenTelemetry semantic conventions](https://opentelemetry.io/docs/specs/semconv/http/http-metrics/)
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
| `error.type` | `duration` | khi request lỗi; giá trị **chờ PO** (mục 4) |
| `network.protocol.version` | `duration` | `1.1`, `2` |

Cấm làm nhãn (dữ liệu cá nhân, hoặc tập giá trị không chặn được):

- `url.path`, `url.full`, `url.query` — URL thô mang id, email, token trong query.
- `client.address`, `user_agent.original`, `user.id` — dữ liệu cá nhân (chuẩn log giữ chúng ở dòng truy cập, metric thì không).
- `request.id`, `trace_id`, `span_id` — mỗi request một giá trị.
- `server.address`, `server.port` (Opt-In ở semconv) — không bật.
- Mọi giá trị lấy từ thân, header hay query của request.

## 3. Xuất

- Xuất bằng **OTLP** về VictoriaMetrics. 🟡 Chưa kiểm bản VictoriaMetrics đang chạy có nhận OTLP không, đường nhận, giao thức
  (protobuf/JSON) và kiểu cộng dồn (temporality) — ghi vào đây kèm ngày đo khi kit đo thật (plan M2).

## 4. Chờ PO

| # | điểm | phương án |
|---|---|---|
| 1 | Trần cardinality: số chuỗi thời gian tối đa mỗi metric mỗi service | plan chưa có số |
| 2 | Giá trị `error.type` | (a) theo semconv: status dạng chuỗi (`"503"`), lỗi trước khi có status ⇒ tên kiểu lỗi · (b) `errorCode` của thân lỗi khi có (tập hữu hạn trong [sổ mã](../errors/codes.json), khớp `error.type` của dòng truy cập ở [chuẩn log](./logging.md) §1.1), không có mã thì như (a) |

---

[← Về README](../README.md) · [Chuẩn log →](./logging.md)
