# Hợp đồng API giao dịch hai người

Áp dụng cho giao dịch từ chat và cả ba preset. Trí và Kiệt đã chốt hình thức xác thực, quyền giám khảo và ví trong [phản hồi trên PR #24](https://github.com/tuankiet18-dev/EscrowAgent/pull/24#issuecomment-7299285826).

## Tạo giao dịch và chuyển lời mời

| Yêu cầu | Phản hồi |
|---|---|
| `POST /api/deals` gửi `{chat, chatDate?, preset?, role?}`. Người tạo chọn `buyer` (mặc định) hoặc `seller`. | `201` với các trường của deal, `viewerRole`, `parties: {buyer, seller}` và `accessLinks: {self, invite}`. Người tạo được đánh dấu đã vào. |
| `GET /api/deals/:id` | `200` với trạng thái, vai người xem và hai cờ đã vào. Thăm dò không đánh dấu đã mở link. Máy chủ vẫn xét các hạn nghiệp vụ như spec. |
| `POST /api/deals/:id/join` với `{}` | `200` với cùng dạng view. Lần đầu ghi thời điểm mở link của vai hiện tại. Gọi lại giữ nguyên mốc đầu và số dư. |
| `POST /api/deals/:id/invite/rotate` với `{}` | Người tạo nhận `200 {invite}` khi bên kia chưa vào. Link cũ mất hiệu lực ngay. Người được mời nhận `403 Forbidden` nếu yêu cầu đổi link. Sau khi bên kia đã vào, người tạo nhận `409 InviteAlreadyUsed`. |

Các link cùng origin, dạng tương đối `/d/<dealId>#t=<token>`. Người mua hoặc bán giữ mã của mình và gửi `Authorization: Bearer <token>` khi đọc, tham gia, đổi link và thao tác với deal. Token thiếu, sai, hết hiệu lực hoặc của deal khác nhận `404 NotFound`. Người cầm link có quyền của vai tương ứng. Người tạo nhận cả link đối tác để chuyển tiếp.

Các route hành động nhận JSON hoặc multipart theo payload nghiệp vụ. Client bỏ trường `role`; nếu client cũ còn gửi, máy chủ bỏ qua giá trị đó. Sai vai nhận `403 Forbidden`. Chỉ phản hồi dành cho bên bán chứa `secretCode` dùng chụp ảnh đóng gói. `accessLinks` chỉ xuất hiện ở lần tạo. Các phản hồi riêng tư dùng `Cache-Control: private, no-store`.

## Phân quyền và số dư

| Người gọi | Các route sau `/api/deals/:id/` |
|---|---|
| Cả hai bên | `join`, `terms`, `confirm`. Mỗi bên chỉ xác nhận cho chính mình. Riêng `invite/rotate` dành cho người tạo. |
| Bên mua | `fund`, `cancel`, `receive`, `not-received`, `answer`, `inspect`, `discount-answer`, `return-ship`, `evidence`, `evidence/retake`. |
| Bên bán | `decline`, `respond`, `ship`, `return-receive`. Cả nhận ảnh và xác nhận cuối cùng đều theo quyền bên bán. |

Mỗi deal ghi một bút toán `OPEN` trong giao dịch DB tạo deal và phát hai link. Ví demo bên mua bắt đầu với 50.000.000 đồng, bên bán và ký quỹ bằng 0, kể cả khi người tạo là bên bán. Mở lại link, tham gia hay đổi link đều giữ nguyên số dư.

## Bảng mô phỏng

- `x-staff-key` phải khớp `STAFF_KEY` phía máy chủ. Thiếu cấu hình hoặc thiếu/sai khóa trả `403 Forbidden` cho thao tác đặc quyền. `?judge=1` chỉ đổi giao diện. Kiệt nối bảng mô phỏng qua một thành phần máy chủ kiểm quyền người vận hành, giữ khóa ngoài bundle trình duyệt.
- Đọc `GET /api/deals/:id?role=arbiter` với khóa nhân viên để lấy hồ sơ người xử lý và `sessionId` của phiên mô phỏng. `POST /api/deals/:id/decide` nhận `{outcome, reason}` cùng khóa đó.
- `POST /api/session/advance` nhận `{sessionId, hours}`; `POST /api/session` khi reset nhận `{sessionId, reset:true}`. Cả hai cần khóa nhân viên và chỉ tác động phiên chỉ định. Cùng phiên có thể có nhiều deal. Nút reset của bảng mô phỏng phải thể hiện phạm vi đó. Giờ mặc định là giờ thật. `POST /api/session` với `{}` tiếp tục khởi tạo phiên hạn mức AI. Cookie phiên không cấp quyền trên deal.
- `POST /api/carrier/webhook` tiếp nhận cập nhật vận đơn mô phỏng bằng `{waybill,status,at?}`. Lời gọi công khai thành công trả `{waybill,status}`. Client đọc trạng thái mới qua GET có quyền. Bảng mô phỏng có thể gửi khóa nhân viên để nhận view sau cập nhật. Vận đơn lạ trả `404`.

## Bàn giao và kiểm tra

**Kiệt** phụ trách migration, schema dùng chung và client. Bảng `deal_access` có khóa chính `(deal_id, role)`, khóa ngoại đến `deals.id` với `ON DELETE CASCADE`, `token_hash` SHA-256 hex duy nhất, `first_seen_at` có thể rỗng và `created_at`. Vai người tạo được lưu trong sự kiện `DEAL_CREATED`. DDL dùng để kiểm tra có trong [fixture SQL](../escrow-app/tests/fixtures/deal-access.sql). Cần áp migration trước khi đưa backend lên môi trường dùng chung. Deal một người cũ không có token; tạo lại dữ liệu demo để chạy luồng mới.

Client cần parse phản hồi tạo riêng, đọc `viewerRole` và `parties`, cho phép thiếu mã chụp ảnh, lưu `self`/chuyển tiếp `invite`, gọi `join` khi mở trang và dùng `invite/rotate` khi mất link. Backend áp dụng cho mọi deal kể cả preset; cờ `NEXT_PUBLIC_PARTIES` dành cho giao diện.

**Trí** kiểm hợp đồng trong [test API](../escrow-app/tests/api/deal-links.test.ts), bao gồm token của hai thiết bị, xác nhận, khóa tiền, idempotency của join, thu hồi link, băm token và quyền nhân viên. Bộ [hồi quy tải ảnh](../escrow-app/tests/api/uploads.test.ts) kiểm hạn mức của người tải và thu hồi link trong khi OCR đang chạy. Từ `escrow-app/`, chạy `npm run check`. Trên Node 26 có Web Storage gốc, chạy `NODE_OPTIONS=--no-experimental-webstorage npm run check` để test giao diện dùng storage của jsdom. Chạy `npm run smoke -- http://localhost:3000` trên database thử đã nạp schema để kiểm P1, P2, P3 qua HTTP bằng hai token. Mỗi lượt tạo ba deal mẫu, có thể xóa bằng reset có quyền trên phiên thử nghiệm.
