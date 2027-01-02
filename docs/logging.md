# Chuẩn log & dấu vân tay lỗi

[← Về README](../README.md)

Mọi dịch vụ của nhóm ghi log theo một khuôn, để một bộ gom (VictoriaLogs) gom lỗi giống nhau thành một nhóm và agent
`/triage` biến mỗi nhóm thành một issue ([mẫu issue](./auto-triage-issue.md)). Thư viện làm sẵn phần này — người viết
log không phải nhớ: `rust-kit` (`kit::telemetry`) cho Rust, `nest-kit` (module pino thuần) cho Node.

> **PO chốt 2026-12-01** (chỗ hở E1–E11 của spec `triage-loi` §10 bên `bmp-hub`, kèm số đo; thay bản nháp cùng ngày). Tên trường theo
> [OpenTelemetry semantic conventions](https://opentelemetry.io/docs/specs/semconv/) **v1.45.0**.

## 1. Một dòng log

Một dòng = một bản ghi JSON trên stdout, hoặc một bản ghi OTLP.

### 1.1 Trường

| trường | bắt buộc | luật |
|---|---|---|
| `timestamp` | ✔ (JSON) | RFC 3339, UTC, đúng mili giây: `2026-12-01T05:12:33.123Z`. Gửi OTLP thì là trường thời gian gốc của bản ghi |
| `service.name` | ✔ | `iam-api`, `harvester-api` — khoá định tuyến sang repo |
| `service.version` | ✔ | `0.2.16` — biết lỗi mới xuất hiện từ bản nào |
| `deployment.environment.name` | ✔ | `demo` · `prod` · `dev` |
| `severity_text` | ✔ | `TRACE` `DEBUG` `INFO` `WARN` `ERROR` `FATAL`. Phân loại và báo động **không** lọc theo mức (mục 1.2) |
| `body` | ✔ | câu người đọc được; giá trị để ở trường riêng, đừng ghép vào giữa câu |
| `data.class` | ✔ | `app` (log kỹ thuật) · `personal` (telemetry máy nhân viên); thiếu ⇒ coi là `personal` (trường riêng của nhóm) |
| `trace_id`, `span_id` | khi có | nối với request |
| `request.id` | khi trong request | id của request, có trên cả dòng truy cập lẫn bản ghi lỗi của request đó — nối hai thứ khi không bật tracing (trường riêng của nhóm, không có trong semconv). Lấy từ header `x-request-id` nếu đúng luật **20–128 ký tự `[A-Za-z0-9+/=-]`** (PO chốt 2026-12-03, theo Scalingo; không dấu cách để client không đưa câu chữ vào mọi dòng log), sai hoặc thiếu ⇒ sinh UUID v4; response luôn trả lại `x-request-id`, thân lỗi mang `requestId` cùng giá trị ([chuẩn thân lỗi](./errors.md)). Mọi thư viện cùng một luật, để id đi qua nhiều dịch vụ không bị thay giữa đường |
| `exception.type` | bản ghi lỗi | tên kiểu lỗi: `sqlx::Error`, `QueryFailedError` |
| `exception.message` | bản ghi lỗi | thông điệp của lỗi |
| `exception.stacktrace` | bản ghi lỗi | Node: `err.stack` nguyên dạng `dist/…:dòng:cột`. Rust: chỉ lỗi không lường trước (lớp 5xx), backtrace **chưa giải tên** (mục 2.2). Tối đa 30 khung |
| `error.fingerprint` | bản ghi lỗi | mục 2; thư viện tính sẵn (trường riêng của nhóm) |
| `code.file.path`, `code.line.number` | bản ghi lỗi Rust | vị trí tạo lỗi (`Location::caller()`) — để người đọc, **không** vào dấu vân tay |
| `user.id` | khi cần | **băm** HMAC, khoá riêng từng dịch vụ — không bao giờ email/tên thô |
| `http.request.method`, `url.path`, `http.response.status_code`, `client.address`, `user_agent.original` | dòng truy cập | `client.address` và `user_agent.original` **giữ nguyên** (E6) |
| `error.type` | dòng truy cập của response lỗi có mã · dòng chẩn đoán | = `errorCode` của thân lỗi ([chuẩn thân lỗi](./errors.md) §3, OTel `error.type`) ⇒ đếm 4xx theo loại. Không có mã ⇒ không ghi. Dòng chẩn đoán (mục 1.2): lớp lỗi ít giá trị (Rust: biến thể `OTelSdkError`, vd `InternalFailure`, `Timeout`) |
| `event.name` | dòng sự kiện có tên | semconv `event.name`: tên cố định, không mang giá trị — dòng chẩn đoán `diag.otlp.export_failed` · `diag.otlp.shutdown_failed` · `diag.otlp.flush_failed` · `diag.otlp.queue_full` · `diag.otlp.dropped`; dòng audit của service (vd `audit`). Lọc theo trường này, không theo `body` |
| `diag.signal` | dòng chẩn đoán | đường bị ảnh hưởng: `logs` · `metrics` (trường riêng của nhóm) |
| `diag.error.message` | dòng chẩn đoán có lỗi | câu lỗi gốc của thư viện (trường riêng của nhóm: semconv bỏ `error.message`, khuyên thuộc tính theo miền) |

Tên semconv đã đổi so với spec gốc (đo 2026-12-01 trên CHANGELOG semconv): `deployment.environment` bỏ từ v1.28.0
(`deployment.environment.name` ổn định từ v1.41.0); `code.filepath`/`code.lineno` đổi thành `code.file.path`/
`code.line.number` ở v1.30.0. `enduser.id` bị bỏ ở v1.45.0 nhưng **không** thay bằng `user.id` — nó chuyển sang bộ
semconv phía client; nhóm dùng `user.id` (registry chính, mức Development).

### 1.2 Hai tín hiệu: lỗi và request hỏng

Theo cách OpenTelemetry tách tín hiệu — không bỏ trùng theo `trace_id`, không bắt đổi mức:

- **Lỗi** = bản ghi có `exception.*` + `error.fingerprint`. Phân loại (`/triage`) và đếm lỗi chỉ dùng loại này.
  Ghi lỗi phải truyền **nguyên đối tượng lỗi** (`logger.error(err)`), không tách `(message, stack)`: nestjs-pino khi
  đó dựng lại `new Error` ⇒ `exception.type` luôn ra `Error` (đo `fullstack-ts` 2026-12-01).
- **Request hỏng** = dòng truy cập có `http.response.status_code` ≥ 500. Dòng truy cập **không** mang
  `error.fingerprint`.
- Luật báo động và phân loại **lọc theo trường, không theo mức**: một lỗi 500 ra một bản ghi lỗi + một dòng truy cập,
  mức gì cũng được, không đếm đôi.
- **Chẩn đoán của thư viện log/metric** (gửi OTLP hỏng, tắt/xả không kịp, hàng đợi đầy) **không phải lỗi**: một dòng
  JSON `WARN` trên stdout, đủ trường bắt buộc mục 1.1, `event.name` = `diag.*`, `diag.signal`, lỗi gốc ở `error.type` +
  `diag.error.message`; **không** `exception.*`, **không** `error.fingerprint` ⇒ `/triage` không mở issue ở repo
  service khi điểm nhận OTLP hỏng. Như OpenTelemetry tách log nội bộ của SDK khỏi telemetry của ứng dụng. Ghi thẳng,
  không qua chính đường log (qua đó thì lỗi gửi sinh thêm bản ghi để gửi). Điểm nhận hỏng ⇒ báo động ở hạ tầng (Gatus,
  metric của VictoriaLogs/VictoriaMetrics), không trông vào service (PO chốt 2026-12-06).

### 1.3 Che

- **Không gắn nguyên đối tượng request/response vào dòng log** — chỉ ghi các trường ở mục 1.1. pino-http mặc định gắn
  nguyên `req` (cả header `authorization`, `cookie`, query) vào mọi dòng của request ⇒ tắt bằng `quietReqLogger` +
  `quietResLogger` + `customProps`; `formatters.bindings` không áp cho logger con nên không làm phẳng `req` ở đó được.
  Đo `fullstack-ts` 2026-12-01: bản đầu bỏ redact header cũ ⇒ token lọt ra log, test bắt được. Thư viện phải có test
  "header `authorization`/`cookie` không xuất hiện trong output".
- **Thư viện che theo tên trường**: mật khẩu, token, cookie, header `authorization`, nội dung tệp người dùng (pino
  `redact`, layer của `tracing`) — không trông vào người viết log nhớ.
- **Email/điện thoại nằm trong câu chữ thư viện không che** (E5); IP và user-agent ở dòng truy cập giữ nguyên (E6).
  **Server** (`analytics-api`) che trước khi đưa mẫu cho agent, theo luật mục 2.1 (email) + danh sách tên trường trên.
- Hệ quả: email, điện thoại, IP thô nằm trong VictoriaLogs **30 ngày** ⇒ phải ghi vào DPIA và giới hạn quyền đọc kho.

### 1.4 Đường gửi

- **OTLP:** `POST /insert/opentelemetry/v1/logs`, **chỉ OTLP/HTTP protobuf** — VictoriaLogs `v1.53.0` trả 400 với OTLP
  JSON (đo 2026-12-01, phiên `docker-container`). `service.*`, `deployment.*` là resource attribute; `severity_text`,
  `body`, `trace_id`, `span_id` là trường gốc của bản ghi; còn lại là attribute.
- **JSON stdout:** bộ gom đẩy vào `/insert/jsonline` với `_msg_field=body`, `_time_field=timestamp`,
  `_stream_fields=service.name,deployment.environment.name`. **Bắt buộc header `Content-Type: application/stream+json`**
  — thiếu thì VictoriaLogs v1.53.0 trả 200 mà `vl_rows_ingested_total` = 0 (đo 2026-12-01).
- **Khoá JSON:** thư viện ghi **phẳng** (`{"service.name": …}`). Kho vẫn nhận dòng lồng (`{"service":{"name":…}}`):
  VictoriaLogs v1.53.0 lưu thành `service.name` giống hệt, `stats by (service.name)` gom cả hai (đo 2026-12-01).

### 1.5 Bộ kiểm dòng log

[`tools/logcheck.mjs`](../tools/logcheck.mjs) kiểm stdout của service theo mục 1.1–1.3: trường bắt buộc và dạng
(`timestamp`, `severity_text`, `data.class`), `request.id` · `trace_id` · `span_id` đúng luật, khoá phẳng, trường tên nhạy
cảm đã che (`***`), `user.id` không phải email thô; bản ghi lỗi có `exception.message` + `error.fingerprint` 16 hex, tối đa
30 khung; dòng chẩn đoán `diag.*` là `WARN`, không `exception.*`/dấu; dòng truy cập không mang dấu, `url.path` không có query.
**Không tính lại dấu:** khung Rust là `module_path!()`, không nằm trên dòng log (mục 2.2) — dấu kiểm bằng bộ test mục 2.3.

```bash
node tools/logcheck.mjs                  # bộ test chung testdata/logcheck.json: in "22/22 ca đúng" (2027-01-02)
docker logs <container> 2>/dev/null | node tools/logcheck.mjs -   # mỗi dòng sai in mã lỗi; có dòng sai, hoặc không có dòng nào ⇒ thoát 1
node --test                              # mã thoát theo đầu vào, tham số và sổ mã hỏng (`tools/cli.test.mjs`)
```

Ca đúng trong bộ test lấy nguyên dòng stdout thật của `rust-kit` `0.12.1` (`examples/api.rs` trong image `scratch`, đo
2026-12-13). Thư viện đổi khuôn dòng ⇒ chạy lại trên stdout của mình; luật đổi ⇒ sửa `logcheck.mjs` + thêm ca cùng PR.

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
- Chấp nhận có chủ ý: `user42` ⇒ `user<n>`; email trong nháy ⇒ `<s>` (vẫn che); `can't … user's` ⇒ phần giữa hai nháy
  đơn thành `<s>`; nháy cong `“”` không tính là chuỗi; IPv6 thường (ngoài dạng `::ffff:` của Node) chưa che.

### 2.2 Khung đầu của mình

Không số dòng: sửa dòng khác không đổi dấu.

**Node** — dòng `at …` đầu tiên của `err.stack` có tệp nằm dưới thư mục gốc dịch vụ, không chứa `/node_modules/`
(bỏ `file://`, `async `, `new `). **Không bật source map lúc chạy**: đường `dist/` đổi về `src/` theo cấu trúc tsc giữ
nguyên — bỏ `dist/`, thêm `src/` nếu chưa có, đuôi `.js`/`.mjs`/`.cjs` ⇒ `.ts`/`.mts`/`.cts`. Ra
`src/users/users.service.ts::UsersService.create`; không tên hàm ⇒ `<anonymous>`.

- Dịch `dist:dòng:cột` trong `exception.stacktrace` ra mã nguồn làm **ngoài máy chủ**, bằng tệp `.map` của đúng bản
  build — giữ `.map` theo từng bản.
- Giới hạn: bundler (webpack, esbuild gộp một tệp) phá quy tắc đường ⇒ dịch vụ dùng bundler chưa có khung đúng.
- Số đo Node 22.23 (2026-12-01) làm căn cứ: bật `--enable-source-maps` không đổi giá ném lỗi (~150 µs/lỗi), đọc
  `err.stack` +7 µs/lỗi (197 ⇒ 204 µs), RSS +5 MB cho map 271 KB (47,1 ⇒ 52,2–52,6 MB).

**Rust** — vị trí **lúc tạo lỗi**, cố định lúc biên dịch: macro của kit lấy `module_path!()` + `Location::caller()`.
Khung trong dấu = `module_path!()` (vd `iam_api::routes::users`); tệp + dòng từ `Location::caller()` ghi vào
`code.file.path`, `code.line.number`, không vào dấu.

- Chỉ lỗi không lường trước (lớp 5xx) chụp backtrace, **chưa giải tên** (crate `backtrace`,
  `Backtrace::new_unresolved`), ghi vào `exception.stacktrace`; giải tên **ngoài máy chủ** bằng tệp ký hiệu tách riêng
  theo bản. Binary release vẫn `strip`. 🟡 Dạng ghi địa chỉ (cần gì để giải được: địa chỉ nạp, mã bản build) do bước
  `rust-kit` đo và ghi lại vào đây.
- Số đo rustc 1.99.1 release, macOS (2026-12-01): `Location` 0,03–0,04 µs/lỗi; chụp chưa giải 7–8 µs; chụp + giải
  tên 43–46 µs; `strip` ⇒ mất tên (`__mh_execute_header`); binary bài đo 520 KB (line tables) vs 377 KB (strip).

**Khung trong mã kit** (Rust `kit::…`) tính là khung của mình ⇒ `analytics-api` định tuyến nhóm đó về repo kit.

### 2.3 Bộ test chung

[`testdata/fingerprint.json`](../testdata/fingerprint.json) có ba phần — `pattern` (câu ⇒ mẫu), `frame` (stack Node
⇒ khung), `fingerprint` (bản ghi ⇒ dấu); mỗi ca có `name`, đầu vào, `out` mong đợi. Thư viện nào tính dấu cũng phải
chạy hết phần áp cho mình (`rust-kit`: `pattern` + `fingerprint`; `nest-kit`: cả ba) và ra đúng từng `out`.

```bash
node tools/fingerprint.mjs            # bản tham chiếu tự kiểm: in "34/34 ca đúng" (2026-12-01)
node tools/fingerprint.mjs --update   # chỉ khi luật đổi có PO chốt — rồi báo các thư viện
```

Thêm ca: thêm dòng với `"out": ""`, chạy `--update`, **đọc lại từng `out` bằng mắt** trước khi commit (bản tham
chiếu sai thì bộ test sai theo).

---

[← Về README](../README.md) · [Mẫu issue tự động →](./auto-triage-issue.md)
