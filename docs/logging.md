# Chuẩn log & dấu vân tay lỗi

[← Về README](../README.md)

Mọi dịch vụ của nhóm ghi log theo một khuôn, để một bộ gom (VictoriaLogs) gom lỗi giống nhau thành một nhóm và agent
`/triage` biến mỗi nhóm thành một issue ([mẫu issue](./auto-triage-issue.md)). Thư viện làm sẵn phần này — người viết
log không phải nhớ: `rust-kit` (`kit::telemetry`) cho Rust, `nest-kit` (module pino thuần) cho Node.

> **Trạng thái 2026-12-01: NHÁP.** Mục 1–2 là chuẩn; các chỗ còn hở ở [mục 3](#3-chỗ-còn-hở--chờ-po-chốt) chờ PO chọn.
> Bộ test [`testdata/fingerprint.json`](../testdata/fingerprint.json) đang theo phương án khuyến nghị của E1, E2, E3,
> E10. PO chọn khác ⇒ sửa luật ở đây + `tools/fingerprint.mjs`, sinh lại bộ test, báo `rust-kit` và `nest-kit`.

## 1. Một dòng log

Một dòng = một bản ghi JSON trên stdout, hoặc một bản ghi OTLP. Tên trường theo
[OpenTelemetry semantic conventions](https://opentelemetry.io/docs/specs/semconv/) để Rust (`tracing`) và Node
(`pino`) ra cùng một thứ.

| trường | bắt buộc | luật |
|---|---|---|
| `service.name` | ✔ | `iam-api`, `harvester-api` — khoá định tuyến sang repo |
| `service.version` | ✔ | `0.2.16` — biết lỗi mới xuất hiện từ bản nào |
| `deployment.environment` | ✔ | `demo` · `prod` · `dev` (tên trường: xem E11) |
| `severity_text` | ✔ | `TRACE` `DEBUG` `INFO` `WARN` `ERROR` `FATAL`; chỉ `ERROR`, `FATAL` vào phân loại, `WARN` chỉ đếm |
| `body` | ✔ | câu người đọc được, **không ghép giá trị vào giữa câu** — giá trị để ở trường riêng |
| `trace_id`, `span_id` | khi có | nối với request |
| `exception.type` | khi lỗi | tên kiểu lỗi: `sqlx::Error`, `QueryFailedError` |
| `exception.message` | khi lỗi | thông điệp của lỗi |
| `exception.stacktrace` | khi lỗi | chỉ khung của mình, tối đa 30 khung |
| `error.fingerprint` | khi lỗi | [mục 2](#2-dấu-vân-tay-lỗi); thư viện tính sẵn (trường riêng của nhóm, không có trong semconv) |
| `data.class` | ✔ | `app` (log kỹ thuật) · `personal` (telemetry máy nhân viên); thiếu ⇒ coi là `personal` (trường riêng của nhóm) |
| `enduser.id` | khi cần | **băm** HMAC, khoá riêng từng dịch vụ — không bao giờ email/tên thô |

**Một lỗi = một dòng mức lỗi** (đề xuất, chờ E8): dòng truy cập của request lỗi ghi `WARN`, chỉ chỗ bắt lỗi ghi `ERROR`.

**Cấm trong log:** mật khẩu, token, cookie, header `authorization`, nội dung tệp người dùng, email/điện thoại thô. Thư
viện che theo tên trường (pino `redact`, layer của `tracing`) — không trông vào người viết log nhớ. Email nằm trong
câu chữ thì che theo tên trường không với tới: xem E5.

**Đường gửi:**

- OTLP: `POST /insert/opentelemetry/v1/logs`, **chỉ OTLP/HTTP protobuf** — VictoriaLogs `v1.53.0` trả 400 với OTLP
  JSON (đo 2026-12-01, phiên `docker-container`). `service.*`, `deployment.*` là resource attribute; `severity_text`,
  `body`, `trace_id`, `span_id` là trường gốc của bản ghi; còn lại là attribute.
- JSON stdout: bộ gom đẩy vào `/insert/jsonline` với `_msg_field=body`, `_time_field=` trường thời gian (E7),
  `_stream_fields=service.name,deployment.environment`. 🟡 Chưa đo tên trường VictoriaLogs lưu ra ở cả hai đường —
  bước `rust-kit` gửi một bản ghi thật rồi ghi lại vào đây.

## 2. Dấu vân tay lỗi

```
error.fingerprint = hex thường, 16 ký tự đầu của
  sha256_utf8( service.name + "\n" + exception.type + "\n" + mẫu_câu + "\n" + khung_đầu )
```

Thiếu `exception.type` hay khung ⇒ chuỗi rỗng ở chỗ đó (giữ nguyên dấu `\n`). Thư viện tính lúc ghi; bản ghi thiếu
⇒ server tính lại cùng cách lúc gom. Bản tham chiếu: [`tools/fingerprint.mjs`](../tools/fingerprint.mjs).

### 2.1 Mẫu câu

Đầu vào = `exception.message`, rỗng/thiếu thì `body`. Bỏ khoảng trắng hai đầu, lấy **dòng đầu**, bỏ `\r`, rồi thay
**theo đúng thứ tự** (mỗi bước thay hết mọi chỗ khớp, trái sang phải, không chồng):

| # | khớp (regex) | thành |
|---|---|---|
| 1 | `"[^"]*"` · `'[^']*'` · `` `[^`]*` `` (một biểu thức `\|`) | `<s>` |
| 2 | `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}` | `<email>` |
| 3 | UUID `[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}` | `<id>` |
| 4 | `(?:::ffff:)?[0-9]{1,3}(?:\.[0-9]{1,3}){3}(?::[0-9]{1,5})?` | `<ip>` |
| 5 | `[0-9a-fA-F]{16,}` | `<id>` |
| 6 | `0[xX][0-9a-fA-F]+` | `<n>` |
| 7 | `[0-9]+(?:\.[0-9]+)?` | `<n>` |

Cuối cùng gộp chuỗi `[ \t]+` thành một dấu cách, bỏ khoảng trắng hai đầu. Không cắt độ dài.

- Regex chỉ dùng lớp ASCII viết tường minh — **cấm `\d` `\w` `\b` `\s` và lookaround**: Rust `regex` hiểu chúng theo
  Unicode (và không có lookaround), JS thì không ⇒ hai bên ra khác dấu.
- Chấp nhận có chủ ý: `user42` ⇒ `user<n>`; `can't … user's` ⇒ phần giữa hai nháy đơn thành `<s>`; nháy cong `“”`
  không tính là chuỗi; IPv6 thường (ngoài dạng `::ffff:` của Node) chưa che.

### 2.2 Khung đầu của mình

Khung đầu tiên thuộc mã của mình, **không số dòng** (sửa dòng khác không đổi dấu).

| ngôn ngữ | đầu vào | khung của mình | ra |
|---|---|---|---|
| Node | dòng `at …` của `err.stack`, đã qua source map (E1) | tệp nằm dưới thư mục gốc dịch vụ, không chứa `/node_modules/`; bỏ `file://`, `async `, `new ` | `src/users/users.service.ts::UsersService.create`; không tên hàm ⇒ `<anonymous>` |
| Rust | ký hiệu trong backtrace (E10) | ký hiệu (bỏ các `<` đầu) bắt đầu bằng `<crate>::` của dịch vụ hoặc `kit::` (E2) | ký hiệu bỏ hậu tố `::h<16 hex>` và mọi `::{{closure}}`: `iam_api::routes::users::create` |

### 2.3 Bộ test chung

[`testdata/fingerprint.json`](../testdata/fingerprint.json) có ba phần — `pattern` (câu ⇒ mẫu), `frame` (stack ⇒
khung), `fingerprint` (bản ghi ⇒ dấu); mỗi ca có `name`, đầu vào, `out` mong đợi. Thư viện nào tính dấu cũng phải chạy
hết bộ này trong test của mình (`cargo test` ở `rust-kit`, test của `nest-kit`) và ra đúng từng `out`.

```bash
node tools/fingerprint.mjs            # bản tham chiếu tự kiểm: in "34/34 ca đúng" (2026-12-01)
node tools/fingerprint.mjs --update   # chỉ khi luật đổi có PO chốt — rồi báo các thư viện
```

Thêm ca: thêm dòng với `"out": ""`, chạy `--update`, **đọc lại từng `out` bằng mắt** trước khi commit (bản tham
chiếu sai thì bộ test sai theo).

## 3. Chỗ còn hở — chờ PO chốt

Nguồn: spec `triage-loi` §10 của `bmp-hub` + số đo phiên `fullstack-ts` 2026-12-01 (app Fastify dùng `nest-kit`, một
route ném 500 ⇒ **2 dòng** mức lỗi, 0/6 trường bắt buộc, email thô trong câu lỗi). Phương án đầu mỗi dòng là khuyến
nghị. PO chốt ⇒ ghi kết luận vào mục 1–2 kèm ngày, xoá dòng ở đây.

| # | câu hỏi | phương án (giá) |
|---|---|---|
| E1 | Khung JS lấy đường nào? | **a.** Qua source map ⇒ `src/x.ts` (giá: bật `--enable-source-maps`, stack chậm hơn khi ném lỗi; quên bật ⇒ dấu khác) · **b.** Đường `dist/x.js` (giá: đổi cách build/bundle là đổi mọi dấu) · **c.** Chỉ tên hàm, bỏ tệp (giá: hai hàm cùng tên khác tệp gộp nhầm) |
| E2 | Khung trong mã kit tính thế nào? | **a.** Kit tính là của mình; khung đầu là `kit::` ⇒ định tuyến về repo kit (giá: dịch vụ dùng sai kit cũng về repo kit, người kit chuyển lại) · **b.** Bỏ qua khung kit, luôn về repo dịch vụ (giá: lỗi thật của kit rải ở nhiều repo, gom tay) |
| E3 | Ký tự nối, mã hoá, thứ tự thay | **a.** Như mục 2: nối `\n`, UTF-8, thay nháy ⇒ email ⇒ UUID ⇒ IP ⇒ hex ⇒ số (giá: email trong nháy thành `<s>`, không thành `<email>` — vẫn che) · **b.** Thay email trước nháy (giá: `'a@b.vn'` ra `'<email>'`, khác dấu với chuỗi nháy khác cùng chỗ) |
| E4 | Khoá JSON phẳng có dấu chấm hay lồng nhau? | **a.** Phẳng `{"service.name": …}` — trùng tên OTLP và tên trường VictoriaLogs (giá: `jq` phải viết `."service.name"`) · **b.** Lồng `{"service":{"name":…}}` (giá: 🟡 VictoriaLogs làm phẳng khi nạp, chưa đo; pino/tracing cấu hình khác nhau) |
| E5 | Email/điện thoại nằm trong câu chữ | **a.** Thư viện che theo mẫu (luật bước 2 mục 2.1 + điện thoại `(\+84\|0)[0-9]{9,10}`) ở `body`, `exception.message`, `exception.stacktrace` lúc ghi; server che lần hai (giá: dev mất email khi gỡ lỗi, dùng `enduser.id`) · **b.** Chỉ server che trước khi đưa agent (giá: email thô nằm trong VictoriaLogs 30 ngày — dữ liệu cá nhân) |
| E6 | IP, user-agent ở dòng request | **a.** Cắt IPv4 về `/24` (`1.2.3.0`), giữ user-agent, `data.class=app` (giá: không lần được đúng một máy) · **b.** Giữ nguyên, coi là `app` (giá: IP là dữ liệu cá nhân, phải ghi vào DPIA) · **c.** Bỏ cả hai (giá: mất dấu khi bị dò/quét) |
| E7 | Tên + dạng trường thời gian (JSON stdout) | **a.** `timestamp`, RFC 3339 UTC, ≥ mili giây (`2026-12-01T05:12:33.123Z`) (giá: pino phải đặt `timestamp` riêng, mặc định là `time` số ms) · **b.** `time` số mili giây epoch — mặc định pino (giá: Rust phải làm theo; không đọc được bằng mắt) · **c.** `_time` — tên gốc VictoriaLogs (giá: dính chặt vào một kho). Gửi OTLP thì không phải chọn: thời gian là trường gốc |
| E8 | Một lỗi ra mấy dòng mức lỗi? | **a.** Đúng một `ERROR` ở chỗ bắt lỗi; dòng truy cập 5xx ghi `WARN` (pino-http `customLogLevel`, tower-http `on_failure`) (giá: đếm "lỗi dồn" chỉ thấy `ERROR`, lỗi không qua chỗ bắt lỗi thì chỉ còn `WARN`) · **b.** Dòng truy cập `ERROR`, chỗ bắt lỗi gắn stack vào dòng đó (giá: phải chuyển lỗi qua request, khó ở Rust) · **c.** Giữ cả hai, server bỏ trùng theo `trace_id` (giá: thêm logic gom, dòng không có `trace_id` vẫn đếm đôi) |
| E9 | Tiêu đề issue tự động | **a.** `bug(<service>): <mẫu câu>` như spec triage §8 (giá: lệch chuẩn `[Bug] …` ở README §3 — ghi ngoại lệ cho issue máy tạo) · **b.** `[Bug] <service>: <mẫu câu>` theo README (giá: lệch spec triage, phải sửa spec) |
| E10 | Khung Rust lấy từ đâu? (kit hiện chưa có chỗ ghi lỗi tập trung — đo 2026-12-01) | **a.** Backtrace lúc tạo lỗi (`Backtrace::force_capture`), ra `module::hàm` đúng spec (giá: tốn CPU mỗi lỗi; bản release không được `strip` ký hiệu) · **b.** Chỗ tạo lỗi qua `#[track_caller]` ⇒ đường tệp, không tên hàm (giá: thô hơn; 🟡 chưa thử `?` có giữ vị trí qua `From`) · **c.** `module_path` của dòng `error!` (giá: rẻ nhất, nhưng nếu ghi lỗi ở một chỗ chung thì mọi lỗi cùng một khung) |
| E11 | Semconv đã đổi tên một số trường | **a.** Giữ `deployment.environment`, `enduser.id` như spec (giá: lệch semconv mới, 🟡 chưa kiểm bản nào đổi) · **b.** Theo semconv mới: `deployment.environment.name`, `user.id` (giá: sửa spec triage + LogsQL đã viết) |

---

[← Về README](../README.md) · [Mẫu issue tự động →](./auto-triage-issue.md)
