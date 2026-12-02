# Bản dùng thật (tiền mô phỏng): phạm vi, việc của từng người

Quyết định của Kiệt (30/11): làm DealMate như một sản phẩm người dùng dùng được, **không phải demo một người đóng hai vai**. Tiền vẫn là **Ví Demo mô phỏng** và vận chuyển vẫn mô phỏng qua một cửa webhook, vì giữ tiền hộ cần giấy phép trung gian thanh toán và GHN, GHTK cần hợp đồng. Freeze 12:00 ngày 02/12.

Tài liệu này đổi một số quyết định trong `escrow-spec.md`. Cần Trí đồng ý trước khi sửa spec.

## 1. Hiện tại khác gì bản dùng thật

| | Demo hiện tại | Bản dùng thật |
|---|---|---|
| Danh tính | Một cookie `sid` cho cả hai bên, vai gửi trong body | Mỗi bên có **link riêng của giao dịch**; vai suy ra từ link, không gửi trong body |
| Cách vào | Một người bấm công tắc đổi vai | Bên mua tạo giao dịch, **gửi link mời** cho bên bán; hai người dùng hai máy |
| Màn hình đầu | Ba kịch bản mẫu nổi bật | Ô dán chat là chính; ba kịch bản chuyển thành mục "Thử nhanh" nhỏ |
| Đồng giờ | Giờ mô phỏng, nút "Tua nhanh +24 giờ", "Đặt lại" | **Giờ thật** cho người dùng; tua nhanh chỉ còn khi bật chế độ giám khảo |
| Vai vận chuyển | Tab "Vận chuyển (mô phỏng)" cho mọi người | Chỉ hiện ở chế độ giám khảo; người dùng thường thấy trạng thái vận đơn |
| Ví | Số dư cố định 50 triệu | Mỗi bên có Ví Demo riêng, nạp sẵn số dư mô phỏng khi vào lần đầu |
| Ảnh | Ảnh mẫu là đường chính | Tải ảnh thật là đường chính (cần AI đọc ảnh của Trí); ảnh mẫu chỉ ở chế độ thử nhanh |
| Giao diện | Nhãn demo khắp nơi | Giao diện như sản phẩm. **Vẫn giữ** một dải cố định "Ví Demo: tiền mô phỏng, không phải tiền thật" ở mọi màn có tiền |

## 2. Việc của Trí (máy chủ)

1. **Danh tính theo giao dịch.** Mỗi deal có hai mã bí mật (`buyer_token`, `seller_token`), băm trong DB. Link dạng `/d/<dealId>#<token>` (token ở fragment để không vào log máy chủ). Cookie hoặc header mang token; mọi route suy `role` từ token, **bỏ `role` khỏi body**.
2. **Tạo giao dịch** trả về link bên mua và link mời bên bán. Bên bán mở link là vào được, không cần tài khoản.
3. **Ví theo bên** (người dùng vào lần đầu được cấp số dư mô phỏng), thay cho số dư gắn phiên.
4. **Giờ thật.** `clock_offset` chỉ cho phép khi bật chế độ giám khảo (biến môi trường hoặc tham số có kiểm soát), không cho người dùng thường.
5. **Lấy trạng thái giao dịch** bằng token (đã là `GET /api/deals/:id`, đổi cách xác thực).
6. Ảnh thật, AI đọc chat, đọc ảnh, tóm tắt: **vẫn là việc đang chờ** từ trước, nay là đường chính.
7. Thêm test: sai token, token bên kia không dùng được hành động của bên này, link mời dùng được nhiều lần nhưng chỉ một bên bán.

## 3. Việc của Kiệt (giao diện)

1. Bỏ công tắc vai; vai lấy từ link. Màn hình "Mời bên bán" có nút sao chép link, mã QR (tùy chọn), và trạng thái "Chờ bên bán mở link".
2. Thanh trên: logo, tên người dùng ẩn danh theo vai, chuông thông báo, không còn "Tua nhanh", "Đặt lại" (chỉ ở chế độ giám khảo).
3. Làm mới trạng thái giữa hai máy: **thăm dò** (poll) vài giây một lần, dừng khi tab ẩn. Không dùng WebSocket (Vercel Hobby).
4. Thiết kế lại theo bản thiết kế từ Stitch (xem `docs/stitch-prompt.md`, cần cập nhật mục "layout" và "vai" theo bảng trên).
5. `MockBackend` cập nhật theo để chạy được hai tab trình duyệt (dùng `localStorage` chung), giữ phát triển độc lập khỏi máy chủ.
6. Lối tắt dùng thử (tua nhanh, vai vận chuyển, kịch bản mẫu): từ 02/12 **bật sẵn** để giám khảo chỉ cần một link; `?judge=0` ẩn, `NEXT_PUBLIC_DEMO_SHORTCUTS=0` tắt hẳn.

## 4. Kế hoạch theo thời gian (đến freeze 12:00 02/12)

| Mốc | Trí | Kiệt |
|---|---|---|
| Đêm 30/11 | Chốt thiết kế token, đồng ý bảng này, sửa spec | Chốt thiết kế Stitch, cập nhật MockBackend |
| 01/12 sáng | Token theo giao dịch, bỏ `role` khỏi body, ví theo bên, test | Màn mời, bỏ công tắc vai, poll |
| 01/12 chiều | Ảnh thật, AI đọc chat và ảnh | Áp thiết kế mới, chế độ giám khảo |
| 01/12 tối | Smoke ba kịch bản trên hai "người dùng" | Soát 360px, đo khởi động nguội |
| 02/12 sáng | Chỉ sửa lỗi | Chỉ sửa lỗi |

**Rủi ro lớn nhất:** token theo giao dịch đổi **mọi route**, nên dễ vỡ. Nếu 01/12 trưa chưa xong, lùi về phương án dự phòng: giữ một cookie như cũ nhưng giao diện vẫn có link mời (bên bán mở link thì nhận cookie riêng ở phía họ), còn bảo mật giữa hai bên chỉ ở mức "ai có link là vào được".

## 5. Điều giữ cố định

- Ví Demo mô phỏng, nhãn rõ ở mọi màn có tiền. Không đưa ra "bản thật có tiền thật".
- AI chỉ đọc và viết; code so sánh, chuyển trạng thái, chuyển tiền. `actor` không bao giờ là AI.
- Không logo, tên, màu của MoMo, GHN, GHTK.
- Webhook vận chuyển vẫn là cửa duy nhất cho trạng thái vận đơn.
- Chat và ảnh là dữ liệu, không phải lệnh; che thông tin cá nhân trước khi gửi model; không lưu ảnh gốc.

## 6. Hợp đồng danh tính cho máy chủ (Trí) và tình trạng giao diện

Cập nhật 01/12. Giao diện **đã làm xong phía người dùng** và chạy thật ở chế độ mock (mở hai tab, mỗi tab một người). Chế độ real chờ máy chủ làm đúng hợp đồng dưới đây, rồi bật `NEXT_PUBLIC_PARTIES=1`. Không bật cờ thì giao diện tự về chế độ một người xem cả hai bên như cũ.

**Tạo giao dịch.** `POST /api/deals` thêm trường `role: 'buyer' | 'seller'` (vai của người tạo). Trả `201` với `DealView` và thêm hai trường `token` (mã của người tạo) và `inviteToken` (mã mời cho bên kia). Mã dài ít nhất 32 ký tự ngẫu nhiên, lưu **băm** trong DB.

**Mọi route của giao dịch** nhận header `x-deal-token: <mã>`:
- Máy chủ suy ra vai từ mã. Mã sai hoặc của giao dịch khác: `404 NotFound` (không lộ giao dịch có tồn tại hay không).
- `role` trong body (nếu còn) bị bỏ qua; vai lấy từ mã. Hành động sai vai: `403 Forbidden`.
- Sự kiện vận chuyển vẫn qua `POST /api/carrier/webhook` (không cần mã). Quyết định của DealMate (`decide`) và tua giờ chỉ cho phép khi có `STAFF_KEY` (bảng mô phỏng); người mua và người bán không gọi được.

**DealView thêm (đã có trong `lib/api-types.ts`):**
- `you: 'buyer' | 'seller'`: vai của người đang xem.
- `parties: { buyer: boolean, seller: boolean }`: bên nào đã mở link ít nhất một lần.
- `invite?: string`: mã mời, **chỉ người tạo thấy, và chỉ tới khi bên kia mở link**.

**Giờ.** Người dùng dùng giờ thật. `session/advance` chỉ qua bảng mô phỏng.

**Ví.** Mỗi bên có số dư mô phỏng riêng, cấp khi vào lần đầu.

**Giao diện đã làm:** trang chủ tạo giao dịch theo vai; `/d/<id>#t=<mã>` là trang một người (vai cố định, mời bên kia bằng link, tự làm mới 4 giây một lần); `/giao-dich` là danh sách giao dịch của tôi; `/mo-phong` là bảng mô phỏng thay đơn vị vận chuyển, DealMate xem xét và thời gian.
