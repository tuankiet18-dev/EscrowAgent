# Ghi chú test Production và việc còn lại (gửi Trí)

Ngày 01/12/2026, Kiệt test toàn bộ luồng trên Production (`escrowagent-escrow-app.vercel.app`) bằng trình duyệt và gọi API trực tiếp. Tài liệu này ghi lại đã test gì, kết quả, và Trí nên test hoặc làm tiếp gì.

## 1. Đã test và đúng spec

Mọi ca chạy qua máy chủ thật, hai tài khoản mẫu `mua@` và `ban@`, nhân viên `nhanvien@`. Mật khẩu xem `scripts/seed-accounts.ts` (biến `SEED_STAFF_PASSWORD`, `SEED_CARRIER_PASSWORD`); không ghi mật khẩu vào repo.

| Ca | Kết quả |
|---|---|
| Tạo, mời, xác nhận, đặt tiền, gửi hàng | `LOCKED` → `SHIPPED` → `IN_TRANSIT` → `INSPECTION` (vận chuyển tự chạy, khoảng 12 giây) |
| AI đọc ảnh đúng và ảnh sai | Đúng: các mục đạt. Sai: mục không đạt, đi tới `DISPUTED` |
| Người mua chấp nhận khi mọi mục đạt | `RELEASED` |
| Quá 24 giờ kiểm hàng không khiếu nại (tua +25 giờ) | tự `RELEASED` |
| Người bán im lặng quá 24 giờ sau khiếu nại | `RETURNING`, tiền vẫn giữ |
| Người bán chọn nhận lại hàng và hoàn tiền | `RETURNING` → vận chuyển trả → `RETURN_DELIVERED` → `REFUNDED` |
| Hàng trả bị hỏng | `ARBITER` |
| Người bán đề nghị giảm giá, người mua từ chối | `ARBITER` |
| Người bán "nhờ DealMate xem" | `ARBITER`; nhân viên chia (`PARTIAL_RELEASE`), nhả (`RELEASED`) hoặc hoàn (`REFUNDED`); thiếu lý do thì bị từ chối |
| Thất lạc | `ARBITER` |
| Hàng hỏng trên đường | `ARBITER` |
| Hàng bị trả về người gửi | `REFUNDED` |
| Người bán từ chối ngay, người mua hủy khi chờ đặt tiền | `CANCELLED` |
| Đã khóa tiền, người bán không gửi | Hủy trước hạn: `NotYet`. Tua 4 ngày rồi hủy: `REFUNDED` |
| "Chưa nhận được hàng" khi chưa lấy hàng | `IllegalTransition` |
| "Chưa nhận được hàng" ngay khi vừa lấy hàng | `NotYet` |
| "Chưa nhận được hàng" sau 4 ngày kể từ lúc lấy | `ARBITER` |
| "Chưa nhận được hàng" sau khi đã giao | `IllegalTransition` |
| Chờ đặt tiền, tua 10 ngày | vẫn `AWAITING_FUNDS` (đúng spec, không hết hạn) |
| Đăng nhập, mở lại giao dịch ở thiết bị khác chỉ bằng tài khoản | được |
| Hai tài khoản dùng chung một trình duyệt | đã sửa trong `readAccess` (PR #31), không còn "Link chưa đúng" |

## 2. Lỗi đã tìm thấy và sửa

- Dùng chung thiết bị cho hai tài khoản làm link mời báo "Link chưa đúng": sửa trong `lib/deal-access.ts`, có test.
- Giao diện 360px bị tràn ngang ở header và nhiều trang: PR #32, #33, #34 và commit cuối của đợt này (nút "Thoát" chỉ còn biểu tượng trên màn hình nhỏ).
- Tên tài khoản lặp nhãn vai trò (ví dụ "Nhân viên DealMate · Nhân viên DealMate").
- Một số câu chữ trong trang đăng nhập và panel mời.

## 3. Chưa test, nhờ Trí kiểm

1. **Hàng trả khác mã máy.** Server tính khớp hay không từ ảnh trả. Cần upload ảnh thật qua multipart, có gọi AI. Hiện chỉ có test tự động.
2. **Ảnh chụp thật từ điện thoại và mã viết tay.** Mới thử ảnh mẫu và ảnh tạo bằng script.
3. **Đo lại 360px trên bản đã deploy** sau khi PR này merge (đặc biệt trang `/d/<id>`).
4. **Hết hạn ở các bước giữa trên giao diện** (hiện kiểm bằng API, chưa xem câu chữ hiển thị).

## 4. Việc nên làm tiếp

- **Đổi bí mật.** `STAFF_KEY` đã xuất hiện trong chat, và mật khẩu demo của nhân viên và vận chuyển đã bị dán trong chat. Đổi lại trước khi nộp.
- **Dọn dữ liệu thử.** Khoảng 20 giao dịch thử nằm trong tài khoản `mua@` và `ban@`, nên "Giao dịch của tôi" của hai tài khoản này đang đầy. Nên xóa trước buổi demo, cần quyết định vì là xóa dữ liệu thật trên Production.
- **Chế độ vận chuyển phải ở "tự chạy"** khi demo cho giám khảo (`/mo-phong`, nút ở thanh Thời gian, nhân viên mới thấy). Hiện đang tự chạy.
- **Gói nộp bài:** zip không có `.env*`, `node_modules`, `.next`, `.docx`. Hạn nộp 20:00 03/12/2026 trên techday.momo.vn.
- **Ảnh chụp dự phòng** các màn hình chính phòng khi mạng hoặc AI lỗi lúc demo.
- **Minh bạch về review:** từ PR #27 trở đi (sửa theo kết quả test, gồm #31 đến #34 và PR này), Kiệt merge vào `main` mà chưa có Trí duyệt trước. Nhờ Trí đọc lại các thay đổi đó, đặc biệt `lib/deal-access.ts` và `tests/api/auth.test.ts`.

## 5. Cách tái lập các ca trên

Kịch bản test là script Python gọi API, nằm ngoài repo. Để tái lập: đăng nhập từng tài khoản (cookie `acct`), tạo giao dịch bằng `POST /api/deals`, dùng token trong `accessLinks` làm `Bearer`, đẩy trạng thái vận đơn bằng `POST /api/carrier/webhook {waybill,status}`, tua đồng hồ bằng `POST /api/session/advance {hours (tối đa 24 mỗi lần), sessionId}` (`sessionId` là cookie `sid` của người tạo giao dịch). Bật chế độ bấm tay bằng `POST /api/carrier/mode {manual:true}` rồi nhớ tắt lại.
