# Mẫu issue `auto-triage`

[← Về README](../README.md)

Issue do agent `/triage` tạo từ một nhóm lỗi (cùng `service.name` + `error.fingerprint` — xem [chuẩn log](./logging.md)).
Người tạo issue tay vẫn theo [README §3](../README.md#3-chuẩn-tạo--quản-lý-issue).

> **Trạng thái 2026-12-01: NHÁP** — tiêu đề chờ PO chốt E9 ([chuẩn log §3](./logging.md#3-chỗ-còn-hở--chờ-po-chốt)).

## Tiêu đề & nhãn

- Tiêu đề: `bug(<service.name>): <mẫu câu>` — mẫu câu là bản đã chuẩn hoá (đã che), dài quá 80 ký tự thì cắt và thêm `…`.
- Nhãn: `auto-triage` + `bug` + mức: `P1` khi có `FATAL` · `P2` khi có `ERROR` ở `prod` · `P3` còn lại.
  Repo đích chưa có nhãn ⇒ agent tạo nhãn (`gh label create`), không bỏ nhãn.

## Thân issue

````markdown
<!-- auto-triage: agent tìm issue theo dòng fp dưới đây — không sửa dòng đó -->
fp:<error.fingerprint>

| | |
|---|---|
| dịch vụ · môi trường | `<service.name>` · `<deployment.environment>` |
| loại lỗi | `<exception.type>` |
| mẫu câu | `<mẫu câu>` |
| khung đầu | `<khung đầu>` |
| số lần (khung giờ `<YYYY-MM-DDTHH>`) | <N> |
| lần đầu · lần cuối | <thời gian UTC+7> · <thời gian UTC+7> |
| bản | `<service.version>`, … |

## Mẫu đã che (tối đa 3)

```json
<bản ghi đã lọc cờ + che, như API triage trả>
```

## Nguyên nhân nghi ngờ 🟡

<agent viết sau khi đọc mã — **là nghi ngờ, chưa kiểm**; người sửa kiểm lại trước khi tin>

## Chỗ mã liên quan

- `<đường/tệp>:<dòng>` — <vì sao liên quan>

---
Tạo tự động bởi `/triage`. Đóng **not planned** ⇒ nhóm này im tới khi xuất hiện ở bản mới hơn.
````

## Cập nhật khi nhóm lặp lại

Đã có issue mang `fp:<dấu>` ⇒ **không tạo mới**, thêm một bình luận:

```markdown
Khung giờ `<YYYY-MM-DDTHH>`: thêm <N> lần · lần cuối <thời gian> · bản `<service.version>`
```

Issue đó đã đóng (completed) mà lỗi quay lại ⇒ mở lại kèm bình luận trên. Đóng **not planned** ⇒ chỉ mở lại khi bản
mới hơn bản lúc đóng.

## Tìm issue đã có

Tìm bằng danh sách theo nhãn rồi lọc thân issue, **không** dùng `gh search`: chỉ mục tìm kiếm của GitHub trễ, hai
phiên chạy gần nhau dễ tạo trùng.

```bash
gh issue list -R <owner/repo> --label auto-triage --state all --limit 1000 --json number,state,body \
  --jq '.[] | select(.body | contains("fp:<dấu>")) | .number'
```

---

[← Chuẩn log](./logging.md) · [Về README →](../README.md)
