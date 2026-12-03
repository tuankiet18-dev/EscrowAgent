# Ghi chú test Production và việc còn lại (gửi Trí)

Ngày 01/12/2026, Kiệt test toàn bộ luồng trên Production (`dealmate-escrow.vercel.app`) bằng trình duyệt và gọi API trực tiếp. Tài liệu này ghi lại đã test gì, kết quả, và Trí nên test hoặc làm tiếp gì.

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
3. ~~Đo lại 360px trên bản đã deploy~~ Đã đo 02/12: sáu trang đều không tràn ngang.
4. ~~Hết hạn ở các bước giữa trên giao diện~~ Đã thử 02/12 bằng nút "Tua nhanh +24 giờ" ở `/mo-phong` (hết hạn kiểm hàng tự chuyển tiền; hàng không tới mở được "Chưa nhận được hàng" sau 3 lần tua).

## 4. Việc nên làm tiếp

- **Bí mật.** Mật khẩu bốn tài khoản dùng thử là công khai (ghi trong hướng dẫn giám khảo), không cần đổi. `STAFF_KEY` chỉ dành cho script và test (header `x-staff-key`), **không công bố**; trang `/mo-phong` không còn ô nhập mã.
- **Dọn dữ liệu thử** trước khi nộp: giao dịch của `mua@` và `ban@` phải trống (đã dọn nhiều lần ngày 02/12, mỗi lần kiểm thử lại tạo thêm). Chỉ xóa giao dịch gắn với hai tài khoản này, không đụng giao dịch của tài khoản khác; thao tác xóa dữ liệu thật trên Production cần người phụ trách đồng ý.
- **Chế độ vận chuyển phải ở "tự chạy"** khi demo cho giám khảo (`/mo-phong`, nút ở thanh Thời gian, nhân viên mới thấy). Hiện đang tự chạy.
- **Gói nộp bài:** zip không có `.env*`, `node_modules`, `.next`, `.docx`. Hạn nộp 20:00 03/12/2026 trên techday.momo.vn.
- **Ảnh chụp dự phòng** các màn hình chính phòng khi mạng hoặc AI lỗi lúc demo.
- **Minh bạch về review:** từ PR #27 trở đi (sửa theo kết quả test, gồm #31 đến #34 và PR này), Kiệt merge vào `main` mà chưa có Trí duyệt trước. Nhờ Trí đọc lại các thay đổi đó, đặc biệt `lib/deal-access.ts` và `tests/api/auth.test.ts`.

## 4b. Cập nhật 02/12 (sau báo cáo kiểm thử `docs/bao-cao-kiem-thu-02-12.md`)

- **Một link cho giám khảo:** lối tắt dùng thử bật sẵn (`?judge=0` ẩn, `NEXT_PUBLIC_DEMO_SHORTCUTS=0` tắt hẳn). Trước đó cờ `?judge=1` chỉ nhớ trong một tab nên mất ở cửa sổ ẩn danh của người bán.
- **Ví riêng:** người mua và người bán chỉ thấy ví của mình; kiểu `balances.buyer` và `balances.seller` có thể là `null` (đổi kiểu dùng chung trong `lib/api-types.ts`). Sự kiện trong `events` có thêm `detail` (xem spec mục DealView).
- **Đã sửa theo báo cáo kiểm thử:** chọn "Không đạt" hai mục liên tiếp, câu "chưa đạt" khi chỉ còn mục chờ xác nhận, nhật ký ghi rõ báo hàng không đúng và quyết định của nhân viên, mô tả ảnh màu và khung, đơn vị "256GB" và "92%", dòng ví giao dịch đã xong, tiêu đề tab riêng cho từng trang, bỏ đường dẫn webhook khỏi trang mô phỏng, đổi chữ "ĐÃ NHẢ TIỀN" thành "ĐÃ CHUYỂN TIỀN", nút "Nhả tiền" thành "Chuyển tiền cho người bán", FAQ và cảnh báo dùng "báo hàng không đúng".
- **Quyết định giữ nguyên:** không thêm chữ "demo" hay "mô phỏng" vào giao diện thường (mục 1 của báo cáo).
- **Lỗi từng gặp trên bản của Trí (PR #44), đã sửa trong PR #45:** trang `/giao-dich/moi` thiếu màu, giao dịch lặp khi một tài khoản giữ cả hai vai, trang Giao dịch và Ví hiện "0đ" khi chưa đăng nhập, AI bỏ dấu giá trị trích.
- **Còn tồn tại, nhờ Trí xem:** chat viết tắt, không dấu (ví dụ "ip 13 128gb mau xanh") thì AI gộp cả câu vào tên máy; trang Giao dịch và Ví của tài khoản nhân viên, vận chuyển trống (đúng thiết kế, có thể thêm dòng chỉ sang `/mo-phong`).

## 4c. AI cốt lõi (03/12, nhánh `kiet-ai-core`): Kiệt sửa phần AI, Trí thêm dán ảnh chat

**Kiệt đã đổi các file AI của Trí; Trí cần biết trước khi gộp tính năng dán ảnh:**
- `lib/ai/extract.ts`: prompt và đầu ra có thêm `trich_dan` (câu chép nguyên văn từ chat, cho từng điều khoản và cho giá) và `dau_hieu_rui_ro` (năm loại: `chuyen_truoc`, `ne_ky_quy`, `hoi_thuc`, `doi_kenh`, `gia_bat_thuong`). Code lọc: **chỉ giữ câu trích có thật trong chat đã che PII**, bỏ nhãn "Bán:" "Mua:" ở đầu, mỗi loại rủi ro một lần. Phần phụ này sai định dạng thì bỏ riêng phần đó, **không làm hỏng cả lần trích xuất** (trước khi sửa, một mục sai định dạng làm trả "AI đang bận"). Prompt cũng dặn: giữ dấu tiếng Việt; luôn có tiêu chí `model` chỉ chứa tên máy; `pin_toi_thieu_pct` là mức bên mua yêu cầu; chu kỳ sạc ghi vào `chu_ky_sac_toi_da`; "16/512" nghĩa là dung lượng 512GB.
- `lib/domain/types.ts` (`ExtractResult` có `trich_dan?`, `dau_hieu?`), `lib/domain/risk.ts` (mới: nhãn tiếng Việt cho dấu hiệu), `lib/api-types.ts` (`terms[].quote`, `priceQuote`, `riskSignals`, đều tùy chọn), `lib/view.ts`, `lib/presets/*` (hồ sơ mẫu có sẵn trích dẫn và cảnh báo).
- Giao diện: thẻ `RiskSignals` và dòng `Quote` trong `Steps123.tsx`, `deal-terms.tsx`, `landing/HeroForm.tsx`.

**Khi thêm dán ảnh chat:**
- Ảnh chat gửi thẳng cho model thì **không che được** số điện thoại, số tài khoản, CCCD, email như AGENTS.md yêu cầu (hiện che bằng code trên chữ rồi mới gửi). Chọn một trong hai: (a) ghi vào phần giới hạn trung thực như đã ghi cho ảnh kiểm hàng, hoặc (b) cho AI đọc chữ trong ảnh trước, che bằng `maskPii`, rồi mới trích điều khoản (tốn thêm một lượt AI).
- Câu trích phải kiểm trên **chữ đã đọc từ ảnh**, không phải trên ảnh; dùng lại `quoteIn()` bằng cách đưa chữ đọc được vào cùng đường trích xuất.
- Hạn mức AI: mỗi lần tạo giao dịch tốn 2 lượt; đọc ảnh chat thêm 1 lượt thì nên tính vào 40 lượt mỗi phiên.

## 5. Cách tái lập các ca trên

Kịch bản test là script Python gọi API, nằm ngoài repo. Để tái lập: đăng nhập từng tài khoản (cookie `acct`), tạo giao dịch bằng `POST /api/deals`, dùng token trong `accessLinks` làm `Bearer`, đẩy trạng thái vận đơn bằng `POST /api/carrier/webhook {waybill,status}`, tua đồng hồ bằng `POST /api/session/advance {hours (tối đa 24 mỗi lần), sessionId}` (`sessionId` là cookie `sid` của người tạo giao dịch). Bật chế độ bấm tay bằng `POST /api/carrier/mode {manual:true}` rồi nhớ tắt lại.
