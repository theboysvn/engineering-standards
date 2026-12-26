# Chuẩn thân lỗi HTTP

[← Về README](../README.md)

Mọi API của nhóm trả lỗi theo một khuôn. Mục tiêu: agent (hoặc người) cầm **một** response lỗi (ảnh chụp, log của
client, issue) là tìm ra được bản ghi log của request đó, đếm và gom được lỗi cùng loại, và nghĩa của từng mã không đổi qua
nhiều năm. Thư viện làm sẵn: `rust-kit` (`kit::problem`) cho Rust, `nest-kit` (`ProblemDetailsFilter`) cho Node.

> **PO chốt 2026-12-03** (`rust-kit` `docs/plan/pin-by-tag.md` §8). Nền: [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
> (problem details). Mã máy đọc theo kiểu `ErrorInfo.reason` của [Google AIP-193](https://google.aip.dev/193). Nối log theo
> [chuẩn log](./logging.md).

## 1. Một response lỗi

Mọi response có status ≥ 400 đều có thân `application/problem+json`. Trường nào vắng thì **bỏ hẳn khoá**, không ghi `null`.

| trường | khi nào | luật |
|---|---|---|
| `type` | luôn có | lỗi có nghĩa riêng: **`https://errors.theboys.vn/<errorCode>`**. Chỉ có nghĩa của status: `about:blank` |
| `title` | luôn có | reason phrase của status, đúng chữ trong bộ ca (`Bad Request`, `Payload Too Large`…). Client **không** đọc `title` |
| `status` | luôn có | bằng status HTTP của response |
| `detail` | khi có câu cho người đọc | câu của lần lỗi này, dịch theo `Accept-Language` được. **Lỗi 5xx không mang chi tiết nội bộ** (câu SQL, tên bảng, host, stack) — chi tiết vào bản ghi lỗi trong log |
| `errorCode` | đi cùng `type` không phải `about:blank` | mã ổn định, mục 2. Là đoạn cuối của `type` |
| `errors` | lỗi kiểm dữ liệu theo field | `{ "<field>": ["<câu>", …] }`, như `HttpValidationProblemDetails` của ASP.NET; mã `VALIDATION_FAILED` |
| `requestId` | luôn có (khi service gắn middleware request của kit) | bằng trường log `request.id` của request ([chuẩn log](./logging.md) §1.1) |
| `traceId` | khi request có `traceparent` hợp lệ | bằng trường log `trace_id`: 32 hex chữ thường. Không sinh giả |
| `instance` | chưa dùng | để dành theo RFC 9457 |
| trường mở rộng | mã của lỗi có dữ liệu cho máy đọc, vd `dueAt` (RFC 3339) của `erasure_pending` | ở gốc thân, theo RFC 9457 §3.2. Tên camelCase: chữ thường đầu, chỉ chữ và số, 3–63 ký tự, **không trùng** trường ở bảng này. Tên, kiểu và nghĩa gắn với **mã** ⇒ ghi trong `description` của mã ở sổ. Không mang chi tiết nội bộ (cùng luật `detail`). Thư viện đặt (`rust-kit` `Problem::extension` từ `v0.9.0`: tên sai luật ⇒ panic ở bản debug, bản release bỏ trường); service **không** vá thân lỗi bằng tay |

Header đi kèm:

- `Content-Type: application/problem+json`.
- `401` ⇒ `WWW-Authenticate: Bearer` (RFC 6750).
- Biết khi nào thử lại (`503`, `429`) ⇒ `Retry-After: <giây>` (RFC 9110 §10.2.3). Ví dụ mã chung `AUTHZ_UNAVAILABLE`,
  `IDP_UNAVAILABLE`, `DB_UNAVAILABLE` luôn `5`.
- `x-request-id` = `requestId` (middleware của kit tự gắn cho mọi response, không riêng lỗi).

Ví dụ:

```json
{
  "type": "https://errors.theboys.vn/AUTHZ_UNAVAILABLE",
  "title": "Service Unavailable",
  "status": 503,
  "detail": "Chưa kiểm được quyền vì dịch vụ phân quyền không trả lời. Thử lại sau ít giây.",
  "errorCode": "AUTHZ_UNAVAILABLE",
  "requestId": "3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

### 1.1 Vì sao `type` là URL

RFC 9457 §3.1.1: `type` là **định danh chính** của loại lỗi, client MUST dùng nó; `about:blank` nghĩa là "không có nghĩa gì thêm
ngoài status" (§4.2.1) ⇒ gắn mã riêng mà để `about:blank` là trái ý RFC. URI không mở được (URN, `tag:`) được phép, nhưng RFC
khuyên URI **mở được** vì đổi sau này là đổi định danh = phá client. Subdomain riêng (không phải trang chủ) để đổi trang chủ
không đụng định danh lỗi.

`https://errors.theboys.vn/<errorCode>` mở ra trang mô tả mã, sinh tĩnh từ sổ mã [`errors/codes.json`](../errors/codes.json),
nhiều ngôn ngữ theo `Accept-Language` trên **cùng URL** (URL không mang ngôn ngữ). Trang dựng sau; định danh dùng ngay. Client
**không** tự mở `type` lúc chạy (RFC 9457 §3.1.1) — chỉ công cụ gỡ lỗi và agent mở.

### 1.2 Lỗi tầng cơ sở dữ liệu

> **PO chốt 2026-12-04.**

| lỗi DB | response |
|---|---|
| tạm thời, ở đường tới DB: chờ lấy kết nối từ pool quá hạn · pool đã đóng · lỗi I/O của kết nối | `503` + `Retry-After: 5`, mã chung `DB_UNAVAILABLE` |
| DB từ chối chuỗi vì ký tự không lưu được, như NUL (Postgres `22021`, `22P05`) | `400` `about:blank` (không mã); vẫn ghi bản ghi lỗi, mức `warn`, vì chuỗi có thể do server lấy từ nơi khác (PO chốt 2026-12-26) |
| mọi lỗi DB khác | `500` `about:blank` (không mã) như mọi lỗi không lường trước; service ghi bản ghi lỗi với **nguyên đối tượng lỗi** (§3) |

- `503 DB_UNAVAILABLE` **cũng ghi bản ghi lỗi** như `500` (`exception.*` + `error.fingerprint`, PO chốt 2026-12-04): pool cạn là
  lỗi thật, phân loại cần thấy. Lỗi lường trước ⇒ không backtrace; lúc DB chập chờn các bản ghi gom về cùng một dấu.
- Thân lỗi (cả `503` lẫn `500`) **không** mang câu lỗi của DB: không câu SQL, tên bảng/ràng buộc, host. `detail` là câu chung.
- Lỗi DB mà service hiểu nghĩa và đã xử lý riêng (vd trùng khoá ⇒ `409` có mã của service) không thuộc bảng này; bảng là mặc
  định cho phần còn lại.

Ví dụ với `sqlx` (Rust): `Error::PoolTimedOut`, `Error::PoolClosed`, `Error::Io` ⇒ `DB_UNAVAILABLE`; `Error::Database` mang `22021` hoặc `22P05` ⇒ `400`;
biến thể khác ⇒ `500`. `kit::problem` của `rust-kit` làm sẵn cả ba.

## 2. Mã lỗi (`errorCode`)

- **Mã mới:** `^[A-Z][A-Z0-9_]*[A-Z0-9]$`, tối đa 63 ký tự (AIP-193). Mã nói **lý do**, không nói status: `AUTHZ_UNAVAILABLE`, không
  `ERROR_503`.
- **Mã đã phát hành giữ nguyên chữ**, kể cả kiểu cũ (`EmailAlreadyUsed` của IAM .NET, `profile_incomplete`): đổi tên mã là phá client
  đang so mã. Thư viện nhận `^[A-Za-z0-9_]{1,63}$` để chở được mã cũ.
- **Một mã một nghĩa, mãi mãi.** Không đổi nghĩa, không tái dùng, không xoá — ngừng dùng thì đánh dấu `deprecated` trong sổ.
- **Duy nhất trong cả org.** Mọi mã nằm trong [`errors/codes.json`](../errors/codes.json) với `owner` = `shared` (thư viện phát,
  nhiều service dùng) hoặc tên service. Thêm mã ở service ⇒ cùng PR thêm dòng vào sổ (PR riêng ở repo này, nối link).
- Cùng nghĩa ở nhiều service ⇒ **một** mã `shared`, không mỗi service một tên (vd `AUTHZ_UNAVAILABLE`, không `authz_unavailable`
  riêng của một service).

## 3. Nối với log

- Middleware request của kit đặt `request.id`/`trace_id` cho cả dòng log lẫn thân lỗi ⇒ `requestId` trong thân = `request.id` trên
  dòng truy cập và bản ghi lỗi; LogsQL `request.id:="<requestId>"` ra mọi dòng của request đó.
- Response có `errorCode` ⇒ **dòng truy cập mang `error.type` = `errorCode`** ([chuẩn log](./logging.md) §1.1, OTel `error.type`)
  ⇒ đếm lỗi 4xx theo loại: `stats by (error.type)`. Dòng truy cập vẫn không mang `error.fingerprint` (§1.2 chuẩn log).
- Lỗi 5xx do lỗi không lường trước ⇒ service ghi **bản ghi lỗi** (nguyên đối tượng lỗi, `exception.*` + `error.fingerprint`) theo
  chuẩn log; thân lỗi chỉ có câu chung.

## 4. Bộ test chung

[`testdata/problem.json`](../testdata/problem.json): mỗi ca có `name`, `in` (status, mã, câu, field lỗi, giây thử lại, id request,
trace id) và `out` (header + thân mong đợi + `error.type` của dòng truy cập). Thư viện nào dựng thân lỗi cũng phải chạy hết các ca và
ra đúng từng `out` (so JSON đã parse, không so thứ tự khoá).

```bash
node tools/problem.mjs            # bản tham chiếu tự kiểm + kiểm sổ mã: in "N/N ca đúng"
node tools/problem.mjs --update   # chỉ khi luật đổi có PO chốt — rồi báo các thư viện
```

---

[← Về README](../README.md) · [Chuẩn log →](./logging.md)
